//! The budgeting app's core: database, single write path with sync log,
//! hybrid logical clock and domain logic. It has no UI or Tauri dependency,
//! so it is shared by the desktop and Android builds and tested on its own.

pub mod accounts;
pub mod backup;
pub mod budgets;
pub mod categories;
pub mod date;
mod db;
pub mod error;
pub mod forecast;
pub mod fulfilment;
pub mod hlc;
pub mod ids;
pub mod imports;
pub mod manual_matches;
pub mod period;
pub mod period_summary;
pub mod planned;
pub mod review;
pub mod rules;
pub mod settings;
pub mod spendable;
pub mod store;
pub mod sync;
pub mod totals;
pub mod transactions;
pub mod transfers;
pub mod what_if;

pub use db::SCHEMA_VERSION;
pub use error::{Error, Result};
pub use store::Store;
