use std::collections::HashMap;
use std::time::Duration;

use serde::Deserialize;

pub const MANIFEST_URL: &str = "https://cdn.stosiu.dev/zdrofit-autosignup/latest.json";
pub const DOWNLOAD_PAGE: &str = "https://zdrofit.stosiu.dev";

#[derive(Debug, Deserialize)]
struct Manifest {
    version: String,
    #[serde(default)]
    downloads: HashMap<String, String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Update {
    pub version: String,
    pub url: String,
}

pub fn platform_key() -> &'static str {
    match std::env::consts::OS {
        "macos" => "darwin",
        "windows" => "win32",
        other => other,
    }
}

pub fn is_newer(current: &str, latest: &str) -> bool {
    let parse = |v: &str| semver::Version::parse(v.trim_start_matches('v')).ok();
    matches!((parse(current), parse(latest)), (Some(c), Some(l)) if l > c)
}

pub async fn check(current: &str) -> Result<Option<Update>, String> {
    let manifest: Manifest = reqwest::Client::new()
        .get(MANIFEST_URL)
        .timeout(Duration::from_secs(5))
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;
    if !is_newer(current, &manifest.version) {
        return Ok(None);
    }
    let url = manifest
        .downloads
        .get(platform_key())
        .cloned()
        .unwrap_or_else(|| DOWNLOAD_PAGE.to_string());
    Ok(Some(Update {
        version: manifest.version,
        url,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_with_optional_prefix() {
        assert!(is_newer("1.9.8", "v2.0.0"));
        assert!(is_newer("1.9.8", "1.10.0"));
        assert!(!is_newer("2.0.0", "v2.0.0"));
        assert!(!is_newer("2.0.0", "garbage"));
    }
}
