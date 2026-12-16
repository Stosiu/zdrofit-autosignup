use std::path::PathBuf;
use std::time::Duration;

use chrono::{TimeDelta, Utc};
use chrono_tz::Europe::Warsaw;
use iced_test::core::Settings;
use iced_test::simulator::Simulator;
use serde_json::json;
use zdrofit_core::accounts::Account;
use zdrofit_core::booking::BookingOutcome;
use zdrofit_core::schedule;
use zdrofit_core::types::{Club, MyActivity, WeeklyClassesResponse};
use zdrofit_core::updater::{Relaunch, Update};

use crate::{
    App, CancelCheck, CancelFlow, CancelPhase, Cancelled, Job, JobPhase, LogLine, LoginForm, Page,
    Screen, Toast, Tone, UpdateState, theme, view,
};

const SIZE: (f32, f32) = (1180.0, 760.0);

fn out_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../target/screens")
}

fn render(app: &App, name: &str) {
    let settings = Settings {
        fonts: vec![
            theme::FONT_REGULAR.into(),
            theme::FONT_SEMIBOLD.into(),
            theme::FONT_BOLD.into(),
        ],
        default_font: theme::INTER,
        ..Settings::default()
    };
    let mut ui = Simulator::with_size(settings, SIZE, view::root(app));
    let snapshot = ui.snapshot(&theme::theme()).expect("snapshot");
    let dir = out_dir();
    let staging = dir.join("staging");
    let _ = std::fs::remove_dir_all(&staging);
    snapshot
        .matches_image(staging.join(format!("{name}.png")))
        .expect("write png");
    let written = std::fs::read_dir(&staging)
        .unwrap()
        .next()
        .unwrap()
        .unwrap()
        .path();
    std::fs::rename(written, dir.join(format!("{name}.png"))).unwrap();
    let _ = std::fs::remove_dir_all(&staging);
}

fn at(hours: i64, minutes: i64) -> String {
    (Utc::now().with_timezone(&Warsaw) + TimeDelta::hours(hours) + TimeDelta::minutes(minutes))
        .format("%Y-%m-%dT%H:%M:00")
        .to_string()
}

fn class(
    id: i64,
    name: &str,
    status: &str,
    reason: Option<&str>,
    start: String,
    available: i64,
    trainer: &str,
) -> serde_json::Value {
    json!({
        "Id": id, "Status": status, "StatusReason": reason, "Name": name, "StartTime": start,
        "Trainer": trainer, "Duration": "PT55M", "Users": [],
        "BookingIndicator": {"Limit": 20, "Available": available}
    })
}

fn clubs() -> Vec<Club> {
    serde_json::from_value(json!([
        {"Id": 1, "Name": "Wola", "FullName": "Zdrofit Wola Jana Kazimierza", "Address": "Jana Kazimierza 64", "City": {"Name": "Warszawa"}},
        {"Id": 2, "Name": "Mokotów", "FullName": "Zdrofit Mokotów Galeria", "Address": "Wołoska 12", "City": {"Name": "Warszawa"}},
        {"Id": 3, "Name": "Kraków", "FullName": "Zdrofit Kraków Bonarka", "Address": "Kamieńskiego 11", "City": {"Name": "Kraków"}},
        {"Id": 4, "Name": "Gdańsk", "FullName": "Zdrofit Gdańsk Alchemia", "Address": "Grunwaldzka 411", "City": {"Name": "Gdańsk"}},
        {"Id": 5, "Name": "Kabaty", "FullName": "Zdrofit Ursynów Kabaty", "Address": "Puławska 427", "City": {"Name": "Warszawa"}},
        {"Id": 6, "Name": "Łódź", "FullName": "Zdrofit Łódź Manufaktura", "Address": "Karskiego 5", "City": {"Name": "Łódź"}}
    ]))
    .unwrap()
}

fn signed_in() -> App {
    let mut app = App::boot().0;
    app.client.set_token("x.eyJleHAiOjQxMDI0NDQ4MDB9.y".into());
    app.current = Some(Account {
        email: "anna@example.com".into(),
        name: "Anna Kowalska".into(),
        favorite_club_ids: vec![1],
        session_expires_at: None,
    });
    app.screen = Screen::Main;
    app.clubs = clubs();
    app.club = app.clubs.first().cloned();
    let weekly: WeeklyClassesResponse = serde_json::from_value(json!({"CalendarData": [
        {"ZoneName": "SALA FITNESS", "ClassesPerHour": [{"ClassesPerDay": [[
            class(10, "Body Pump", "Bookable", None, at(2, 0), 14, "Marek Wiśniewski"),
            class(11, "Zumba", "Awaitable", None, at(3, 0), 0, "Kasia Lis"),
            class(12, "Cross Training", "FullBooked", None, at(4, 0), 0, "Piotr Zając"),
            class(13, "Pilates", "Bookable", None, at(5, 0), 3, "Ola Nowak"),
            class(14, "Stretching", "Unavailable", Some("Too soon to book"), at(49, 30), 18, "Kasia Lis"),
            class(15, "Spinning", "Unavailable", Some("Too soon to book"), at(50, 0), 12, "Tomek Bąk")
        ]]}]}
    ]}))
    .unwrap();
    app.classes = schedule::upcoming_classes(weekly, Utc::now());
    app.day = app.classes.first().map(|c| c.date());
    app.upcoming = serde_json::from_value::<Vec<MyActivity>>(json!([
        {"Id": 13, "Name": "Pilates", "StartTime": at(5, 0), "EndTime": at(5, 55), "Club": "Zdrofit Wola Jana Kazimierza", "Zone": "SALA JOGI", "TrainerDisplayName": "Ola Nowak", "IsStandBy": false, "CanCancel": true, "Users": [{"Id": 3}]},
        {"Id": 99, "Name": "Yoga", "StartTime": at(26, 0), "EndTime": at(27, 0), "Club": "Zdrofit Wola Jana Kazimierza", "Zone": "SALA JOGI", "TrainerDisplayName": "Ola Nowak", "IsStandBy": true, "StandByQueueNumber": 2, "CanCancel": false, "Users": [{"Id": 3}]}
    ]))
    .unwrap();
    let job = |id: u64, class_id: i64| {
        let class = app
            .classes
            .iter()
            .find(|c| c.item.id == class_id)
            .cloned()
            .unwrap();
        Job {
            id,
            account: "Anna Kowalska".into(),
            email: "anna@example.com".into(),
            club: app.clubs[0].clone(),
            opens_at: Some(class.booking_opens_at().with_timezone(&Utc)),
            class,
            phase: JobPhase::Waiting,
            attempts: 0,
            log: vec![LogLine {
                at: Utc::now(),
                text: "Scheduled. Waiting for registration to open.".into(),
                tone: Tone::Info,
            }],
            outcome: None,
            handle: None,
        }
    };
    app.jobs = vec![job(1, 14), job(2, 15)];
    app
}

#[test]
#[ignore = "writes PNGs of every screen to target/screens; run with `make screens`"]
fn render_screens() {
    let mut app = App::boot().0;
    app.screen = Screen::Login(LoginForm {
        remember: true,
        ..LoginForm::default()
    });
    render(&app, "01-login");

    app.accounts = vec![
        Account {
            email: "anna@example.com".into(),
            name: "Anna Kowalska".into(),
            favorite_club_ids: vec![1],
            session_expires_at: Some(Utc::now() + TimeDelta::days(20)),
        },
        Account {
            email: "jan@example.com".into(),
            name: "Jan Nowak".into(),
            favorite_club_ids: vec![],
            session_expires_at: None,
        },
    ];
    app.screen = Screen::Accounts;
    render(&app, "02-accounts");

    app.update = UpdateState::Ready(
        Update {
            version: "v2.1.0".into(),
            url: String::new(),
            sha256: None,
        },
        Relaunch::Binary(PathBuf::new()),
    );
    render(&app, "02b-accounts-update-ready");
    app.update = UpdateState::Idle;

    app.about_open = true;
    render(&app, "03-about-signed-out");

    let mut app = signed_in();
    app.page = Page::Schedule;
    render(&app, "04-schedule-today");

    app.day = app.classes.iter().map(|c| c.date()).max();
    app.toast = Some(Toast {
        text: "Spinning scheduled. Booking starts on Friday at 18:00.".into(),
        tone: Tone::Info,
        at: Utc::now(),
        sticky: true,
    });
    render(&app, "05-schedule-scheduled");
    app.toast = None;

    app.page = Page::Clubs;
    render(&app, "06-clubs");
    app.club_query = "mokotow".into();
    render(&app, "06b-clubs-search");
    app.club_query = "ka".into();
    app.club_city = Some("Warszawa".into());
    render(&app, "06c-clubs-city");
    app.club_query.clear();
    app.club_city = None;

    app.page = Page::Bookings;
    render(&app, "07-bookings");

    app.cancel = Some(CancelFlow {
        activity: app.upcoming[0].clone(),
        phase: CancelPhase::Confirm(vec![
            "Late cancellation".into(),
            "Cancelling less than 2 hours before the class counts as a no-show.".into(),
        ]),
    });
    render(&app, "07b-cancel-warning");
    app.cancel = Some(CancelFlow {
        activity: app.upcoming[0].clone(),
        phase: CancelPhase::Confirm(Vec::new()),
    });
    render(&app, "07c-cancel-confirm");
    app.cancel = None;

    let mut yoga = app.upcoming[1].clone();
    yoga.id = 98;
    yoga.name = "Zumba".into();
    yoga.is_stand_by = false;
    app.cancelled = vec![
        Cancelled {
            activity: yoga,
            at: Utc::now() - TimeDelta::minutes(12),
            check: CancelCheck::StillListed,
        },
        Cancelled {
            activity: app.upcoming.remove(0),
            at: Utc::now(),
            check: CancelCheck::Confirmed(Utc::now()),
        },
    ];
    render(&app, "07d-cancelled");

    app.page = Page::Job(1);
    render(&app, "08-job-waiting");

    let job = &mut app.jobs[0];
    job.phase = JobPhase::RapidFire;
    job.attempts = 3;
    job.log.extend([
        LogLine {
            at: Utc::now(),
            text: "Session renewed.".into(),
            tone: Tone::Info,
        },
        LogLine {
            at: Utc::now(),
            text: "Registration open. Attempt 3: no free spot yet.".into(),
            tone: Tone::Warning,
        },
    ]);
    render(&app, "08b-job-booking");

    let job = &mut app.jobs[0];
    job.phase = JobPhase::Done;
    job.attempts = 4;
    job.outcome = Some(BookingOutcome::Booked {
        attempts: 4,
        elapsed: Duration::from_millis(1800),
    });
    job.log.push(LogLine {
        at: Utc::now(),
        text: "Booked on attempt 4.".into(),
        tone: Tone::Success,
    });
    render(&app, "09-job-booked");

    app.page = Page::About;
    app.update = UpdateState::Ready(
        Update {
            version: "v2.1.0".into(),
            url: String::new(),
            sha256: None,
        },
        Relaunch::Binary(PathBuf::new()),
    );
    render(&app, "10-about-update-ready");
}
