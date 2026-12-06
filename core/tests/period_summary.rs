//! The Period summary on the PC Home (CONTEXT.md "Saved"): Income, Expenses
//! and Saved from the Period's actual Transactions, per-Category totals, and
//! the Uncategorised Transactions left out of them.

use budget_core::accounts::{self, Account, AccountKind, NewAccount};
use budget_core::categories::{self, Category, CategoryKind, NewCategory};
use budget_core::imports::{self, ImportProfile};
use budget_core::period::Period;
use budget_core::period_summary::{self, PeriodSummary};
use budget_core::transactions::{self, NewManualTransaction, Transaction};
use budget_core::{settings, transfers, Store};

struct Fixture {
    store: Store,
    current: Account,
    savings: Account,
    groceries: Category,
    salary: Category,
}

fn account(store: &mut Store, name: &str, kind: AccountKind) -> Account {
    accounts::create(
        store,
        NewAccount {
            name: name.into(),
            kind,
            opening_minor: 0,
            opening_date: "2026-09-30".into(),
            is_main: false,
        },
    )
    .unwrap()
}

fn category(store: &mut Store, name: &str, kind: CategoryKind) -> Category {
    categories::create(
        store,
        NewCategory {
            name: name.into(),
            kind,
            parent_id: None,
        },
    )
    .unwrap()
}

fn fixture() -> Fixture {
    let mut store = Store::open_in_memory().unwrap();
    settings::set_currency(&mut store, "EUR").unwrap();
    let current = account(&mut store, "Current", AccountKind::Current);
    let savings = account(&mut store, "Savings", AccountKind::Savings);
    let groceries = category(&mut store, "Groceries", CategoryKind::Expense);
    let salary = category(&mut store, "Salary", CategoryKind::Income);
    Fixture {
        store,
        current,
        savings,
        groceries,
        salary,
    }
}

impl Fixture {
    fn add_on(
        &mut self,
        account: &Account,
        date: &str,
        amount_minor: i64,
        category: Option<&Category>,
    ) -> Transaction {
        transactions::create_manual(
            &mut self.store,
            NewManualTransaction {
                account_id: account.id.clone(),
                date: date.into(),
                amount_minor,
                description: "x".into(),
                category_id: category.map(|c| c.id.clone()),
                note: None,
            },
        )
        .unwrap()
    }

    fn add(&mut self, date: &str, amount_minor: i64, category: Option<&Category>) -> Transaction {
        let current = self.current.clone();
        self.add_on(&current, date, amount_minor, category)
    }

    fn november(&self) -> PeriodSummary {
        period_summary::for_period(&self.store, "2026-11".parse::<Period>().unwrap()).unwrap()
    }
}

fn net(summary: &PeriodSummary, category: &Category) -> Option<i64> {
    summary
        .categories
        .iter()
        .find(|c| c.category_id == category.id)
        .map(|c| c.net_minor)
}

#[test]
fn income_and_expenses_are_split_by_category_kind_and_saved_is_their_sum() {
    let mut f = fixture();
    let (groceries, salary) = (f.groceries.clone(), f.salary.clone());
    f.add("2026-11-27", 250_000, Some(&salary));
    f.add("2026-11-28", -10_000, Some(&salary)); // employer correction: still Income
    f.add("2026-11-03", -30_000, Some(&groceries));

    let s = f.november();

    assert_eq!(s.income_minor, 240_000);
    assert_eq!(s.expenses_minor, -30_000);
    assert_eq!(s.saved_minor, 210_000);
    assert_eq!(net(&s, &salary), Some(240_000));
    assert_eq!(net(&s, &groceries), Some(-30_000));
    assert_eq!(s.categories.len(), 2);
    assert_eq!(s.period.to_string(), "2026-11");
    assert_eq!(
        (s.first_day.to_string(), s.last_day.to_string()),
        ("2026-11-01".into(), "2026-11-30".into())
    );
}

#[test]
fn a_refund_reduces_its_category_and_a_category_in_credit_stays_positive() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    let gifts = category(&mut f.store, "Gifts", CategoryKind::Expense);
    f.add("2026-11-03", -5_000, Some(&groceries));
    f.add("2026-11-10", 2_000, Some(&groceries)); // returned purchase
    f.add("2026-11-12", 1_500, Some(&gifts)); // a refund larger than the spending

    let s = f.november();

    assert_eq!(net(&s, &groceries), Some(-3_000));
    assert_eq!(net(&s, &gifts), Some(1_500));
    assert_eq!(s.expenses_minor, -1_500);
    assert_eq!(s.income_minor, 0);
    assert_eq!(s.saved_minor, -1_500);
}

#[test]
fn transfers_are_left_out() {
    let mut f = fixture();
    let (current, savings) = (f.current.clone(), f.savings.clone());
    let groceries = f.groceries.clone();
    // Even in a Category, a Transfer is never Income or an Expense.
    let out = f.add_on(&current, "2026-11-05", -50_000, Some(&groceries));
    let into = f.add_on(&savings, "2026-11-05", 50_000, None);
    transfers::link(&mut f.store, &out.id, &into.id).unwrap();

    let s = f.november();

    assert_eq!((s.income_minor, s.expenses_minor, s.saved_minor), (0, 0, 0));
    assert_eq!((s.uncategorised_count, s.uncategorised_minor), (0, 0));
    assert!(s.categories.is_empty());
}

#[test]
fn a_matched_manual_transaction_is_counted_once() {
    let mut f = fixture();
    let (current, groceries) = (f.current.clone(), f.groceries.clone());
    f.add("2026-11-09", -2_500, Some(&groceries));
    imports::save_profile(
        &mut f.store,
        ImportProfile {
            name: "CSV".into(),
            delimiter: ",".into(),
            date_column: "date".into(),
            date_format: "%Y-%m-%d".into(),
            amount_column: Some("amount".into()),
            decimal_sep: ".".into(),
            description_columns: vec!["description".into()],
            ..ImportProfile::draft(&current.id)
        },
    )
    .unwrap();
    let csv = "date,description,amount\n2026-11-10,SUPERMARKET,-25.00\n";
    imports::import_file(&mut f.store, &current.id, "bank.csv", csv.as_bytes()).unwrap();

    let s = f.november();

    // The pending match hides the Manual Transaction: only the imported one
    // (Uncategorised until the match is confirmed) counts.
    assert_eq!(s.expenses_minor, 0);
    assert_eq!((s.uncategorised_count, s.uncategorised_minor), (1, -2_500));
}

#[test]
fn uncategorised_transactions_are_counted_and_summed_but_kept_out_of_income_and_expenses() {
    let mut f = fixture();
    f.add("2026-11-01", -700, None);
    f.add("2026-11-15", -12_000, None);
    f.add("2026-11-30", 300, None);

    let s = f.november();

    assert_eq!((s.uncategorised_count, s.uncategorised_minor), (3, -12_400));
    assert_eq!((s.income_minor, s.expenses_minor, s.saved_minor), (0, 0, 0));
    assert!(s.categories.is_empty());
}

#[test]
fn only_the_periods_dates_count() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    f.add("2026-10-31", -9_000, Some(&groceries));
    f.add("2026-12-01", -9_000, Some(&groceries));
    f.add("2026-10-31", -100, None);
    f.add("2026-11-30", -1_000, Some(&groceries));

    let s = f.november();

    assert_eq!(s.expenses_minor, -1_000);
    assert_eq!((s.uncategorised_count, s.uncategorised_minor), (0, 0));
}
