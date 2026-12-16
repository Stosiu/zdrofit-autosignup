use chrono::{DateTime, NaiveDate, TimeDelta, TimeZone, Utc};
use chrono_tz::Europe::Warsaw;
use iced::widget::{
    Column, button, center, checkbox, column, container, progress_bar, row, rule, scrollable,
    space, stack, text, text_input,
};
use iced::{Alignment, Color, Element, Length, Padding};
use zdrofit_core::booking::BookingOutcome;
use zdrofit_core::schedule::{self, Availability, ClassEntry, format_countdown};
use zdrofit_core::session::{SessionState, session_state, state_from_expiry};
use zdrofit_core::types::{Club, MyActivity};

use crate::icons::{self, Icon};
use crate::theme::{
    self, ACCENT, BORDER, DANGER, FAINT, INFO, INTER_BOLD, INTER_SEMIBOLD, MUTED, TEXT, VIOLET,
    WARNING,
};
use crate::{
    App, CancelCheck, CancelFlow, CancelPhase, Cancelled, Job, JobPhase, LoginForm, Message, Page,
    Screen, Tone, UpdateState, VERSION, version_label,
};

const SIDEBAR_WIDTH: f32 = 248.0;

pub fn relative_day(at: DateTime<Utc>, now: DateTime<Utc>) -> String {
    let at = local(&at);
    let day = match (at.date_naive() - local(&now).date_naive()).num_days() {
        0 => "today".to_string(),
        1 => "tomorrow".to_string(),
        _ => at.format("on %A").to_string(),
    };
    format!("{day} at {}", at.format("%H:%M"))
}

pub fn local<Tz: TimeZone>(at: &DateTime<Tz>) -> DateTime<chrono_tz::Tz> {
    at.with_timezone(&Warsaw)
}

fn tone_color(tone: Tone) -> Color {
    match tone {
        Tone::Info => INFO,
        Tone::Success => ACCENT,
        Tone::Warning => WARNING,
        Tone::Error => DANGER,
    }
}

fn tone_icon(tone: Tone) -> Icon {
    match tone {
        Tone::Success => Icon::CheckCircle,
        Tone::Info => Icon::Bolt,
        Tone::Warning | Tone::Error => Icon::Alert,
    }
}

fn muted<'a>(value: impl Into<String>) -> text::Text<'a> {
    text(value.into()).size(13).color(MUTED)
}

fn heading<'a>(value: impl Into<String>) -> text::Text<'a> {
    text(value.into()).size(26).font(INTER_BOLD)
}

fn section_label<'a>(value: impl Into<String>, count: usize) -> Element<'a, Message> {
    row![
        text(value.into().to_uppercase())
            .size(12)
            .font(INTER_SEMIBOLD)
            .color(MUTED),
        container(text(count.to_string()).size(11).font(INTER_SEMIBOLD))
            .padding(Padding::from([1, 7]))
            .style(theme::chip(MUTED)),
    ]
    .spacing(8)
    .align_y(Alignment::Center)
    .into()
}

fn chip<'a>(label: impl Into<String>, tone: Color, glyph: Option<Icon>) -> Element<'a, Message> {
    let mut content = row![].spacing(5).align_y(Alignment::Center);
    if let Some(glyph) = glyph {
        content = content.push(icons::icon(glyph, 13.0, tone));
    }
    container(content.push(text(label.into()).size(12).font(INTER_SEMIBOLD)))
        .padding(Padding::from([4, 10]))
        .style(theme::chip(tone))
        .into()
}

fn icon_label<'a>(glyph: Icon, label: impl Into<String>, color: Color) -> Element<'a, Message> {
    row![
        icons::icon(glyph, 15.0, color),
        text(label.into()).size(13).font(INTER_SEMIBOLD)
    ]
    .spacing(7)
    .align_y(Alignment::Center)
    .into()
}

fn initials(name: &str) -> String {
    name.split_whitespace()
        .filter_map(|w| w.chars().next())
        .take(2)
        .collect::<String>()
        .to_uppercase()
}

fn avatar<'a>(name: &str, size: f32) -> Element<'a, Message> {
    container(text(initials(name)).size(size * 0.38).font(INTER_BOLD))
        .center_x(size)
        .center_y(size)
        .style(theme::avatar(ACCENT))
        .into()
}

fn brand<'a>() -> Element<'a, Message> {
    row![
        icons::logo(30.0),
        column![
            text("Zdrofit Auto").size(16).font(INTER_BOLD),
            text("Class booking").size(11).color(FAINT)
        ]
        .spacing(0)
    ]
    .spacing(10)
    .align_y(Alignment::Center)
    .into()
}

fn search_box<'a>(
    placeholder: &str,
    value: &str,
    on_input: fn(String) -> Message,
) -> Element<'a, Message> {
    container(
        row![
            icons::icon(Icon::Search, 16.0, MUTED),
            text_input(placeholder, value)
                .on_input(on_input)
                .padding(Padding::from([10, 4]))
                .size(14)
                .style(theme::bare_input),
        ]
        .spacing(8)
        .align_y(Alignment::Center),
    )
    .padding(Padding::from([0, 12]))
    .style(theme::search_frame(false))
    .into()
}

fn empty_state<'a>(
    glyph: Icon,
    title: &str,
    hint: &str,
    action: Option<(&str, Message)>,
) -> Element<'a, Message> {
    let mut body = column![
        container(icons::icon(glyph, 26.0, MUTED))
            .center_x(56)
            .center_y(56)
            .style(theme::avatar(MUTED)),
        text(title.to_string()).size(16).font(INTER_SEMIBOLD),
        muted(hint.to_string()).align_x(Alignment::Center),
    ]
    .spacing(10)
    .align_x(Alignment::Center)
    .max_width(360);
    if let Some((label, message)) = action {
        body = body.push(space::vertical().height(4)).push(
            button(text(label.to_string()).size(14).font(INTER_SEMIBOLD))
                .style(theme::primary)
                .padding(Padding::from([9, 16]))
                .on_press(message),
        );
    }
    container(body)
        .center_x(Length::Fill)
        .padding(Padding::from([48, 0]))
        .into()
}

fn scroll<'a>(content: impl Into<Element<'a, Message>>) -> Element<'a, Message> {
    scrollable(container(content).padding(Padding {
        right: 16.0,
        ..Padding::ZERO
    }))
    .height(Length::Fill)
    .into()
}

fn divider<'a>() -> Element<'a, Message> {
    rule::horizontal(1)
        .style(|t| rule::Style {
            color: BORDER,
            ..rule::default(t)
        })
        .into()
}

pub fn root(app: &App) -> Element<'_, Message> {
    let base: Element<'_, Message> = match &app.screen {
        Screen::Loading(label) => center(
            column![icons::logo(52.0), muted(label.clone()).size(14)]
                .spacing(18)
                .align_x(Alignment::Center),
        )
        .into(),
        Screen::Accounts | Screen::Login(_) if app.about_open => container(
            column![
                button(
                    row![icons::icon(Icon::Back, 14.0, MUTED), text("Back").size(13)]
                        .spacing(4)
                        .align_y(Alignment::Center),
                )
                .style(theme::ghost)
                .padding(Padding::from([6, 10]))
                .on_press(Message::ShowAbout(false)),
                scroll(about_cards(app)),
            ]
            .spacing(16)
            .max_width(820),
        )
        .center_x(Length::Fill)
        .padding(Padding {
            top: 24.0,
            bottom: 0.0,
            left: 24.0,
            right: 8.0,
        })
        .into(),
        Screen::Accounts => accounts(app),
        Screen::Login(form) => login(app, form),
        Screen::Main => row![sidebar(app), main_content(app)].into(),
    };

    let base: Element<'_, Message> = container(base)
        .width(Length::Fill)
        .height(Length::Fill)
        .style(theme::page)
        .into();

    let base = match (&app.screen, &app.cancel) {
        (Screen::Main, Some(flow)) if flow.phase != CancelPhase::Checking => {
            stack![base, cancel_dialog(flow)].into()
        }
        _ => base,
    };

    match &app.toast {
        Some(toast) => {
            let tone = tone_color(toast.tone);
            let card = container(
                row![
                    icons::icon(tone_icon(toast.tone), 18.0, tone),
                    text(toast.text.clone()).size(13).width(Length::Fill),
                    button(icons::icon(Icon::Close, 14.0, MUTED))
                        .style(theme::ghost)
                        .padding(6)
                        .on_press(Message::DismissToast),
                ]
                .spacing(12)
                .align_y(Alignment::Center),
            )
            .padding(Padding {
                top: 12.0,
                bottom: 12.0,
                left: 16.0,
                right: 8.0,
            })
            .max_width(420)
            .style(theme::toast(tone));
            stack![
                base,
                container(card)
                    .align_right(Length::Fill)
                    .align_bottom(Length::Fill)
                    .padding(24)
            ]
            .into()
        }
        None => base,
    }
}

fn cancel_dialog(flow: &CancelFlow) -> Element<'_, Message> {
    let activity = &flow.activity;
    let when = schedule::parse_start_time(&activity.start_time)
        .map(|s| s.format("%A %d %B, %H:%M").to_string())
        .unwrap_or_else(|| activity.start_time.clone());
    let place = [Some(when), activity.club.clone()]
        .into_iter()
        .flatten()
        .collect::<Vec<_>>()
        .join("  ·  ");
    let (warnings, busy) = match &flow.phase {
        CancelPhase::Confirm(lines) => (lines.as_slice(), false),
        _ => (&[][..], true),
    };
    let mut body = column![
        text(format!("Cancel {}?", activity.name))
            .size(20)
            .font(INTER_BOLD),
        muted(place).size(13),
    ]
    .spacing(6);
    let rules: Element<'_, Message> = if warnings.is_empty() {
        bullet(
            Icon::CheckCircle,
            ACCENT,
            "Zdrofit reports no fee or limit for cancelling this class now.",
        )
    } else {
        container(
            warnings
                .iter()
                .fold(Column::new().spacing(6), |col, line| {
                    col.push(text(line.clone()).size(13).color(WARNING))
                })
                .push(muted("Zdrofit sent these warnings for this cancellation.").size(12)),
        )
        .padding(12)
        .width(Length::Fill)
        .style(theme::banner(WARNING))
        .into()
    };
    body = body.push(space::vertical().height(10)).push(rules).push(bullet(
        Icon::Alert,
        FAINT,
        if activity.is_stand_by {
            "You leave the waitlist. Zdrofit's cancellation rules apply."
        } else {
            "Your spot goes to the next person on the waitlist. Zdrofit's cancellation rules apply."
        },
    ));
    let actions = row![
        space::horizontal().width(Length::Fill),
        button(text("Keep booking").size(13).font(INTER_SEMIBOLD))
            .style(theme::secondary)
            .padding(Padding::from([9, 16]))
            .on_press_maybe((!busy).then_some(Message::KeepBooking)),
        button(
            text(if busy {
                "Cancelling…"
            } else {
                "Cancel booking"
            })
            .size(13)
            .font(INTER_SEMIBOLD)
        )
        .style(theme::danger)
        .padding(Padding::from([9, 16]))
        .on_press_maybe((!busy).then_some(Message::ConfirmCancel)),
    ]
    .spacing(8);
    container(
        container(column![body, space::vertical().height(8), actions].spacing(12))
            .padding(24)
            .max_width(480)
            .style(theme::panel),
    )
    .center(Length::Fill)
    .style(theme::scrim)
    .into()
}

fn sidebar(app: &App) -> Element<'_, Message> {
    let active_jobs = app.jobs.iter().filter(|j| j.is_active()).count();
    let nav =
        |glyph: Icon, label: &str, page: Page, badge: Option<usize>| -> Element<'_, Message> {
            let selected =
                app.page == page || matches!((app.page, page), (Page::Job(_), Page::Bookings));
            let color = if selected { ACCENT } else { MUTED };
            let mut content = row![
                icons::icon(glyph, 18.0, color),
                text(label.to_string()).size(14).font(INTER_SEMIBOLD),
                space::horizontal()
            ]
            .spacing(12)
            .align_y(Alignment::Center);
            if let Some(count) = badge.filter(|c| *c > 0) {
                content = content.push(
                    container(text(count.to_string()).size(11).font(INTER_BOLD))
                        .padding(Padding::from([1, 7]))
                        .style(theme::chip(if active_jobs > 0 { VIOLET } else { ACCENT })),
                );
            }
            button(content)
                .width(Length::Fill)
                .padding(Padding::from([10, 12]))
                .style(theme::nav_item(selected))
                .on_press(Message::Navigate(page))
                .into()
        };

    let mut items = column![
        container(brand()).padding(Padding {
            top: 4.0,
            bottom: 20.0,
            left: 6.0,
            right: 0.0
        }),
        nav(Icon::Calendar, "Schedule", Page::Schedule, None),
        nav(Icon::Pin, "Clubs", Page::Clubs, None),
        nav(
            Icon::Ticket,
            "My bookings",
            Page::Bookings,
            Some(app.upcoming.len() + active_jobs)
        ),
        nav(Icon::Shield, "About & privacy", Page::About, None),
        space::vertical(),
    ]
    .spacing(4);

    if let Some(panel) = update_panel(app) {
        items = items.push(panel).push(space::vertical().height(8));
    }

    if let Some(account) = &app.current {
        let (status, tone) = match session_state(app.client.token().as_deref(), app.now) {
            SessionState::Active { expires_at } => (
                format!("Session until {}", local(&expires_at).format("%d %b %H:%M")),
                ACCENT,
            ),
            SessionState::ExpiringSoon { .. } => {
                ("Session renews before booking".to_string(), WARNING)
            }
            _ if app.client.has_credentials() => {
                ("Will log in again when needed".to_string(), WARNING)
            }
            _ => ("Session expired".to_string(), DANGER),
        };
        items = items.push(
            container(
                column![
                    row![
                        avatar(&account.name, 36.0),
                        column![
                            text(account.name.clone()).size(14).font(INTER_SEMIBOLD),
                            row![
                                container(space::horizontal().width(6))
                                    .height(6)
                                    .style(theme::avatar(tone)),
                                text(status).size(11).color(MUTED),
                            ]
                            .spacing(6)
                            .align_y(Alignment::Center),
                        ]
                        .spacing(3),
                    ]
                    .spacing(10)
                    .align_y(Alignment::Center),
                    button(icon_label(Icon::Swap, "Switch account", MUTED))
                        .width(Length::Fill)
                        .style(theme::ghost)
                        .padding(Padding::from([7, 8]))
                        .on_press(Message::ShowAccounts),
                ]
                .spacing(10),
            )
            .padding(12)
            .style(theme::panel),
        );
    }

    items = items.push(
        container(text(version_label()).size(11).color(FAINT))
            .center_x(Length::Fill)
            .padding(Padding {
                top: 8.0,
                ..Padding::ZERO
            }),
    );

    container(items)
        .width(SIDEBAR_WIDTH)
        .height(Length::Fill)
        .padding(16)
        .style(theme::sidebar)
        .into()
}

fn main_content(app: &App) -> Element<'_, Message> {
    let page = match app.page {
        Page::Schedule => match &app.club {
            Some(club) => schedule_page(app, club),
            None => clubs_page(app),
        },
        Page::Clubs => clubs_page(app),
        Page::Bookings => bookings_page(app),
        Page::About => about_page(app),
        Page::Job(id) => match app.jobs.iter().find(|j| j.id == id) {
            Some(job) => job_page(app, job),
            None => bookings_page(app),
        },
    };
    container(page)
        .width(Length::Fill)
        .height(Length::Fill)
        .padding(Padding {
            top: 28.0,
            bottom: 0.0,
            left: 32.0,
            right: 16.0,
        })
        .into()
}

fn page_header<'a>(
    title: impl Into<String>,
    subtitle: impl Into<String>,
    actions: Vec<Element<'a, Message>>,
) -> Element<'a, Message> {
    let mut header = row![
        column![heading(title), muted(subtitle).size(14)].spacing(4),
        space::horizontal()
    ]
    .spacing(10)
    .align_y(Alignment::Center);
    for action in actions {
        header = header.push(action);
    }
    container(header)
        .padding(Padding {
            right: 16.0,
            ..Padding::ZERO
        })
        .into()
}

fn toolbar_button<'a>(glyph: Icon, label: &str, message: Option<Message>) -> Element<'a, Message> {
    button(icon_label(glyph, label.to_string(), TEXT))
        .style(theme::secondary)
        .padding(Padding::from([8, 14]))
        .on_press_maybe(message)
        .into()
}

fn club_location(club: &Club) -> String {
    [
        club.address.clone().unwrap_or_default(),
        club.city
            .as_ref()
            .map(|c| c.name.clone())
            .unwrap_or_default(),
    ]
    .into_iter()
    .filter(|s| !s.is_empty())
    .collect::<Vec<_>>()
    .join(", ")
}

fn day_label(day: NaiveDate, today: NaiveDate) -> String {
    match (day - today).num_days() {
        0 => "Today".into(),
        1 => "Tomorrow".into(),
        _ => day.format("%A").to_string(),
    }
}

fn schedule_page<'a>(app: &'a App, club: &'a Club) -> Element<'a, Message> {
    let header = page_header(
        club.full_name.clone(),
        club_location(club),
        vec![
            toolbar_button(
                Icon::Swap,
                "Change club",
                Some(Message::Navigate(Page::Clubs)),
            ),
            toolbar_button(
                Icon::Refresh,
                if app.classes_loading {
                    "Refreshing…"
                } else {
                    "Refresh"
                },
                (!app.classes_loading).then_some(Message::RefreshClasses),
            ),
        ],
    );

    let today = local(&app.now).date_naive();
    let mut days: Vec<NaiveDate> = app.classes.iter().map(ClassEntry::date).collect();
    days.dedup();
    let tabs = days.into_iter().fold(row![].spacing(8), |tabs, day| {
        let selected = app.day == Some(day);
        let count = app.classes.iter().filter(|c| c.date() == day).count();
        tabs.push(
            button(
                column![
                    text(day_label(day, today)).size(12).color(if selected {
                        ACCENT
                    } else {
                        MUTED
                    }),
                    text(day.format("%d %b").to_string())
                        .size(16)
                        .font(INTER_BOLD),
                    text(format!(
                        "{count} {}",
                        if count == 1 { "class" } else { "classes" }
                    ))
                    .size(11)
                    .color(FAINT),
                ]
                .spacing(2)
                .width(Length::Fill)
                .align_x(Alignment::Center),
            )
            .width(112)
            .padding(Padding::from([10, 8]))
            .style(theme::tab(selected))
            .on_press(Message::SelectDay(day)),
        )
    });

    let query = app.class_query.to_lowercase();
    let visible: Vec<&ClassEntry> = app
        .classes
        .iter()
        .filter(|c| Some(c.date()) == app.day)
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

    let body: Element<'_, Message> = if app.classes_loading && app.classes.is_empty() {
        empty_state(
            Icon::Clock,
            "Loading classes…",
            "Fetching the next 7 days from Zdrofit.",
            None,
        )
    } else if app.classes.is_empty() {
        empty_state(
            Icon::Calendar,
            "No upcoming classes",
            "This club has nothing on the schedule for the next 7 days.",
            Some(("Pick another club", Message::Navigate(Page::Clubs))),
        )
    } else if visible.is_empty() {
        empty_state(
            Icon::Search,
            "Nothing matches",
            "No class or trainer on this day matches your search.",
            None,
        )
    } else {
        scroll(
            visible
                .into_iter()
                .fold(Column::new().spacing(8), |list, entry| {
                    list.push(class_row(app, entry))
                }),
        )
    };

    column![
        header,
        scrollable(container(tabs).padding(Padding {
            bottom: 10.0,
            ..Padding::ZERO
        }))
        .direction(scrollable::Direction::Horizontal(
            scrollable::Scrollbar::new().width(4).scroller_width(4)
        )),
        container(search_box(
            "Search by class or trainer",
            &app.class_query,
            Message::ClassQuery
        ))
        .padding(Padding {
            right: 16.0,
            ..Padding::ZERO
        }),
        body,
    ]
    .spacing(16)
    .into()
}

struct Status {
    label: String,
    tone: Color,
    glyph: Option<Icon>,
    dimmed: bool,
}

fn class_status(
    app: &App,
    entry: &ClassEntry,
    availability: Availability,
    job: Option<&Job>,
) -> Status {
    let status = |label: String, tone: Color, glyph: Option<Icon>| Status {
        label,
        tone,
        glyph,
        dimmed: false,
    };
    if let Some(job) = job {
        return match (job.phase, job.opens_at) {
            (JobPhase::Waiting, Some(opens_at)) => status(
                format!("Auto-book in {}", short_countdown(opens_at - app.now)),
                VIOLET,
                Some(Icon::Clock),
            ),
            _ => status("Booking now…".into(), VIOLET, Some(Icon::Bolt)),
        };
    }
    match availability {
        Availability::Booked => status("You're booked".into(), INFO, Some(Icon::Check)),
        Availability::Bookable => status("Open".into(), ACCENT, None),
        Availability::Waitlist => status("Waitlist".into(), WARNING, None),
        Availability::Full => status("Full".into(), DANGER, None),
        Availability::OpensLater { opens_at } => status(
            format!(
                "Opens in {}",
                short_countdown(opens_at.with_timezone(&Utc) - app.now)
            ),
            MUTED,
            Some(Icon::Clock),
        ),
        Availability::Unavailable => Status {
            label: entry
                .item
                .status_reason
                .clone()
                .unwrap_or_else(|| entry.item.status.clone()),
            tone: FAINT,
            glyph: None,
            dimmed: true,
        },
    }
}

fn capacity<'a>(entry: &ClassEntry, dimmed: bool) -> Element<'a, Message> {
    let limit = entry.item.booking_indicator.limit;
    if limit <= 0 {
        return space::horizontal().width(120).into();
    }
    let left = entry.item.booking_indicator.available.clamp(0, limit);
    let ratio = left as f32 / limit as f32;
    let tone = match () {
        _ if dimmed => FAINT,
        _ if left == 0 => DANGER,
        _ if ratio <= 0.25 => WARNING,
        _ => ACCENT,
    };
    column![
        text(if left == 0 {
            format!("Full · {limit} spots")
        } else {
            format!("{left} of {limit} left")
        })
        .size(12)
        .color(if dimmed { FAINT } else { MUTED }),
        progress_bar(0.0..=limit as f32, (limit - left) as f32)
            .length(120)
            .girth(4)
            .style(theme::capacity(tone)),
    ]
    .spacing(6)
    .width(120)
    .into()
}

fn zone_name(zone: &str) -> String {
    let lower = zone.to_lowercase();
    let mut chars = lower.chars();
    chars
        .next()
        .map(|c| c.to_uppercase().chain(chars).collect())
        .unwrap_or_default()
}

fn short_countdown(remaining: TimeDelta) -> String {
    let minutes = remaining.num_minutes();
    match (minutes / (24 * 60), minutes / 60 % 24, minutes % 60) {
        (0, 0, _) => format_countdown(remaining),
        (0, h, m) => format!("{h}h {m:02}m"),
        (d, h, _) => format!("{d}d {h}h"),
    }
}

fn format_minutes(duration: TimeDelta) -> String {
    let minutes = duration.num_minutes();
    match (minutes / 60, minutes % 60) {
        (0, m) => format!("{m} min"),
        (h, 0) => format!("{h} h"),
        (h, m) => format!("{h} h {m} min"),
    }
}

fn class_row<'a>(app: &'a App, entry: &'a ClassEntry) -> Element<'a, Message> {
    let job = app.job_for_class(entry.item.id);
    let availability = app.availability(entry);
    let status = class_status(app, entry, availability, job);
    let primary_text = if status.dimmed { FAINT } else { TEXT };

    let meta = [
        entry.item.trainer.clone(),
        entry.zone.as_deref().map(zone_name),
        entry.duration().map(format_minutes),
    ]
    .into_iter()
    .flatten()
    .filter(|s| !s.is_empty())
    .collect::<Vec<_>>()
    .join("  ·  ");

    let action: Element<'_, Message> = match (job, availability) {
        (Some(job), _) => {
            button(container(text("Stop").size(13).font(INTER_SEMIBOLD)).center_x(Length::Fill))
                .style(theme::danger_ghost)
                .on_press(Message::CancelJob(job.id))
                .into()
        }
        (None, Availability::Bookable) => {
            button(container(text("Book").size(13).font(INTER_SEMIBOLD)).center_x(Length::Fill))
                .style(theme::primary)
                .on_press(Message::Book(entry.item.id))
                .into()
        }
        (None, Availability::Waitlist) => button(
            container(text("Join waitlist").size(13).font(INTER_SEMIBOLD)).center_x(Length::Fill),
        )
        .style(theme::outline(WARNING))
        .on_press(Message::Book(entry.item.id))
        .into(),
        (None, Availability::OpensLater { .. }) => button(
            container(
                row![
                    icons::icon(Icon::Clock, 14.0, color_on_violet()),
                    text("Schedule").size(13).font(INTER_SEMIBOLD)
                ]
                .spacing(6)
                .align_y(Alignment::Center),
            )
            .center_x(Length::Fill),
        )
        .style(theme::schedule)
        .on_press(Message::Book(entry.item.id))
        .into(),
        _ => space::horizontal().into(),
    };
    let action = container(action).width(132).center_y(Length::Shrink);

    let ends = entry
        .ends_at()
        .map(|e| local(&e).format("%H:%M").to_string())
        .unwrap_or_default();
    let card_style: Box<dyn Fn(&iced::Theme) -> container::Style> =
        match (job.is_some(), availability) {
            (true, _) => Box::new(theme::card_tinted(VIOLET)),
            (false, Availability::Booked) => Box::new(theme::card_tinted(INFO)),
            _ => Box::new(theme::card),
        };

    container(
        row![
            container(space::vertical().height(44))
                .width(4)
                .style(theme::accent_bar(status.tone)),
            column![
                text(local(&entry.starts_at).format("%H:%M").to_string())
                    .size(18)
                    .font(INTER_BOLD)
                    .color(primary_text),
                text(ends).size(12).color(FAINT),
            ]
            .spacing(2)
            .width(56),
            column![
                text(entry.item.name.clone())
                    .size(15)
                    .font(INTER_SEMIBOLD)
                    .color(primary_text),
                text(meta)
                    .size(12)
                    .color(if status.dimmed { FAINT } else { MUTED }),
            ]
            .spacing(4)
            .width(Length::Fill),
            capacity(entry, status.dimmed),
            container(chip(status.label, status.tone, status.glyph)).align_right(180),
            action,
        ]
        .spacing(16)
        .align_y(Alignment::Center),
    )
    .padding(Padding {
        top: 12.0,
        bottom: 12.0,
        left: 12.0,
        right: 16.0,
    })
    .style(move |t| card_style(t))
    .into()
}

fn color_on_violet() -> Color {
    iced::color!(0x14092e)
}

fn clubs_page(app: &App) -> Element<'_, Message> {
    let favorites = app
        .current
        .as_ref()
        .map(|a| a.favorite_club_ids.as_slice())
        .unwrap_or_default();
    let query = app.club_query.to_lowercase();
    let matches = |club: &&Club| {
        query.is_empty()
            || club.full_name.to_lowercase().contains(&query)
            || club
                .city
                .as_ref()
                .is_some_and(|c| c.name.to_lowercase().contains(&query))
    };
    let favorite_clubs: Vec<&Club> = app
        .clubs
        .iter()
        .filter(|c| favorites.contains(&c.id))
        .filter(matches)
        .collect();
    let other_clubs: Vec<&Club> = app
        .clubs
        .iter()
        .filter(|c| !favorites.contains(&c.id))
        .filter(matches)
        .collect();
    let selected = app.club.as_ref().map(|c| c.id);

    let club_row = |club: &Club| -> Element<'_, Message> {
        let favorite = favorites.contains(&club.id);
        let mut content = row![
            container(icons::icon(
                Icon::Pin,
                16.0,
                if selected == Some(club.id) {
                    ACCENT
                } else {
                    MUTED
                }
            ))
            .center_x(36)
            .center_y(36)
            .style(theme::avatar(if selected == Some(club.id) {
                ACCENT
            } else {
                MUTED
            })),
            column![
                text(club.full_name.clone()).size(14).font(INTER_SEMIBOLD),
                muted(club.address.clone().unwrap_or_default()).size(12),
            ]
            .spacing(3)
            .width(Length::Fill),
        ]
        .spacing(14)
        .align_y(Alignment::Center);
        if let Some(city) = &club.city {
            content = content.push(chip(city.name.clone(), MUTED, None));
        }
        row![
            button(content)
                .width(Length::Fill)
                .padding(Padding::from([10, 14]))
                .style(theme::list_row(selected == Some(club.id)))
                .on_press(Message::SelectClub(club.id)),
            button(icons::icon(
                if favorite {
                    Icon::Star
                } else {
                    Icon::StarOutline
                },
                18.0,
                if favorite { WARNING } else { FAINT },
            ))
            .style(theme::ghost)
            .padding(12)
            .on_press(Message::ToggleFavorite(club.id)),
        ]
        .spacing(6)
        .align_y(Alignment::Center)
        .into()
    };

    let body: Element<'_, Message> = if app.clubs_loading && app.clubs.is_empty() {
        empty_state(
            Icon::Clock,
            "Loading clubs…",
            "Fetching the list of Zdrofit clubs.",
            None,
        )
    } else if favorite_clubs.is_empty() && other_clubs.is_empty() {
        empty_state(
            Icon::Search,
            "No clubs found",
            "Try a club name, street or city.",
            None,
        )
    } else {
        let mut list = Column::new().spacing(8);
        if !favorite_clubs.is_empty() {
            list = list.push(section_label("Favourites", favorite_clubs.len()));
            for club in favorite_clubs {
                list = list.push(club_row(club));
            }
            list = list.push(space::vertical().height(12));
        }
        if !other_clubs.is_empty() {
            list = list.push(section_label("All clubs", other_clubs.len()));
            for club in other_clubs {
                list = list.push(club_row(club));
            }
        }
        scroll(list)
    };

    column![
        page_header(
            "Clubs",
            "Pick a club to see its schedule. Star the ones you go to, they open first.",
            vec![]
        ),
        container(search_box(
            "Search by name, street or city",
            &app.club_query,
            Message::ClubQuery
        ))
        .padding(Padding {
            right: 16.0,
            ..Padding::ZERO
        }),
        body,
    ]
    .spacing(18)
    .into()
}

fn job_status(job: &Job, now: DateTime<Utc>) -> (String, Color) {
    match (job.phase, &job.outcome) {
        (JobPhase::Waiting, _) => match job.opens_at {
            Some(opens_at) => (
                format!("Booking starts in {}", format_countdown(opens_at - now)),
                VIOLET,
            ),
            None => ("Waiting…".into(), VIOLET),
        },
        (JobPhase::Booking, _) => ("Booking…".into(), VIOLET),
        (JobPhase::RapidFire, _) => (
            format!("Registration open · attempt {}", job.attempts.max(1)),
            WARNING,
        ),
        (JobPhase::Done, Some(BookingOutcome::Booked { attempts, .. })) => {
            (format!("Booked on attempt {attempts}"), ACCENT)
        }
        (JobPhase::Done, Some(BookingOutcome::AlreadyBooked)) => {
            ("You were already booked".into(), INFO)
        }
        (JobPhase::Done, Some(BookingOutcome::TimedOut { attempts, .. })) => {
            (format!("Gave up after {attempts} attempts"), DANGER)
        }
        (JobPhase::Done, Some(BookingOutcome::Failed(error))) => (error.clone(), DANGER),
        (JobPhase::Done, None) => ("Stopped".into(), MUTED),
    }
}

fn job_card<'a>(app: &'a App, job: &'a Job) -> Element<'a, Message> {
    let (status, tone) = job_status(job, app.now);
    let mut actions = row![
        button(text("Details").size(13).font(INTER_SEMIBOLD))
            .style(theme::secondary)
            .padding(Padding::from([7, 12]))
            .on_press(Message::Navigate(Page::Job(job.id)))
    ]
    .spacing(6);
    actions = if job.is_active() {
        actions.push(
            button(text("Stop").size(13).font(INTER_SEMIBOLD))
                .style(theme::danger_ghost)
                .padding(Padding::from([7, 12]))
                .on_press(Message::CancelJob(job.id)),
        )
    } else {
        actions.push(
            button(icons::icon(Icon::Close, 14.0, MUTED))
                .style(theme::ghost)
                .padding(9)
                .on_press(Message::DismissJob(job.id)),
        )
    };
    let starts = local(&job.class.starts_at);
    container(
        row![
            date_block(starts.date_naive(), tone),
            column![
                text(job.class.item.name.clone())
                    .size(15)
                    .font(INTER_SEMIBOLD),
                muted(format!(
                    "{} · {}",
                    starts.format("%H:%M"),
                    job.club.full_name
                ))
                .size(12),
                row![
                    icons::icon(
                        if job.is_active() {
                            Icon::Clock
                        } else {
                            tone_glyph(tone)
                        },
                        13.0,
                        tone
                    ),
                    text(status).size(12).font(INTER_SEMIBOLD).color(tone)
                ]
                .spacing(6)
                .align_y(Alignment::Center),
            ]
            .spacing(4)
            .width(Length::Fill),
            actions,
        ]
        .spacing(16)
        .align_y(Alignment::Center),
    )
    .padding(14)
    .style(theme::card_tinted(tone))
    .into()
}

fn tone_glyph(tone: Color) -> Icon {
    if tone == ACCENT || tone == INFO {
        Icon::CheckCircle
    } else {
        Icon::Alert
    }
}

fn date_block<'a>(day: NaiveDate, tone: Color) -> Element<'a, Message> {
    container(
        column![
            text(day.format("%a").to_string().to_uppercase())
                .size(10)
                .font(INTER_SEMIBOLD)
                .color(tone),
            text(day.format("%d").to_string()).size(20).font(INTER_BOLD),
            text(day.format("%b").to_string()).size(11).color(MUTED),
        ]
        .spacing(0)
        .align_x(Alignment::Center),
    )
    .center_x(60)
    .padding(Padding::from([8, 0]))
    .style(theme::date_block(tone))
    .into()
}

fn activity_meta(activity: &MyActivity) -> String {
    let starts = schedule::parse_start_time(&activity.start_time);
    let ends = activity
        .end_time
        .as_deref()
        .and_then(schedule::parse_start_time);
    let time = match (starts, ends) {
        (Some(s), Some(e)) => format!("{}–{}", s.format("%H:%M"), e.format("%H:%M")),
        (Some(s), None) => s.format("%H:%M").to_string(),
        _ => activity.start_time.clone(),
    };
    [
        Some(time),
        activity.club.clone(),
        activity.zone.as_deref().map(zone_name),
        activity.trainer_display_name.clone(),
    ]
    .into_iter()
    .flatten()
    .filter(|s| !s.is_empty())
    .collect::<Vec<_>>()
    .join("  ·  ")
}

fn cancelled_card(record: &Cancelled) -> Element<'_, Message> {
    let activity = &record.activity;
    let (label, tone, glyph) = match &record.check {
        CancelCheck::Checking => ("Checking with Zdrofit…".to_string(), MUTED, Icon::Clock),
        CancelCheck::Confirmed(at) => (
            format!("Cancelled · confirmed {}", local(at).format("%H:%M")),
            ACCENT,
            Icon::Check,
        ),
        CancelCheck::StillListed => ("Still listed by Zdrofit".to_string(), WARNING, Icon::Alert),
        CancelCheck::Unknown(_) => ("Not confirmed".to_string(), WARNING, Icon::Alert),
    };
    let detail = match &record.check {
        CancelCheck::Confirmed(_) => {
            "Zdrofit no longer lists this class in your bookings.".to_string()
        }
        CancelCheck::Checking => "Asking Zdrofit for your bookings…".to_string(),
        CancelCheck::StillListed => {
            "Zdrofit accepted the request but still lists the class. Check it on zdrofit.pl."
                .to_string()
        }
        CancelCheck::Unknown(error) => {
            format!("Zdrofit accepted the request. Checking failed: {error}")
        }
    };
    let block: Element<'_, Message> = match schedule::parse_start_time(&activity.start_time) {
        Some(s) => date_block(s.date_naive(), FAINT),
        None => space::horizontal().width(60).into(),
    };
    container(
        row![
            block,
            column![
                text(activity.name.clone())
                    .size(15)
                    .font(INTER_SEMIBOLD)
                    .color(MUTED),
                muted(activity_meta(activity)).size(12),
                text(format!(
                    "Cancelled at {}. {detail}",
                    local(&record.at).format("%H:%M")
                ))
                .size(12)
                .color(FAINT),
            ]
            .spacing(4)
            .width(Length::Fill),
            chip(label, tone, Some(glyph)),
        ]
        .spacing(16)
        .align_y(Alignment::Center),
    )
    .padding(14)
    .style(theme::card)
    .into()
}

fn upcoming_card<'a>(app: &'a App, activity: &'a MyActivity) -> Element<'a, Message> {
    let starts = schedule::parse_start_time(&activity.start_time);
    let tone = if activity.is_stand_by { WARNING } else { INFO };
    let meta = activity_meta(activity);
    let badge = if activity.is_stand_by {
        chip(
            match activity.stand_by_queue_number {
                Some(n) => format!("Waitlist #{n}"),
                None => "Waitlist".into(),
            },
            WARNING,
            Some(Icon::Clock),
        )
    } else {
        chip("Booked", INFO, Some(Icon::Check))
    };
    let block: Element<'_, Message> = match starts {
        Some(s) => date_block(s.date_naive(), tone),
        None => space::horizontal().width(60).into(),
    };
    container(
        row![
            block,
            column![
                text(activity.name.clone()).size(15).font(INTER_SEMIBOLD),
                muted(meta).size(12)
            ]
            .spacing(4)
            .width(Length::Fill),
            badge,
            cancel_button(app, activity),
        ]
        .spacing(16)
        .align_y(Alignment::Center),
    )
    .padding(14)
    .style(theme::card)
    .into()
}

fn cancel_button<'a>(app: &'a App, activity: &'a MyActivity) -> Element<'a, Message> {
    let checking = app
        .cancel
        .as_ref()
        .is_some_and(|f| f.activity.id == activity.id && f.phase == CancelPhase::Checking);
    let label = if checking {
        "Checking…"
    } else if activity.cancellable() {
        "Cancel"
    } else {
        "Can't cancel"
    };
    button(text(label).size(13).font(INTER_SEMIBOLD))
        .style(theme::danger_ghost)
        .padding(Padding::from([7, 12]))
        .on_press_maybe(
            (activity.cancellable() && app.cancel.is_none())
                .then_some(Message::CancelBooking(activity.id)),
        )
        .into()
}

fn bookings_page(app: &App) -> Element<'_, Message> {
    let header = page_header(
        "My bookings",
        "Classes you are booked on and bookings this app is running for you.",
        vec![toolbar_button(
            Icon::Refresh,
            if app.upcoming_loading {
                "Refreshing…"
            } else {
                "Refresh"
            },
            (!app.upcoming_loading).then_some(Message::RefreshUpcoming),
        )],
    );

    let mut list = Column::new().spacing(8);
    if !app.jobs.is_empty() {
        list = list.push(section_label("Scheduled by this app", app.jobs.len()));
        let mut jobs: Vec<&Job> = app.jobs.iter().collect();
        jobs.sort_by_key(|j| (!j.is_active(), j.opens_at, j.class.starts_at));
        for job in jobs {
            list = list.push(job_card(app, job));
        }
        list = list.push(
            row![
                icons::icon(Icon::Alert, 13.0, FAINT),
                text("Scheduled bookings run while the app is open and the computer is awake. Close the app and they continue the next time you open this account.")
                    .size(12)
                    .color(FAINT)
            ]
            .spacing(6)
            .align_y(Alignment::Center),
        );
        list = list.push(space::vertical().height(16));
    }

    list = list.push(section_label("Upcoming classes", app.upcoming.len()));

    if app.upcoming.is_empty() {
        list = list.push(if app.upcoming_loading {
            empty_state(Icon::Clock, "Loading your bookings…", "Asking Zdrofit for your calendar.", None)
        } else {
            empty_state(
                Icon::Ticket,
                "No upcoming classes",
                "Book a class now, or schedule one and the app books it the moment registration opens.",
                Some(("Browse schedule", Message::Navigate(Page::Schedule))),
            )
        });
    } else {
        for activity in &app.upcoming {
            list = list.push(upcoming_card(app, activity));
        }
    }

    if !app.cancelled.is_empty() {
        list = list.push(space::vertical().height(16));
        list = list.push(section_label("Cancelled", app.cancelled.len()));
        for record in app.cancelled.iter().rev() {
            list = list.push(cancelled_card(record));
        }
    }

    column![header, scroll(list)].spacing(22).into()
}

fn job_page<'a>(app: &'a App, job: &'a Job) -> Element<'a, Message> {
    let starts = local(&job.class.starts_at);
    let back = button(
        row![
            icons::icon(Icon::Back, 14.0, MUTED),
            text("My bookings").size(13)
        ]
        .spacing(4)
        .align_y(Alignment::Center),
    )
    .style(theme::ghost)
    .padding(Padding::from([6, 10]))
    .on_press(Message::Navigate(Page::Bookings));

    let summary = column![
        text(job.class.item.name.clone()).size(26).font(INTER_BOLD),
        muted(
            [
                Some(starts.format("%A %d %B, %H:%M").to_string()),
                Some(job.club.full_name.clone()),
                job.class.item.trainer.clone(),
                Some(format!("as {}", job.account)),
            ]
            .into_iter()
            .flatten()
            .collect::<Vec<_>>()
            .join("  ·  ")
        )
        .size(14),
    ]
    .spacing(6);

    let status: Element<'_, Message> = match (job.phase, &job.outcome) {
        (JobPhase::Waiting, _) => {
            let opens_at = job.opens_at.unwrap_or(app.now);
            column![
                muted("Registration opens in"),
                text(format_countdown(opens_at - app.now)).size(56).font(INTER_BOLD).color(VIOLET),
                muted(format!("{} · 48 h before the class", local(&opens_at).format("%A %d %B at %H:%M:%S"))),
                space::vertical().height(6),
                row![
                    icons::icon(Icon::Alert, 15.0, WARNING),
                    text("Keep this window open and the computer awake. The session is renewed a minute before registration opens.")
                        .size(13)
                        .color(WARNING),
                ]
                .spacing(8)
                .align_y(Alignment::Center),
            ]
            .spacing(4)
            .align_x(Alignment::Center)
            .into()
        }
        (JobPhase::Booking, _) => text("Booking…")
            .size(40)
            .font(INTER_BOLD)
            .color(VIOLET)
            .into(),
        (JobPhase::RapidFire, _) => column![
            muted("Registration is open"),
            text(format!("Attempt {}", job.attempts.max(1)))
                .size(48)
                .font(INTER_BOLD)
                .color(WARNING),
        ]
        .spacing(4)
        .align_x(Alignment::Center)
        .into(),
        (JobPhase::Done, Some(BookingOutcome::Booked { attempts, elapsed })) => column![
            icons::icon(Icon::CheckCircle, 56.0, ACCENT),
            text("Booked!").size(40).font(INTER_BOLD).color(ACCENT),
            muted(if *attempts == 1 {
                format!(
                    "Got a spot on the first try, {:.1} s after registration opened.",
                    elapsed.as_secs_f32()
                )
            } else {
                format!("Got a spot on attempt {attempts}.")
            }),
        ]
        .spacing(6)
        .align_x(Alignment::Center)
        .into(),
        (JobPhase::Done, Some(BookingOutcome::AlreadyBooked)) => column![
            icons::icon(Icon::CheckCircle, 48.0, INFO),
            text("You were already booked on this class")
                .size(24)
                .font(INTER_BOLD)
                .color(INFO),
        ]
        .spacing(8)
        .align_x(Alignment::Center)
        .into(),
        (JobPhase::Done, Some(BookingOutcome::TimedOut { attempts, errors })) => {
            let mut summary = column![
                icons::icon(Icon::Alert, 48.0, DANGER),
                text(format!("No luck after {attempts} attempts"))
                    .size(24)
                    .font(INTER_BOLD)
                    .color(DANGER)
            ]
            .spacing(6)
            .align_x(Alignment::Center);
            for (error, count) in errors {
                summary = summary.push(muted(format!("{count}× {error}")));
            }
            summary.into()
        }
        (JobPhase::Done, Some(BookingOutcome::Failed(error))) => column![
            icons::icon(Icon::Alert, 48.0, DANGER),
            text("Booking failed")
                .size(24)
                .font(INTER_BOLD)
                .color(DANGER),
            text(error.clone()).size(14),
        ]
        .spacing(6)
        .align_x(Alignment::Center)
        .into(),
        (JobPhase::Done, None) => space::horizontal().into(),
    };

    let action: Element<'_, Message> = if job.is_active() {
        button(text("Stop this booking").size(14).font(INTER_SEMIBOLD))
            .style(theme::danger_ghost)
            .padding(Padding::from([10, 18]))
            .on_press(Message::CancelJob(job.id))
            .into()
    } else {
        row![
            button(text("Back to schedule").size(14).font(INTER_SEMIBOLD))
                .style(theme::primary)
                .padding(Padding::from([10, 18]))
                .on_press(Message::Navigate(Page::Schedule)),
            button(text("Remove from list").size(14))
                .style(theme::ghost)
                .padding(Padding::from([10, 18]))
                .on_press(Message::DismissJob(job.id)),
        ]
        .spacing(8)
        .into()
    };

    let log = job
        .log
        .iter()
        .rev()
        .fold(Column::new().spacing(8), |log, line| {
            log.push(
                row![
                    text(local(&line.at).format("%H:%M:%S").to_string())
                        .size(12)
                        .color(FAINT)
                        .width(64),
                    text(line.text.clone()).size(13).color(match line.tone {
                        Tone::Info => TEXT,
                        other => tone_color(other),
                    }),
                ]
                .spacing(10),
            )
        });

    let content = column![
        back,
        container(
            column![
                summary,
                divider(),
                container(status)
                    .center_x(Length::Fill)
                    .padding(Padding::from([16, 0])),
                container(action).center_x(Length::Fill),
            ]
            .spacing(20)
        )
        .padding(28)
        .width(Length::Fill)
        .style(theme::card),
        text("ACTIVITY").size(12).font(INTER_SEMIBOLD).color(MUTED),
        container(log)
            .padding(16)
            .width(Length::Fill)
            .style(theme::panel),
    ]
    .spacing(14);

    scroll(content)
}

fn accounts(app: &App) -> Element<'_, Message> {
    let list = app
        .accounts
        .iter()
        .fold(Column::new().spacing(10), |list, account| {
            let (label, tone) = match state_from_expiry(account.session_expires_at, app.now) {
                SessionState::Active { .. } => ("Signed in", ACCENT),
                SessionState::ExpiringSoon { .. } => ("Session expiring", WARNING),
                _ => ("Will log in again", MUTED),
            };
            let favorites = account.favorite_club_ids.len();
            list.push(
                container(
                    row![
                        avatar(&account.name, 44.0),
                        column![
                            text(account.name.clone()).size(15).font(INTER_SEMIBOLD),
                            muted(if favorites > 0 {
                                format!(
                                    "{} · {favorites} favourite club{}",
                                    account.email,
                                    if favorites == 1 { "" } else { "s" }
                                )
                            } else {
                                account.email.clone()
                            })
                            .size(12),
                        ]
                        .spacing(3)
                        .width(Length::Fill),
                        chip(label, tone, None),
                        button(text("Remove").size(13))
                            .style(theme::danger_ghost)
                            .padding(Padding::from([7, 10]))
                            .on_press(Message::RemoveAccount(account.email.clone())),
                        button(text("Continue").size(14).font(INTER_SEMIBOLD))
                            .style(theme::primary)
                            .padding(Padding::from([9, 18]))
                            .on_press(Message::ContinueAs(account.email.clone())),
                    ]
                    .spacing(14)
                    .align_y(Alignment::Center),
                )
                .padding(16)
                .style(theme::card),
            )
        });

    center(
        column![
            icons::logo(56.0),
            column![
                text("Welcome back").size(30).font(INTER_BOLD),
                muted("Choose an account. Sessions are checked and renewed automatically.")
                    .size(14),
            ]
            .spacing(6)
            .align_x(Alignment::Center),
            space::vertical().height(4),
            list,
            button(icon_label(Icon::Plus, "Add another account", TEXT))
                .style(theme::secondary)
                .padding(Padding::from([10, 16]))
                .on_press(Message::AddAccount),
            space::vertical().height(8),
            trust_note(app),
        ]
        .spacing(14)
        .align_x(Alignment::Center)
        .max_width(640),
    )
    .padding(24)
    .into()
}

fn login<'a>(app: &'a App, form: &'a LoginForm) -> Element<'a, Message> {
    let field = |label: &str| {
        text(label.to_string())
            .size(12)
            .font(INTER_SEMIBOLD)
            .color(MUTED)
    };
    let submit = button(
        container(
            text(if form.busy { "Logging in…" } else { "Log in" })
                .size(15)
                .font(INTER_SEMIBOLD),
        )
        .center_x(Length::Fill),
    )
    .width(Length::Fill)
    .padding(Padding::from([12, 16]))
    .style(theme::primary)
    .on_press_maybe((!form.busy).then_some(Message::SubmitLogin));

    let mut card = column![
        column![
            field("EMAIL"),
            text_input("you@example.com", &form.email)
                .on_input(Message::EmailChanged)
                .on_submit(Message::SubmitLogin)
                .padding(12)
                .size(15)
                .style(theme::input)
        ]
        .spacing(6),
        column![
            field("PASSWORD"),
            text_input("Password", &form.password)
                .secure(true)
                .on_input(Message::PasswordChanged)
                .on_submit(Message::SubmitLogin)
                .padding(12)
                .size(15)
                .style(theme::input)
        ]
        .spacing(6),
        checkbox(form.remember)
            .label("Remember this account on this computer")
            .on_toggle(Message::RememberToggled)
            .size(16)
            .text_size(13),
    ]
    .spacing(16);

    if let Some(error) = &form.error {
        card = card.push(
            container(
                row![
                    icons::icon(Icon::Alert, 16.0, DANGER),
                    text(error.clone()).size(13)
                ]
                .spacing(8)
                .align_y(Alignment::Center),
            )
            .padding(Padding::from([10, 12]))
            .width(Length::Fill)
            .style(theme::banner(DANGER)),
        );
    }
    card = card.push(submit);

    let mut page = column![
        icons::logo(56.0),
        column![
            text("Log in to Zdrofit").size(28).font(INTER_BOLD),
            muted("Use the same email and password as on zdrofit.pl.").size(14),
        ]
        .spacing(6)
        .align_x(Alignment::Center),
        container(card)
            .padding(28)
            .width(Length::Fill)
            .style(theme::card),
    ]
    .spacing(20)
    .align_x(Alignment::Center)
    .max_width(420);

    if !app.accounts.is_empty() {
        page = page.push(
            button(
                row![
                    icons::icon(Icon::Back, 14.0, MUTED),
                    text("Back to saved accounts").size(13)
                ]
                .spacing(4)
                .align_y(Alignment::Center),
            )
            .style(theme::ghost)
            .padding(Padding::from([6, 10]))
            .on_press(Message::ShowAccounts),
        );
    }
    page = page.push(trust_note(app));

    center(page).padding(24).into()
}

fn trust_note(app: &App) -> Element<'_, Message> {
    let mut note = column![].spacing(6).align_x(Alignment::Center);
    if let Some(panel) = update_panel(app) {
        note = note
            .push(container(panel).max_width(360))
            .push(space::vertical().height(10));
    }
    note.push(
        column![
            row![
                icons::icon(Icon::Shield, 14.0, ACCENT),
                text("Your password stays on this computer. No tracking, no logs.")
                    .size(12)
                    .color(MUTED),
            ]
            .spacing(6)
            .align_y(Alignment::Center),
            row![
                text(format!(
                    "Unofficial app · Use at your own risk · v{VERSION}"
                ))
                .size(12)
                .color(FAINT),
                button(text("Privacy & terms").size(12).font(INTER_SEMIBOLD))
                    .style(theme::ghost)
                    .padding(Padding::from([2, 6]))
                    .on_press(Message::ShowAbout(true)),
            ]
            .spacing(4)
            .align_y(Alignment::Center),
        ]
        .spacing(6)
        .align_x(Alignment::Center),
    )
    .into()
}

fn update_panel(app: &App) -> Option<Element<'_, Message>> {
    let version = |u: &zdrofit_core::updater::Update| u.version.trim_start_matches('v').to_string();
    let full_button = |label: &str,
                       style: fn(&iced::Theme, button::Status) -> button::Style,
                       message: Message| {
        button(
            container(text(label.to_string()).size(13).font(INTER_SEMIBOLD)).center_x(Length::Fill),
        )
        .width(Length::Fill)
        .style(style)
        .padding(Padding::from([7, 12]))
        .on_press(message)
    };
    let (tone, body): (Color, Element<'_, Message>) = match &app.update {
        UpdateState::Idle => return None,
        UpdateState::Installing(update) => (
            INFO,
            icon_label(
                Icon::Download,
                format!("Downloading version {}…", version(update)),
                INFO,
            ),
        ),
        UpdateState::Ready(update, _) => {
            let active = app.jobs.iter().any(Job::is_active);
            let mut body = column![icon_label(
                Icon::Bolt,
                format!("Version {} is ready", version(update)),
                ACCENT
            )]
            .spacing(8);
            if active {
                body = body.push(
                    text("Restarting stops your scheduled bookings. Restart after they finish.")
                        .size(11)
                        .color(WARNING),
                );
            }
            (
                ACCENT,
                body.push(full_button(
                    "Restart to update",
                    theme::primary,
                    Message::RestartToUpdate,
                ))
                .into(),
            )
        }
        UpdateState::Failed(update, _) => (
            WARNING,
            column![
                icon_label(
                    Icon::Alert,
                    format!("Version {} is out", version(update)),
                    WARNING
                ),
                text("It could not be installed automatically.")
                    .size(11)
                    .color(MUTED),
                full_button(
                    "Download from the website",
                    theme::secondary,
                    Message::OpenUrl(zdrofit_core::updater::DOWNLOAD_PAGE.to_string())
                ),
            ]
            .spacing(8)
            .into(),
        ),
    };
    Some(
        container(body)
            .padding(12)
            .width(Length::Fill)
            .style(theme::banner(tone))
            .into(),
    )
}

fn bullet<'a>(glyph: Icon, tone: Color, value: &str) -> Element<'a, Message> {
    row![
        container(icons::icon(glyph, 14.0, tone)).padding(Padding {
            top: 2.0,
            ..Padding::ZERO
        }),
        text(value.to_string())
            .size(14)
            .color(TEXT)
            .width(Length::Fill),
    ]
    .spacing(10)
    .into()
}

fn about_section<'a>(
    glyph: Icon,
    tone: Color,
    title: &str,
    lines: Vec<Element<'a, Message>>,
) -> Element<'a, Message> {
    let header = row![
        container(icons::icon(glyph, 18.0, tone))
            .center_x(36)
            .center_y(36)
            .style(theme::avatar(tone)),
        text(title.to_string()).size(17).font(INTER_BOLD),
    ]
    .spacing(12)
    .align_y(Alignment::Center);
    container(
        lines
            .into_iter()
            .fold(column![header].spacing(12), |c, line| c.push(line)),
    )
    .padding(22)
    .width(Length::Fill)
    .style(theme::card_tinted(tone))
    .into()
}

fn about_cards(app: &App) -> Element<'_, Message> {
    let status = match &app.update {
        UpdateState::Idle if zdrofit_core::updater::auto_update_enabled() => {
            "You have the latest version. Updates install automatically.".to_string()
        }
        UpdateState::Idle => "Automatic updates are off in development builds.".to_string(),
        UpdateState::Installing(u) => {
            format!("Downloading version {}…", u.version.trim_start_matches('v'))
        }
        UpdateState::Ready(u, _) => format!(
            "Version {} is installed. Restart to use it.",
            u.version.trim_start_matches('v')
        ),
        UpdateState::Failed(u, error) => format!(
            "Version {} could not be installed: {error}",
            u.version.trim_start_matches('v')
        ),
    };
    column![
        about_section(
            Icon::Alert,
            WARNING,
            "Use at your own risk",
            vec![
                bullet(Icon::Alert, WARNING, "Zdrofit Auto is a free, unofficial tool. It is not made, endorsed or supported by Zdrofit or PerfectGym."),
                bullet(Icon::Alert, WARNING, "Bookings made by the app are real bookings on your account. Zdrofit's rules on cancellations, no-shows and fees apply to them, exactly as if you booked on their website."),
                bullet(Icon::Alert, WARNING, "Zdrofit can change their website at any time, and the app may stop working. It is provided as is, without any warranty."),
            ],
        ),
        about_section(
            Icon::Shield,
            ACCENT,
            "Your privacy",
            vec![
                bullet(Icon::Check, ACCENT, "Your password and session stay on this computer, in the system keychain."),
                bullet(Icon::Check, ACCENT, "The app talks only to Zdrofit. There is no server of ours in between."),
                bullet(Icon::Check, ACCENT, "No accounts, no analytics, no tracking and no logs. We do not collect or keep anything about you."),
                bullet(Icon::Check, ACCENT, "Booking activity shown in the app lives in memory and is gone when you close it."),
                bullet(Icon::Check, ACCENT, "Update checks download a public version file and send nothing about you."),
            ],
        ),
        about_section(
            Icon::Clock,
            VIOLET,
            "How booking works",
            vec![
                bullet(Icon::Calendar, VIOLET, "Pick a class and press Book, or Schedule if registration has not opened yet."),
                bullet(Icon::Clock, VIOLET, "Zdrofit opens registration 48 hours before a class. A scheduled booking waits for that moment."),
                bullet(Icon::Bolt, VIOLET, "Right then the app renews your session and keeps trying for up to 3 minutes to get you a spot."),
                bullet(Icon::Alert, VIOLET, "Keep the app open and the computer awake until the booking is done."),
            ],
        ),
        container(
            row![
                icons::logo(40.0),
                column![
                    text(format!("Zdrofit Auto {}", version_label())).size(15).font(INTER_SEMIBOLD),
                    muted(status).size(12),
                ]
                .spacing(3)
                .width(Length::Fill),
                button(text("Website").size(13).font(INTER_SEMIBOLD))
                    .style(theme::secondary)
                    .padding(Padding::from([8, 14]))
                    .on_press(Message::OpenUrl(zdrofit_core::updater::DOWNLOAD_PAGE.to_string())),
            ]
            .spacing(14)
            .align_y(Alignment::Center),
        )
        .padding(18)
        .style(theme::card),
    ]
    .spacing(14)
    .into()
}

fn about_page(app: &App) -> Element<'_, Message> {
    column![
        page_header(
            "About & privacy",
            "What the app does, what it keeps, and what you agree to by using it.",
            vec![]
        ),
        scroll(about_cards(app)),
    ]
    .spacing(22)
    .into()
}
