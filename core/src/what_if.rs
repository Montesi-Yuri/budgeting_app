//! What-if items and the Scenario (CONTEXT.md): Incomes and Expenses the
//! user tries out in the Forecast without recording them. A What-if item is
//! a plain value the UI passes in with each Forecast request; it is never
//! stored, synced or backed up, and nothing here writes to the store.
//!
//! It has the shape of a Planned item without a Category (so its sign says
//! whether it is Income or an Expense) and can also happen just once. Its
//! dates and Set-asides come from the Planned item maths
//! ([`Schedule::dates_between`], [`Schedule::set_aside_for`]); what it does
//! to the Forecast and Spendable is worked out in [`crate::forecast`].

use serde::{Deserialize, Serialize};

use crate::accounts::AccountWithBalance;
use crate::date::Date;
use crate::error::{Error, Result};
use crate::period::Period;
use crate::planned::{self, Schedule};

/// When a What-if item happens: on a Planned item [`Schedule`], or once on
/// its start date. In JSON, `{"kind": "once"}` or a [`Schedule`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum WhatIfSchedule {
    /// A single occurrence on the start date.
    Once,
    #[serde(untagged)]
    Repeats(Schedule),
}

/// One What-if item.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct WhatIfItem {
    pub description: String,
    /// Signed, as it would appear on the Account: Income positive, an
    /// Expense negative. There is no Category.
    pub amount_minor: i64,
    pub account_id: String,
    /// The first day it can occur (not before today). For "every N months",
    /// the month the counting starts from; for Once, the day it happens.
    pub start_date: Date,
    pub schedule: WhatIfSchedule,
    /// The last day it can occur; `None` = no end. Not used by Once.
    pub end_date: Option<Date>,
    /// Spread as Set-asides, like a Planned item: only for schedules less
    /// often than monthly, never for Once. The UI ticks it by default when
    /// it is allowed, as for Planned items.
    pub set_aside: bool,
}

impl WhatIfItem {
    /// The dates it occurs on within `from..=to`, in order.
    pub fn occurrences_between(&self, from: Date, to: Date) -> Vec<Date> {
        match self.schedule {
            WhatIfSchedule::Once => {
                let date = self.start_date;
                let ended = self.end_date.is_some_and(|end| end < date);
                if from <= date && date <= to && !ended {
                    vec![date]
                } else {
                    Vec::new()
                }
            }
            WhatIfSchedule::Repeats(schedule) => {
                schedule.dates_between(self.start_date, self.end_date, from, to)
            }
        }
    }

    /// Its Set-aside for `period`, signed like the amount; 0 unless it is
    /// spread as Set-asides and live in `period`.
    pub fn set_aside_for(&self, period: Period) -> i64 {
        match self.schedule {
            WhatIfSchedule::Repeats(schedule) if self.set_aside => {
                schedule.set_aside_for(self.amount_minor, self.start_date, self.end_date, period)
            }
            _ => 0,
        }
    }
}

/// Check the Scenario's What-if items against `today` and the live
/// Accounts. The message names the item, since there can be several.
pub fn validate(items: &[WhatIfItem], today: Date, accounts: &[AccountWithBalance]) -> Result<()> {
    for item in items {
        validate_item(item, today, accounts)?;
    }
    Ok(())
}

fn validate_item(item: &WhatIfItem, today: Date, accounts: &[AccountWithBalance]) -> Result<()> {
    let description = item.description.trim();
    if description.is_empty() {
        return Err(Error::invalid("A What-if item needs a description."));
    }
    let name = format!("What-if item \"{description}\"");
    if item.amount_minor == 0 {
        return Err(Error::invalid(format!(
            "{name} needs an amount other than zero."
        )));
    }
    if !accounts.iter().any(|a| a.account.id == item.account_id) {
        return Err(Error::invalid(format!(
            "The Account of {name} doesn't exist."
        )));
    }
    if item.start_date < today {
        return Err(Error::invalid(format!("{name} can't start before today.")));
    }
    if item.end_date.is_some_and(|end| end < item.start_date) {
        return Err(Error::invalid(format!(
            "{name} can't end before its start date."
        )));
    }
    match item.schedule {
        WhatIfSchedule::Once if item.set_aside => Err(Error::invalid(format!(
            "{name} happens once, so it can't be spread as Set-asides."
        ))),
        WhatIfSchedule::Once => Ok(()),
        WhatIfSchedule::Repeats(schedule) => {
            planned::validate_schedule(schedule, "What-if item")?;
            if item.set_aside && schedule.is_monthly() {
                return Err(Error::invalid(format!(
                    "{name} occurs monthly: only items that occur less often than monthly can be spread as Set-asides."
                )));
            }
            Ok(())
        }
    }
}
