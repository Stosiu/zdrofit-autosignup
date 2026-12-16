use iced::font::Weight;
use iced::theme::Palette;
use iced::widget::{button, container, progress_bar, svg, text_input};
use iced::{Background, Border, Color, Font, Shadow, Theme, Vector, color};

pub const FONT_REGULAR: &[u8] = include_bytes!("../assets/fonts/Inter-Regular.ttf");
pub const FONT_SEMIBOLD: &[u8] = include_bytes!("../assets/fonts/Inter-SemiBold.ttf");
pub const FONT_BOLD: &[u8] = include_bytes!("../assets/fonts/Inter-Bold.ttf");

pub const INTER: Font = Font::with_name("Inter");
pub const INTER_SEMIBOLD: Font = Font {
    weight: Weight::Semibold,
    ..INTER
};
pub const INTER_BOLD: Font = Font {
    weight: Weight::Bold,
    ..INTER
};

pub const BG: Color = color!(0x0c0c0e);
pub const SIDEBAR: Color = color!(0x111114);
pub const SURFACE: Color = color!(0x16161a);
pub const SURFACE_RAISED: Color = color!(0x1c1c21);
pub const SURFACE_HOVER: Color = color!(0x22222a);
pub const BORDER: Color = color!(0x26262d);
pub const BORDER_STRONG: Color = color!(0x34343d);
pub const TEXT: Color = color!(0xf1f1f3);
pub const MUTED: Color = color!(0x9a9aa6);
pub const FAINT: Color = color!(0x62626d);
pub const ACCENT: Color = color!(0x22d75b);
pub const ACCENT_HOVER: Color = color!(0x45e57a);
pub const INFO: Color = color!(0x5ea2ff);
pub const VIOLET: Color = color!(0xa78bfa);
pub const VIOLET_HOVER: Color = color!(0xbba5fc);
pub const WARNING: Color = color!(0xf5a524);
pub const DANGER: Color = color!(0xf2555a);
pub const ON_ACCENT: Color = color!(0x04130a);

pub fn theme() -> Theme {
    Theme::custom(
        "Zdrofit",
        Palette {
            background: BG,
            text: TEXT,
            primary: ACCENT,
            success: ACCENT,
            warning: WARNING,
            danger: DANGER,
        },
    )
}

pub fn alpha(color: Color, a: f32) -> Color {
    Color { a, ..color }
}

fn border(color: Color, radius: f32) -> Border {
    Border {
        color,
        width: 1.0,
        radius: radius.into(),
    }
}

fn rounded(radius: f32) -> Border {
    Border {
        radius: radius.into(),
        ..Border::default()
    }
}

pub fn page(_: &Theme) -> container::Style {
    container::Style {
        background: Some(Background::Color(BG)),
        text_color: Some(TEXT),
        ..container::Style::default()
    }
}

pub fn sidebar(_: &Theme) -> container::Style {
    container::Style {
        background: Some(Background::Color(SIDEBAR)),
        border: Border {
            color: BORDER,
            width: 1.0,
            radius: 0.0.into(),
        },
        ..container::Style::default()
    }
}

pub fn card(_: &Theme) -> container::Style {
    container::Style {
        background: Some(Background::Color(SURFACE)),
        border: border(BORDER, 14.0),
        shadow: Shadow {
            color: alpha(Color::BLACK, 0.25),
            offset: Vector::new(0.0, 2.0),
            blur_radius: 8.0,
        },
        ..container::Style::default()
    }
}

pub fn card_tinted(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |theme| container::Style {
        border: border(alpha(tone, 0.35), 14.0),
        ..card(theme)
    }
}

pub fn panel(_: &Theme) -> container::Style {
    container::Style {
        background: Some(Background::Color(SURFACE_RAISED)),
        border: border(BORDER, 12.0),
        ..container::Style::default()
    }
}

pub fn accent_bar(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(tone)),
        border: rounded(3.0),
        ..container::Style::default()
    }
}

pub fn toast(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(SURFACE_RAISED)),
        border: border(alpha(tone, 0.6), 12.0),
        text_color: Some(TEXT),
        shadow: Shadow {
            color: alpha(Color::BLACK, 0.5),
            offset: Vector::new(0.0, 8.0),
            blur_radius: 24.0,
        },
        ..container::Style::default()
    }
}

pub fn banner(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(alpha(tone, 0.10))),
        border: border(alpha(tone, 0.35), 10.0),
        text_color: Some(TEXT),
        ..container::Style::default()
    }
}

pub fn chip(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(alpha(tone, 0.14))),
        border: Border {
            color: alpha(tone, 0.28),
            width: 1.0,
            radius: 999.0.into(),
        },
        text_color: Some(tone),
        ..container::Style::default()
    }
}

pub fn avatar(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(alpha(tone, 0.18))),
        border: Border {
            color: alpha(tone, 0.45),
            width: 1.0,
            radius: 999.0.into(),
        },
        text_color: Some(tone),
        ..container::Style::default()
    }
}

pub fn date_block(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(alpha(tone, 0.10))),
        border: border(alpha(tone, 0.30), 12.0),
        ..container::Style::default()
    }
}

fn filled(base: Color, hover: Color, text: Color, status: button::Status) -> button::Style {
    let background = match status {
        button::Status::Hovered | button::Status::Pressed => hover,
        button::Status::Disabled => alpha(base, 0.3),
        button::Status::Active => base,
    };
    button::Style {
        background: Some(Background::Color(background)),
        text_color: text,
        border: rounded(9.0),
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn primary(_: &Theme, status: button::Status) -> button::Style {
    filled(ACCENT, ACCENT_HOVER, ON_ACCENT, status)
}

pub fn danger(_: &Theme, status: button::Status) -> button::Style {
    filled(DANGER, color!(0xf57478), color!(0x1f0506), status)
}

pub fn scrim(_: &Theme) -> container::Style {
    container::Style {
        background: Some(Background::Color(alpha(color!(0x000000), 0.62))),
        ..container::Style::default()
    }
}

pub fn schedule(_: &Theme, status: button::Status) -> button::Style {
    filled(VIOLET, VIOLET_HOVER, color!(0x14092e), status)
}

pub fn secondary(_: &Theme, status: button::Status) -> button::Style {
    let (background, text_color, edge) = match status {
        button::Status::Hovered | button::Status::Pressed => (SURFACE_HOVER, TEXT, BORDER_STRONG),
        button::Status::Disabled => (SURFACE, FAINT, BORDER),
        button::Status::Active => (SURFACE_RAISED, TEXT, BORDER),
    };
    button::Style {
        background: Some(Background::Color(background)),
        text_color,
        border: border(edge, 9.0),
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn outline(tone: Color) -> impl Fn(&Theme, button::Status) -> button::Style {
    move |_, status| {
        let background = match status {
            button::Status::Hovered | button::Status::Pressed => {
                Some(Background::Color(alpha(tone, 0.14)))
            }
            _ => None,
        };
        button::Style {
            background,
            text_color: tone,
            border: border(alpha(tone, 0.55), 9.0),
            shadow: Shadow::default(),
            snap: true,
        }
    }
}

pub fn ghost(_: &Theme, status: button::Status) -> button::Style {
    let (background, text_color) = match status {
        button::Status::Hovered | button::Status::Pressed => {
            (Some(Background::Color(SURFACE_HOVER)), TEXT)
        }
        button::Status::Disabled => (None, FAINT),
        button::Status::Active => (None, MUTED),
    };
    button::Style {
        background,
        text_color,
        border: rounded(9.0),
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn danger_ghost(_: &Theme, status: button::Status) -> button::Style {
    let background = match status {
        button::Status::Hovered | button::Status::Pressed => {
            Some(Background::Color(alpha(DANGER, 0.12)))
        }
        _ => None,
    };
    button::Style {
        background,
        text_color: if status == button::Status::Disabled {
            FAINT
        } else {
            DANGER
        },
        border: rounded(9.0),
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn nav_item(selected: bool) -> impl Fn(&Theme, button::Status) -> button::Style {
    move |_, status| {
        let background = match (selected, status) {
            (true, _) => Some(Background::Color(alpha(ACCENT, 0.12))),
            (false, button::Status::Hovered | button::Status::Pressed) => {
                Some(Background::Color(SURFACE_HOVER))
            }
            _ => None,
        };
        button::Style {
            background,
            text_color: if selected { ACCENT } else { MUTED },
            border: rounded(9.0),
            shadow: Shadow::default(),
            snap: true,
        }
    }
}

pub fn tab(selected: bool) -> impl Fn(&Theme, button::Status) -> button::Style {
    move |_, status| {
        let (background, edge) = match (selected, status) {
            (true, _) => (alpha(ACCENT, 0.12), alpha(ACCENT, 0.55)),
            (false, button::Status::Hovered | button::Status::Pressed) => {
                (SURFACE_HOVER, BORDER_STRONG)
            }
            _ => (SURFACE, BORDER),
        };
        button::Style {
            background: Some(Background::Color(background)),
            text_color: if selected { ACCENT } else { TEXT },
            border: border(edge, 12.0),
            shadow: Shadow::default(),
            snap: true,
        }
    }
}

pub fn pill(selected: bool) -> impl Fn(&Theme, button::Status) -> button::Style {
    move |_, status| {
        let (background, edge) = match (selected, status) {
            (true, _) => (alpha(ACCENT, 0.14), alpha(ACCENT, 0.55)),
            (false, button::Status::Hovered | button::Status::Pressed) => {
                (SURFACE_HOVER, BORDER_STRONG)
            }
            _ => (SURFACE, BORDER),
        };
        button::Style {
            background: Some(Background::Color(background)),
            text_color: if selected { ACCENT } else { TEXT },
            border: border(edge, 999.0),
            shadow: Shadow::default(),
            snap: true,
        }
    }
}

pub fn list_row(selected: bool) -> impl Fn(&Theme, button::Status) -> button::Style {
    move |_, status| {
        let (background, edge) = match (selected, status) {
            (true, _) => (alpha(ACCENT, 0.10), alpha(ACCENT, 0.45)),
            (false, button::Status::Hovered | button::Status::Pressed) => {
                (SURFACE_HOVER, BORDER_STRONG)
            }
            _ => (SURFACE, BORDER),
        };
        button::Style {
            background: Some(Background::Color(background)),
            text_color: TEXT,
            border: border(edge, 12.0),
            shadow: Shadow::default(),
            snap: true,
        }
    }
}

pub fn input(_: &Theme, status: text_input::Status) -> text_input::Style {
    let edge = match status {
        text_input::Status::Focused { .. } => ACCENT,
        text_input::Status::Hovered => BORDER_STRONG,
        _ => BORDER,
    };
    text_input::Style {
        background: Background::Color(SURFACE),
        border: border(edge, 10.0),
        icon: MUTED,
        placeholder: FAINT,
        value: TEXT,
        selection: alpha(ACCENT, 0.35),
    }
}

pub fn bare_input(theme: &Theme, status: text_input::Status) -> text_input::Style {
    text_input::Style {
        background: Background::Color(Color::TRANSPARENT),
        border: Border::default(),
        ..input(theme, status)
    }
}

pub fn search_frame(focused: bool) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(SURFACE)),
        border: border(if focused { ACCENT } else { BORDER }, 10.0),
        ..container::Style::default()
    }
}

pub fn capacity(tone: Color) -> impl Fn(&Theme) -> progress_bar::Style {
    move |_| progress_bar::Style {
        background: Background::Color(SURFACE_HOVER),
        bar: Background::Color(tone),
        border: rounded(3.0),
    }
}

pub fn tint(color: Color) -> impl Fn(&Theme, svg::Status) -> svg::Style {
    move |_, _| svg::Style { color: Some(color) }
}
