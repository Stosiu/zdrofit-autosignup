use std::sync::{Arc, Mutex};

use chrono::{NaiveDate, Utc};
use reqwest::header::{self, HeaderMap, HeaderValue};
use reqwest::{RequestBuilder, Response, StatusCode};
use serde::Deserialize;
use serde_json::json;

use crate::types::{
    BookClassResponse, CancellationSummary, Club, LoginRequest, LoginResponse, MyActivity,
    MyCalendarResponse, WeeklyClassesResponse,
};

pub const BASE_URL: &str = "https://zdrofit.perfectgym.pl/ClientPortal2";

#[cfg(target_os = "macos")]
const PLATFORM: (&str, &str) = ("Macintosh; Intel Mac OS X 10_15_7", "macOS");
#[cfg(target_os = "windows")]
const PLATFORM: (&str, &str) = ("Windows NT 10.0; Win64; x64", "Windows");
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
const PLATFORM: (&str, &str) = ("X11; Linux x86_64", "Linux");

pub fn chrome_major(today: NaiveDate) -> i64 {
    let chrome_144 = NaiveDate::from_ymd_opt(2026, 1, 13).expect("valid date");
    144 + (today - chrome_144).num_days().max(0) / 28
}

fn user_agent(chrome: i64) -> String {
    format!(
        "Mozilla/5.0 ({}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{chrome}.0.0.0 Safari/537.36",
        PLATFORM.0
    )
}

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("network error: {0}")]
    Network(#[from] reqwest::Error),
    #[error("{0}")]
    LoginRejected(String),
    #[error("session expired")]
    Unauthorized,
    #[error("{message}")]
    Booking {
        status: u16,
        message: String,
        codes: Vec<String>,
    },
    #[error("HTTP {status} [{content_type}]: {snippet}")]
    UnexpectedResponse {
        status: u16,
        content_type: String,
        snippet: String,
    },
}

impl ApiError {
    pub fn is_already_booked(&self) -> bool {
        matches!(self, ApiError::Booking { codes, .. } if codes.iter().any(|c| c == "AlreadyBooked"))
    }
}

#[derive(Debug, Clone)]
pub struct Credentials {
    pub email: String,
    pub password: String,
}

#[derive(Default)]
struct AuthState {
    token: Option<String>,
    credentials: Option<Credentials>,
}

#[derive(Clone)]
pub struct ZdrofitClient {
    http: reqwest::Client,
    base_url: Arc<str>,
    auth: Arc<Mutex<AuthState>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct ErrorBody {
    #[serde(default)]
    message: Option<String>,
    #[serde(default)]
    errors: Option<Vec<crate::types::ApiErrorDetail>>,
}

impl ErrorBody {
    fn summary(&self) -> Option<String> {
        if let Some(message) = self.message.as_ref().filter(|m| !m.is_empty()) {
            return Some(message.clone());
        }
        let joined = self
            .errors
            .iter()
            .flatten()
            .map(|e| e.message.as_str())
            .filter(|m| !m.is_empty())
            .collect::<Vec<_>>()
            .join(", ");
        (!joined.is_empty()).then_some(joined)
    }
}

impl ZdrofitClient {
    pub fn new(base_url: &str) -> Self {
        let mut headers = HeaderMap::new();
        let fixed = [
            ("Accept", "application/json, text/plain, */*"),
            ("Accept-Language", "en-US,en;q=0.9"),
            ("CP-LANG", "en"),
            ("CP-MODE", "desktop"),
            ("X-Requested-With", "XMLHttpRequest"),
            ("Origin", "https://zdrofit.perfectgym.pl"),
            ("Referer", "https://zdrofit.perfectgym.pl/ClientPortal2/"),
            ("sec-ch-ua-mobile", "?0"),
            ("Sec-Fetch-Dest", "empty"),
            ("Sec-Fetch-Mode", "cors"),
            ("Sec-Fetch-Site", "same-origin"),
        ];
        for (name, value) in fixed {
            headers.insert(name, HeaderValue::from_static(value));
        }
        let chrome = chrome_major(Utc::now().date_naive());
        let dynamic = [
            (
                "sec-ch-ua",
                format!(
                    "\"Google Chrome\";v=\"{chrome}\", \"Chromium\";v=\"{chrome}\", \"Not_A Brand\";v=\"24\""
                ),
            ),
            ("sec-ch-ua-platform", format!("\"{}\"", PLATFORM.1)),
        ];
        for (name, value) in dynamic {
            headers.insert(
                name,
                HeaderValue::from_str(&value).expect("ASCII header value"),
            );
        }
        let http = reqwest::Client::builder()
            .user_agent(user_agent(chrome))
            .default_headers(headers)
            .timeout(std::time::Duration::from_secs(20))
            .build()
            .expect("static client configuration is valid");
        Self {
            http,
            base_url: base_url.trim_end_matches('/').into(),
            auth: Arc::default(),
        }
    }

    pub fn token(&self) -> Option<String> {
        self.auth.lock().unwrap().token.clone()
    }

    pub fn set_token(&self, token: String) {
        self.auth.lock().unwrap().token = Some(token);
    }

    pub fn set_credentials(&self, credentials: Credentials) {
        self.auth.lock().unwrap().credentials = Some(credentials);
    }

    pub fn has_credentials(&self) -> bool {
        self.auth.lock().unwrap().credentials.is_some()
    }

    fn authorized(&self, request: RequestBuilder) -> RequestBuilder {
        match self.token() {
            Some(token) => request
                .bearer_auth(&token)
                .header(header::COOKIE, format!("CpAuthToken={token}")),
            None => request,
        }
    }

    fn url(&self, path: &str) -> String {
        format!("{}/{}", self.base_url, path)
    }

    pub async fn login(&self, credentials: Credentials) -> Result<LoginResponse, ApiError> {
        let body = LoginRequest {
            remember_me: true,
            login: &credentials.email,
            password: &credentials.password,
        };
        let response = self
            .http
            .post(self.url("Auth/Login"))
            .json(&body)
            .send()
            .await?;
        if !response.status().is_success() {
            let status = response.status();
            let text = response.text().await.unwrap_or_default();
            let message = serde_json::from_str::<ErrorBody>(&text)
                .ok()
                .and_then(|b| b.summary())
                .unwrap_or_else(|| format!("Login failed: HTTP {status}"));
            return Err(ApiError::LoginRejected(message));
        }
        let token = response
            .headers()
            .get("jwt-token")
            .and_then(|v| v.to_str().ok())
            .map(str::to_owned);
        let parsed: LoginResponse = response.json().await?;
        let mut auth = self.auth.lock().unwrap();
        if token.is_some() {
            auth.token = token;
        }
        auth.credentials = Some(credentials);
        Ok(parsed)
    }

    pub async fn refresh_session(&self) -> Result<Option<LoginResponse>, ApiError> {
        let credentials = self.auth.lock().unwrap().credentials.clone();
        match credentials {
            Some(credentials) => self.login(credentials).await.map(Some),
            None => Ok(None),
        }
    }

    pub async fn clubs(&self) -> Result<Vec<Club>, ApiError> {
        let response = self
            .authorized(self.http.get(self.url("Clubs/GetAvailableClassesClubs")))
            .send()
            .await?;
        Self::json(response).await
    }

    pub async fn my_upcoming(&self) -> Result<Vec<MyActivity>, ApiError> {
        let request = self
            .http
            .get(self.url("MyCalendar/MyCalendar/GetCalendar?maxPage=1"));
        let response: MyCalendarResponse =
            Self::json(self.authorized(request).send().await?).await?;
        Ok(response.future_items.items)
    }

    pub async fn weekly_classes(
        &self,
        club_id: i64,
        days: u8,
    ) -> Result<WeeklyClassesResponse, ApiError> {
        let body = json!({
            "clubId": club_id,
            "categoryId": null,
            "timeTableId": null,
            "trainerId": null,
            "zoneId": null,
            "daysInWeek": days,
        });
        let request = self
            .http
            .post(self.url("Classes/ClassCalendar/WeeklyClasses"))
            .header("X-Hash", format!("#/Classes/{club_id}/Calendar"))
            .json(&body);
        Self::json(self.authorized(request).send().await?).await
    }

    pub async fn verify_session(&self) -> Result<Option<String>, ApiError> {
        if self.token().is_none() {
            return Err(ApiError::Unauthorized);
        }
        let request = self
            .http
            .post(self.url("Auth/Login/Identity"))
            .json(&json!({}));
        let response = self.authorized(request).send().await?;
        match response.status() {
            StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => Err(ApiError::Unauthorized),
            s if s.is_success() => {
                let text = response.text().await.unwrap_or_default();
                Ok(serde_json::from_str::<LoginResponse>(&text)
                    .ok()
                    .and_then(|r| r.display_name()))
            }
            s => Err(ApiError::UnexpectedResponse {
                status: s.as_u16(),
                content_type: content_type(&response),
                snippet: String::new(),
            }),
        }
    }

    pub async fn book_class(
        &self,
        class_id: i64,
        club_id: i64,
    ) -> Result<BookClassResponse, ApiError> {
        let body = json!({ "classId": class_id, "clubId": club_id.to_string() });
        let request = self
            .http
            .post(self.url("Classes/ClassCalendar/BookClass"))
            .header("X-Hash", format!("#/Classes/{club_id}/Calendar"))
            .json(&body);
        let response = self.authorized(request).send().await?;
        let status = response.status();
        if status == StatusCode::UNAUTHORIZED {
            return Err(ApiError::Unauthorized);
        }
        let content_type = content_type(&response);
        let retry_after = response
            .headers()
            .get(header::RETRY_AFTER)
            .and_then(|v| v.to_str().ok())
            .map(str::to_owned);
        let text = response.text().await?;
        let parsed: BookClassResponse = serde_json::from_str(&text).map_err(|_| {
            let mut snippet: String = text.chars().take(300).collect();
            if snippet.is_empty() {
                snippet = "(empty body)".into();
            }
            if let Some(retry_after) = retry_after {
                snippet = format!("Retry-After: {retry_after} {snippet}");
            }
            ApiError::UnexpectedResponse {
                status: status.as_u16(),
                content_type: content_type.clone(),
                snippet,
            }
        })?;
        action_result(status, parsed)
    }

    pub async fn cancellation_summary(
        &self,
        class_id: i64,
        user_id: i64,
    ) -> Result<CancellationSummary, ApiError> {
        let request = self
            .http
            .post(self.url("Classes/ClassCalendar/SummarizeBookingCancellation"))
            .header("X-Hash", "#/MyCalendar")
            .json(&json!({ "timeTableEventId": class_id, "userId": user_id }));
        Self::json(self.authorized(request).send().await?).await
    }

    pub async fn cancel_booking(&self, class_id: i64, user_id: i64) -> Result<(), ApiError> {
        let request = self
            .http
            .post(self.url("Classes/ClassCalendar/CancelBooking"))
            .header("X-Hash", "#/MyCalendar")
            .json(&json!({ "classId": class_id, "userId": user_id }));
        let response = self.authorized(request).send().await?;
        let status = response.status();
        if status == StatusCode::UNAUTHORIZED {
            return Err(ApiError::Unauthorized);
        }
        let content_type = content_type(&response);
        let text = response.text().await?;
        match serde_json::from_str::<BookClassResponse>(&text) {
            Ok(parsed) => action_result(status, parsed).map(|_| ()),
            Err(_) if status.is_success() => Ok(()),
            Err(_) => Err(ApiError::UnexpectedResponse {
                status: status.as_u16(),
                content_type,
                snippet: text.chars().take(300).collect(),
            }),
        }
    }

    async fn json<T: serde::de::DeserializeOwned>(response: Response) -> Result<T, ApiError> {
        let status = response.status();
        if status == StatusCode::UNAUTHORIZED {
            return Err(ApiError::Unauthorized);
        }
        if !status.is_success() {
            let content_type = content_type(&response);
            let snippet = response
                .text()
                .await
                .unwrap_or_default()
                .chars()
                .take(300)
                .collect();
            return Err(ApiError::UnexpectedResponse {
                status: status.as_u16(),
                content_type,
                snippet,
            });
        }
        Ok(response.json().await?)
    }
}

fn action_result(
    status: StatusCode,
    parsed: BookClassResponse,
) -> Result<BookClassResponse, ApiError> {
    let errors = parsed.errors.clone().unwrap_or_default();
    if status.is_success() && errors.is_empty() {
        return Ok(parsed);
    }
    let joined = errors
        .iter()
        .map(|e| e.message.clone())
        .collect::<Vec<_>>()
        .join(", ");
    let message = parsed
        .message
        .clone()
        .filter(|m| !m.is_empty())
        .or((!joined.is_empty()).then_some(joined))
        .unwrap_or_else(|| status.to_string());
    Err(ApiError::Booking {
        status: status.as_u16(),
        message,
        codes: errors.into_iter().map(|e| e.code).collect(),
    })
}

fn content_type(response: &Response) -> String {
    response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("(no content-type)")
        .to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chrome_version_follows_the_four_week_release_cycle() {
        let day = |y, m, d| NaiveDate::from_ymd_opt(y, m, d).unwrap();
        assert_eq!(chrome_major(day(2025, 12, 1)), 144);
        assert_eq!(chrome_major(day(2026, 2, 9)), 144);
        assert_eq!(chrome_major(day(2026, 2, 10)), 145);
        assert_eq!(chrome_major(day(2026, 12, 16)), 156);
    }
}
