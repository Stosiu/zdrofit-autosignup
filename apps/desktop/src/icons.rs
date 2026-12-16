use iced::Color;
use iced::widget::{Svg, svg};

use crate::theme;

const LOGO: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="6" y="11" width="4" height="10" rx="1.5" fill="#22d75b"/><rect x="22" y="11" width="4" height="10" rx="1.5" fill="#22d75b"/><rect x="9" y="13" width="3" height="6" rx="1" fill="#22d75b"/><rect x="20" y="13" width="3" height="6" rx="1" fill="#22d75b"/><rect x="12" y="14.5" width="8" height="3" rx="1" fill="#22d75b"/></svg>"##;
const STAR: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z" fill="#000"/></svg>"##;
const STAR_OUTLINE: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/></svg>"##;
const BACK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const REFRESH: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;
const USER: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="none" stroke="#000" stroke-width="1.8"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></svg>"##;
const SEARCH: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="#000" stroke-width="2"/><path d="M20 20l-3.5-3.5" stroke="#000" stroke-width="2" stroke-linecap="round"/></svg>"##;
const CHECK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="#000" stroke-width="1.6"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>"##;

fn icon(source: &'static str, size: f32, color: Option<Color>) -> Svg<'static> {
    let widget = svg(svg::Handle::from_memory(source.as_bytes()))
        .width(size)
        .height(size);
    match color {
        Some(color) => widget.style(theme::tint(color)),
        None => widget,
    }
}

pub fn logo(size: f32) -> Svg<'static> {
    icon(LOGO, size, None)
}

pub fn star(filled: bool, color: Color) -> Svg<'static> {
    icon(if filled { STAR } else { STAR_OUTLINE }, 16.0, Some(color))
}

pub fn back() -> Svg<'static> {
    icon(BACK, 16.0, Some(theme::MUTED))
}

pub fn refresh() -> Svg<'static> {
    icon(REFRESH, 15.0, Some(theme::MUTED))
}

pub fn user(color: Color) -> Svg<'static> {
    icon(USER, 18.0, Some(color))
}

pub fn search() -> Svg<'static> {
    icon(SEARCH, 15.0, Some(theme::MUTED))
}

pub fn check(size: f32) -> Svg<'static> {
    icon(CHECK, size, Some(theme::ACCENT))
}
