use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use chrono::{DateTime, TimeDelta, Utc};

pub const REFRESH_THRESHOLD: TimeDelta = TimeDelta::hours(24);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SessionState {
    Active { expires_at: DateTime<Utc> },
    ExpiringSoon { expires_at: DateTime<Utc> },
    Expired,
    Missing,
}

impl SessionState {
    pub fn is_usable(self) -> bool {
        matches!(self, SessionState::Active { .. })
    }
}

pub fn token_expiry(token: &str) -> Option<DateTime<Utc>> {
    let payload = token.split('.').nth(1)?;
    let bytes = URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?;
    let claims: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    DateTime::from_timestamp(claims.get("exp")?.as_i64()?, 0)
}

pub fn session_state(token: Option<&str>, now: DateTime<Utc>) -> SessionState {
    let Some(token) = token.filter(|t| !t.is_empty()) else {
        return SessionState::Missing;
    };
    match token_expiry(token) {
        None => SessionState::Expired,
        expiry => state_from_expiry(expiry, now),
    }
}

pub fn state_from_expiry(expires_at: Option<DateTime<Utc>>, now: DateTime<Utc>) -> SessionState {
    match expires_at {
        None => SessionState::Missing,
        Some(expires_at) if expires_at <= now => SessionState::Expired,
        Some(expires_at) if expires_at - now <= REFRESH_THRESHOLD => {
            SessionState::ExpiringSoon { expires_at }
        }
        Some(expires_at) => SessionState::Active { expires_at },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn jwt(exp: i64) -> String {
        let payload = URL_SAFE_NO_PAD.encode(format!(r#"{{"exp":{exp}}}"#));
        format!("eyJhbGciOiJIUzI1NiJ9.{payload}.sig")
    }

    #[test]
    fn classifies_by_expiry() {
        let now = DateTime::from_timestamp(1_000_000, 0).unwrap();
        let day = 24 * 3600;
        assert!(matches!(
            session_state(Some(&jwt(1_000_000 + 2 * day)), now),
            SessionState::Active { .. }
        ));
        assert!(matches!(
            session_state(Some(&jwt(1_000_000 + 3600)), now),
            SessionState::ExpiringSoon { .. }
        ));
        assert_eq!(
            session_state(Some(&jwt(999_000)), now),
            SessionState::Expired
        );
        assert_eq!(session_state(Some("garbage"), now), SessionState::Expired);
        assert_eq!(session_state(Some(""), now), SessionState::Missing);
        assert_eq!(session_state(None, now), SessionState::Missing);
    }
}
