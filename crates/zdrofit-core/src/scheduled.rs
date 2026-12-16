use std::path::PathBuf;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::accounts::{StoreError, config_dir};
use crate::schedule::{ClassEntry, parse_start_time};
use crate::types::{ClassItem, Club};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ScheduledBooking {
    pub account: String,
    pub club: Club,
    pub class: ClassItem,
    #[serde(default)]
    pub zone: Option<String>,
    pub opens_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Resume {
    Wait,
    BookNow,
    Missed,
}

impl ScheduledBooking {
    pub fn new(account: &str, club: &Club, entry: &ClassEntry, opens_at: DateTime<Utc>) -> Self {
        Self {
            account: account.to_string(),
            club: club.clone(),
            class: entry.item.clone(),
            zone: entry.zone.clone(),
            opens_at: Some(opens_at),
        }
    }

    pub fn entry(&self) -> Option<ClassEntry> {
        Some(ClassEntry {
            item: self.class.clone(),
            zone: self.zone.clone(),
            starts_at: parse_start_time(&self.class.start_time)?,
        })
    }

    pub fn resume(&self, now: DateTime<Utc>) -> Resume {
        match self.entry() {
            Some(entry) if entry.starts_at.with_timezone(&Utc) > now => match self.opens_at {
                Some(at) if at > now => Resume::Wait,
                _ => Resume::BookNow,
            },
            _ => Resume::Missed,
        }
    }
}

#[derive(Debug, Clone)]
pub struct ScheduleStore {
    path: PathBuf,
}

impl ScheduleStore {
    pub fn default_location() -> Option<Self> {
        Some(Self::at(config_dir()?.join("scheduled.json")))
    }

    pub fn at(path: PathBuf) -> Self {
        Self { path }
    }

    fn io(&self, source: std::io::Error) -> StoreError {
        StoreError::Io {
            path: self.path.clone(),
            source,
        }
    }

    pub fn load(&self) -> Result<Vec<ScheduledBooking>, StoreError> {
        match std::fs::read_to_string(&self.path) {
            Ok(raw) => Ok(serde_json::from_str(&raw)?),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
            Err(source) => Err(self.io(source)),
        }
    }

    fn write(&self, bookings: &[ScheduledBooking]) -> Result<(), StoreError> {
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir).map_err(|e| self.io(e))?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(bookings)?).map_err(|e| self.io(e))?;
        std::fs::rename(&tmp, &self.path).map_err(|e| self.io(e))
    }

    pub fn add(&self, booking: ScheduledBooking) -> Result<(), StoreError> {
        let mut bookings = self.load()?;
        bookings.retain(|b| !(b.account == booking.account && b.class.id == booking.class.id));
        bookings.push(booking);
        self.write(&bookings)
    }

    pub fn for_account(&self, account: &str) -> Result<Vec<ScheduledBooking>, StoreError> {
        Ok(self
            .load()?
            .into_iter()
            .filter(|b| b.account == account)
            .collect())
    }

    pub fn remove(&self, account: &str, class_id: i64) -> Result<(), StoreError> {
        let mut bookings = self.load()?;
        let before = bookings.len();
        bookings.retain(|b| !(b.account == account && b.class.id == class_id));
        if bookings.len() == before {
            return Ok(());
        }
        self.write(&bookings)
    }
}

#[cfg(test)]
mod tests {
    use chrono::TimeDelta;
    use chrono_tz::Europe::Warsaw;
    use serde_json::json;

    use super::*;

    fn booking(starts_in: TimeDelta, opens_in: TimeDelta) -> ScheduledBooking {
        let now = Utc::now();
        let start = (now + starts_in).with_timezone(&Warsaw);
        ScheduledBooking {
            account: "a@example.com".into(),
            club: serde_json::from_value(json!({"Id": 1, "Name": "W", "FullName": "Zdrofit W"}))
                .unwrap(),
            class: serde_json::from_value(json!({
                "Id": 7, "Status": "Unavailable", "StatusReason": "Too soon to book", "Name": "Pilates",
                "StartTime": start.format("%Y-%m-%dT%H:%M:%S").to_string(),
                "BookingIndicator": {"Limit": 10, "Available": 10}
            }))
            .unwrap(),
            zone: Some("SALA JOGI".into()),
            opens_at: Some(now + opens_in),
        }
    }

    #[test]
    fn resume_depends_on_registration_and_class_start() {
        let now = Utc::now();
        let hours = TimeDelta::hours;
        assert_eq!(booking(hours(50), hours(2)).resume(now), Resume::Wait);
        assert_eq!(booking(hours(20), -hours(28)).resume(now), Resume::BookNow);
        assert_eq!(booking(-hours(1), -hours(49)).resume(now), Resume::Missed);
    }

    #[test]
    fn store_keeps_bookings_per_account_across_loads() {
        let dir = tempfile::tempdir().unwrap();
        let store = ScheduleStore::at(dir.path().join("scheduled.json"));
        let first = booking(TimeDelta::hours(50), TimeDelta::hours(2));
        let mut other = first.clone();
        other.account = "b@example.com".into();
        store.add(first.clone()).unwrap();
        store.add(first.clone()).unwrap();
        store.add(other).unwrap();

        let reopened = ScheduleStore::at(dir.path().join("scheduled.json"));
        assert_eq!(reopened.for_account("a@example.com").unwrap(), vec![first]);
        reopened.remove("a@example.com", 7).unwrap();
        assert!(reopened.for_account("a@example.com").unwrap().is_empty());
        assert_eq!(reopened.for_account("b@example.com").unwrap().len(), 1);
    }
}
