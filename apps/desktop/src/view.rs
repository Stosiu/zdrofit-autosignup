use chrono::{DateTime, TimeZone, Utc};
use chrono_tz::Europe::Warsaw;
use iced::widget::{
    Column, button, center, checkbox, column, container, row, rule, scrollable, space, text,
    text_input,
};
use iced::{Alignment, Color, Element, Length, Padding};
use zdrofit_core::booking::BookingOutcome;
use zdrofit_core::schedule::{Availability, ClassEntry, format_countdown};
use zdrofit_core::session::{SessionState, session_state, state_from_expiry};

use crate::theme::{self, ACCENT, DANGER, INTER_BOLD, INTER_SEMIBOLD, MUTED, TEXT, WARNING};
use crate::{
    App, BookingPhase, BookingView, ClassesView, ClubsView, LoginForm, Message, Screen, Tone,
    VERSION, icons,
};

fn local<Tz: TimeZone>(at: &DateTime<Tz>) -> DateTime<chrono_tz::Tz> {
    at.with_timezone(&Warsaw)
}

fn tone_color(tone: Tone) -> Color {
    match tone {
        Tone::Info => MUTED,
        Tone::Warning => WARNING,
        Tone::Error => DANGER,
        Tone::Success => ACCENT,
    }
}

fn pill<'a>(label: impl Into<String>, tone: Color) -> Element<'a, Message> {
    container(text(label.into()).size(12).font(INTER_SEMIBOLD))
        .padding(Padding::from([4, 10]))
        .style(theme::pill(tone))
        .into()
}

fn muted<'a>(value: impl Into<String>) -> text::Text<'a> {
    text(value.into()).size(13).color(MUTED)
}

fn title<'a>(value: impl Into<String>) -> text::Text<'a> {
    text(value.into()).size(24).font(INTER_BOLD)
}

fn search_box<'a>(
    placeholder: &str,
    value: &str,
    on_input: fn(String) -> Message,
) -> Element<'a, Message> {
    container(
        row![
            icons::search(),
            text_input(placeholder, value)
                .on_input(on_input)
                .padding(Padding::from([10, 4]))
                .size(14)
                .style(|t, s| {
                    let base = theme::input(t, s);
                    text_input::Style {
                        background: iced::Background::Color(Color::TRANSPARENT),
                        border: iced::Border::default(),
                        ..base
                    }
                }),
        ]
        .spacing(6)
        .align_y(Alignment::Center),
    )
    .padding(Padding::from([0, 12]))
    .style(|t| container::Style {
        background: Some(iced::Background::Color(theme::SURFACE)),
        ..theme::card(t)
    })
    .into()
}

pub fn root(app: &App) -> Element<'_, Message> {
    let mut page = Column::new()
        .spacing(16)
        .padding(24)
        .width(Length::Fill)
        .height(Length::Fill);

    if let Some(update) = &app.update_available {
        page = page.push(
            container(
                row![
                    text(format!(
                        "Version {} is available.",
                        update.version.trim_start_matches('v')
                    ))
                    .size(14),
                    space::horizontal(),
                    button(text("Download").size(13))
                        .style(theme::primary)
                        .padding(Padding::from([6, 12]))
                        .on_press(Message::OpenUrl(update.url.clone())),
                ]
                .align_y(Alignment::Center),
            )
            .padding(Padding::from([8, 14]))
            .style(theme::banner(ACCENT)),
        );
    }

    if let Some(notice) = &app.notice {
        page = page.push(
            container(
                row![
                    text(notice.text.clone()).size(14),
                    space::horizontal(),
                    button(text("Dismiss").size(13))
                        .style(theme::ghost)
                        .on_press(Message::DismissNotice),
                ]
                .align_y(Alignment::Center)
                .spacing(12),
            )
            .padding(Padding::from([8, 14]))
            .style(theme::banner(match notice.tone {
                Tone::Info => MUTED,
                other => tone_color(other),
            })),
        );
    }

    let content: Element<'_, Message> = match &app.screen {
        Screen::Loading(label) => center(muted(label.clone()).size(15)).into(),
        Screen::Accounts => accounts(app),
        Screen::Login(form) => login(app, form),
        Screen::Clubs(view) => column![header(app), clubs(app, view)].spacing(20).into(),
        Screen::Classes(view) => column![header(app), classes(app, view)].spacing(20).into(),
        Screen::Booking(view) => column![header(app), booking(app, view)].spacing(20).into(),
    };

    container(page.push(content))
        .width(Length::Fill)
        .height(Length::Fill)
        .style(|_| container::Style {
            background: Some(iced::Background::Color(theme::BG)),
            text_color: Some(TEXT),
            ..container::Style::default()
        })
        .into()
}

fn brand<'a>() -> Element<'a, Message> {
    row![
        icons::logo(28.0),
        text("zdrofit auto").size(18).font(INTER_BOLD)
    ]
    .spacing(8)
    .align_y(Alignment::Center)
    .into()
}

fn header(app: &App) -> Element<'_, Message> {
    let session = session_state(app.client.token().as_deref(), app.now);
    let session_pill = match session {
        SessionState::Active { expires_at } => pill(
            format!(
                "Session active until {}",
                local(&expires_at).format("%d %b %H:%M")
            ),
            ACCENT,
        ),
        SessionState::ExpiringSoon { expires_at } => pill(
            format!(
                "Session expires in {}, renews before booking",
                format_countdown(expires_at - app.now)
            ),
            WARNING,
        ),
        SessionState::Expired | SessionState::Missing if app.client.has_credentials() => {
            pill("Session expired, will log in again", WARNING)
        }
        SessionState::Expired | SessionState::Missing => pill("Session expired", DANGER),
    };
    let name = app
        .current
        .as_ref()
        .map(|a| a.name.clone())
        .unwrap_or_default();
    row![
        brand(),
        space::horizontal(),
        session_pill,
        row![icons::user(MUTED), text(name).size(14)]
            .spacing(6)
            .align_y(Alignment::Center),
        button(text("Switch account").size(13))
            .style(theme::secondary)
            .padding(Padding::from([6, 12]))
            .on_press(Message::ShowAccounts),
    ]
    .spacing(14)
    .align_y(Alignment::Center)
    .into()
}

fn accounts(app: &App) -> Element<'_, Message> {
    let mut list = Column::new().spacing(10);
    for account in &app.accounts {
        let (label, tone) = match state_from_expiry(account.session_expires_at, app.now) {
            SessionState::Active { .. } => ("Signed in", ACCENT),
            SessionState::ExpiringSoon { .. } => ("Session expiring", WARNING),
            _ => ("Will log in again", MUTED),
        };
        list = list.push(
            container(
                row![
                    icons::user(ACCENT),
                    column![
                        text(account.name.clone()).size(15).font(INTER_SEMIBOLD),
                        muted(account.email.clone())
                    ]
                    .spacing(2),
                    space::horizontal(),
                    pill(label, tone),
                    button(text("Remove").size(13))
                        .style(theme::danger_ghost)
                        .padding(Padding::from([6, 10]))
                        .on_press(Message::RemoveAccount(account.email.clone())),
                    button(text("Continue").size(14).font(INTER_SEMIBOLD))
                        .style(theme::primary)
                        .padding(Padding::from([8, 16]))
                        .on_press(Message::ContinueAs(account.email.clone())),
                ]
                .spacing(12)
                .align_y(Alignment::Center),
            )
            .padding(16)
            .style(theme::card),
        );
    }

    let body = column![
        brand(),
        space::vertical().height(12),
        title("Choose an account"),
        muted("Sessions are checked and renewed automatically. Passwords are stored in the system keychain."),
        space::vertical().height(8),
        list,
        button(text("Add another account").size(14)).style(theme::secondary).padding(Padding::from([10, 16])).on_press(Message::AddAccount),
        space::vertical().height(Length::Fill),
        muted(format!("v{VERSION} · Please use responsibly. Do not abuse.")).size(12),
    ]
    .spacing(10)
    .max_width(640);

    center(body).into()
}

fn login<'a>(app: &'a App, form: &'a LoginForm) -> Element<'a, Message> {
    let submit = button(
        container(
            text(if form.busy { "Logging in…" } else { "Log in" })
                .size(15)
                .font(INTER_SEMIBOLD),
        )
        .center_x(Length::Fill),
    )
    .width(Length::Fill)
    .padding(Padding::from([11, 16]))
    .style(theme::primary)
    .on_press_maybe((!form.busy).then_some(Message::SubmitLogin));

    let mut card = column![
        title("Log in to Zdrofit"),
        muted("Use the same email and password as on zdrofit.pl."),
        space::vertical().height(6),
        text("Email").size(13).color(MUTED),
        text_input("you@example.com", &form.email)
            .on_input(Message::EmailChanged)
            .on_submit(Message::SubmitLogin)
            .padding(11)
            .size(15)
            .style(theme::input),
        text("Password").size(13).color(MUTED),
        text_input("Password", &form.password)
            .secure(true)
            .on_input(Message::PasswordChanged)
            .on_submit(Message::SubmitLogin)
            .padding(11)
            .size(15)
            .style(theme::input),
        checkbox(form.remember)
            .label("Remember this account on this computer")
            .on_toggle(Message::RememberToggled)
            .size(16)
            .text_size(14),
    ]
    .spacing(8);

    if let Some(error) = &form.error {
        card = card.push(text(error.clone()).size(14).color(DANGER));
    }
    card = card.push(space::vertical().height(4)).push(submit);
    if !app.accounts.is_empty() {
        card = card.push(
            container(
                button(text("Back to saved accounts").size(13))
                    .style(theme::ghost)
                    .on_press(Message::ShowAccounts),
            )
            .center_x(Length::Fill),
        );
    }

    center(
        column![
            container(brand()).center_x(Length::Fill),
            container(card).padding(28).style(theme::card),
            container(muted(format!("v{VERSION}")).size(12)).center_x(Length::Fill),
        ]
        .spacing(18)
        .max_width(420),
    )
    .into()
}

fn clubs<'a>(app: &'a App, view: &'a ClubsView) -> Element<'a, Message> {
    let favorites = app
        .current
        .as_ref()
        .map(|a| a.favorite_club_ids.as_slice())
        .unwrap_or_default();
    let query = view.query.to_lowercase();
    let mut clubs: Vec<_> = app
        .clubs
        .iter()
        .filter(|c| query.is_empty() || c.full_name.to_lowercase().contains(&query))
        .collect();
    clubs.sort_by_key(|c| !favorites.contains(&c.id));

    let mut list = Column::new().spacing(6);
    for club in clubs {
        let favorite = favorites.contains(&club.id);
        let city = club
            .city
            .as_ref()
            .map(|c| c.name.clone())
            .unwrap_or_default();
        let address = club.address.clone().unwrap_or_default();
        list = list.push(
            row![
                button(icons::star(
                    favorite,
                    if favorite { WARNING } else { MUTED }
                ))
                .style(theme::ghost)
                .padding(10)
                .on_press(Message::ToggleFavorite(club.id)),
                button(
                    row![
                        text(club.full_name.clone()).size(15),
                        space::horizontal(),
                        muted(
                            [address, city]
                                .into_iter()
                                .filter(|s| !s.is_empty())
                                .collect::<Vec<_>>()
                                .join(", ")
                        ),
                    ]
                    .align_y(Alignment::Center),
                )
                .width(Length::Fill)
                .padding(Padding::from([12, 14]))
                .style(theme::row_button(false))
                .on_press(Message::SelectClub(club.id)),
            ]
            .spacing(4)
            .align_y(Alignment::Center),
        );
    }

    let body: Element<'_, Message> = if view.loading {
        center(muted("Loading clubs…")).into()
    } else if app.clubs.is_empty() {
        center(muted("No clubs available.")).into()
    } else {
        scrollable(list.padding(Padding {
            right: 14.0,
            ..Padding::ZERO
        }))
        .height(Length::Fill)
        .into()
    };

    column![
        row![
            title("Select a club"),
            space::horizontal(),
            muted("Star a club to keep it on top")
        ]
        .align_y(Alignment::Center),
        search_box("Search clubs", &view.query, Message::ClubQuery),
        body,
    ]
    .spacing(14)
    .into()
}

fn availability_badge<'a>(
    availability: Availability,
    entry: &ClassEntry,
    now: DateTime<Utc>,
) -> Element<'a, Message> {
    match availability {
        Availability::Bookable => pill("Open", ACCENT),
        Availability::Waitlist => pill("Waitlist", WARNING),
        Availability::Full => pill("Full", MUTED),
        Availability::OpensLater { opens_at } => pill(
            format!(
                "Opens in {}",
                format_countdown(opens_at.with_timezone(&Utc) - now)
            ),
            theme::TEXT,
        ),
        Availability::Unavailable => pill(
            entry
                .item
                .status_reason
                .clone()
                .unwrap_or_else(|| entry.item.status.clone()),
            MUTED,
        ),
    }
}

fn classes<'a>(app: &'a App, view: &'a ClassesView) -> Element<'a, Message> {
    let toolbar = row![
        button(
            row![icons::back(), text("Clubs").size(13)]
                .spacing(4)
                .align_y(Alignment::Center)
        )
        .style(theme::ghost)
        .padding(Padding::from([6, 10]))
        .on_press(Message::ShowClubs),
        title(view.club.full_name.clone()).size(22),
        space::horizontal(),
        button(
            row![icons::refresh(), text("Refresh").size(13)]
                .spacing(6)
                .align_y(Alignment::Center)
        )
        .style(theme::secondary)
        .padding(Padding::from([6, 12]))
        .on_press_maybe((!view.loading).then_some(Message::RefreshClasses)),
    ]
    .spacing(10)
    .align_y(Alignment::Center);

    let mut days: Vec<_> = view.classes.iter().map(ClassEntry::date).collect();
    days.dedup();
    let tabs = days.into_iter().fold(row![].spacing(8), |tabs, day| {
        let selected = view.day == Some(day);
        tabs.push(
            button(
                column![
                    text(day.format("%a").to_string()).size(12),
                    text(day.format("%d %b").to_string())
                        .size(15)
                        .font(INTER_SEMIBOLD),
                ]
                .align_x(Alignment::Center)
                .spacing(2),
            )
            .padding(Padding::from([8, 16]))
            .style(theme::row_button(selected))
            .on_press(Message::SelectDay(day)),
        )
    });

    let query = view.query.to_lowercase();
    let visible: Vec<&ClassEntry> = view
        .classes
        .iter()
        .filter(|c| Some(c.date()) == view.day)
        .filter(|c| {
            query.is_empty()
                || c.item.name.to_lowercase().contains(&query)
                || c.item
                    .trainer
                    .as_deref()
                    .unwrap_or_default()
                    .to_lowercase()
                    .contains(&query)
        })
        .collect();

    let mut list = Column::new().spacing(8);
    for entry in &visible {
        let availability = entry.availability(app.now);
        let action: Element<'_, Message> = match availability {
            Availability::Bookable => {
                button(text("Book").size(14).font(INTER_SEMIBOLD)).style(theme::primary)
            }
            Availability::Waitlist => {
                button(text("Join waitlist").size(14).font(INTER_SEMIBOLD)).style(theme::primary)
            }
            Availability::OpensLater { .. } => {
                button(text("Auto-book").size(14).font(INTER_SEMIBOLD)).style(theme::secondary)
            }
            _ => button(text("Book").size(14)).style(theme::secondary),
        }
        .padding(Padding::from([8, 14]))
        .width(124)
        .on_press_maybe(
            availability
                .can_schedule()
                .then_some(Message::Book(entry.item.id)),
        )
        .into();
        let spots = format!(
            "{}/{} spots",
            entry.item.booking_indicator.available.max(0),
            entry.item.booking_indicator.limit
        );
        list = list.push(
            container(
                row![
                    text(local(&entry.starts_at).format("%H:%M").to_string())
                        .size(18)
                        .font(INTER_BOLD)
                        .width(64),
                    column![
                        text(entry.item.name.clone()).size(15).font(INTER_SEMIBOLD),
                        muted(entry.item.trainer.clone().unwrap_or_default()),
                    ]
                    .spacing(2)
                    .width(Length::Fill),
                    muted(spots).width(90),
                    container(availability_badge(availability, entry, app.now))
                        .width(170)
                        .align_right(170),
                    action,
                ]
                .spacing(14)
                .align_y(Alignment::Center),
            )
            .padding(Padding::from([12, 16]))
            .style(theme::card),
        );
    }

    let body: Element<'_, Message> = if view.loading && view.classes.is_empty() {
        center(muted("Loading classes…")).into()
    } else if view.classes.is_empty() {
        center(muted("No upcoming classes in this club.")).into()
    } else if visible.is_empty() {
        center(muted("No classes match your search on this day.")).into()
    } else {
        scrollable(list.padding(Padding {
            right: 14.0,
            ..Padding::ZERO
        }))
        .height(Length::Fill)
        .into()
    };

    column![
        toolbar,
        scrollable(tabs).direction(scrollable::Direction::Horizontal(
            scrollable::Scrollbar::new().width(4).scroller_width(4)
        )),
        search_box(
            "Search by class or trainer",
            &view.query,
            Message::ClassQuery
        ),
        body,
    ]
    .spacing(14)
    .into()
}

fn booking<'a>(app: &'a App, view: &'a BookingView) -> Element<'a, Message> {
    let starts = local(&view.class.starts_at);
    let summary = column![
        text(view.class.item.name.clone()).size(26).font(INTER_BOLD),
        muted(format!(
            "{} · {}{}",
            starts.format("%A %d %B, %H:%M"),
            view.club.full_name,
            view.class
                .item
                .trainer
                .as_ref()
                .map(|t| format!(" · {t}"))
                .unwrap_or_default()
        ))
        .size(14),
    ]
    .spacing(4);

    let status: Element<'_, Message> = match (view.phase, &view.outcome) {
        (BookingPhase::Waiting, _) => {
            let opens_at = view.opens_at.unwrap_or(app.now);
            column![
                muted("Registration opens in"),
                text(format_countdown(opens_at - app.now)).size(56).font(INTER_BOLD),
                muted(format!("{} (48 h before the class)", local(&opens_at).format("%A %d %B at %H:%M:%S"))),
                space::vertical().height(6),
                text("Keep this window open and the computer awake. The session is renewed a minute before registration opens.")
                    .size(13)
                    .color(WARNING),
            ]
            .spacing(4)
            .into()
        }
        (BookingPhase::Booking, _) => text("Booking…").size(40).font(INTER_BOLD).into(),
        (BookingPhase::RapidFire, _) => column![
            muted("Registration is open"),
            text(format!("Attempt {}", view.attempts.max(1)))
                .size(48)
                .font(INTER_BOLD)
                .color(WARNING),
        ]
        .spacing(4)
        .into(),
        (BookingPhase::Done, Some(BookingOutcome::Booked { attempts, elapsed })) => row![
            icons::check(56.0),
            column![
                text("Booked!").size(44).font(INTER_BOLD).color(ACCENT),
                muted(format!(
                    "{} as {} · {} attempt{} in {:.1} s",
                    starts.format("%a %d %b %H:%M"),
                    app.current
                        .as_ref()
                        .map(|a| a.name.as_str())
                        .unwrap_or_default(),
                    attempts,
                    if *attempts == 1 { "" } else { "s" },
                    elapsed.as_secs_f32()
                )),
            ]
            .spacing(4),
        ]
        .spacing(16)
        .align_y(Alignment::Center)
        .into(),
        (BookingPhase::Done, Some(BookingOutcome::AlreadyBooked)) => {
            text("You are already booked on this class.")
                .size(28)
                .font(INTER_BOLD)
                .color(WARNING)
                .into()
        }
        (BookingPhase::Done, Some(BookingOutcome::TimedOut { attempts, errors })) => {
            let mut summary = column![
                text(format!("No luck after {attempts} attempts"))
                    .size(28)
                    .font(INTER_BOLD)
                    .color(DANGER)
            ]
            .spacing(4);
            for (error, count) in errors {
                summary = summary.push(muted(format!("{count}× {error}")));
            }
            summary.into()
        }
        (BookingPhase::Done, Some(BookingOutcome::Failed(error))) => column![
            text("Booking failed")
                .size(28)
                .font(INTER_BOLD)
                .color(DANGER),
            text(error.clone()).size(14),
        ]
        .spacing(4)
        .into(),
        (BookingPhase::Done, None) => space::horizontal().into(),
    };

    let actions: Element<'_, Message> = if view.phase == BookingPhase::Done {
        button(text("Back to classes").size(14).font(INTER_SEMIBOLD))
            .style(theme::primary)
            .padding(Padding::from([10, 18]))
            .on_press(Message::BackToClasses)
            .into()
    } else {
        button(text("Cancel").size(14))
            .style(theme::danger_ghost)
            .padding(Padding::from([10, 18]))
            .on_press(Message::CancelBooking)
            .into()
    };

    let log = view
        .log
        .iter()
        .rev()
        .fold(Column::new().spacing(6), |log, line| {
            log.push(
                row![
                    text(local(&line.at).format("%H:%M:%S").to_string())
                        .size(12)
                        .color(MUTED)
                        .width(64),
                    text(line.text.clone()).size(13).color(match line.tone {
                        Tone::Info => TEXT,
                        other => tone_color(other),
                    }),
                ]
                .spacing(8),
            )
        });

    column![
        container(
            column![
                summary,
                rule::horizontal(1).style(|t| rule::Style {
                    color: theme::BORDER,
                    ..rule::default(t)
                }),
                status,
                actions
            ]
            .spacing(20)
        )
        .padding(28)
        .width(Length::Fill)
        .style(theme::card),
        text("Activity").size(13).font(INTER_SEMIBOLD).color(MUTED),
        scrollable(log).height(Length::Fill),
    ]
    .spacing(12)
    .into()
}
