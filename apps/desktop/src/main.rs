#![cfg_attr(windows, windows_subsystem = "windows")]

mod icons;
mod theme;
mod view;

use chrono::{DateTime, NaiveDate, Utc};
use iced::futures::SinkExt;
use iced::task::Handle;
use iced::{Element, Size, Subscription, Task, Theme, time, window};
use zdrofit_core::accounts::{self, Account, AccountStore, Secrets};
use zdrofit_core::booking::{self, BookingEvent, BookingOutcome, BookingPlan};
use zdrofit_core::client::{ApiError, BASE_URL, Credentials, ZdrofitClient};
use zdrofit_core::schedule::{self, Availability, ClassEntry};
use zdrofit_core::session::{session_state, token_expiry};
use zdrofit_core::types::Club;
use zdrofit_core::updater::{self, Update};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
const SCHEDULE_DAYS: u8 = 7;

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
            size: Size::new(980.0, 700.0),
            min_size: Some(Size::new(760.0, 560.0)),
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
    accounts: Vec<Account>,
    current: Option<Account>,
    remembered: bool,
    clubs: Vec<Club>,
    screen: Screen,
    notice: Option<Notice>,
    update_available: Option<Update>,
    now: DateTime<Utc>,
}

pub enum Screen {
    Loading(String),
    Accounts,
    Login(LoginForm),
    Clubs(ClubsView),
    Classes(ClassesView),
    Booking(Box<BookingView>),
}

#[derive(Default)]
pub struct LoginForm {
    pub email: String,
    pub password: String,
    pub remember: bool,
    pub busy: bool,
    pub error: Option<String>,
}

#[derive(Default)]
pub struct ClubsView {
    pub query: String,
    pub loading: bool,
}

pub struct ClassesView {
    pub club: Club,
    pub classes: Vec<ClassEntry>,
    pub loading: bool,
    pub day: Option<NaiveDate>,
    pub query: String,
}

pub struct BookingView {
    pub club: Club,
    pub class: ClassEntry,
    pub opens_at: Option<DateTime<Utc>>,
    pub phase: BookingPhase,
    pub attempts: u32,
    pub log: Vec<LogLine>,
    pub outcome: Option<BookingOutcome>,
    handle: Option<Handle>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BookingPhase {
    Booking,
    Waiting,
    RapidFire,
    Done,
}

pub struct LogLine {
    pub at: DateTime<Utc>,
    pub text: String,
    pub tone: Tone,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tone {
    Info,
    Warning,
    Error,
    Success,
}

pub struct Notice {
    pub text: String,
    pub tone: Tone,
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
    UpdateChecked(Option<Update>),
    OpenUrl(String),
    DismissNotice,
    ContinueAs(String),
    RemoveAccount(String),
    AccountRemoved(Result<Vec<Account>, String>),
    AddAccount,
    ShowAccounts,
    EmailChanged(String),
    PasswordChanged(String),
    RememberToggled(bool),
    SubmitLogin,
    SignedIn(Result<SignedIn, String>),
    RestoreFailed(String, String),
    ClubsLoaded(Result<Vec<Club>, String>),
    ClubQuery(String),
    ToggleFavorite(i64),
    SelectClub(i64),
    ShowClubs,
    ClassesLoaded(Result<Vec<ClassEntry>, String>),
    RefreshClasses,
    SelectDay(NaiveDate),
    ClassQuery(String),
    Book(i64),
    Booking(BookingEvent),
    BookingFinished(BookingOutcome),
    CancelBooking,
    BackToClasses,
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

async fn load_classes(client: ZdrofitClient, club_id: i64) -> Result<Vec<ClassEntry>, String> {
    let response = match client.weekly_classes(club_id, SCHEDULE_DAYS).await {
        Err(ApiError::Unauthorized) if client.refresh_session().await.is_ok() => {
            client.weekly_classes(club_id, SCHEDULE_DAYS).await
        }
        other => other,
    }
    .map_err(|e| e.to_string())?;
    Ok(schedule::upcoming_classes(response, Utc::now()))
}

fn booking_task(client: ZdrofitClient, plan: BookingPlan) -> Task<Message> {
    Task::run(
        iced::stream::channel(64, async move |mut output| {
            let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
            let run = booking::run(client, plan, tx);
            tokio::pin!(run);
            let outcome = loop {
                tokio::select! {
                    Some(event) = rx.recv() => {
                        let _ = output.send(Message::Booking(event)).await;
                    }
                    outcome = &mut run => break outcome,
                }
            };
            while let Ok(event) = rx.try_recv() {
                let _ = output.send(Message::Booking(event)).await;
            }
            let _ = output.send(Message::BookingFinished(outcome)).await;
        }),
        |message| message,
    )
}

impl App {
    fn boot() -> (Self, Task<Message>) {
        let store = AccountStore::default_location();
        let app = Self {
            client: ZdrofitClient::new(BASE_URL),
            store: store.clone(),
            accounts: Vec::new(),
            current: None,
            remembered: false,
            clubs: Vec::new(),
            screen: Screen::Loading("Loading saved accounts…".into()),
            notice: None,
            update_available: None,
            now: Utc::now(),
        };
        let boot = Task::perform(blocking(move || boot_store(store)), Message::Booted);
        let update = Task::perform(
            async { updater::check(VERSION).await.ok().flatten() },
            Message::UpdateChecked,
        );
        (app, Task::batch([boot, update]))
    }

    fn title(&self) -> String {
        "Zdrofit Auto".into()
    }

    fn theme(&self) -> Theme {
        theme::theme()
    }

    fn subscription(&self) -> Subscription<Message> {
        time::every(std::time::Duration::from_secs(1)).map(|_| Message::Tick)
    }

    fn notify(&mut self, tone: Tone, text: impl Into<String>) {
        self.notice = Some(Notice {
            text: text.into(),
            tone,
        });
    }

    fn show_login(&mut self, email: String, error: Option<String>) {
        self.screen = Screen::Login(LoginForm {
            email,
            remember: true,
            error,
            ..LoginForm::default()
        });
    }

    fn open_clubs(&mut self) -> Task<Message> {
        if !self.clubs.is_empty() {
            self.screen = Screen::Clubs(ClubsView::default());
            return Task::none();
        }
        self.screen = Screen::Clubs(ClubsView {
            loading: true,
            ..ClubsView::default()
        });
        let client = self.client.clone();
        Task::perform(
            async move { client.clubs().await.map_err(|e| e.to_string()) },
            Message::ClubsLoaded,
        )
    }

    fn open_classes(&mut self, club: Club) -> Task<Message> {
        let club_id = club.id;
        self.screen = Screen::Classes(ClassesView {
            club,
            classes: Vec::new(),
            loading: true,
            day: None,
            query: String::new(),
        });
        Task::perform(
            load_classes(self.client.clone(), club_id),
            Message::ClassesLoaded,
        )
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

    fn update(&mut self, message: Message) -> Task<Message> {
        match message {
            Message::Tick => {
                self.now = Utc::now();
                Task::none()
            }
            Message::Booted(boot) => {
                self.accounts = boot.accounts;
                if let Some(error) = boot.error {
                    self.notify(Tone::Warning, error);
                } else if boot.imported > 0 {
                    self.notify(
                        Tone::Info,
                        format!("Imported {} account(s) from the old CLI. Passwords now live in the system keychain.", boot.imported),
                    );
                }
                if self.accounts.is_empty() {
                    self.show_login(String::new(), None);
                } else {
                    self.screen = Screen::Accounts;
                }
                Task::none()
            }
            Message::UpdateChecked(update) => {
                self.update_available = update;
                Task::none()
            }
            Message::OpenUrl(url) => {
                if let Err(err) = open::that_detached(&url) {
                    self.notify(Tone::Error, format!("Could not open {url}: {err}"));
                }
                Task::none()
            }
            Message::DismissNotice => {
                self.notice = None;
                Task::none()
            }
            Message::ContinueAs(email) => {
                let Some(account) = self.accounts.iter().find(|a| a.email == email).cloned() else {
                    return Task::none();
                };
                self.notice = None;
                self.client = ZdrofitClient::new(BASE_URL);
                self.clubs.clear();
                self.screen = Screen::Loading(format!("Checking session for {}…", account.name));
                let client = self.client.clone();
                Task::perform(
                    restore_session(client, account),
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
                    Err(error) => self.notify(Tone::Error, error),
                }
                Task::none()
            }
            Message::AddAccount => {
                self.show_login(String::new(), None);
                Task::none()
            }
            Message::ShowAccounts => {
                self.current = None;
                self.client = ZdrofitClient::new(BASE_URL);
                self.screen = if self.accounts.is_empty() {
                    Screen::Login(LoginForm {
                        remember: true,
                        ..LoginForm::default()
                    })
                } else {
                    Screen::Accounts
                };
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
                if email.is_empty() || form.password.is_empty() || form.busy {
                    form.error = Some("Enter your Zdrofit email and password.".into());
                    return Task::none();
                }
                form.busy = true;
                form.error = None;
                self.client = ZdrofitClient::new(BASE_URL);
                self.clubs.clear();
                Task::perform(
                    sign_in(
                        self.client.clone(),
                        email,
                        form.password.clone(),
                        form.remember,
                    ),
                    Message::SignedIn,
                )
            }
            Message::SignedIn(Ok(signed_in)) => {
                let email = signed_in.account.email.clone();
                if signed_in.remembered {
                    let stored = self.accounts.iter().find(|a| a.email == email).cloned();
                    let account = match stored {
                        Some(existing) => Account {
                            name: signed_in.account.name.clone(),
                            session_expires_at: signed_in.account.session_expires_at,
                            ..existing
                        },
                        None => signed_in.account.clone(),
                    };
                    match self.accounts.iter_mut().find(|a| a.email == email) {
                        Some(slot) => *slot = account.clone(),
                        None => self.accounts.push(account.clone()),
                    }
                    self.current = Some(account);
                } else {
                    self.current = Some(signed_in.account);
                }
                self.remembered = signed_in.remembered;
                let save = self.save_current_token();
                Task::batch([self.open_clubs(), save])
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
            Message::ClubsLoaded(result) => {
                match result {
                    Ok(clubs) => {
                        self.clubs = clubs;
                        self.clubs.sort_by(|a, b| a.full_name.cmp(&b.full_name));
                    }
                    Err(error) => {
                        self.notify(Tone::Error, format!("Could not load clubs: {error}"))
                    }
                }
                if let Screen::Clubs(view) = &mut self.screen {
                    view.loading = false;
                }
                Task::none()
            }
            Message::ClubQuery(query) => {
                if let Screen::Clubs(view) = &mut self.screen {
                    view.query = query;
                }
                Task::none()
            }
            Message::ToggleFavorite(club_id) => {
                let Some(account) = self.current.as_mut() else {
                    return Task::none();
                };
                if let Some(index) = account
                    .favorite_club_ids
                    .iter()
                    .position(|id| *id == club_id)
                {
                    account.favorite_club_ids.remove(index);
                } else {
                    account.favorite_club_ids.push(club_id);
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
                    Some(club) => self.open_classes(club),
                    None => Task::none(),
                }
            }
            Message::ShowClubs => self.open_clubs(),
            Message::ClassesLoaded(result) => {
                let Screen::Classes(view) = &mut self.screen else {
                    return Task::none();
                };
                view.loading = false;
                match result {
                    Ok(classes) => {
                        view.day = view
                            .day
                            .filter(|d| classes.iter().any(|c| c.date() == *d))
                            .or_else(|| classes.first().map(ClassEntry::date));
                        view.classes = classes;
                    }
                    Err(error) => {
                        self.notify(Tone::Error, format!("Could not load classes: {error}"))
                    }
                }
                Task::none()
            }
            Message::RefreshClasses => {
                let Screen::Classes(view) = &mut self.screen else {
                    return Task::none();
                };
                view.loading = true;
                Task::perform(
                    load_classes(self.client.clone(), view.club.id),
                    Message::ClassesLoaded,
                )
            }
            Message::SelectDay(day) => {
                if let Screen::Classes(view) = &mut self.screen {
                    view.day = Some(day);
                }
                Task::none()
            }
            Message::ClassQuery(query) => {
                if let Screen::Classes(view) = &mut self.screen {
                    view.query = query;
                }
                Task::none()
            }
            Message::Book(class_id) => {
                let Screen::Classes(view) = &self.screen else {
                    return Task::none();
                };
                let Some(class) = view.classes.iter().find(|c| c.item.id == class_id).cloned()
                else {
                    return Task::none();
                };
                let availability = class.availability(Utc::now());
                if !availability.can_schedule() {
                    return Task::none();
                }
                let opens_at = match availability {
                    Availability::OpensLater { opens_at } => Some(opens_at.with_timezone(&Utc)),
                    _ => None,
                };
                let plan = BookingPlan {
                    class_id,
                    club_id: view.club.id,
                    opens_at,
                };
                let (task, handle) = booking_task(self.client.clone(), plan).abortable();
                let first = if opens_at.is_some() {
                    "Waiting for registration to open."
                } else {
                    "Booking…"
                };
                self.screen = Screen::Booking(Box::new(BookingView {
                    club: view.club.clone(),
                    class,
                    opens_at,
                    phase: if opens_at.is_some() {
                        BookingPhase::Waiting
                    } else {
                        BookingPhase::Booking
                    },
                    attempts: 0,
                    log: vec![LogLine {
                        at: Utc::now(),
                        text: first.into(),
                        tone: Tone::Info,
                    }],
                    outcome: None,
                    handle: Some(handle),
                }));
                task
            }
            Message::Booking(event) => {
                let Screen::Booking(view) = &mut self.screen else {
                    return Task::none();
                };
                let now = Utc::now();
                let line = match event {
                    BookingEvent::Waiting => None,
                    BookingEvent::SessionRefreshed => {
                        Some(("Session refreshed, ready to book.".to_string(), Tone::Info))
                    }
                    BookingEvent::SessionRefreshFailed(error) => Some((
                        format!(
                            "Could not refresh the session: {error}. Trying with the current one."
                        ),
                        Tone::Warning,
                    )),
                    BookingEvent::RapidFireStarted => {
                        view.phase = BookingPhase::RapidFire;
                        Some((
                            "Registration is open. Booking every 0.5 s for up to 3 minutes."
                                .to_string(),
                            Tone::Info,
                        ))
                    }
                    BookingEvent::Attempt { attempt, error } => {
                        view.attempts = attempt;
                        Some((format!("Attempt {attempt}: {error}"), Tone::Error))
                    }
                    BookingEvent::NewError { attempt, error } => {
                        view.attempts = view.attempts.max(attempt);
                        Some((
                            format!("New error at attempt {attempt}: {error}"),
                            Tone::Warning,
                        ))
                    }
                };
                if let Some((text, tone)) = line {
                    view.log.push(LogLine {
                        at: now,
                        text,
                        tone,
                    });
                }
                Task::none()
            }
            Message::BookingFinished(outcome) => {
                let Screen::Booking(view) = &mut self.screen else {
                    return Task::none();
                };
                view.phase = BookingPhase::Done;
                view.handle = None;
                let (text, tone) = match &outcome {
                    BookingOutcome::Booked { attempts, .. } => {
                        view.attempts = *attempts;
                        (format!("Booked on attempt {attempts}."), Tone::Success)
                    }
                    BookingOutcome::AlreadyBooked => (
                        "You were already booked on this class.".to_string(),
                        Tone::Warning,
                    ),
                    BookingOutcome::TimedOut { attempts, .. } => {
                        view.attempts = *attempts;
                        (format!("Gave up after {attempts} attempts."), Tone::Error)
                    }
                    BookingOutcome::Failed(error) => (error.clone(), Tone::Error),
                };
                view.log.push(LogLine {
                    at: Utc::now(),
                    text,
                    tone,
                });
                view.outcome = Some(outcome);
                self.save_current_token()
            }
            Message::CancelBooking => {
                if let Screen::Booking(view) = &mut self.screen {
                    if let Some(handle) = view.handle.take() {
                        handle.abort();
                    }
                    let club = view.club.clone();
                    return self.open_classes(club);
                }
                Task::none()
            }
            Message::BackToClasses => match &self.screen {
                Screen::Booking(view) => {
                    let club = view.club.clone();
                    self.open_classes(club)
                }
                _ => Task::none(),
            },
        }
    }

    fn view(&self) -> Element<'_, Message> {
        view::root(self)
    }
}
