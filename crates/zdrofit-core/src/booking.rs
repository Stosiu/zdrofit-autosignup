use std::time::Duration;

use chrono::{DateTime, Utc};
use tokio::sync::mpsc::UnboundedSender;
use tokio::time::{Instant, sleep};

use crate::client::{ApiError, ZdrofitClient};

pub const RAPID_FIRE_PAUSE_MS: std::ops::RangeInclusive<u64> = 350..=850;
pub const RAPID_FIRE_TIMEOUT: Duration = Duration::from_secs(180);
pub const SESSION_REFRESH_LEAD: Duration = Duration::from_secs(60);
const REAUTH_COOLDOWN: Duration = Duration::from_secs(10);
const MAX_WAIT_STEP: Duration = Duration::from_secs(15);

#[derive(Debug, Clone, Copy)]
pub struct BookingPlan {
    pub class_id: i64,
    pub club_id: i64,
    pub opens_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum BookingEvent {
    Waiting,
    SessionRefreshed,
    SessionRefreshFailed(String),
    RapidFireStarted,
    Attempt { attempt: u32, error: String },
    NewError { attempt: u32, error: String },
}

#[derive(Debug, Clone, PartialEq)]
pub enum BookingOutcome {
    Booked {
        attempts: u32,
        elapsed: Duration,
    },
    AlreadyBooked,
    TimedOut {
        attempts: u32,
        errors: Vec<(String, u32)>,
    },
    Failed(String),
}

pub async fn run(
    client: ZdrofitClient,
    plan: BookingPlan,
    events: UnboundedSender<BookingEvent>,
) -> BookingOutcome {
    let started = Instant::now();
    match plan.opens_at.filter(|at| *at > Utc::now()) {
        None => book_now(&client, &plan, started).await,
        Some(opens_at) => {
            let _ = events.send(BookingEvent::Waiting);
            wait_until(opens_at - SESSION_REFRESH_LEAD).await;
            match client.refresh_session().await {
                Ok(_) => {
                    let _ = events.send(BookingEvent::SessionRefreshed);
                }
                Err(err) => {
                    let _ = events.send(BookingEvent::SessionRefreshFailed(err.to_string()));
                }
            }
            wait_until(opens_at).await;
            rapid_fire(&client, &plan, started, &events).await
        }
    }
}

async fn wait_until(target: DateTime<Utc>) {
    while let Ok(remaining) = (target - Utc::now()).to_std() {
        if remaining.is_zero() {
            break;
        }
        sleep(remaining.min(MAX_WAIT_STEP)).await;
    }
}

async fn book_now(client: &ZdrofitClient, plan: &BookingPlan, started: Instant) -> BookingOutcome {
    let mut result = client.book_class(plan.class_id, plan.club_id).await;
    if matches!(result, Err(ApiError::Unauthorized)) && client.refresh_session().await.is_ok() {
        result = client.book_class(plan.class_id, plan.club_id).await;
    }
    match result {
        Ok(_) => BookingOutcome::Booked {
            attempts: 1,
            elapsed: started.elapsed(),
        },
        Err(err) if err.is_already_booked() => BookingOutcome::AlreadyBooked,
        Err(err) => BookingOutcome::Failed(err.to_string()),
    }
}

async fn rapid_fire(
    client: &ZdrofitClient,
    plan: &BookingPlan,
    started: Instant,
    events: &UnboundedSender<BookingEvent>,
) -> BookingOutcome {
    let _ = events.send(BookingEvent::RapidFireStarted);
    let deadline = Instant::now() + RAPID_FIRE_TIMEOUT;
    let mut attempt = 0;
    let mut errors: Vec<(String, u32)> = Vec::new();
    let mut last_reauth: Option<Instant> = None;

    while Instant::now() < deadline {
        attempt += 1;
        match client.book_class(plan.class_id, plan.club_id).await {
            Ok(_) => {
                return BookingOutcome::Booked {
                    attempts: attempt,
                    elapsed: started.elapsed(),
                };
            }
            Err(err) if err.is_already_booked() => return BookingOutcome::AlreadyBooked,
            Err(err) => {
                if matches!(err, ApiError::Unauthorized)
                    && last_reauth.is_none_or(|t| t.elapsed() >= REAUTH_COOLDOWN)
                {
                    last_reauth = Some(Instant::now());
                    let _ = client.refresh_session().await;
                }
                let message = err.to_string();
                match errors.iter_mut().find(|(m, _)| *m == message) {
                    Some((_, count)) => *count += 1,
                    None => {
                        errors.push((message.clone(), 1));
                        let _ = events.send(BookingEvent::NewError {
                            attempt,
                            error: message.clone(),
                        });
                    }
                }
                if attempt <= 5 || attempt % 10 == 0 {
                    let _ = events.send(BookingEvent::Attempt {
                        attempt,
                        error: message,
                    });
                }
            }
        }
        sleep(Duration::from_millis(fastrand::u64(RAPID_FIRE_PAUSE_MS))).await;
    }

    BookingOutcome::TimedOut {
        attempts: attempt,
        errors,
    }
}
