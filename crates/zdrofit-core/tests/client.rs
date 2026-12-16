use std::time::Duration;

use serde_json::json;
use tokio::sync::mpsc;
use wiremock::matchers::{body_json, header, method, path};
use wiremock::{Mock, MockServer, Request, Respond, ResponseTemplate};
use zdrofit_core::booking::{self, BookingEvent, BookingOutcome, BookingPlan};
use zdrofit_core::client::{ApiError, Credentials, ZdrofitClient};

fn credentials() -> Credentials {
    Credentials {
        email: "a@b.pl".into(),
        password: "secret".into(),
    }
}

fn login_ok(token: &str) -> ResponseTemplate {
    ResponseTemplate::new(200)
        .insert_header("jwt-token", token)
        .set_body_json(json!({"User": {"Member": {"FirstName": "Jan", "LastName": "Kowalski"}, "Roles": []}, "State": "Logged"}))
}

async fn server_with_login(token: &str) -> MockServer {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/Auth/Login"))
        .and(body_json(
            json!({"RememberMe": true, "Login": "a@b.pl", "Password": "secret"}),
        ))
        .respond_with(login_ok(token))
        .mount(&server)
        .await;
    server
}

#[tokio::test]
async fn login_stores_token_and_sends_it_as_bearer_and_cookie() {
    let server = server_with_login("tok-1").await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/WeeklyClasses"))
        .and(header("Authorization", "Bearer tok-1"))
        .and(header("Cookie", "CpAuthToken=tok-1"))
        .and(header("X-Hash", "#/Classes/42/Calendar"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({"CalendarData": []})))
        .expect(1)
        .mount(&server)
        .await;

    let client = ZdrofitClient::new(&server.uri());
    let login = client.login(credentials()).await.unwrap();
    assert_eq!(login.display_name().as_deref(), Some("Jan Kowalski"));
    assert_eq!(client.token().as_deref(), Some("tok-1"));
    client.weekly_classes(42, 6).await.unwrap();
}

#[tokio::test]
async fn rejected_login_surfaces_api_message() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/Auth/Login"))
        .respond_with(ResponseTemplate::new(499).set_body_json(json!({
            "Errors": [{"Message": "Login or password is incorrect.", "Property": null, "Code": "", "NestedBusinessErrors": [], "Data": null}]
        })))
        .mount(&server)
        .await;

    let err = ZdrofitClient::new(&server.uri())
        .login(credentials())
        .await
        .unwrap_err();
    assert_eq!(err.to_string(), "Login or password is incorrect.");
    assert!(!ZdrofitClient::new(&server.uri()).has_credentials());
}

#[tokio::test]
async fn verify_session_maps_401_to_unauthorized() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/Auth/Login/Identity"))
        .respond_with(ResponseTemplate::new(401))
        .mount(&server)
        .await;
    let client = ZdrofitClient::new(&server.uri());
    client.set_token("stale".into());
    assert!(matches!(
        client.verify_session().await,
        Err(ApiError::Unauthorized)
    ));
}

#[tokio::test]
async fn booking_errors_carry_codes_and_non_json_bodies_are_described() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/BookClass"))
        .and(body_json(json!({"classId": 7, "clubId": "42"})))
        .respond_with(ResponseTemplate::new(400).set_body_json(json!({
            "Errors": [{"Message": "Already booked", "Code": "AlreadyBooked"}]
        })))
        .up_to_n_times(1)
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/BookClass"))
        .respond_with(
            ResponseTemplate::new(429)
                .insert_header("Retry-After", "5")
                .set_body_string("<html>slow down</html>"),
        )
        .mount(&server)
        .await;

    let client = ZdrofitClient::new(&server.uri());
    assert!(
        client
            .book_class(7, 42)
            .await
            .unwrap_err()
            .is_already_booked()
    );
    let err = client.book_class(7, 42).await.unwrap_err();
    assert!(
        matches!(&err, ApiError::UnexpectedResponse { status: 429, snippet, .. } if snippet.contains("Retry-After: 5"))
    );
}

struct FailThenBook {
    failures: usize,
    calls: std::sync::atomic::AtomicUsize,
}

impl Respond for FailThenBook {
    fn respond(&self, _: &Request) -> ResponseTemplate {
        let n = self.calls.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        if n < self.failures {
            ResponseTemplate::new(400).set_body_json(
                json!({"Errors": [{"Message": "Too soon to book", "Code": "TooSoon"}]}),
            )
        } else {
            ResponseTemplate::new(200).set_body_json(json!({"Status": "Booked"}))
        }
    }
}

#[tokio::test]
async fn scheduled_booking_refreshes_session_then_retries_until_booked() {
    let server = server_with_login("fresh").await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/BookClass"))
        .and(header("Authorization", "Bearer fresh"))
        .respond_with(FailThenBook {
            failures: 2,
            calls: Default::default(),
        })
        .expect(3)
        .mount(&server)
        .await;

    let client = ZdrofitClient::new(&server.uri());
    client.set_token("stale".into());
    client.set_credentials(credentials());
    let (tx, mut rx) = mpsc::unbounded_channel();
    let plan = BookingPlan {
        class_id: 7,
        club_id: 42,
        opens_at: Some(chrono::Utc::now() + Duration::from_millis(150)),
    };

    let outcome = booking::run(client, plan, tx).await;

    assert!(matches!(
        outcome,
        BookingOutcome::Booked { attempts: 3, .. }
    ));
    let mut events = Vec::new();
    while let Ok(event) = rx.try_recv() {
        events.push(event);
    }
    assert_eq!(events[0], BookingEvent::Waiting);
    assert_eq!(events[1], BookingEvent::SessionRefreshed);
    assert_eq!(events[2], BookingEvent::RapidFireStarted);
    assert_eq!(
        events
            .iter()
            .filter(|e| matches!(e, BookingEvent::NewError { .. }))
            .count(),
        1
    );
}

#[tokio::test]
async fn immediate_booking_relogs_once_on_401() {
    let server = server_with_login("fresh").await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/BookClass"))
        .and(header("Authorization", "Bearer stale"))
        .respond_with(ResponseTemplate::new(401))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/BookClass"))
        .and(header("Authorization", "Bearer fresh"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({"Status": "Booked"})))
        .expect(1)
        .mount(&server)
        .await;

    let client = ZdrofitClient::new(&server.uri());
    client.set_token("stale".into());
    client.set_credentials(credentials());
    let (tx, _rx) = mpsc::unbounded_channel();
    let outcome = booking::run(
        client,
        BookingPlan {
            class_id: 7,
            club_id: 42,
            opens_at: None,
        },
        tx,
    )
    .await;
    assert!(matches!(
        outcome,
        BookingOutcome::Booked { attempts: 1, .. }
    ));
}

#[tokio::test]
async fn cancellation_reads_warnings_then_cancels_and_surfaces_refusals() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/SummarizeBookingCancellation"))
        .and(body_json(json!({"timeTableEventId": 7, "userId": 3})))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "HasWarnings": true,
            "Warnings": [{"Text": "Late cancellation", "Description": "A fee applies.", "AdditionalDescription": null}]
        })))
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/CancelBooking"))
        .and(body_json(json!({"classId": 7, "userId": 3})))
        .respond_with(ResponseTemplate::new(200))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/Classes/ClassCalendar/CancelBooking"))
        .and(body_json(json!({"classId": 8, "userId": 3})))
        .respond_with(ResponseTemplate::new(400).set_body_json(json!({
            "Errors": [{"Message": "Cancellation is no longer possible", "Code": "CannotCancel"}]
        })))
        .mount(&server)
        .await;

    let client = ZdrofitClient::new(&server.uri());
    let summary = client.cancellation_summary(7, 3).await.unwrap();
    assert!(summary.has_warnings);
    assert_eq!(summary.lines(), vec!["Late cancellation", "A fee applies."]);
    client.cancel_booking(7, 3).await.unwrap();
    let refused = client.cancel_booking(8, 3).await.unwrap_err();
    assert_eq!(refused.to_string(), "Cancellation is no longer possible");
}
