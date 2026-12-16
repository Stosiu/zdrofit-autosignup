use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "PascalCase")]
pub struct LoginRequest<'a> {
    pub remember_me: bool,
    pub login: &'a str,
    pub password: &'a str,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct LoginResponse {
    pub user: Option<LoginUser>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct LoginUser {
    pub member: Option<Member>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct Member {
    #[serde(default)]
    pub first_name: String,
    #[serde(default)]
    pub last_name: String,
}

impl LoginResponse {
    pub fn display_name(&self) -> Option<String> {
        let member = self.user.as_ref()?.member.as_ref()?;
        let name = format!("{} {}", member.first_name, member.last_name)
            .trim()
            .to_string();
        (!name.is_empty()).then_some(name)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct Club {
    pub id: i64,
    pub name: String,
    pub full_name: String,
    #[serde(default)]
    pub address: Option<String>,
    #[serde(default)]
    pub city: Option<City>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct City {
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct BookingIndicator {
    pub limit: i64,
    pub available: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct ClassItem {
    pub id: i64,
    pub status: String,
    pub status_reason: Option<String>,
    pub name: String,
    pub start_time: String,
    pub booking_indicator: BookingIndicator,
    #[serde(default)]
    pub trainer: Option<String>,
    #[serde(default)]
    pub duration: Option<String>,
    #[serde(default)]
    pub users: Option<Vec<ClassUser>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct ClassUser {
    #[serde(default)]
    pub is_current_user: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ClassesPerHour {
    pub classes_per_day: Vec<Vec<ClassItem>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct CalendarZone {
    #[serde(default)]
    pub zone_name: Option<String>,
    pub classes_per_hour: Vec<ClassesPerHour>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct WeeklyClassesResponse {
    pub calendar_data: Vec<CalendarZone>,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct ApiErrorDetail {
    #[serde(default)]
    pub message: String,
    #[serde(default)]
    pub code: String,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct BookClassResponse {
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub message: Option<String>,
    #[serde(default)]
    pub errors: Option<Vec<ApiErrorDetail>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct MyCalendarResponse {
    pub future_items: MyCalendarPage,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct MyCalendarPage {
    #[serde(default)]
    pub items: Vec<MyActivity>,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct MyActivity {
    pub id: i64,
    #[serde(default, rename = "Type")]
    pub kind: Option<String>,
    pub name: String,
    pub start_time: String,
    #[serde(default)]
    pub end_time: Option<String>,
    #[serde(default)]
    pub club: Option<String>,
    #[serde(default)]
    pub zone: Option<String>,
    #[serde(default)]
    pub trainer_display_name: Option<String>,
    #[serde(default)]
    pub is_stand_by: bool,
    #[serde(default)]
    pub stand_by_queue_number: Option<i64>,
    #[serde(default)]
    pub can_cancel: Option<bool>,
    #[serde(default)]
    pub users: Option<Vec<ActivityUser>>,
}

impl MyActivity {
    pub fn user_id(&self) -> Option<i64> {
        self.users.as_ref()?.first().map(|u| u.id)
    }

    pub fn cancellable(&self) -> bool {
        self.can_cancel != Some(false) && self.user_id().is_some()
    }
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct ActivityUser {
    pub id: i64,
}

#[derive(Debug, Clone, Default, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct CancellationSummary {
    #[serde(default)]
    pub has_warnings: bool,
    #[serde(default)]
    pub warnings: Option<Vec<CancellationWarning>>,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(rename_all = "PascalCase")]
pub struct CancellationWarning {
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub additional_description: Option<String>,
}

impl CancellationSummary {
    pub fn lines(&self) -> Vec<String> {
        self.warnings
            .iter()
            .flatten()
            .flat_map(|w| [&w.text, &w.description, &w.additional_description])
            .flatten()
            .map(|t| t.trim().to_string())
            .filter(|t| !t.is_empty())
            .collect()
    }
}
