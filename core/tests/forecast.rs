//! The Forecast (CONTEXT.md): the projected balance at the end of the
//! current Period, at the end of the year and at the end of a horizon in
//! Periods, for the Net position and for the main Account. "Today" and the
//! horizon are always passed in.

use budget_core::accounts::{self, Account, AccountKind, NewAccount};
use budget_core::budgets::{self, BudgetPer, NewBudget};
use budget_core::categories::{self, Category, CategoryKind, NewCategory};
use budget_core::date::Date;
use budget_core::forecast::{self, EverydaySource, Forecast, ScenarioForecast};
use budget_core::period::Period;
use budget_core::planned::{self, NewPlannedItem, Schedule};
use budget_core::transactions::{self, NewManualTransaction, Transaction};
use budget_core::what_if::{WhatIfItem, WhatIfSchedule};
use budget_core::{spendable, transfers, Error, Store};

fn d(s: &str) -> Date {
    s.parse().unwrap()
}

fn p(s: &str) -> Period {
    s.parse().unwrap()
}

/// Sunday 22 November 2026.
const TODAY: &str = "2026-11-22";

struct Fixture {
    store: Store,
    main: Account,
    groceries: Category,
    salary: Category,
}

/// A main current Account with 1000.00 on 31 July, so August, September
/// and October are complete Periods of history on 22 November.
fn fixture() -> Fixture {
    fixture_opened("2026-07-31")
}

fn fixture_opened(opening_date: &str) -> Fixture {
    let mut store = Store::open_in_memory().unwrap();
    let main = account(
        &mut store,
        "Checking",
        AccountKind::Current,
        100_000,
        opening_date,
        true,
    );
    let groceries = category(&mut store, "Groceries", CategoryKind::Expense, None);
    let salary = category(&mut store, "Salary", CategoryKind::Income, None);
    Fixture {
        store,
        main,
        groceries,
        salary,
    }
}

fn account(
    store: &mut Store,
    name: &str,
    kind: AccountKind,
    opening_minor: i64,
    opening_date: &str,
    is_main: bool,
) -> Account {
    accounts::create(
        store,
        NewAccount {
            name: name.into(),
            kind,
            opening_minor,
            opening_date: opening_date.into(),
            is_main,
        },
    )
    .unwrap()
}

fn category(
    store: &mut Store,
    name: &str,
    kind: CategoryKind,
    parent: Option<&Category>,
) -> Category {
    categories::create(
        store,
        NewCategory {
            name: name.into(),
            kind,
            parent_id: parent.map(|c| c.id.clone()),
        },
    )
    .unwrap()
}

impl Fixture {
    fn expense(&mut self, name: &str) -> Category {
        category(&mut self.store, name, CategoryKind::Expense, None)
    }

    fn txn(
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
                description: "Shop".into(),
                category_id: category.map(|c| c.id.clone()),
                note: None,
            },
        )
        .unwrap()
    }

    fn spend(&mut self, date: &str, amount_minor: i64, category: &Category) {
        let main = self.main.clone();
        self.txn(&main, date, -amount_minor, Some(category));
    }

    fn budget(&mut self, category: &Category, per: BudgetPer, amount_minor: i64) {
        budgets::create(
            &mut self.store,
            NewBudget {
                category_id: category.id.clone(),
                per,
                amount_minor,
                valid_from: "2026-01-01".into(),
            },
        )
        .unwrap();
    }

    fn planned(
        &mut self,
        category: &Category,
        amount_minor: i64,
        schedule: Schedule,
        set_aside: Option<bool>,
    ) {
        planned::create(
            &mut self.store,
            NewPlannedItem {
                account_id: self.main.id.clone(),
                category_id: category.id.clone(),
                description: category.name.clone(),
                amount_minor,
                schedule,
                start_date: d("2026-01-01"),
                end_date: None,
                set_aside,
            },
        )
        .unwrap();
    }

    /// The Forecast on 22 November 2026 with the default horizon of 12.
    fn forecast(&self) -> Forecast {
        self.forecast_on(TODAY, 12)
    }

    fn forecast_on(&self, today: &str, horizon: u32) -> Forecast {
        forecast::for_today(&self.store, d(today), horizon, &[]).unwrap()
    }
}

/// Each month's Period and projected Net position.
fn net_by_month(forecast: &Forecast) -> Vec<(Period, i64)> {
    forecast
        .months
        .iter()
        .map(|m| (m.period, m.net_position_minor))
        .collect()
}

#[test]
fn with_budgets_only_everyday_spending_is_what_is_left_of_each_budget() {
    let mut f = fixture();
    f.budget(&f.groceries.clone(), BudgetPer::Period, 40_000);
    f.spend("2026-11-10", 15_000, &f.groceries.clone());

    let forecast = f.forecast();

    // Today: 1000 − 150 = 850. This Period: the 250 left of the Budget.
    // December: the whole 400.
    assert_eq!(forecast.today.net_position_minor, 85_000);
    assert_eq!(forecast.end_of_period.date, d("2026-11-30"));
    assert_eq!(forecast.end_of_period.net_position_minor, 60_000);
    assert_eq!(forecast.end_of_year.date, d("2026-12-31"));
    assert_eq!(forecast.end_of_year.net_position_minor, 20_000);
    // The main Account is the only Account here.
    assert_eq!(forecast.main_account_name.as_deref(), Some("Checking"));
    assert_eq!(forecast.end_of_period.main_account_minor, Some(60_000));
    assert_eq!(forecast.end_of_year.main_account_minor, Some(20_000));
    assert!(!forecast.low_confidence);

    let groceries = &forecast.everyday[0];
    assert_eq!(
        groceries.category_id.as_deref(),
        Some(f.groceries.id.as_str())
    );
    assert_eq!(groceries.source, EverydaySource::Budget);
    assert_eq!(groceries.per_period_minor, 40_000);
    assert_eq!(groceries.left_this_period_minor, 25_000);
}

#[test]
fn without_budgets_everyday_spending_is_the_average_of_the_last_3_complete_periods() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    let fun = f.expense("Fun");
    // Before the Opening balance and more than 3 Periods ago: not counted.
    f.spend("2026-07-15", 99_900, &groceries);
    f.spend("2026-08-05", 30_000, &groceries);
    f.spend("2026-09-05", 33_000, &groceries);
    f.spend("2026-09-20", 6_000, &fun);
    f.spend("2026-10-05", 36_000, &groceries);
    f.spend("2026-11-10", 10_000, &groceries);

    let forecast = f.forecast();

    // Groceries average 330, of which 100 is spent; Fun averages 20.
    assert_eq!(forecast.today.net_position_minor, -15_000);
    assert_eq!(
        forecast.end_of_period.net_position_minor,
        -15_000 - 23_000 - 2_000
    );
    assert_eq!(
        forecast.end_of_year.net_position_minor,
        -40_000 - 33_000 - 2_000
    );
    assert!(!forecast.low_confidence);
    let lines: Vec<_> = forecast
        .everyday
        .iter()
        .map(|e| {
            (
                e.name.as_str(),
                e.source,
                e.per_period_minor,
                e.left_this_period_minor,
            )
        })
        .collect();
    assert_eq!(
        lines,
        [
            ("Groceries", EverydaySource::Average, 33_000, 23_000),
            ("Fun", EverydaySource::Average, 2_000, 2_000),
        ]
    );
}

#[test]
fn with_less_than_3_complete_periods_of_history_the_forecast_is_low_confidence() {
    // Opened on 15 September: only October is a complete Period.
    let mut f = fixture_opened("2026-09-15");
    let groceries = f.groceries.clone();
    f.spend("2026-09-20", 50_000, &groceries);
    f.spend("2026-10-05", 30_000, &groceries);

    let forecast = f.forecast();

    assert!(forecast.low_confidence);
    assert_eq!(forecast.complete_periods, 1);
    // The average uses the complete Periods there are: October only.
    assert_eq!(forecast.everyday[0].per_period_minor, 30_000);
}

#[test]
fn with_3_complete_periods_the_forecast_is_no_longer_low_confidence() {
    // Opened on 31 July (history from 1 August): August–October are complete.
    assert!(!fixture_opened("2026-07-31").forecast().low_confidence);
    // Opened on 1 August (history from 2 August): August is not complete.
    let forecast = fixture_opened("2026-08-01").forecast();
    assert!(forecast.low_confidence);
    assert_eq!(forecast.complete_periods, 2);
}

#[test]
fn without_any_account_the_forecast_is_zero_and_low_confidence() {
    let store = Store::open_in_memory().unwrap();
    let forecast = forecast::for_today(&store, d(TODAY), 12, &[]).unwrap();
    assert!(forecast.low_confidence);
    assert_eq!(forecast.end_of_year.net_position_minor, 0);
    assert_eq!(forecast.end_of_year.main_account_minor, None);
}

#[test]
fn planned_items_are_added_on_their_due_dates_and_a_yearly_item_in_its_own_month() {
    let mut f = fixture();
    let salary = f.salary.clone();
    let rent = f.expense("Rent");
    let insurance = f.expense("Insurance");
    for date in ["2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01"] {
        f.spend(date, 80_000, &rent);
    }
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    f.planned(
        &rent,
        -80_000,
        Schedule::Monthly {
            day: 1,
            every_months: 1,
        },
        None,
    );
    // Spread as Set-asides for Spendable, but the money leaves in December.
    f.planned(
        &insurance,
        -60_000,
        Schedule::Yearly { month: 12, day: 15 },
        None,
    );

    let forecast = f.forecast();

    // Today: 1000 − 4 × 800 = −2200. 27 November: +2000 salary (rent for
    // November is already paid). December: −800 rent, −600 insurance,
    // +2000 salary.
    assert_eq!(forecast.today.net_position_minor, -220_000);
    assert_eq!(forecast.end_of_period.net_position_minor, -20_000);
    assert_eq!(forecast.end_of_year.net_position_minor, 40_000);
    assert_eq!(forecast.end_of_year.main_account_minor, Some(40_000));
    // Rent has a Planned item, so its history isn't counted again as
    // everyday spending.
    assert_eq!(forecast.everyday, []);

    let months: Vec<_> = forecast
        .months
        .iter()
        .take(3)
        .map(|m| {
            (
                m.period,
                m.planned_minor,
                m.everyday_minor,
                m.net_position_minor,
            )
        })
        .collect();
    assert_eq!(
        months,
        [
            (p("2026-11"), 200_000, 0, -20_000),
            (p("2026-12"), 60_000, 0, 40_000),
            // The next year: +2000 salary, −800 rent.
            (p("2027-01"), 120_000, 0, 160_000),
        ]
    );
}

#[test]
fn a_transfer_moves_money_between_accounts_without_changing_the_net_position() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    f.spend("2026-10-05", 30_000, &groceries);
    let without = f.forecast();

    let savings = account(
        &mut f.store,
        "Savings",
        AccountKind::Savings,
        0,
        "2026-07-31",
        false,
    );
    let main = f.main.clone();
    for date in ["2026-10-10", "2026-11-10"] {
        let out = f.txn(&main, date, -50_000, None);
        let into = f.txn(&savings, date, 50_000, None);
        transfers::link(&mut f.store, &out.id, &into.id).unwrap();
    }
    let with = f.forecast();

    assert_eq!(
        with.end_of_period.net_position_minor,
        without.end_of_period.net_position_minor
    );
    assert_eq!(
        with.end_of_year.net_position_minor,
        without.end_of_year.net_position_minor
    );
    // The main Account is 1000 lower; the money is in savings.
    assert_eq!(
        with.end_of_year.main_account_minor,
        without.end_of_year.main_account_minor.map(|m| m - 100_000)
    );
    // A Transfer is not everyday spending.
    assert_eq!(with.everyday, without.everyday);
}

#[test]
fn a_planned_item_on_another_account_changes_the_net_position_but_not_the_main_account() {
    let mut f = fixture();
    let card = account(
        &mut f.store,
        "Card",
        AccountKind::CreditCard,
        -20_000,
        "2026-07-31",
        false,
    );
    let streaming = f.expense("Streaming");
    planned::create(
        &mut f.store,
        NewPlannedItem {
            account_id: card.id.clone(),
            category_id: streaming.id.clone(),
            description: "Streaming".into(),
            amount_minor: -1_000,
            schedule: Schedule::Monthly {
                day: 25,
                every_months: 1,
            },
            start_date: d("2026-01-01"),
            end_date: None,
            set_aside: None,
        },
    )
    .unwrap();

    let forecast = f.forecast();

    // Credit card debt counts as negative: 1000 − 200 = 800, then −10 in
    // November and in December.
    assert_eq!(forecast.today.net_position_minor, 80_000);
    assert_eq!(forecast.end_of_year.net_position_minor, 78_000);
    assert_eq!(forecast.end_of_year.main_account_minor, Some(100_000));
}

#[test]
fn uncategorised_spending_counts_as_everyday_spending_from_its_average() {
    let mut f = fixture();
    let main = f.main.clone();
    f.txn(&main, "2026-08-05", -9_000, None);
    f.txn(&main, "2026-11-05", -1_000, None);

    let forecast = f.forecast();

    let lines: Vec<_> = forecast
        .everyday
        .iter()
        .map(|e| {
            (
                e.category_id.clone(),
                e.name.as_str(),
                e.per_period_minor,
                e.left_this_period_minor,
            )
        })
        .collect();
    assert_eq!(lines, [(None, "Uncategorised", 3_000, 2_000)]);
    assert_eq!(
        forecast.end_of_year.net_position_minor,
        90_000 - 2_000 - 3_000
    );
}

#[test]
fn a_budget_on_a_parent_covers_its_children_and_a_weekly_budget_counts_per_day() {
    let mut f = fixture();
    let food = f.expense("Food");
    let restaurants = category(
        &mut f.store,
        "Restaurants",
        CategoryKind::Expense,
        Some(&food),
    );
    let transport = f.expense("Transport");
    f.budget(&food, BudgetPer::Period, 50_000);
    // 70 per Week: 300 in a 30-day Period, 310 in a 31-day one.
    f.budget(&transport, BudgetPer::Week, 7_000);
    // Restaurants history is covered by the Food Budget, not averaged.
    f.spend("2026-10-05", 90_000, &restaurants);
    f.spend("2026-11-05", 20_000, &restaurants);

    let forecast = f.forecast();

    let lines: Vec<_> = forecast
        .everyday
        .iter()
        .map(|e| {
            (
                e.name.as_str(),
                e.source,
                e.per_period_minor,
                e.left_this_period_minor,
            )
        })
        .collect();
    assert_eq!(
        lines,
        [
            ("Food", EverydaySource::Budget, 50_000, 30_000),
            ("Transport", EverydaySource::Budget, 30_000, 30_000),
        ]
    );
    let december = &forecast.months[1];
    assert_eq!(december.everyday_minor, 50_000 + 31_000);
}

#[test]
fn a_category_whose_planned_item_has_ended_is_estimated_again() {
    let mut f = fixture();
    let gym = f.expense("Gym");
    for date in ["2026-08-03", "2026-09-03", "2026-10-03"] {
        f.spend(date, 4_000, &gym);
    }
    let item = planned::create(
        &mut f.store,
        NewPlannedItem {
            account_id: f.main.id.clone(),
            category_id: gym.id.clone(),
            description: "Gym".into(),
            amount_minor: -4_000,
            schedule: Schedule::Monthly {
                day: 3,
                every_months: 1,
            },
            start_date: d("2026-01-01"),
            end_date: None,
            set_aside: None,
        },
    )
    .unwrap();
    assert_eq!(f.forecast().everyday, []);

    planned::end(&mut f.store, &item.id, d("2026-10-31")).unwrap();

    assert_eq!(f.forecast().everyday[0].per_period_minor, 4_000);
}

#[test]
fn the_horizon_crosses_the_year_boundary() {
    let mut f = fixture();
    f.budget(&f.groceries.clone(), BudgetPer::Period, 40_000);

    let forecast = f.forecast();

    // 12 Periods after November 2026: to the end of November 2027, 400 a
    // Period from 1000.
    let expected: Vec<_> = (0..13)
        .scan(p("2026-11"), |period, i| {
            let this = *period;
            *period = period.next();
            Some((this, 100_000 - 40_000 * (i + 1)))
        })
        .collect();
    assert_eq!(net_by_month(&forecast), expected);
    assert_eq!(forecast.months.last().unwrap().period, p("2027-11"));
    assert_eq!(forecast.end_of_period.date, d("2026-11-30"));
    assert_eq!(forecast.end_of_year.date, d("2026-12-31"));
    assert_eq!(forecast.end_of_year.net_position_minor, 20_000);
    assert_eq!(forecast.end_of_horizon.date, d("2027-11-30"));
    assert_eq!(forecast.end_of_horizon.net_position_minor, -420_000);
    assert_eq!(forecast.end_of_horizon.main_account_minor, Some(-420_000));
}

#[test]
fn in_december_the_end_of_the_year_is_the_end_of_the_next_year() {
    let mut f = fixture();
    f.budget(&f.groceries.clone(), BudgetPer::Period, 40_000);

    let forecast = f.forecast_on("2026-12-10", 12);

    assert_eq!(forecast.end_of_period.date, d("2026-12-31"));
    assert_eq!(forecast.end_of_period.net_position_minor, 60_000);
    // 12 Periods after December 2026 is December 2027: both the same day.
    assert_eq!(forecast.end_of_year.date, d("2027-12-31"));
    assert_eq!(
        forecast.end_of_year.net_position_minor,
        60_000 - 12 * 40_000
    );
    assert_eq!(forecast.end_of_horizon, forecast.end_of_year);
    assert_eq!(forecast.months.len(), 13);
    assert_eq!(forecast.months[0].period, p("2026-12"));
    assert_eq!(forecast.months[12].period, p("2027-12"));
}

#[test]
fn a_horizon_that_ends_before_the_end_of_the_year_is_stretched_to_reach_it() {
    let mut f = fixture();
    f.budget(&f.groceries.clone(), BudgetPer::Period, 40_000);

    // In December, 6 Periods ahead is June; the end of the year is the end
    // of the next year.
    let december = f.forecast_on("2026-12-10", 6);
    assert_eq!(december.end_of_horizon.date, d("2027-06-30"));
    assert_eq!(
        december.end_of_horizon.net_position_minor,
        60_000 - 6 * 40_000
    );
    assert_eq!(december.end_of_year.date, d("2027-12-31"));
    assert_eq!(
        december.end_of_year.net_position_minor,
        60_000 - 12 * 40_000
    );
    assert_eq!(december.months.len(), 13);

    // On 22 November, 1 Period ahead is December itself.
    let november = f.forecast_on(TODAY, 1);
    assert_eq!(november.end_of_horizon, november.end_of_year);
    assert_eq!(november.months.len(), 2);
}

#[test]
fn a_yearly_planned_item_comes_back_in_every_year_within_the_horizon() {
    let mut f = fixture();
    let insurance = f.expense("Insurance");
    f.planned(
        &insurance,
        -60_000,
        Schedule::Yearly { month: 6, day: 15 },
        None,
    );

    let forecast = f.forecast_on(TODAY, 36);

    assert_eq!(forecast.months.len(), 37);
    let due: Vec<_> = forecast
        .months
        .iter()
        .filter(|m| m.planned_minor != 0)
        .map(|m| (m.period, m.planned_minor))
        .collect();
    assert_eq!(
        due,
        [
            (p("2027-06"), -60_000),
            (p("2028-06"), -60_000),
            (p("2029-06"), -60_000),
        ]
    );
    assert_eq!(forecast.end_of_horizon.date, d("2029-11-30"));
    assert_eq!(
        forecast.end_of_horizon.net_position_minor,
        100_000 - 180_000
    );
}

#[test]
fn a_budget_that_ends_partway_through_the_horizon_gives_way_to_the_average() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    for date in ["2026-08-10", "2026-09-10", "2026-10-10"] {
        f.spend(date, 10_000, &groceries);
    }
    let budget = budgets::create(
        &mut f.store,
        NewBudget {
            category_id: groceries.id.clone(),
            per: BudgetPer::Period,
            amount_minor: 40_000,
            valid_from: "2026-01-01".into(),
        },
    )
    .unwrap();
    budgets::end(&mut f.store, &budget.id, "2027-03-31").unwrap();

    let forecast = f.forecast();

    let everyday: Vec<_> = forecast
        .months
        .iter()
        .map(|m| (m.period, m.everyday_minor))
        .collect();
    assert_eq!(everyday[4], (p("2027-03"), 40_000));
    assert_eq!(everyday[5], (p("2027-04"), 10_000));
    // The average of the last 3 Periods stays the same to the end.
    assert_eq!(everyday[12], (p("2027-11"), 10_000));
    assert!(everyday[..5].iter().all(|&(_, minor)| minor == 40_000));
    assert!(everyday[5..].iter().all(|&(_, minor)| minor == 10_000));
}

#[test]
fn the_horizon_is_1_to_36_periods() {
    let f = fixture();
    for horizon in [0, 37] {
        let err = forecast::for_today(&f.store, d(TODAY), horizon, &[]).unwrap_err();
        assert!(matches!(err, Error::Invalid(_)), "{horizon}: {err}");
    }
    let longest = f.forecast_on(TODAY, forecast::MAX_HORIZON);
    assert_eq!(longest.months.len(), 37);
    assert_eq!(longest.end_of_horizon.date, d("2029-11-30"));
}

// The Scenario: What-if items tried out on the Forecast, never stored.

fn monthly(day: u32) -> WhatIfSchedule {
    WhatIfSchedule::Repeats(Schedule::Monthly {
        day,
        every_months: 1,
    })
}

/// A What-if item on `account` starting today, not spread.
fn what_if(
    account: &Account,
    description: &str,
    amount_minor: i64,
    schedule: WhatIfSchedule,
) -> WhatIfItem {
    WhatIfItem {
        description: description.into(),
        amount_minor,
        account_id: account.id.clone(),
        start_date: d(TODAY),
        schedule,
        end_date: None,
        set_aside: false,
    }
}

impl Fixture {
    /// The Forecast on 22 November 2026, 12 Periods ahead, with `items`.
    fn with_scenario(&self, items: &[WhatIfItem]) -> (Forecast, ScenarioForecast) {
        let mut forecast = forecast::for_today(&self.store, d(TODAY), 12, items).unwrap();
        let scenario = forecast.scenario.take().expect("a Scenario");
        (forecast, scenario)
    }
}

/// Per month: the Scenario's Net position less the Forecast's.
fn net_difference(forecast: &Forecast, scenario: &ScenarioForecast) -> Vec<i64> {
    forecast
        .months
        .iter()
        .zip(&scenario.months)
        .map(|(m, s)| {
            assert_eq!(m.period, s.period);
            s.net_position_minor - m.net_position_minor
        })
        .collect()
}

#[test]
fn a_monthly_what_if_expense_lowers_every_later_period() {
    let f = fixture();
    let lease = what_if(&f.main, "Car lease", -30_000, monthly(25));

    let (forecast, scenario) = f.with_scenario(&[lease]);

    // 25 November is after today, so November already takes the hit.
    let expected: Vec<i64> = (1..=13).map(|n| -30_000 * n).collect();
    assert_eq!(net_difference(&forecast, &scenario), expected);
    assert!(scenario.months.iter().all(|m| m.what_if_minor == -30_000));
    assert!(scenario
        .months
        .iter()
        .all(|m| m.spendable_change_minor == -30_000));
    // The main Account moves with it.
    assert_eq!(
        scenario.months[12].main_account_minor,
        forecast.months[12].main_account_minor.map(|m| m - 390_000)
    );
    // The points: today is unchanged, then November, December and
    // November 2027.
    assert_eq!(scenario.today, forecast.today);
    assert_eq!(scenario.end_of_period.date, d("2026-11-30"));
    assert_eq!(
        scenario.end_of_period.net_position_minor,
        forecast.end_of_period.net_position_minor - 30_000
    );
    assert_eq!(
        scenario.end_of_year.net_position_minor,
        forecast.end_of_year.net_position_minor - 60_000
    );
    assert_eq!(scenario.end_of_horizon.date, d("2027-11-30"));
    assert_eq!(
        scenario.end_of_horizon.net_position_minor,
        forecast.end_of_horizon.net_position_minor - 390_000
    );
}

#[test]
fn spendable_is_shown_with_and_without_the_scenario() {
    let mut f = fixture();
    let salary = f.salary.clone();
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    let lease = what_if(&f.main, "Car lease", -30_000, monthly(25));

    let (_, scenario) = f.with_scenario(&[lease]);

    let spendable = spendable::for_period(&f.store, p("2026-11"), d(TODAY)).unwrap();
    assert_eq!(scenario.spendable_minor, spendable.spendable_minor);
    assert_eq!(
        scenario.spendable_with_scenario_minor,
        spendable.spendable_minor - 30_000
    );
}

#[test]
fn a_yearly_item_spread_as_set_asides_changes_spendable_every_period_but_the_net_position_only_in_its_month(
) {
    let f = fixture();
    let insurance = WhatIfItem {
        set_aside: true,
        ..what_if(
            &f.main,
            "Car insurance",
            -120_000,
            WhatIfSchedule::Repeats(Schedule::Yearly { month: 3, day: 15 }),
        )
    };

    let (forecast, scenario) = f.with_scenario(&[insurance]);

    // 1/12 of 1200 from every Period from November on.
    assert!(scenario
        .months
        .iter()
        .all(|m| m.spendable_change_minor == -10_000));
    assert_eq!(
        scenario.spendable_with_scenario_minor,
        scenario.spendable_minor - 10_000
    );
    // The money leaves in March 2027 only.
    let what_if: Vec<(Period, i64)> = scenario
        .months
        .iter()
        .filter(|m| m.what_if_minor != 0)
        .map(|m| (m.period, m.what_if_minor))
        .collect();
    assert_eq!(what_if, [(p("2027-03"), -120_000)]);
    let difference = net_difference(&forecast, &scenario);
    assert_eq!(difference[..4], [0, 0, 0, 0]);
    assert!(difference[4..].iter().all(|&minor| minor == -120_000));
}

#[test]
fn a_once_item_happens_on_its_start_date_only() {
    let f = fixture();
    let bonus = WhatIfItem {
        start_date: d("2027-02-10"),
        ..what_if(&f.main, "Bonus", 50_000, WhatIfSchedule::Once)
    };

    let (forecast, scenario) = f.with_scenario(&[bonus]);

    let what_if: Vec<(Period, i64, i64)> = scenario
        .months
        .iter()
        .filter(|m| m.what_if_minor != 0 || m.spendable_change_minor != 0)
        .map(|m| (m.period, m.what_if_minor, m.spendable_change_minor))
        .collect();
    assert_eq!(what_if, [(p("2027-02"), 50_000, 50_000)]);
    let difference = net_difference(&forecast, &scenario);
    assert_eq!(difference[..3], [0, 0, 0]);
    assert!(difference[3..].iter().all(|&minor| minor == 50_000));
}

#[test]
fn only_occurrences_after_today_count() {
    let f = fixture();
    // Once, today: it is already part of today's balances or it isn't.
    let today = what_if(&f.main, "Gift", -5_000, WhatIfSchedule::Once);

    let (forecast, scenario) = f.with_scenario(&[today]);

    assert!(net_difference(&forecast, &scenario)
        .iter()
        .all(|&minor| minor == 0));
    assert_eq!(
        scenario.spendable_with_scenario_minor,
        scenario.spendable_minor
    );
}

#[test]
fn an_item_on_another_account_leaves_the_main_account_line_alone() {
    let mut f = fixture();
    let savings = account(
        &mut f.store,
        "Savings",
        AccountKind::Savings,
        500_000,
        "2026-07-31",
        false,
    );
    let gym = what_if(&savings, "Gym", -4_000, monthly(28));

    let (forecast, scenario) = f.with_scenario(&[gym]);

    assert_eq!(
        net_difference(&forecast, &scenario),
        (1..=13).map(|n| -4_000 * n).collect::<Vec<_>>()
    );
    for (m, s) in forecast.months.iter().zip(&scenario.months) {
        assert_eq!(s.main_account_minor, m.main_account_minor);
    }
    assert_eq!(
        scenario.end_of_horizon.main_account_minor,
        forecast.end_of_horizon.main_account_minor
    );
}

#[test]
fn an_item_starting_next_year_counts_from_its_start() {
    let f = fixture();
    let raise = WhatIfItem {
        start_date: d("2027-03-01"),
        ..what_if(&f.main, "Raise", 15_000, monthly(27))
    };

    let (forecast, scenario) = f.with_scenario(&[raise]);

    // November 2026 to February 2027 unchanged, then +150 a month to
    // November 2027.
    let mut expected = vec![0; 4];
    expected.extend((1..=9).map(|n| 15_000 * n));
    assert_eq!(net_difference(&forecast, &scenario), expected);
    assert_eq!(
        scenario
            .months
            .iter()
            .map(|m| m.spendable_change_minor)
            .collect::<Vec<_>>(),
        scenario
            .months
            .iter()
            .map(|m| m.what_if_minor)
            .collect::<Vec<_>>()
    );
    assert_eq!(scenario.months[3].spendable_change_minor, 0);
    assert_eq!(scenario.months[4].spendable_change_minor, 15_000);
}

#[test]
fn the_scenario_covers_every_month_of_a_stretched_horizon() {
    let f = fixture();
    let lease = what_if(&f.main, "Car lease", -30_000, monthly(25));

    // 1 Period ahead on 22 November: stretched to December.
    let forecast = forecast::for_today(&f.store, d(TODAY), 1, &[lease]).unwrap();

    let scenario = forecast.scenario.unwrap();
    assert_eq!(scenario.months.len(), forecast.months.len());
    assert_eq!(scenario.end_of_horizon.date, d("2026-12-31"));
    assert_eq!(scenario.end_of_year, scenario.end_of_horizon);
}

#[test]
fn the_forecast_without_the_scenario_is_unchanged() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    let salary = f.salary.clone();
    f.budget(&groceries, BudgetPer::Period, 40_000);
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    let without = f.forecast();
    assert_eq!(without.scenario, None);

    let ops = |store: &Store| -> i64 {
        store
            .conn()
            .query_row("SELECT COUNT(*) FROM op", [], |r| r.get(0))
            .unwrap()
    };
    let ops_before = ops(&f.store);

    let lease = what_if(&f.main, "Car lease", -30_000, monthly(25));
    let (forecast, _) = f.with_scenario(&[lease]);

    // A What-if item adds: it removes no everyday estimate or Planned item.
    assert_eq!(forecast, without);
    // It is never stored: nothing is written, so there is nothing to sync.
    assert_eq!(ops(&f.store), ops_before);
}

#[test]
fn what_if_items_are_checked() {
    let mut f = fixture();
    let main = f.main.clone();
    let gone = account(
        &mut f.store,
        "Old card",
        AccountKind::CreditCard,
        0,
        "2026-07-31",
        false,
    );
    accounts::delete(&mut f.store, &gone.id).unwrap();
    let yearly = WhatIfSchedule::Repeats(Schedule::Yearly { month: 6, day: 1 });
    let ok = what_if(&main, "Holiday", -240_000, yearly);
    let cases = [
        (
            WhatIfItem {
                description: "  ".into(),
                ..ok.clone()
            },
            "A What-if item needs a description.",
        ),
        (
            WhatIfItem {
                amount_minor: 0,
                ..ok.clone()
            },
            "What-if item \"Holiday\" needs an amount other than zero.",
        ),
        (
            WhatIfItem {
                account_id: "nope".into(),
                ..ok.clone()
            },
            "The Account of What-if item \"Holiday\" doesn't exist.",
        ),
        (
            WhatIfItem {
                account_id: gone.id.clone(),
                ..ok.clone()
            },
            "The Account of What-if item \"Holiday\" doesn't exist.",
        ),
        (
            WhatIfItem {
                start_date: d("2026-11-21"),
                ..ok.clone()
            },
            "What-if item \"Holiday\" can't start before today.",
        ),
        (
            WhatIfItem {
                start_date: d("2027-01-01"),
                end_date: Some(d("2026-12-31")),
                ..ok.clone()
            },
            "What-if item \"Holiday\" can't end before its start date.",
        ),
        (
            WhatIfItem {
                set_aside: true,
                ..what_if(&main, "Holiday", -240_000, monthly(1))
            },
            "What-if item \"Holiday\" occurs monthly: only items that occur less often than monthly can be spread as Set-asides.",
        ),
        (
            WhatIfItem {
                set_aside: true,
                ..what_if(&main, "Holiday", -240_000, WhatIfSchedule::Once)
            },
            "What-if item \"Holiday\" happens once, so it can't be spread as Set-asides.",
        ),
        (
            what_if(&main, "Holiday", -240_000, monthly(32)),
            "The day of the month must be from 1 to 31.",
        ),
        (
            what_if(
                &main,
                "Holiday",
                -240_000,
                WhatIfSchedule::Repeats(Schedule::Monthly {
                    day: 1,
                    every_months: 0,
                }),
            ),
            "A What-if item occurs every 1 to 120 months.",
        ),
    ];
    for (item, message) in cases {
        let err = forecast::for_today(&f.store, d(TODAY), 12, &[ok.clone(), item]).unwrap_err();
        match err {
            Error::Invalid(m) => assert_eq!(m, message),
            other => panic!("{message}: {other}"),
        }
    }
    // Spread as Set-asides less often than monthly is fine.
    let spread = WhatIfItem {
        set_aside: true,
        ..ok
    };
    assert!(forecast::for_today(&f.store, d(TODAY), 12, &[spread]).is_ok());
}

#[test]
fn a_what_if_item_reads_once_and_every_schedule_from_json() {
    let once: WhatIfSchedule = serde_json::from_str(r#"{"kind":"once"}"#).unwrap();
    assert_eq!(once, WhatIfSchedule::Once);
    let yearly: WhatIfSchedule =
        serde_json::from_str(r#"{"kind":"yearly","month":6,"day":15}"#).unwrap();
    assert_eq!(
        yearly,
        WhatIfSchedule::Repeats(Schedule::Yearly { month: 6, day: 15 })
    );
    let item: WhatIfItem = serde_json::from_str(
        r#"{"description":"Lease","amount_minor":-30000,"account_id":"a","start_date":"2026-12-01",
            "schedule":{"kind":"monthly","day":1,"every_months":1},"end_date":null,"set_aside":false}"#,
    )
    .unwrap();
    assert_eq!(item.schedule, monthly(1));
    assert_eq!(
        serde_json::to_value(item.schedule).unwrap(),
        serde_json::json!({"kind":"monthly","day":1,"every_months":1})
    );
}

// Income and Expenses per Period: Planned items by their Category's kind,
// everyday spending as Expenses, What-if items by their sign.

/// Per month: (Period, Income, Expenses).
fn split(forecast: &Forecast) -> Vec<(Period, i64, i64)> {
    forecast
        .months
        .iter()
        .map(|m| (m.period, m.income_minor, m.expenses_minor))
        .collect()
}

/// Per month: (Period, Income, Expenses) with the Scenario.
fn scenario_split(scenario: &ScenarioForecast) -> Vec<(Period, i64, i64)> {
    scenario
        .months
        .iter()
        .map(|m| (m.period, m.income_minor, m.expenses_minor))
        .collect()
}

/// Per month: the change in the Net position across the Period, starting
/// from today's.
fn net_changes(today: i64, nets: impl Iterator<Item = i64>) -> Vec<i64> {
    let mut previous = today;
    nets.map(|net| {
        let change = net - previous;
        previous = net;
        change
    })
    .collect()
}

impl Fixture {
    /// A monthly Planned item of `amount_minor` (positive) in the expense
    /// `category` on `day`. `planned::create` only takes Expenses below
    /// zero, so it is created negative and its amount is flipped in the
    /// store, as a synced row from elsewhere could have it.
    fn refund_planned(&mut self, category: &Category, amount_minor: i64, day: u32) {
        self.planned(
            category,
            -amount_minor,
            Schedule::Monthly {
                day,
                every_months: 1,
            },
            None,
        );
        self.store
            .conn()
            .execute(
                "UPDATE planned_item SET amount_minor = ?1 WHERE category_id = ?2",
                (amount_minor, &category.id),
            )
            .unwrap();
    }
}

#[test]
fn a_planned_income_and_a_planned_expense_land_in_their_fields_in_their_month() {
    let mut f = fixture();
    let salary = f.salary.clone();
    let insurance = f.expense("Insurance");
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    f.planned(
        &insurance,
        -60_000,
        Schedule::Yearly { month: 12, day: 15 },
        None,
    );

    let forecast = f.forecast();

    assert_eq!(
        split(&forecast)[..3],
        [
            (p("2026-11"), 200_000, 0),
            (p("2026-12"), 200_000, -60_000),
            (p("2027-01"), 200_000, 0),
        ]
    );
}

#[test]
fn a_positive_planned_item_in_an_expense_category_is_a_refund_that_reduces_expenses() {
    let mut f = fixture();
    let rent = f.expense("Rent");
    let share = f.expense("Flatmate's share");
    f.planned(
        &rent,
        -80_000,
        Schedule::Monthly {
            day: 1,
            every_months: 1,
        },
        None,
    );
    // A Refund: positive, but in an expense Category, so not Income.
    f.refund_planned(&share, 30_000, 2);

    let forecast = f.forecast();

    // November's are already past; December on: −800 + 300.
    assert_eq!(split(&forecast)[0], (p("2026-11"), 0, 0));
    assert!(split(&forecast)[1..]
        .iter()
        .all(|&(_, income, expenses)| income == 0 && expenses == -50_000));
}

#[test]
fn the_everyday_estimate_is_in_expenses() {
    let mut f = fixture();
    f.budget(&f.groceries.clone(), BudgetPer::Period, 40_000);
    f.spend("2026-11-10", 15_000, &f.groceries.clone());

    let forecast = f.forecast();

    for m in &forecast.months {
        assert_eq!(m.income_minor, 0);
        assert_eq!(m.expenses_minor, -m.everyday_minor);
    }
    // What is left of the Budget this Period, then all of it.
    assert_eq!(forecast.months[0].expenses_minor, -25_000);
    assert_eq!(forecast.months[1].expenses_minor, -40_000);
}

#[test]
fn what_if_items_split_by_sign_in_the_scenario_only() {
    let mut f = fixture();
    let salary = f.salary.clone();
    f.budget(&f.groceries.clone(), BudgetPer::Period, 40_000);
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    let without = f.forecast();
    let lease = what_if(&f.main, "Car lease", -30_000, monthly(25));
    let bonus = WhatIfItem {
        start_date: d("2027-02-10"),
        ..what_if(&f.main, "Bonus", 50_000, WhatIfSchedule::Once)
    };

    let (forecast, scenario) = f.with_scenario(&[lease, bonus]);

    // The Forecast's own split doesn't move.
    assert_eq!(split(&forecast), split(&without));
    let expected: Vec<(Period, i64, i64)> = split(&forecast)
        .into_iter()
        .map(|(period, income, expenses)| {
            let bonus = if period == p("2027-02") { 50_000 } else { 0 };
            (period, income + bonus, expenses - 30_000)
        })
        .collect();
    assert_eq!(scenario_split(&scenario), expected);
    assert_eq!(
        scenario_split(&scenario)[3],
        (p("2027-02"), 250_000, -70_000)
    );
}

#[test]
fn income_plus_expenses_is_the_change_in_the_net_position_in_every_period() {
    let mut f = fixture();
    let groceries = f.groceries.clone();
    let salary = f.salary.clone();
    let rent = f.expense("Rent");
    let share = f.expense("Flatmate's share");
    let insurance = f.expense("Insurance");
    let savings = account(
        &mut f.store,
        "Savings",
        AccountKind::Savings,
        500_000,
        "2026-07-31",
        false,
    );
    for date in ["2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05"] {
        f.spend(date, 30_000, &groceries);
    }
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    f.planned(
        &rent,
        -80_000,
        Schedule::Monthly {
            day: 1,
            every_months: 1,
        },
        None,
    );
    f.refund_planned(&share, 30_000, 2);
    f.planned(
        &insurance,
        -60_000,
        Schedule::Yearly { month: 6, day: 15 },
        Some(true),
    );
    let items = [
        what_if(&f.main, "Car lease", -30_000, monthly(25)),
        what_if(&savings, "Side job", 20_000, monthly(10)),
        WhatIfItem {
            set_aside: true,
            ..what_if(
                &f.main,
                "Car insurance",
                -120_000,
                WhatIfSchedule::Repeats(Schedule::Yearly { month: 3, day: 15 }),
            )
        },
    ];

    let forecast = forecast::for_today(&f.store, d(TODAY), 24, &items).unwrap();
    let scenario = forecast.scenario.clone().unwrap();

    assert_eq!(forecast.months.len(), 25);
    let today = forecast.today.net_position_minor;
    let sums = |months: &[(Period, i64, i64)]| -> Vec<i64> {
        months.iter().map(|&(_, i, e)| i + e).collect()
    };
    assert_eq!(
        sums(&split(&forecast)),
        net_changes(today, forecast.months.iter().map(|m| m.net_position_minor))
    );
    assert_eq!(
        sums(&scenario_split(&scenario)),
        net_changes(today, scenario.months.iter().map(|m| m.net_position_minor))
    );
    // Something lands on both sides (November's Groceries are all spent
    // and its rent is paid).
    assert!(forecast.months.iter().all(|m| m.income_minor > 0));
    assert!(forecast.months[1..].iter().all(|m| m.expenses_minor < 0));
}

#[test]
fn the_split_leaves_the_forecasts_other_fields_unchanged() {
    let mut f = fixture();
    let salary = f.salary.clone();
    let rent = f.expense("Rent");
    f.spend("2026-10-05", 30_000, &f.groceries.clone());
    f.planned(
        &salary,
        200_000,
        Schedule::Monthly {
            day: 27,
            every_months: 1,
        },
        None,
    );
    f.planned(
        &rent,
        -80_000,
        Schedule::Monthly {
            day: 1,
            every_months: 1,
        },
        None,
    );

    let forecast = f.forecast();

    // Groceries average 100 (300 over 3 Periods).
    let months: Vec<_> = forecast
        .months
        .iter()
        .take(3)
        .map(|m| {
            (
                m.period,
                m.planned_minor,
                m.everyday_minor,
                m.net_position_minor,
                m.main_account_minor,
            )
        })
        .collect();
    assert_eq!(
        months,
        [
            (p("2026-11"), 200_000, 10_000, 260_000, Some(260_000)),
            (p("2026-12"), 120_000, 10_000, 370_000, Some(370_000)),
            (p("2027-01"), 120_000, 10_000, 480_000, Some(480_000)),
        ]
    );
    assert_eq!(forecast.end_of_year.net_position_minor, 370_000);
}
