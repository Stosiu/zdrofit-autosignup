use std::path::{Path, PathBuf};

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::session::token_expiry;

const KEYRING_SERVICE: &str = "zdrofit-autosignup";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Account {
    pub email: String,
    pub name: String,
    #[serde(default)]
    pub favorite_club_ids: Vec<i64>,
    #[serde(default)]
    pub session_expires_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Secrets {
    pub password: Option<String>,
    pub token: Option<String>,
}

#[derive(Debug, thiserror::Error)]
pub enum StoreError {
    #[error("could not read or write {path}: {source}")]
    Io {
        path: PathBuf,
        source: std::io::Error,
    },
    #[error("system keychain error: {0}")]
    Keyring(#[from] keyring::Error),
    #[error("corrupt data: {0}")]
    Corrupt(#[from] serde_json::Error),
}

#[derive(Debug, Clone)]
pub struct AccountStore {
    path: PathBuf,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyAccount {
    email: String,
    password: String,
    #[serde(default)]
    token: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    favorite_club_ids: Vec<i64>,
}

impl AccountStore {
    pub fn default_location() -> Option<Self> {
        Some(Self::at(config_dir()?.join("accounts.json")))
    }

    pub fn at(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn load(&self) -> Result<Vec<Account>, StoreError> {
        match std::fs::read_to_string(&self.path) {
            Ok(raw) => Ok(serde_json::from_str(&raw)?),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
            Err(source) => Err(StoreError::Io {
                path: self.path.clone(),
                source,
            }),
        }
    }

    fn write(&self, accounts: &[Account]) -> Result<(), StoreError> {
        let io = |source| StoreError::Io {
            path: self.path.clone(),
            source,
        };
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir).map_err(io)?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(accounts)?).map_err(io)?;
        std::fs::rename(&tmp, &self.path).map_err(io)
    }

    pub fn upsert(&self, account: Account) -> Result<Vec<Account>, StoreError> {
        let mut accounts = self.load()?;
        match accounts.iter_mut().find(|a| a.email == account.email) {
            Some(existing) => {
                existing.name = account.name;
                existing.session_expires_at = account.session_expires_at;
                if existing.favorite_club_ids.is_empty() {
                    existing.favorite_club_ids = account.favorite_club_ids;
                }
            }
            None => accounts.push(account),
        }
        self.write(&accounts)?;
        Ok(accounts)
    }

    pub fn update(
        &self,
        email: &str,
        change: impl FnOnce(&mut Account),
    ) -> Result<Vec<Account>, StoreError> {
        let mut accounts = self.load()?;
        if let Some(account) = accounts.iter_mut().find(|a| a.email == email) {
            change(account);
            self.write(&accounts)?;
        }
        Ok(accounts)
    }

    pub fn remove(&self, email: &str) -> Result<Vec<Account>, StoreError> {
        let mut accounts = self.load()?;
        accounts.retain(|a| a.email != email);
        self.write(&accounts)?;
        delete_secrets(email)?;
        Ok(accounts)
    }

    pub fn import_legacy(&self, legacy_path: &Path) -> Result<usize, StoreError> {
        if !self.load()?.is_empty() {
            return Ok(0);
        }
        let raw = match std::fs::read_to_string(legacy_path) {
            Ok(raw) => raw,
            Err(_) => return Ok(0),
        };
        let legacy: Vec<LegacyAccount> = serde_json::from_str(&raw)?;
        for entry in &legacy {
            save_secrets(
                &entry.email,
                &Secrets {
                    password: Some(entry.password.clone()),
                    token: (!entry.token.is_empty()).then(|| entry.token.clone()),
                },
            )?;
        }
        let accounts: Vec<Account> = legacy
            .into_iter()
            .map(|l| Account {
                name: if l.name.is_empty() {
                    l.email.clone()
                } else {
                    l.name
                },
                session_expires_at: token_expiry(&l.token),
                email: l.email,
                favorite_club_ids: l.favorite_club_ids,
            })
            .collect();
        let count = accounts.len();
        self.write(&accounts)?;
        Ok(count)
    }
}

pub(crate) fn config_dir() -> Option<PathBuf> {
    let name = match crate::dev::profile() {
        Some(profile) => format!("zdrofit-{profile}"),
        None => "zdrofit".to_string(),
    };
    directories::ProjectDirs::from("dev", "stosiu", &name).map(|d| d.config_dir().to_path_buf())
}

pub fn legacy_accounts_path() -> Option<PathBuf> {
    if crate::dev::profile().is_some() {
        return None;
    }
    directories::BaseDirs::new().map(|d| d.home_dir().join(".zdrofit-accounts.json"))
}

fn entry(email: &str) -> Result<keyring::Entry, keyring::Error> {
    match crate::dev::profile() {
        Some(profile) => keyring::Entry::new(&format!("{KEYRING_SERVICE}-{profile}"), email),
        None => keyring::Entry::new(KEYRING_SERVICE, email),
    }
}

pub fn load_secrets(email: &str) -> Result<Secrets, StoreError> {
    match entry(email)?.get_password() {
        Ok(raw) => Ok(serde_json::from_str(&raw)?),
        Err(keyring::Error::NoEntry) => Ok(Secrets::default()),
        Err(err) => Err(err.into()),
    }
}

pub fn save_secrets(email: &str, secrets: &Secrets) -> Result<(), StoreError> {
    entry(email)?.set_password(&serde_json::to_string(secrets)?)?;
    Ok(())
}

pub fn delete_secrets(email: &str) -> Result<(), StoreError> {
    match entry(email)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(err) => Err(err.into()),
    }
}
