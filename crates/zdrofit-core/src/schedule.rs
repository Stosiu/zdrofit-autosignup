use chrono::{DateTime, NaiveDate, NaiveDateTime, TimeDelta, TimeZone, Utc};
use chrono_tz::{Europe::Warsaw, Tz};

use crate::types::{ClassItem, WeeklyClassesResponse};

pub const BOOKING_WINDOW: TimeDelta = TimeDelta::hours(48);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Availability {
    Booked,
    Bookable,
    Waitlist,
    Full,
    OpensLater { opens_at: DateTime<Tz> },
    Unavailable,
}

impl Availability {
    pub fn can_book_now(self) -> bool {
        matches!(self, Availability::Bookable | Availability::Waitlist)
    }

    pub fn can_schedule(self) -> bool {
        matches!(
            self,
            Availability::Bookable | Availability::Waitlist | Availability::OpensLater { .. }
        )
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct ClassEntry {
    pub item: ClassItem,
    pub zone: Option<String>,
    pub starts_at: DateTime<Tz>,
}

impl ClassEntry {
    pub fn booking_opens_at(&self) -> DateTime<Tz> {
        self.starts_at - BOOKING_WINDOW
    }

    pub fn date(&self) -> NaiveDate {
        self.starts_at.date_naive()
    }

    pub fn duration(&self) -> Option<TimeDelta> {
        parse_duration(self.item.duration.as_deref()?)
    }

    pub fn ends_at(&self) -> Option<DateTime<Tz>> {
        Some(self.starts_at + self.duration()?)
    }

    pub fn is_booked_by_me(&self) -> bool {
        self.item.users.iter().flatten().any(|u| u.is_current_user)
    }

    pub fn availability(&self, now: DateTime<Utc>) -> Availability {
        if self.is_booked_by_me() {
            return Availability::Booked;
        }
        match self.item.status.as_str() {
            "Bookable" => Availability::Bookable,
            "Awaitable" => Availability::Waitlist,
            "FullBooked" => Availability::Full,
            "Unavailable" if self.item.status_reason.as_deref() == Some("Too soon to book") => {
                let opens_at = self.booking_opens_at();
                if opens_at.with_timezone(&Utc) > now {
                    Availability::OpensLater { opens_at }
                } else {
                    Availability::Bookable
                }
            }
            _ => Availability::Unavailable,
        }
    }
}

pub fn parse_start_time(raw: &str) -> Option<DateTime<Tz>> {
    let naive = NaiveDateTime::parse_from_str(raw, "%Y-%m-%dT%H:%M:%S").ok()?;
    Warsaw.from_local_datetime(&naive).earliest()
}

pub fn parse_duration(raw: &str) -> Option<TimeDelta> {
    let mut rest = raw.strip_prefix("PT")?;
    let mut total = TimeDelta::zero();
    while !rest.is_empty() {
        let unit_at = rest.find(|c: char| c.is_ascii_alphabetic())?;
        let amount: i64 = rest[..unit_at].parse().ok()?;
        total += match &rest[unit_at..unit_at + 1] {
            "H" => TimeDelta::hours(amount),
            "M" => TimeDelta::minutes(amount),
            "S" => TimeDelta::seconds(amount),
            _ => return None,
        };
        rest = &rest[unit_at + 1..];
    }
    (total > TimeDelta::zero()).then_some(total)
}

pub fn upcoming_classes(response: WeeklyClassesResponse, now: DateTime<Utc>) -> Vec<ClassEntry> {
    let mut entries: Vec<ClassEntry> = response
        .calendar_data
        .into_iter()
        .flat_map(|zone| {
            let name = zone.zone_name;
            zone.classes_per_hour
                .into_iter()
                .flat_map(|hour| hour.classes_per_day)
                .flatten()
                .map(move |item| (name.clone(), item))
        })
        .filter_map(|(zone, item)| {
            let starts_at = parse_start_time(&item.start_time)?;
            Some(ClassEntry {
                item,
                zone,
                starts_at,
            })
        })
        .filter(|entry| entry.starts_at.with_timezone(&Utc) > now)
        .collect();
    entries.sort_by_key(|e| e.starts_at);
    entries
}

pub fn format_countdown(remaining: TimeDelta) -> String {
    let total = (remaining.num_milliseconds().max(0) + 999) / 1000;
    let (d, h, m, s) = (
        total / 86_400,
        total % 86_400 / 3600,
        total % 3600 / 60,
        total % 60,
    );
    match (d, h, m) {
        (0, 0, 0) => format!("{s}s"),
        (0, 0, _) => format!("{m}m {s:02}s"),
        (0, _, _) => format!("{h}h {m:02}m {s:02}s"),
        _ => format!("{d}d {h}h {m:02}m"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::BookingIndicator;

    fn item(id: i64, status: &str, reason: Option<&str>, start: &str) -> ClassItem {
        ClassItem {
            id,
            status: status.into(),
            status_reason: reason.map(Into::into),
            name: format!("Class {id}"),
            start_time: start.into(),
            booking_indicator: BookingIndicator {
                limit: 20,
                available: 5,
            },
            trainer: None,
            duration: Some("PT55M".into()),
            users: None,
        }
    }

    fn utc(raw: &str) -> DateTime<Utc> {
        DateTime::parse_from_rfc3339(raw)
            .unwrap()
            .with_timezone(&Utc)
    }

    #[test]
    fn start_times_are_warsaw_local_across_dst() {
        assert_eq!(
            parse_start_time("2026-12-16T08:30:00")
                .unwrap()
                .with_timezone(&Utc),
            utc("2026-12-16T07:30:00Z")
        );
        assert_eq!(
            parse_start_time("2026-07-01T08:30:00")
                .unwrap()
                .with_timezone(&Utc),
            utc("2026-07-01T06:30:00Z")
        );
    }

    #[test]
    fn too_soon_opens_48h_before_start() {
        let entry = ClassEntry {
            zone: None,
            item: item(
                1,
                "Unavailable",
                Some("Too soon to book"),
                "2026-12-20T18:00:00",
            ),
            starts_at: parse_start_time("2026-12-20T18:00:00").unwrap(),
        };
        let before = utc("2026-12-18T16:59:59Z");
        let after = utc("2026-12-18T17:00:01Z");
        assert!(matches!(
            entry.availability(before),
            Availability::OpensLater { .. }
        ));
        assert_eq!(entry.availability(after), Availability::Bookable);
    }

    #[test]
    fn ended_classes_are_not_bookable() {
        let entry = ClassEntry {
            zone: None,
            item: item(
                1,
                "Unavailable",
                Some("Class already ended"),
                "2026-12-16T08:30:00",
            ),
            starts_at: parse_start_time("2026-12-16T08:30:00").unwrap(),
        };
        assert_eq!(
            entry.availability(utc("2026-12-16T12:00:00Z")),
            Availability::Unavailable
        );
    }

    #[test]
    fn upcoming_flattens_sorts_and_drops_past() {
        let json = serde_json::json!({
            "CalendarData": [{
                "ZoneName": "A",
                "ClassesPerHour": [
                    {"Hour": "x", "ClassesPerDay": [[], [
                        {"Id": 3, "Status": "Bookable", "StatusReason": null, "Name": "c", "StartTime": "2026-12-17T19:00:00", "BookingIndicator": {"Indicator": 0, "Limit": 1, "Available": 1}}
                    ]]},
                    {"Hour": "y", "ClassesPerDay": [[
                        {"Id": 1, "Status": "Unavailable", "StatusReason": "Class already ended", "Name": "a", "StartTime": "2026-12-16T08:00:00", "BookingIndicator": {"Indicator": 0, "Limit": 1, "Available": 1}},
                        {"Id": 2, "Status": "Bookable", "StatusReason": null, "Name": "b", "StartTime": "2026-12-17T07:00:00", "BookingIndicator": {"Indicator": 0, "Limit": 1, "Available": 1}}
                    ]]}
                ]
            }]
        });
        let response: WeeklyClassesResponse = serde_json::from_value(json).unwrap();
        let ids: Vec<i64> = upcoming_classes(response, utc("2026-12-16T12:00:00Z"))
            .iter()
            .map(|e| e.item.id)
            .collect();
        assert_eq!(ids, vec![2, 3]);
    }

    #[test]
    fn countdown_format() {
        assert_eq!(format_countdown(TimeDelta::milliseconds(4_200)), "5s");
        assert_eq!(format_countdown(TimeDelta::seconds(65)), "1m 05s");
        assert_eq!(
            format_countdown(TimeDelta::seconds(3 * 3600 + 61)),
            "3h 01m 01s"
        );
        assert_eq!(
            format_countdown(TimeDelta::seconds(2 * 86_400 + 3600)),
            "2d 1h 00m"
        );
    }

    #[test]
    fn durations_including_negative_parts() {
        assert_eq!(parse_duration("PT55M"), Some(TimeDelta::minutes(55)));
        assert_eq!(parse_duration("PT1H-5M"), Some(TimeDelta::minutes(55)));
        assert_eq!(parse_duration("PT1H30M"), Some(TimeDelta::minutes(90)));
        assert_eq!(parse_duration("garbage"), None);
    }

    #[test]
    fn own_booking_wins_over_status() {
        let mut booked = item(
            1,
            "Unavailable",
            Some("Too soon to book"),
            "2026-12-20T18:00:00",
        );
        booked.users = Some(vec![crate::types::ClassUser {
            is_current_user: true,
        }]);
        let entry = ClassEntry {
            zone: Some("SALA".into()),
            starts_at: parse_start_time(&booked.start_time).unwrap(),
            item: booked,
        };
        assert_eq!(
            entry.availability(utc("2026-12-16T12:00:00Z")),
            Availability::Booked
        );
        assert_eq!(
            entry.ends_at().unwrap().format("%H:%M").to_string(),
            "18:55"
        );
    }

    #[test]
    fn my_calendar_future_items_parse() {
        let json = serde_json::json!({
            "FutureItems": {"Page": 1, "HasMore": false, "Items": [{
                "Id": 1229499, "Type": "GroupClass", "Name": "Intro Reformer",
                "StartTime": "2026-03-05T16:00:00", "EndTime": "2026-03-05T16:55:00",
                "Club": "Zdrofit Warszawa Połczyńska 4 (Fort Wola)", "Zone": "STREFA PILATES REFORMER",
                "IsStandBy": true, "StandByQueueNumber": 3, "TrainerDisplayName": "Weronika Andrzejak",
                "Users": [{"Id": 1, "IsCurrentUser": true}]
            }]},
            "PastItems": {"Page": 1, "HasMore": false, "Items": []}
        });
        let parsed: crate::types::MyCalendarResponse = serde_json::from_value(json).unwrap();
        let item = &parsed.future_items.items[0];
        assert_eq!(item.zone.as_deref(), Some("STREFA PILATES REFORMER"));
        assert_eq!(item.stand_by_queue_number, Some(3));
        assert!(item.is_stand_by);
    }
}
