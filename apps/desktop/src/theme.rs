use iced::font::Weight;
use iced::theme::Palette;
use iced::widget::{button, container, svg, text_input};
use iced::{Background, Border, Color, Font, Shadow, Theme, color};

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

pub const BG: Color = color!(0x0b0b0c);
pub const SURFACE: Color = color!(0x141416);
pub const SURFACE_HOVER: Color = color!(0x1b1b1e);
pub const BORDER: Color = color!(0x26262a);
pub const TEXT: Color = color!(0xededed);
pub const MUTED: Color = color!(0x8b8b93);
pub const ACCENT: Color = color!(0x22d75b);
pub const ACCENT_HOVER: Color = color!(0x3be472);
pub const WARNING: Color = color!(0xf5a524);
pub const DANGER: Color = color!(0xf04438);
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

fn border(color: Color, radius: f32) -> Border {
    Border {
        color,
        width: 1.0,
        radius: radius.into(),
    }
}

pub fn card(_: &Theme) -> container::Style {
    container::Style {
        background: Some(Background::Color(SURFACE)),
        border: border(BORDER, 12.0),
        ..container::Style::default()
    }
}

pub fn banner(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(Color { a: 0.12, ..tone })),
        border: border(Color { a: 0.4, ..tone }, 10.0),
        text_color: Some(TEXT),
        ..container::Style::default()
    }
}

pub fn pill(tone: Color) -> impl Fn(&Theme) -> container::Style {
    move |_| container::Style {
        background: Some(Background::Color(Color { a: 0.14, ..tone })),
        border: Border {
            radius: 999.0.into(),
            ..Border::default()
        },
        text_color: Some(tone),
        ..container::Style::default()
    }
}

pub fn primary(_: &Theme, status: button::Status) -> button::Style {
    let background = match status {
        button::Status::Hovered | button::Status::Pressed => ACCENT_HOVER,
        button::Status::Disabled => Color { a: 0.35, ..ACCENT },
        button::Status::Active => ACCENT,
    };
    button::Style {
        background: Some(Background::Color(background)),
        text_color: ON_ACCENT,
        border: Border {
            radius: 8.0.into(),
            ..Border::default()
        },
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn secondary(_: &Theme, status: button::Status) -> button::Style {
    let (background, text_color) = match status {
        button::Status::Hovered | button::Status::Pressed => (SURFACE_HOVER, TEXT),
        button::Status::Disabled => (SURFACE, MUTED),
        button::Status::Active => (SURFACE, TEXT),
    };
    button::Style {
        background: Some(Background::Color(background)),
        text_color,
        border: border(BORDER, 8.0),
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn ghost(_: &Theme, status: button::Status) -> button::Style {
    let (background, text_color) = match status {
        button::Status::Hovered | button::Status::Pressed => {
            (Some(Background::Color(SURFACE_HOVER)), TEXT)
        }
        button::Status::Disabled => (None, Color { a: 0.4, ..MUTED }),
        button::Status::Active => (None, MUTED),
    };
    button::Style {
        background,
        text_color,
        border: Border {
            radius: 8.0.into(),
            ..Border::default()
        },
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn danger_ghost(_: &Theme, status: button::Status) -> button::Style {
    let background = match status {
        button::Status::Hovered | button::Status::Pressed => {
            Some(Background::Color(Color { a: 0.12, ..DANGER }))
        }
        _ => None,
    };
    button::Style {
        background,
        text_color: DANGER,
        border: Border {
            radius: 8.0.into(),
            ..Border::default()
        },
        shadow: Shadow::default(),
        snap: true,
    }
}

pub fn row_button(selected: bool) -> impl Fn(&Theme, button::Status) -> button::Style {
    move |_, status| {
        let background = match (selected, status) {
            (true, _) => Color { a: 0.12, ..ACCENT },
            (false, button::Status::Hovered | button::Status::Pressed) => SURFACE_HOVER,
            _ => SURFACE,
        };
        button::Style {
            background: Some(Background::Color(background)),
            text_color: if selected { ACCENT } else { TEXT },
            border: border(
                if selected {
                    Color { a: 0.5, ..ACCENT }
                } else {
                    BORDER
                },
                10.0,
            ),
            shadow: Shadow::default(),
            snap: true,
        }
    }
}

pub fn input(_: &Theme, status: text_input::Status) -> text_input::Style {
    let border_color = match status {
        text_input::Status::Focused { .. } => ACCENT,
        text_input::Status::Hovered => color!(0x3a3a40),
        _ => BORDER,
    };
    text_input::Style {
        background: Background::Color(SURFACE),
        border: border(border_color, 8.0),
        icon: MUTED,
        placeholder: color!(0x5c5c64),
        value: TEXT,
        selection: Color { a: 0.35, ..ACCENT },
    }
}

pub fn tint(color: Color) -> impl Fn(&Theme, svg::Status) -> svg::Style {
    move |_, _| svg::Style { color: Some(color) }
}
