use iced::Color;
use iced::widget::{Svg, svg};

use crate::theme;

const STAR: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z" fill="#000"/></svg>"##;
const STAR_OUTLINE: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/></svg>"##;
const BACK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const REFRESH: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const SEARCH: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="#000" stroke-width="2"/><path d="M20 20l-3.5-3.5" stroke="#000" stroke-width="2" stroke-linecap="round"/></svg>"##;
const CHECK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const CHECK_CIRCLE: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="#000" stroke-width="1.6"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const CALENDAR: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="#000" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></svg>"##;
const PIN: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="#000" stroke-width="1.8"/></svg>"##;
const TICKET: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 6.5v11" stroke="#000" stroke-width="1.6" stroke-dasharray="2 2"/></svg>"##;
const CLOCK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="#000" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const ALERT: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#000" stroke-width="1.8"/><path d="M12 7.5v5.5" stroke="#000" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.3" r="1.2" fill="#000"/></svg>"##;
const SWAP: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7 4L4 7l3 3M4 7h12M17 20l3-3-3-3M20 17H8" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const CLOSE: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="#000" stroke-width="2" stroke-linecap="round"/></svg>"##;
const PLUS: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#000" stroke-width="2" stroke-linecap="round"/></svg>"##;
const BOLT: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/></svg>"##;

const SHIELD: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 3l7 3v5.2c0 4.4-2.9 8.2-7 9.8-4.1-1.6-7-5.4-7-9.8V6z" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const USER: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8" fill="none" stroke="#000" stroke-width="1.8"/><path d="M4.5 20c.9-3.6 3.9-5.6 7.5-5.6s6.6 2 7.5 5.6" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></svg>"##;
const DOWNLOAD: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;

pub enum Icon {
    Star,
    StarOutline,
    Back,
    Refresh,
    Search,
    Check,
    CheckCircle,
    Calendar,
    Pin,
    Ticket,
    Clock,
    Alert,
    Swap,
    Close,
    Plus,
    Bolt,
    Shield,
    Download,
    User,
}

pub fn icon(icon: Icon, size: f32, color: Color) -> Svg<'static> {
    let source = match icon {
        Icon::Star => STAR,
        Icon::StarOutline => STAR_OUTLINE,
        Icon::Back => BACK,
        Icon::Refresh => REFRESH,
        Icon::Search => SEARCH,
        Icon::Check => CHECK,
        Icon::CheckCircle => CHECK_CIRCLE,
        Icon::Calendar => CALENDAR,
        Icon::Pin => PIN,
        Icon::Ticket => TICKET,
        Icon::Clock => CLOCK,
        Icon::Alert => ALERT,
        Icon::Swap => SWAP,
        Icon::Close => CLOSE,
        Icon::Plus => PLUS,
        Icon::Bolt => BOLT,
        Icon::Shield => SHIELD,
        Icon::Download => DOWNLOAD,
        Icon::User => USER,
    };
    svg(svg::Handle::from_memory(source.as_bytes()))
        .width(size)
        .height(size)
        .style(theme::tint(color))
}

pub fn logo(size: f32) -> Svg<'static> {
    svg(svg::Handle::from_memory(
        include_bytes!("../assets/icon/logo.svg").as_slice(),
    ))
    .width(size)
    .height(size)
}
