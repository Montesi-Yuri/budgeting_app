//! Where the money went in a Period (CONTEXT.md "Saved"), for the PC Home:
//! calculated, never stored.
//!
//! Only Transactions that have happened count, on all live Accounts: no
//! expected Planned item occurrences. It is built on [`totals::for_dates`],
//! so Transfers and Manual Transactions hidden by a match are left out, and
//! pending Suggestions count as if confirmed. Uncategorised Transactions are
//! kept out of Income, Expenses and Saved, and reported apart.

use serde::Serialize;

use crate::date::Date;
use crate::error::Result;
use crate::period::Period;
use crate::store::Store;
use crate::totals::{self, CategoryTotal};

/// Income, Expenses and Saved in one Period, per Category.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PeriodSummary {
    pub period: Period,
    pub first_day: Date,
    pub last_day: Date,
    /// Sum of the Transactions in income Categories.
    pub income_minor: i64,
    /// Sum of the Transactions in expense Categories: negative, reduced by
    /// Refunds (positive when Refunds are larger).
    pub expenses_minor: i64,
    /// Income + Expenses: negative when more was spent than came in.
    pub saved_minor: i64,
    /// Per Category with Transactions in the Period. Children are not
    /// rolled up into their parents.
    pub categories: Vec<CategoryTotal>,
    /// The Uncategorised Transactions, left out of everything above.
    pub uncategorised_count: u32,
    pub uncategorised_minor: i64,
}

/// The summary of `period` from the stored Transactions. Read-only.
pub fn for_period(store: &Store, period: Period) -> Result<PeriodSummary> {
    let (first_day, last_day) = (period.first_day(), period.last_day());
    let totals = totals::for_dates(store, &first_day.to_string(), &last_day.to_string())?;
    Ok(PeriodSummary {
        period,
        first_day,
        last_day,
        income_minor: totals.income_minor,
        expenses_minor: totals.expenses_minor,
        saved_minor: totals.income_minor + totals.expenses_minor,
        categories: totals.categories,
        uncategorised_count: totals.uncategorised_count,
        uncategorised_minor: totals.uncategorised_minor,
    })
}
