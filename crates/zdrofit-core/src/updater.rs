use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

use serde::Deserialize;
use sha2::{Digest, Sha256};

pub const MANIFEST_URL: &str = "https://cdn.stosiu.dev/zdrofit-autosignup/latest.json";
pub const DOWNLOAD_PAGE: &str = "https://zdrofit.stosiu.dev";

#[derive(Debug, Deserialize)]
struct Manifest {
    version: String,
    #[serde(default)]
    downloads: HashMap<String, String>,
    #[serde(default)]
    sha256: HashMap<String, String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Update {
    pub version: String,
    pub url: String,
    pub sha256: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Relaunch {
    Bundle(PathBuf),
    Binary(PathBuf),
}

impl Relaunch {
    pub fn spawn(&self) -> std::io::Result<()> {
        match self {
            Relaunch::Bundle(bundle) => {
                Command::new("open").arg("-n").arg(bundle).spawn().map(drop)
            }
            Relaunch::Binary(exe) => Command::new(exe).spawn().map(drop),
        }
    }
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

pub fn auto_update_enabled() -> bool {
    !cfg!(debug_assertions) || crate::dev::var("ZDROFIT_MANIFEST_URL").is_some()
}

pub async fn check(current: &str) -> Result<Option<Update>, String> {
    let url = crate::dev::var("ZDROFIT_MANIFEST_URL").unwrap_or_else(|| MANIFEST_URL.to_string());
    let manifest: Manifest = reqwest::Client::new()
        .get(url)
        .timeout(Duration::from_secs(10))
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
    let key = platform_key();
    Ok(Some(Update {
        version: manifest.version,
        url: manifest
            .downloads
            .get(key)
            .cloned()
            .unwrap_or_else(|| DOWNLOAD_PAGE.to_string()),
        sha256: manifest.sha256.get(key).cloned(),
    }))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn verify(package: &[u8], expected: Option<&str>) -> Result<(), String> {
    let Some(expected) = expected else {
        return Ok(());
    };
    let actual = hex(&Sha256::digest(package));
    if actual.eq_ignore_ascii_case(expected.trim()) {
        Ok(())
    } else {
        Err("The downloaded update is damaged (checksum mismatch).".into())
    }
}

pub async fn download(update: &Update) -> Result<Vec<u8>, String> {
    let package = reqwest::Client::new()
        .get(&update.url)
        .timeout(Duration::from_secs(300))
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| format!("Could not download the update: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Could not download the update: {e}"))?
        .to_vec();
    verify(&package, update.sha256.as_deref())?;
    Ok(package)
}

pub fn install(package: &[u8]) -> Result<Relaunch, String> {
    let exe = std::env::current_exe()
        .and_then(|p| p.canonicalize())
        .map_err(|e| format!("Could not locate the app: {e}"))?;
    install_at(&exe, package)
}

fn replace_binary(exe: &Path, binary: &[u8]) -> Result<Relaunch, String> {
    let staged = exe.with_file_name(".zdrofit-update");
    std::fs::write(&staged, binary).map_err(|e| format!("Could not write the update: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&staged, std::fs::Permissions::from_mode(0o755))
            .map_err(|e| format!("Could not write the update: {e}"))?;
    }
    let result =
        self_replace::self_replace(&staged).map_err(|e| format!("Could not replace the app: {e}"));
    let _ = std::fs::remove_file(&staged);
    result.map(|()| Relaunch::Binary(exe.to_path_buf()))
}

#[cfg(target_os = "macos")]
fn app_bundle(exe: &Path) -> Option<PathBuf> {
    let macos = exe.parent()?;
    let contents = macos.parent()?;
    let bundle = contents.parent()?;
    let is_bundle = macos.file_name()? == "MacOS"
        && contents.file_name()? == "Contents"
        && bundle.extension().is_some_and(|e| e == "app");
    is_bundle.then(|| bundle.to_path_buf())
}

#[cfg(target_os = "macos")]
pub fn install_at(exe: &Path, package: &[u8]) -> Result<Relaunch, String> {
    use std::io::{Cursor, Read};

    let mut archive = zip::ZipArchive::new(Cursor::new(package))
        .map_err(|e| format!("The update is not a valid archive: {e}"))?;
    let Some(bundle) = app_bundle(exe) else {
        let mut binary = Vec::new();
        archive
            .by_name("zdrofit-mac")
            .map_err(|e| format!("The update has no app binary: {e}"))?
            .read_to_end(&mut binary)
            .map_err(|e| format!("Could not unpack the update: {e}"))?;
        return replace_binary(exe, &binary);
    };
    let parent = bundle.parent().ok_or("The app has no parent folder")?;
    let staging = parent.join(".zdrofit-update");
    let previous = parent.join(".zdrofit-previous.app");
    let io = |e: std::io::Error| format!("Could not install the update: {e}");
    let _ = std::fs::remove_dir_all(&staging);
    let _ = std::fs::remove_dir_all(&previous);
    archive
        .extract(&staging)
        .map_err(|e| format!("Could not unpack the update: {e}"))?;
    let fresh = staging.join("Zdrofit.app");
    if !fresh.join("Contents/MacOS").is_dir() {
        let _ = std::fs::remove_dir_all(&staging);
        return Err("The update does not contain Zdrofit.app".into());
    }
    std::fs::rename(&bundle, &previous).map_err(io)?;
    if let Err(err) = std::fs::rename(&fresh, &bundle) {
        let _ = std::fs::rename(&previous, &bundle);
        let _ = std::fs::remove_dir_all(&staging);
        return Err(io(err));
    }
    let _ = std::fs::remove_dir_all(&previous);
    let _ = std::fs::remove_dir_all(&staging);
    Ok(Relaunch::Bundle(bundle))
}

#[cfg(target_os = "linux")]
pub fn install_at(exe: &Path, package: &[u8]) -> Result<Relaunch, String> {
    use std::io::Read;

    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(package));
    let entries = archive
        .entries()
        .map_err(|e| format!("The update is not a valid archive: {e}"))?;
    for entry in entries {
        let mut entry = entry.map_err(|e| format!("Could not unpack the update: {e}"))?;
        if entry
            .path()
            .is_ok_and(|p| p.as_ref() == Path::new("zdrofit"))
        {
            let mut binary = Vec::new();
            entry
                .read_to_end(&mut binary)
                .map_err(|e| format!("Could not unpack the update: {e}"))?;
            return replace_binary(exe, &binary);
        }
    }
    Err("The update has no app binary".into())
}

#[cfg(target_os = "windows")]
pub fn install_at(exe: &Path, package: &[u8]) -> Result<Relaunch, String> {
    replace_binary(exe, package)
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

    #[test]
    fn rejects_package_with_wrong_checksum() {
        let good = hex(&Sha256::digest(b"package"));
        assert!(verify(b"package", Some(&good.to_uppercase())).is_ok());
        assert!(verify(b"tampered", Some(&good)).is_err());
        assert!(verify(b"anything", None).is_ok());
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn swaps_the_app_bundle_in_place() {
        use std::io::Write;
        use zip::write::SimpleFileOptions;

        let dir = tempfile::tempdir().unwrap();
        let bundle = dir.path().join("Zdrofit.app");
        std::fs::create_dir_all(bundle.join("Contents/MacOS")).unwrap();
        std::fs::write(bundle.join("Contents/MacOS/zdrofit"), b"old").unwrap();
        std::fs::write(bundle.join("Contents/stale.txt"), b"stale").unwrap();

        let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        let options = SimpleFileOptions::default().unix_permissions(0o755);
        writer
            .start_file("Zdrofit.app/Contents/MacOS/zdrofit", options)
            .unwrap();
        writer.write_all(b"new").unwrap();
        writer.start_file("zdrofit-mac", options).unwrap();
        writer.write_all(b"bare").unwrap();
        let package = writer.finish().unwrap().into_inner();

        let relaunch = install_at(&bundle.join("Contents/MacOS/zdrofit"), &package).unwrap();

        assert_eq!(relaunch, Relaunch::Bundle(bundle.clone()));
        assert_eq!(
            std::fs::read(bundle.join("Contents/MacOS/zdrofit")).unwrap(),
            b"new"
        );
        assert!(!bundle.join("Contents/stale.txt").exists());
        let leftovers: Vec<_> = std::fs::read_dir(dir.path())
            .unwrap()
            .map(|e| e.unwrap().file_name())
            .collect();
        assert_eq!(leftovers, vec!["Zdrofit.app"]);
    }
}
