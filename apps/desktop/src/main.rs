#![cfg_attr(windows, windows_subsystem = "windows")]

mod icons;
mod theme;
mod view;

#[cfg(test)]
mod screens;

use std::collections::HashSet;

use chrono::{DateTime, NaiveDate, TimeDelta, Utc};
use iced::futures::SinkExt;
use iced::task::Handle;
use iced::{Element, Size, Subscription, Task, Theme, time, window};
use zdrofit_core::accounts::{self, Account, AccountStore, Secrets};
use zdrofit_core::booking::{self, BookingEvent, BookingOutcome, BookingPlan};
use zdrofit_core::client::{ApiError, Credentials, ZdrofitClient};
use zdrofit_core::schedule::{self, Availability, ClassEntry};
use zdrofit_core::scheduled::{Resume, ScheduleStore, ScheduledBooking};
use zdrofit_core::session::{session_state, token_expiry};
use zdrofit_core::types::{CancellationSummary, Club, MyActivity};
use zdrofit_core::updater::{self, Relaunch, Update};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
const BUILD_DATE: &str = env!("ZDROFIT_BUILD_DATE");
const COMMIT: &str = env!("ZDROFIT_COMMIT");

pub fn version_label() -> String {
    std::iter::once(format!("v{VERSION}"))
        .chain(
            [BUILD_DATE, COMMIT]
                .into_iter()
                .filter(|s| !s.is_empty())
                .map(String::from),
        )
        .collect::<Vec<_>>()
        .join(" · ")
}
const SCHEDULE_DAYS: u8 = 7;
const TOAST_DURATION: TimeDelta = TimeDelta::seconds(6);
const UPDATE_INTERVAL: std::time::Duration = std::time::Duration::from_secs(6 * 60 * 60);

fn main() -> iced::Result {
    iced::application(App::boot, App::update, App::view)
        .title(App::title)
        .theme(App::theme)
        .subscription(App::subscription)
        .font(theme::FONT_REGULAR)
        .font(theme::FONT_SEMIBOLD)
        .font(theme::FONT_BOLD)
        .default_font(theme::INTER)
        .window(window::Settings {
            size: Size::new(1180.0, 760.0),
            min_size: Some(Size::new(940.0, 620.0)),
            icon: window::icon::from_rgba(
                include_bytes!("../assets/icon-128.rgba").to_vec(),
                128,
                128,
            )
            .ok(),
            ..window::Settings::default()
        })
        .centered()
        .run()
}

pub struct App {
    client: ZdrofitClient,
    store: Option<AccountStore>,
    schedule_store: Option<ScheduleStore>,
    accounts: Vec<Account>,
    current: Option<Account>,
    remembered: bool,
    screen: Screen,
    page: Page,
    clubs: Vec<Club>,
    clubs_loading: bool,
    club_query: String,
    club_city: Option<String>,
    club: Option<Club>,
    classes: Vec<ClassEntry>,
    classes_loading: bool,
    day: Option<NaiveDate>,
    class_query: String,
    upcoming: Vec<MyActivity>,
    upcoming_loading: bool,
    cancel: Option<CancelFlow>,
    cancelled: Vec<Cancelled>,
    jobs: Vec<Job>,
    next_job_id: u64,
    toast: Option<Toast>,
    update: UpdateState,
    checking_update: bool,
    about_open: bool,
    now: DateTime<Utc>,
}

pub enum Screen {
    Loading(String),
    Accounts,
    Login(LoginForm),
    Main,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Page {
    Schedule,
    Clubs,
    Bookings,
    Job(u64),
    About,
}

#[derive(Default)]
pub struct LoginForm {
    pub email: String,
    pub password: String,
    pub remember: bool,
    pub busy: bool,
    pub error: Option<String>,
}

pub struct Cancelled {
    pub activity: MyActivity,
    pub at: DateTime<Utc>,
    pub check: CancelCheck,
}

#[derive(Debug, Clone, PartialEq)]
pub enum CancelCheck {
    Checking,
    Confirmed(DateTime<Utc>),
    StillListed,
    Unknown(String),
}

pub struct CancelFlow {
    pub activity: MyActivity,
    pub phase: CancelPhase,
}

#[derive(Debug, Clone, PartialEq)]
pub enum CancelPhase {
    Checking,
    Confirm(Vec<String>),
    Cancelling,
}

pub struct Job {
    pub id: u64,
    pub account: String,
    pub email: String,
    pub club: Club,
    pub class: ClassEntry,
    pub opens_at: Option<DateTime<Utc>>,
    pub phase: JobPhase,
    pub attempts: u32,
    pub log: Vec<LogLine>,
    pub outcome: Option<BookingOutcome>,
    handle: Option<Handle>,
}

impl Job {
    pub fn is_active(&self) -> bool {
        self.phase != JobPhase::Done
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum JobPhase {
    Booking,
    Waiting,
    RapidFire,
    Done,
}

#[derive(Debug, Clone, PartialEq)]
pub enum UpdateState {
    Idle,
    Installing(Update),
    Ready(Update, Relaunch),
    Failed(Update, String),
}

pub struct LogLine {
    pub at: DateTime<Utc>,
    pub text: String,
    pub tone: Tone,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tone {
    Info,
    Success,
    Warning,
    Error,
}

pub struct Toast {
    pub text: String,
    pub tone: Tone,
    pub at: DateTime<Utc>,
    pub sticky: bool,
}

#[derive(Debug, Clone)]
pub struct Boot {
    accounts: Vec<Account>,
    imported: usize,
    error: Option<String>,
}

#[derive(Debug, Clone)]
pub struct SignedIn {
    account: Account,
    remembered: bool,
}

#[derive(Debug, Clone)]
pub enum Message {
    Tick,
    Booted(Boot),
    CheckForUpdate,
    CheckForUpdateNow,
    UpdateChecked(Option<Update>),
    ManualUpdateChecked(Result<Option<Update>, String>),
    UpdateInstalled(Update, Result<Relaunch, String>),
    RestartToUpdate,
    ShowAbout(bool),
    OpenUrl(String),
    DismissToast,
    ContinueAs(String),
    RestoreFailed(String, String),
    RemoveAccount(String),
    AccountRemoved(Result<Vec<Account>, String>),
    AddAccount,
    ShowAccounts,
    EmailChanged(String),
    PasswordChanged(String),
    RememberToggled(bool),
    SubmitLogin,
    SignedIn(Result<SignedIn, String>),
    Navigate(Page),
    ClubsLoaded(Result<Vec<Club>, String>),
    ClubQuery(String),
    ClubCity(Option<String>),
    ToggleFavorite(i64),
    SelectClub(i64),
    ClassesLoaded(i64, Result<Vec<ClassEntry>, String>),
    RefreshClasses,
    SelectDay(NaiveDate),
    ClassQuery(String),
    UpcomingLoaded(Result<Vec<MyActivity>, String>),
    RefreshUpcoming,
    Book(i64),
    Booking(u64, BookingEvent),
    BookingFinished(u64, BookingOutcome),
    CancelJob(u64),
    DismissJob(u64),
    ScheduledRestored(String, Result<Vec<ScheduledBooking>, String>),
    CancelBooking(i64),
    CancellationChecked(i64, Result<CancellationSummary, String>),
    ConfirmCancel,
    KeepBooking,
    BookingCancelled(i64, Result<(), String>),
    CancellationVerified(i64, Result<Vec<MyActivity>, String>),
}

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> T {
    tokio::task::spawn_blocking(f)
        .await
        .expect("blocking task panicked")
}

fn boot_store(store: Option<AccountStore>) -> Boot {
    let Some(store) = store else {
        return Boot {
            accounts: Vec::new(),
            imported: 0,
            error: Some(
                "Could not find a configuration directory; accounts will not be saved.".into(),
            ),
        };
    };
    let mut error = None;
    let imported = match accounts::legacy_accounts_path().map(|p| store.import_legacy(&p)) {
        Some(Err(err)) => {
            error = Some(format!("Could not import accounts from the old CLI: {err}"));
            0
        }
        Some(Ok(n)) => n,
        None => 0,
    };
    let accounts = store.load().unwrap_or_else(|err| {
        error = Some(err.to_string());
        Vec::new()
    });
    Boot {
        accounts,
        imported,
        error,
    }
}

async fn restore_session(client: ZdrofitClient, account: Account) -> Result<SignedIn, String> {
    let email = account.email.clone();
    let secrets = blocking(move || accounts::load_secrets(&email))
        .await
        .map_err(|e| e.to_string())?;
    if let Some(password) = secrets.password.clone() {
        client.set_credentials(Credentials {
            email: account.email.clone(),
            password,
        });
    }
    if let Some(token) = secrets
        .token
        .clone()
        .filter(|t| session_state(Some(t), Utc::now()).is_usable())
    {
        client.set_token(token);
        if client.verify_session().await.is_ok() {
            return Ok(SignedIn {
                account,
                remembered: true,
            });
        }
    }
    let Some(password) = secrets.password else {
        return Err("No saved password for this account. Log in again.".into());
    };
    let login = client
        .login(Credentials {
            email: account.email.clone(),
            password: password.clone(),
        })
        .await
        .map_err(|e| e.to_string())?;
    let account = Account {
        name: login.display_name().unwrap_or(account.name),
        session_expires_at: client.token().as_deref().and_then(token_expiry),
        ..account
    };
    persist(
        account.clone(),
        Secrets {
            password: Some(password),
            token: client.token(),
        },
    )
    .await?;
    Ok(SignedIn {
        account,
        remembered: true,
    })
}

async fn persist(account: Account, secrets: Secrets) -> Result<(), String> {
    blocking(move || {
        accounts::save_secrets(&account.email, &secrets)?;
        if let Some(store) = AccountStore::default_location() {
            store.upsert(account)?;
        }
        Ok::<_, accounts::StoreError>(())
    })
    .await
    .map_err(|e| e.to_string())
}

async fn sign_in(
    client: ZdrofitClient,
    email: String,
    password: String,
    remember: bool,
) -> Result<SignedIn, String> {
    let credentials = Credentials {
        email: email.clone(),
        password: password.clone(),
    };
    let login = client.login(credentials).await.map_err(|e| e.to_string())?;
    let account = Account {
        name: login.display_name().unwrap_or_else(|| email.clone()),
        email,
        favorite_club_ids: Vec::new(),
        session_expires_at: client.token().as_deref().and_then(token_expiry),
    };
    if remember {
        persist(
            account.clone(),
            Secrets {
                password: Some(password),
                token: client.token(),
            },
        )
        .await?;
    }
    Ok(SignedIn {
        account,
        remembered: remember,
    })
}

async fn with_reauth<T, F, Fut>(client: ZdrofitClient, call: F) -> Result<T, String>
where
    F: Fn(ZdrofitClient) -> Fut,
    Fut: Future<Output = Result<T, ApiError>>,
{
    match call(client.clone()).await {
        Err(ApiError::Unauthorized) if client.refresh_session().await.is_ok() => call(client).await,
        other => other,
    }
    .map_err(|e| e.to_string())
}

async fn load_classes(client: ZdrofitClient, club_id: i64) -> Result<Vec<ClassEntry>, String> {
    let response = with_reauth(client, |c| async move {
        c.weekly_classes(club_id, SCHEDULE_DAYS).await
    })
    .await?;
    Ok(schedule::upcoming_classes(response, Utc::now()))
}

fn forget_scheduled(store: Option<ScheduleStore>, email: String, class_id: i64) -> Task<Message> {
    match store {
        Some(store) => Task::future(blocking(move || {
            let _ = store.remove(&email, class_id);
        }))
        .discard(),
        None => Task::none(),
    }
}

async fn load_upcoming(client: ZdrofitClient) -> Result<Vec<MyActivity>, String> {
    with_reauth(client, |c| async move { c.my_upcoming().await }).await
}

fn check_for_update() -> Task<Message> {
    Task::perform(
        async { updater::check(VERSION).await.ok().flatten() },
        Message::UpdateChecked,
    )
}

fn booking_task(job_id: u64, client: ZdrofitClient, plan: BookingPlan) -> Task<Message> {
    Task::run(
        iced::stream::channel(64, async move |mut output| {
            let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
            let run = booking::run(client, plan, tx);
            tokio::pin!(run);
            let outcome = loop {
                tokio::select! {
                    Some(event) = rx.recv() => {
                        let _ = output.send(Message::Booking(job_id, event)).await;
                    }
                    outcome = &mut run => break outcome,
                }
            };
            while let Ok(event) = rx.try_recv() {
                let _ = output.send(Message::Booking(job_id, event)).await;
            }
            let _ = output.send(Message::BookingFinished(job_id, outcome)).await;
        }),
        |message| message,
    )
}

impl App {
    fn boot() -> (Self, Task<Message>) {
        let store = AccountStore::default_location();
        let app = Self {
            client: ZdrofitClient::new(&zdrofit_core::dev::api_base_url()),
            store: store.clone(),
            schedule_store: ScheduleStore::default_location(),
            accounts: Vec::new(),
            current: None,
            remembered: false,
            screen: Screen::Loading("Loading saved accounts…".into()),
            page: Page::Clubs,
            clubs: Vec::new(),
            clubs_loading: false,
            club_query: String::new(),
            club_city: None,
            club: None,
            classes: Vec::new(),
            classes_loading: false,
            day: None,
            class_query: String::new(),
            upcoming: Vec::new(),
            upcoming_loading: false,
            cancel: None,
            cancelled: Vec::new(),
            jobs: Vec::new(),
            next_job_id: 1,
            toast: None,
            update: UpdateState::Idle,
            checking_update: false,
            about_open: false,
            now: Utc::now(),
        };
        let boot = Task::perform(blocking(move || boot_store(store)), Message::Booted);
        let update = if updater::auto_update_enabled() {
            check_for_update()
        } else {
            Task::none()
        };
        (app, Task::batch([boot, update]))
    }

    fn title(&self) -> String {
        match &self.current {
            Some(account) => format!("Zdrofit Auto · {}", account.name),
            None => "Zdrofit Auto".into(),
        }
    }

    fn theme(&self) -> Theme {
        theme::theme()
    }

    fn subscription(&self) -> Subscription<Message> {
        let tick = time::every(std::time::Duration::from_secs(1)).map(|_| Message::Tick);
        if updater::auto_update_enabled() {
            Subscription::batch([
                tick,
                time::every(UPDATE_INTERVAL).map(|_| Message::CheckForUpdate),
            ])
        } else {
            tick
        }
    }

    fn toast(&mut self, tone: Tone, text: impl Into<String>) {
        self.toast = Some(Toast {
            text: text.into(),
            tone,
            at: Utc::now(),
            sticky: false,
        });
    }

    fn sticky_toast(&mut self, tone: Tone, text: impl Into<String>) {
        self.toast = Some(Toast {
            text: text.into(),
            tone,
            at: Utc::now(),
            sticky: true,
        });
    }

    pub fn booked_ids(&self) -> HashSet<i64> {
        self.upcoming.iter().map(|a| a.id).collect()
    }

    pub fn job_for_class(&self, class_id: i64) -> Option<&Job> {
        self.jobs
            .iter()
            .rev()
            .find(|j| j.class.item.id == class_id && j.is_active())
    }

    pub fn availability(&self, entry: &ClassEntry) -> Availability {
        if self.upcoming.iter().any(|a| a.id == entry.item.id) {
            return Availability::Booked;
        }
        entry.availability(self.now)
    }

    fn show_login(&mut self, email: String, error: Option<String>) {
        self.screen = Screen::Login(LoginForm {
            email,
            remember: true,
            error,
            ..LoginForm::default()
        });
    }

    fn reset_session(&mut self) {
        self.client = ZdrofitClient::new(&zdrofit_core::dev::api_base_url());
        self.current = None;
        self.clubs.clear();
        self.club = None;
        self.classes.clear();
        self.day = None;
        self.class_query.clear();
        self.club_query.clear();
        self.club_city = None;
        self.upcoming.clear();
        self.cancel = None;
        self.cancelled.clear();
        self.page = Page::Clubs;
    }

    fn start_job(
        &mut self,
        club: Club,
        class: ClassEntry,
        opens_at: Option<DateTime<Utc>>,
        first: String,
    ) -> Task<Message> {
        let id = self.next_job_id;
        self.next_job_id += 1;
        let plan = BookingPlan {
            class_id: class.item.id,
            club_id: club.id,
            opens_at,
        };
        let (task, handle) = booking_task(id, self.client.clone(), plan).abortable();
        let (account, email) = self
            .current
            .as_ref()
            .map(|a| (a.name.clone(), a.email.clone()))
            .unwrap_or_default();
        self.jobs.push(Job {
            id,
            account,
            email,
            club,
            class,
            opens_at,
            phase: if opens_at.is_some() {
                JobPhase::Waiting
            } else {
                JobPhase::Booking
            },
            attempts: 0,
            log: vec![LogLine {
                at: Utc::now(),
                text: first,
                tone: Tone::Info,
            }],
            outcome: None,
            handle: Some(handle),
        });
        task
    }

    fn restore_scheduled(&mut self) -> Task<Message> {
        let (Some(store), Some(account)) = (self.schedule_store.clone(), self.current.as_ref())
        else {
            return Task::none();
        };
        let email = account.email.clone();
        Task::perform(
            blocking({
                let email = email.clone();
                move || store.for_account(&email).map_err(|e| e.to_string())
            }),
            move |result| Message::ScheduledRestored(email.clone(), result),
        )
    }

    fn load_clubs(&mut self) -> Task<Message> {
        self.clubs_loading = true;
        let client = self.client.clone();
        Task::perform(
            async move { client.clubs().await.map_err(|e| e.to_string()) },
            Message::ClubsLoaded,
        )
    }

    fn refresh_upcoming(&mut self) -> Task<Message> {
        self.upcoming_loading = true;
        Task::perform(load_upcoming(self.client.clone()), Message::UpcomingLoaded)
    }

    fn open_club(&mut self, club: Club) -> Task<Message> {
        let club_id = club.id;
        if self.club.as_ref().map(|c| c.id) != Some(club_id) {
            self.classes.clear();
            self.day = None;
            self.class_query.clear();
        }
        self.club = Some(club);
        self.page = Page::Schedule;
        self.classes_loading = true;
        Task::perform(load_classes(self.client.clone(), club_id), move |r| {
            Message::ClassesLoaded(club_id, r)
        })
    }

    fn save_current_token(&mut self) -> Task<Message> {
        let (Some(current), true, Some(token)) =
            (self.current.as_mut(), self.remembered, self.client.token())
        else {
            return Task::none();
        };
        let expires_at = token_expiry(&token);
        if current.session_expires_at == expires_at {
            return Task::none();
        }
        current.session_expires_at = expires_at;
        let email = current.email.clone();
        if let Some(stored) = self.accounts.iter_mut().find(|a| a.email == email) {
            stored.session_expires_at = expires_at;
        }
        let store = self.store.clone();
        Task::future(blocking(move || {
            let mut secrets = accounts::load_secrets(&email)?;
            secrets.token = Some(token);
            accounts::save_secrets(&email, &secrets)?;
            if let Some(store) = store {
                store.update(&email, |a| a.session_expires_at = expires_at)?;
            }
            Ok::<_, accounts::StoreError>(())
        }))
        .discard()
    }

    fn job_mut(&mut self, id: u64) -> Option<&mut Job> {
        self.jobs.iter_mut().find(|j| j.id == id)
    }

    fn update(&mut self, message: Message) -> Task<Message> {
        match message {
            Message::Tick => {
                self.now = Utc::now();
                if self
                    .toast
                    .as_ref()
                    .is_some_and(|t| !t.sticky && self.now - t.at > TOAST_DURATION)
                {
                    self.toast = None;
                }
                Task::none()
            }
            Message::Booted(boot) => {
                self.accounts = boot.accounts;
                if let Some(error) = boot.error {
                    self.sticky_toast(Tone::Warning, error);
                } else if boot.imported > 0 {
                    self.sticky_toast(
                        Tone::Info,
                        format!(
                            "Imported {} account(s) from the old CLI. Passwords now live in the system keychain.",
                            boot.imported
                        ),
                    );
                }
                if self.accounts.is_empty() {
                    self.show_login(String::new(), None);
                } else {
                    self.screen = Screen::Accounts;
                }
                Task::none()
            }
            Message::CheckForUpdate => match self.update {
                UpdateState::Idle | UpdateState::Failed(..) => check_for_update(),
                _ => Task::none(),
            },
            Message::CheckForUpdateNow => {
                if !updater::auto_update_enabled() {
                    self.toast(Tone::Info, "Updates are turned off in development builds.");
                    return Task::none();
                }
                match &self.update {
                    UpdateState::Installing(update) => {
                        let text = format!(
                            "Version {} is downloading in the background.",
                            update.version.trim_start_matches('v')
                        );
                        self.toast(Tone::Info, text);
                        Task::none()
                    }
                    UpdateState::Ready(update, _) => {
                        let text = format!(
                            "Version {} is installed. Restart the app to start using it.",
                            update.version.trim_start_matches('v')
                        );
                        self.toast(Tone::Success, text);
                        Task::none()
                    }
                    _ if self.checking_update => Task::none(),
                    _ => {
                        self.checking_update = true;
                        Task::perform(updater::check(VERSION), Message::ManualUpdateChecked)
                    }
                }
            }
            Message::ManualUpdateChecked(result) => {
                self.checking_update = false;
                match result {
                    Ok(None) => {
                        self.toast(
                            Tone::Success,
                            format!("You have the latest version ({VERSION})."),
                        );
                        Task::none()
                    }
                    Ok(Some(update)) => {
                        self.toast(
                            Tone::Info,
                            format!(
                                "Version {} is available. Downloading it now.",
                                update.version.trim_start_matches('v')
                            ),
                        );
                        Task::done(Message::UpdateChecked(Some(update)))
                    }
                    Err(error) => {
                        self.toast(Tone::Error, format!("Could not check for updates: {error}"));
                        Task::none()
                    }
                }
            }
            Message::UpdateChecked(None) => Task::none(),
            Message::UpdateChecked(Some(update)) => {
                if matches!(&self.update, UpdateState::Installing(u) | UpdateState::Ready(u, _) if u.version == update.version)
                {
                    return Task::none();
                }
                self.update = UpdateState::Installing(update.clone());
                let target = update.clone();
                Task::perform(
                    async move {
                        let package = updater::download(&target).await?;
                        blocking(move || updater::install(&package)).await
                    },
                    move |result| Message::UpdateInstalled(update.clone(), result),
                )
            }
            Message::UpdateInstalled(update, Ok(relaunch)) => {
                self.toast(
                    Tone::Success,
                    format!(
                        "Version {} is installed. Restart the app to start using it.",
                        update.version.trim_start_matches('v')
                    ),
                );
                self.update = UpdateState::Ready(update, relaunch);
                Task::none()
            }
            Message::UpdateInstalled(update, Err(error)) => {
                self.update = UpdateState::Failed(update, error);
                Task::none()
            }
            Message::RestartToUpdate => {
                let UpdateState::Ready(_, relaunch) = &self.update else {
                    return Task::none();
                };
                match relaunch.spawn() {
                    Ok(()) => iced::exit(),
                    Err(err) => {
                        self.toast(
                            Tone::Error,
                            format!(
                                "Could not restart the app: {err}. Please open it again yourself."
                            ),
                        );
                        Task::none()
                    }
                }
            }
            Message::ShowAbout(open) => {
                self.about_open = open;
                Task::none()
            }
            Message::OpenUrl(url) => {
                if let Err(err) = open::that_detached(&url) {
                    self.toast(Tone::Error, format!("Could not open {url}: {err}"));
                }
                Task::none()
            }
            Message::DismissToast => {
                self.toast = None;
                Task::none()
            }
            Message::ContinueAs(email) => {
                let Some(account) = self.accounts.iter().find(|a| a.email == email).cloned() else {
                    return Task::none();
                };
                self.toast = None;
                self.reset_session();
                self.screen = Screen::Loading(format!("Checking session for {}…", account.name));
                Task::perform(
                    restore_session(self.client.clone(), account),
                    move |result| match result {
                        Ok(signed_in) => Message::SignedIn(Ok(signed_in)),
                        Err(error) => Message::RestoreFailed(email.clone(), error),
                    },
                )
            }
            Message::RestoreFailed(email, error) => {
                self.show_login(email, Some(error));
                Task::none()
            }
            Message::RemoveAccount(email) => {
                let Some(store) = self.store.clone() else {
                    return Task::none();
                };
                Task::perform(
                    blocking(move || store.remove(&email).map_err(|e| e.to_string())),
                    Message::AccountRemoved,
                )
            }
            Message::AccountRemoved(result) => {
                match result {
                    Ok(accounts) => {
                        self.accounts = accounts;
                        if self.accounts.is_empty() {
                            self.show_login(String::new(), None);
                        }
                    }
                    Err(error) => self.toast(Tone::Error, error),
                }
                Task::none()
            }
            Message::AddAccount => {
                self.show_login(String::new(), None);
                Task::none()
            }
            Message::ShowAccounts => {
                self.reset_session();
                if self.accounts.is_empty() {
                    self.show_login(String::new(), None);
                } else {
                    self.screen = Screen::Accounts;
                }
                Task::none()
            }
            Message::EmailChanged(value) => {
                if let Screen::Login(form) = &mut self.screen {
                    form.email = value;
                }
                Task::none()
            }
            Message::PasswordChanged(value) => {
                if let Screen::Login(form) = &mut self.screen {
                    form.password = value;
                }
                Task::none()
            }
            Message::RememberToggled(value) => {
                if let Screen::Login(form) = &mut self.screen {
                    form.remember = value;
                }
                Task::none()
            }
            Message::SubmitLogin => {
                let Screen::Login(form) = &mut self.screen else {
                    return Task::none();
                };
                let email = form.email.trim().to_string();
                if form.busy {
                    return Task::none();
                }
                if email.is_empty() || form.password.is_empty() {
                    form.error = Some("Enter your Zdrofit email and password.".into());
                    return Task::none();
                }
                form.busy = true;
                form.error = None;
                let (password, remember) = (form.password.clone(), form.remember);
                self.reset_session();
                Task::perform(
                    sign_in(self.client.clone(), email, password, remember),
                    Message::SignedIn,
                )
            }
            Message::SignedIn(Ok(signed_in)) => {
                let email = signed_in.account.email.clone();
                let account = match self.accounts.iter().find(|a| a.email == email).cloned() {
                    Some(existing) if signed_in.remembered => Account {
                        name: signed_in.account.name.clone(),
                        session_expires_at: signed_in.account.session_expires_at,
                        ..existing
                    },
                    _ => signed_in.account.clone(),
                };
                if signed_in.remembered {
                    match self.accounts.iter_mut().find(|a| a.email == email) {
                        Some(slot) => *slot = account.clone(),
                        None => self.accounts.push(account.clone()),
                    }
                }
                self.current = Some(account);
                self.remembered = signed_in.remembered;
                self.screen = Screen::Main;
                self.page = Page::Clubs;
                let save = self.save_current_token();
                let clubs = self.load_clubs();
                let upcoming = self.refresh_upcoming();
                let restore = self.restore_scheduled();
                Task::batch([clubs, upcoming, save, restore])
            }
            Message::SignedIn(Err(error)) => {
                match &mut self.screen {
                    Screen::Login(form) => {
                        form.busy = false;
                        form.error = Some(error);
                    }
                    _ => self.show_login(String::new(), Some(error)),
                }
                Task::none()
            }
            Message::Navigate(page) => {
                self.page = match page {
                    Page::Schedule if self.club.is_none() => Page::Clubs,
                    other => other,
                };
                match page {
                    Page::Bookings if !self.upcoming_loading => self.refresh_upcoming(),
                    _ => Task::none(),
                }
            }
            Message::ClubsLoaded(result) => {
                self.clubs_loading = false;
                match result {
                    Ok(mut clubs) => {
                        clubs.sort_by(|a, b| a.full_name.cmp(&b.full_name));
                        self.clubs = clubs;
                        let favorite = self
                            .current
                            .as_ref()
                            .and_then(|a| a.favorite_club_ids.first().copied())
                            .and_then(|id| self.clubs.iter().find(|c| c.id == id).cloned());
                        if let (None, Some(club)) = (&self.club, favorite) {
                            return self.open_club(club);
                        }
                    }
                    Err(error) => self.toast(Tone::Error, format!("Could not load clubs: {error}")),
                }
                Task::none()
            }
            Message::ClubQuery(query) => {
                self.club_query = query;
                Task::none()
            }
            Message::ClubCity(city) => {
                self.club_city = city;
                Task::none()
            }
            Message::ToggleFavorite(club_id) => {
                let Some(account) = self.current.as_mut() else {
                    return Task::none();
                };
                match account
                    .favorite_club_ids
                    .iter()
                    .position(|id| *id == club_id)
                {
                    Some(index) => {
                        account.favorite_club_ids.remove(index);
                    }
                    None => account.favorite_club_ids.push(club_id),
                }
                let favorites = account.favorite_club_ids.clone();
                let email = account.email.clone();
                if let Some(stored) = self.accounts.iter_mut().find(|a| a.email == email) {
                    stored.favorite_club_ids = favorites.clone();
                }
                match (self.store.clone(), self.remembered) {
                    (Some(store), true) => Task::future(blocking(move || {
                        let _ = store.update(&email, |a| a.favorite_club_ids = favorites);
                    }))
                    .discard(),
                    _ => Task::none(),
                }
            }
            Message::SelectClub(club_id) => {
                match self.clubs.iter().find(|c| c.id == club_id).cloned() {
                    Some(club) => self.open_club(club),
                    None => Task::none(),
                }
            }
            Message::ClassesLoaded(club_id, result) => {
                if self.club.as_ref().map(|c| c.id) != Some(club_id) {
                    return Task::none();
                }
                self.classes_loading = false;
                match result {
                    Ok(classes) => {
                        self.day = self
                            .day
                            .filter(|d| classes.iter().any(|c| c.date() == *d))
                            .or_else(|| classes.first().map(ClassEntry::date));
                        self.classes = classes;
                    }
                    Err(error) => {
                        self.toast(Tone::Error, format!("Could not load classes: {error}"))
                    }
                }
                Task::none()
            }
            Message::RefreshClasses => match self.club.clone() {
                Some(club) => {
                    let upcoming = self.refresh_upcoming();
                    Task::batch([self.open_club(club), upcoming])
                }
                None => Task::none(),
            },
            Message::SelectDay(day) => {
                self.day = Some(day);
                Task::none()
            }
            Message::ClassQuery(query) => {
                self.class_query = query;
                Task::none()
            }
            Message::UpcomingLoaded(result) => {
                self.upcoming_loading = false;
                match result {
                    Ok(mut upcoming) => {
                        upcoming.sort_by(|a, b| a.start_time.cmp(&b.start_time));
                        self.upcoming = upcoming;
                    }
                    Err(error) => self.toast(
                        Tone::Error,
                        format!("Could not load your bookings: {error}"),
                    ),
                }
                Task::none()
            }
            Message::RefreshUpcoming => self.refresh_upcoming(),
            Message::Book(class_id) => {
                let (Some(club), Some(class)) = (
                    self.club.clone(),
                    self.classes.iter().find(|c| c.item.id == class_id).cloned(),
                ) else {
                    return Task::none();
                };
                if self.job_for_class(class_id).is_some() {
                    return Task::none();
                }
                let availability = self.availability(&class);
                if !availability.can_schedule() {
                    return Task::none();
                }
                let opens_at = match availability {
                    Availability::OpensLater { opens_at } => Some(opens_at.with_timezone(&Utc)),
                    _ => None,
                };
                let starts = view::local(&class.starts_at).format("%a %d %b, %H:%M");
                let (first, toast) = match opens_at {
                    Some(at) => (
                        "Scheduled. Waiting for registration to open.".to_string(),
                        format!(
                            "{} on {starts} scheduled. Booking starts {}.",
                            class.item.name,
                            view::relative_day(at, Utc::now())
                        ),
                    ),
                    None => (
                        "Booking…".to_string(),
                        format!("Booking {} on {starts}…", class.item.name),
                    ),
                };
                let save = match (opens_at, self.schedule_store.clone(), &self.current) {
                    (Some(at), Some(store), Some(account)) => {
                        let saved = ScheduledBooking::new(&account.email, &club, &class, at);
                        Task::future(blocking(move || {
                            let _ = store.add(saved);
                        }))
                        .discard()
                    }
                    _ => Task::none(),
                };
                self.toast(Tone::Info, toast);
                Task::batch([self.start_job(club, class, opens_at, first), save])
            }
            Message::Booking(id, event) => {
                let Some(job) = self.job_mut(id) else {
                    return Task::none();
                };
                let line = match event {
                    BookingEvent::Waiting => None,
                    BookingEvent::SessionRefreshed => {
                        Some(("Session renewed, ready to book.".to_string(), Tone::Info))
                    }
                    BookingEvent::SessionRefreshFailed(error) => Some((
                        format!(
                            "Could not renew the session: {error}. Trying with the current one."
                        ),
                        Tone::Warning,
                    )),
                    BookingEvent::RapidFireStarted => {
                        job.phase = JobPhase::RapidFire;
                        Some((
                            "Registration is open. Trying to get you a spot…".to_string(),
                            Tone::Info,
                        ))
                    }
                    BookingEvent::Attempt { attempt, error } => {
                        job.attempts = attempt;
                        Some((format!("Attempt {attempt}: {error}"), Tone::Error))
                    }
                    BookingEvent::NewError { attempt, .. } => {
                        job.attempts = job.attempts.max(attempt);
                        None
                    }
                };
                if let Some((text, tone)) = line {
                    job.log.push(LogLine {
                        at: Utc::now(),
                        text,
                        tone,
                    });
                }
                Task::none()
            }
            Message::BookingFinished(id, outcome) => {
                let Some(job) = self.jobs.iter_mut().find(|j| j.id == id) else {
                    return Task::none();
                };
                job.phase = JobPhase::Done;
                job.handle = None;
                let name = job.class.item.name.clone();
                let (text, tone) = match &outcome {
                    BookingOutcome::Booked { attempts, .. } => {
                        job.attempts = *attempts;
                        (format!("Booked on attempt {attempts}."), Tone::Success)
                    }
                    BookingOutcome::AlreadyBooked => (
                        "You were already booked on this class.".to_string(),
                        Tone::Warning,
                    ),
                    BookingOutcome::TimedOut { attempts, .. } => {
                        job.attempts = *attempts;
                        (format!("Gave up after {attempts} attempts."), Tone::Error)
                    }
                    BookingOutcome::Failed(error) => (error.clone(), Tone::Error),
                };
                job.log.push(LogLine {
                    at: Utc::now(),
                    text: text.clone(),
                    tone,
                });
                job.outcome = Some(outcome);
                let club_id = job.club.id;
                let forget = forget_scheduled(
                    self.schedule_store.clone(),
                    job.email.clone(),
                    job.class.item.id,
                );
                self.toast(tone, format!("{name}: {text}"));
                let save = self.save_current_token();
                let upcoming = self.refresh_upcoming();
                let classes = match self.club.clone() {
                    Some(club) if club.id == club_id => {
                        self.classes_loading = true;
                        Task::perform(load_classes(self.client.clone(), club_id), move |r| {
                            Message::ClassesLoaded(club_id, r)
                        })
                    }
                    _ => Task::none(),
                };
                Task::batch([save, upcoming, classes, forget])
            }
            Message::CancelJob(id) => {
                let Some(job) = self.jobs.iter_mut().find(|j| j.id == id) else {
                    return Task::none();
                };
                if let Some(handle) = job.handle.take() {
                    handle.abort();
                }
                let name = job.class.item.name.clone();
                let forget = forget_scheduled(
                    self.schedule_store.clone(),
                    job.email.clone(),
                    job.class.item.id,
                );
                self.jobs.retain(|j| j.id != id);
                if self.page == Page::Job(id) {
                    self.page = Page::Bookings;
                }
                self.toast(Tone::Info, format!("Stopped booking {name}."));
                forget
            }
            Message::DismissJob(id) => {
                self.jobs.retain(|j| j.id != id);
                if self.page == Page::Job(id) {
                    self.page = Page::Bookings;
                }
                Task::none()
            }
            Message::ScheduledRestored(email, result) => {
                if self.current.as_ref().map(|a| a.email.as_str()) != Some(email.as_str()) {
                    return Task::none();
                }
                let saved = match result {
                    Ok(saved) => saved,
                    Err(error) => {
                        self.toast(
                            Tone::Warning,
                            format!("Could not read your scheduled bookings: {error}"),
                        );
                        return Task::none();
                    }
                };
                let now = Utc::now();
                let mut tasks = Vec::new();
                let mut resumed = 0;
                let mut missed = Vec::new();
                for booking in saved {
                    let class_id = booking.class.id;
                    let resume = booking.resume(now);
                    let entry = booking.entry();
                    match (resume, entry) {
                        (Resume::Missed, _) | (_, None) => {
                            missed.push(booking.class.name.clone());
                            tasks.push(forget_scheduled(
                                self.schedule_store.clone(),
                                email.clone(),
                                class_id,
                            ));
                        }
                        _ if self.job_for_class(class_id).is_some() => {}
                        (Resume::Wait, Some(entry)) => {
                            resumed += 1;
                            tasks.push(self.start_job(
                                booking.club,
                                entry,
                                booking.opens_at,
                                "Scheduled again after the app was reopened. Waiting for registration to open.".into(),
                            ));
                        }
                        (Resume::BookNow, Some(entry)) => {
                            resumed += 1;
                            tasks.push(self.start_job(
                                booking.club,
                                entry,
                                None,
                                "Registration opened while the app was closed. Booking now…".into(),
                            ));
                        }
                    }
                }
                let mut notes = Vec::new();
                if resumed > 0 {
                    notes.push(format!("Picked up {resumed} scheduled booking(s)."));
                }
                if !missed.is_empty() {
                    notes.push(format!(
                        "Removed {} that started while the app was closed: {}.",
                        missed.len(),
                        missed.join(", ")
                    ));
                }
                if !notes.is_empty() {
                    let tone = if missed.is_empty() {
                        Tone::Info
                    } else {
                        Tone::Warning
                    };
                    self.sticky_toast(tone, notes.join(" "));
                }
                Task::batch(tasks)
            }
            Message::CancelBooking(activity_id) => {
                if self.cancel.is_some() {
                    return Task::none();
                }
                let Some(activity) = self.upcoming.iter().find(|a| a.id == activity_id).cloned()
                else {
                    return Task::none();
                };
                let Some(user_id) = activity.user_id().filter(|_| activity.cancellable()) else {
                    self.toast(
                        Tone::Warning,
                        format!(
                            "Zdrofit does not allow cancelling {} anymore.",
                            activity.name
                        ),
                    );
                    return Task::none();
                };
                self.cancel = Some(CancelFlow {
                    activity,
                    phase: CancelPhase::Checking,
                });
                Task::perform(
                    with_reauth(self.client.clone(), move |c| async move {
                        c.cancellation_summary(activity_id, user_id).await
                    }),
                    move |result| Message::CancellationChecked(activity_id, result),
                )
            }
            Message::CancellationChecked(activity_id, result) => {
                let Some(flow) = self
                    .cancel
                    .as_mut()
                    .filter(|f| f.activity.id == activity_id)
                else {
                    return Task::none();
                };
                match result {
                    Ok(summary) => flow.phase = CancelPhase::Confirm(summary.lines()),
                    Err(error) => {
                        self.cancel = None;
                        self.toast(
                            Tone::Error,
                            format!("Could not check the cancellation rules: {error}"),
                        );
                    }
                }
                Task::none()
            }
            Message::KeepBooking => {
                self.cancel = None;
                Task::none()
            }
            Message::ConfirmCancel => {
                let Some(flow) = self
                    .cancel
                    .as_mut()
                    .filter(|f| matches!(f.phase, CancelPhase::Confirm(_)))
                else {
                    return Task::none();
                };
                let (Some(user_id), activity_id) = (flow.activity.user_id(), flow.activity.id)
                else {
                    return Task::none();
                };
                flow.phase = CancelPhase::Cancelling;
                Task::perform(
                    with_reauth(self.client.clone(), move |c| async move {
                        c.cancel_booking(activity_id, user_id).await
                    }),
                    move |result| Message::BookingCancelled(activity_id, result),
                )
            }
            Message::BookingCancelled(activity_id, result) => {
                let Some(flow) = self.cancel.take().filter(|f| f.activity.id == activity_id) else {
                    return Task::none();
                };
                let name = flow.activity.name.clone();
                match result {
                    Ok(()) => {
                        self.cancelled.retain(|c| c.activity.id != activity_id);
                        self.cancelled.push(Cancelled {
                            activity: flow.activity,
                            at: Utc::now(),
                            check: CancelCheck::Checking,
                        });
                        self.toast(
                            Tone::Info,
                            format!("Zdrofit accepted the cancellation of {name}. Checking your bookings…"),
                        );
                        self.upcoming_loading = true;
                        let verify = Task::perform(load_upcoming(self.client.clone()), move |r| {
                            Message::CancellationVerified(activity_id, r)
                        });
                        match self.club.clone() {
                            Some(club) => Task::batch([verify, self.open_club(club)]),
                            None => verify,
                        }
                    }
                    Err(error) => {
                        self.toast(Tone::Error, format!("Could not cancel {name}: {error}"));
                        self.refresh_upcoming()
                    }
                }
            }
            Message::CancellationVerified(activity_id, result) => {
                self.upcoming_loading = false;
                let Some(record) = self
                    .cancelled
                    .iter_mut()
                    .find(|c| c.activity.id == activity_id)
                else {
                    return Task::none();
                };
                let name = record.activity.name.clone();
                let (tone, text) = match result {
                    Ok(mut upcoming) => {
                        upcoming.sort_by(|a, b| a.start_time.cmp(&b.start_time));
                        let listed = upcoming.iter().any(|a| a.id == activity_id);
                        self.upcoming = upcoming;
                        if listed {
                            record.check = CancelCheck::StillListed;
                            (
                                Tone::Warning,
                                format!(
                                    "Zdrofit still lists {name} in your bookings. Check it on zdrofit.pl."
                                ),
                            )
                        } else {
                            record.check = CancelCheck::Confirmed(Utc::now());
                            (
                                Tone::Success,
                                format!(
                                    "{name} is cancelled. Zdrofit no longer lists it in your bookings."
                                ),
                            )
                        }
                    }
                    Err(error) => {
                        record.check = CancelCheck::Unknown(error.clone());
                        (
                            Tone::Warning,
                            format!(
                                "Zdrofit accepted the cancellation of {name}, but your bookings could not be checked: {error}"
                            ),
                        )
                    }
                };
                self.toast(tone, text);
                Task::none()
            }
        }
    }

    fn view(&self) -> Element<'_, Message> {
        view::root(self)
    }
}
