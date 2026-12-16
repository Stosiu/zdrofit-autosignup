type ChangelogEntry = {
  version: string;
  date: string;
  changes: string[];
};

type Translations = {
  nav: {
    home: string;
    homeShort: string;
    howItWorks: string;
    howItWorksShort: string;
    features: string;
    featuresShort: string;
    changelog: string;
    changelogShort: string;
    story: string;
    storyShort: string;
    privacy: string;
    privacyShort: string;
  };
  hero: {
    badge: string;
    titlePrefix: string;
    titleHighlight: string;
    titleSuffix: string;
    description: string;
    downloadMac: string;
    downloadWindows: string;
    noInstall: string;
  };
  howItWorks: {
    label: string;
    steps: { title: string; description: string }[];
  };
  features: {
    label: string;
    intro: string;
    items: { title: string; icon: string; description: string }[];
  };
  story: {
    label: string;
    nav: string;
    navShort: string;
    heading: string;
    paragraphs: string[];
  };
  privacy: {
    label: string;
    points: string[];
    riskHeading: string;
    risk: string[];
  };
  changelog: {
    label: string;
    entries: ChangelogEntry[];
  };
  footer: {
    madeBy: string;
  };
};

export const translations = {
  en: {
    nav: {
      home: 'Home',
      homeShort: 'Home',
      howItWorks: 'How it works',
      howItWorksShort: 'Steps',
      features: 'Features',
      featuresShort: 'Features',
      changelog: 'Changelog',
      changelogShort: 'Log',
      story: 'Story',
      storyShort: 'Story',
      privacy: 'Privacy',
      privacyShort: 'Privacy',
    },
    hero: {
      badge: 'macOS \u00b7 Windows',
      titlePrefix: 'Never miss a ',
      titleHighlight: 'fully-booked',
      titleSuffix: ' class again',
      description:
        'A command-line tool that automates Zdrofit gym class booking. Pick your class, and the app counts down to the 48-hour booking window \u2014 reserving your spot the instant registration opens. No more alarm clocks or frantic refreshing.',
      downloadMac: 'Download for macOS',
      downloadWindows: 'Download for Windows',
      noInstall: 'No installation required. Single binary \u2014 download and run.',
    },
    howItWorks: {
      label: 'How it works',
      steps: [
        {
          title: 'Authenticate',
          description:
            'Launch the app and pick a saved account \u2014 or log in with your Zdrofit credentials. Sessions are restored automatically, so you only need to enter your password once.',
        },
        {
          title: 'Pick a club',
          description:
            'Browse your available clubs and star your favorites so they always appear at the top. Use arrow keys to navigate the list.',
        },
        {
          title: 'Search for classes',
          description:
            'Navigate the schedule by date with left/right arrows, filter by typing a class name, and see availability at a glance. Classes you can book ahead are highlighted in green.',
        },
        {
          title: 'Book your spot',
          description:
            'Select a class and the app handles the rest \u2014 it displays a live countdown to the 48-hour booking window, then fires the reservation request the millisecond it opens. Rapid-fire retry ensures your spot even under heavy load.',
        },
      ],
    },
    features: {
      label: 'Features',
      intro: 'Everything you need to never miss a class, packed into a single binary.',
      items: [
        {
          title: 'Countdown Timer',
          icon: '\u23f1',
          description:
            'Calculates the exact 48-hour booking window and counts down to the second. Adaptive refresh intervals speed up as the window approaches.',
        },
        {
          title: 'Instant Booking',
          icon: '\u26a1',
          description:
            'Fires the booking request the millisecond the window opens. No human can click faster.',
        },
        {
          title: 'Class Search',
          icon: '\ud83d\udd0d',
          description:
            'Browse all clubs and classes with date navigation. Filter by name, time, or location interactively.',
        },
        {
          title: 'Multi-Account',
          icon: '\ud83d\udc65',
          description:
            'Save multiple Zdrofit accounts locally. Switch between gym memberships without re-entering credentials.',
        },
        {
          title: 'Favorite Clubs',
          icon: '\u2b50',
          description:
            'Star your go-to clubs so they always appear at the top. Persisted across sessions.',
        },
        {
          title: 'Auto-Update',
          icon: '\ud83d\udd04',
          description:
            'Checks for new versions on startup and can update itself in-place. Always running the latest build.',
        },
        {
          title: 'Zero Install',
          icon: '\ud83d\udce6',
          description:
            'Single compiled binary. No Node.js, no dependencies, no PATH config. Download, double-click, done.',
        },
        {
          title: 'Rapid-Fire Retry',
          icon: '\ud83d\udd25',
          description:
            'Fires hundreds of booking attempts the moment the window opens. If the first request fails, it retries every 500ms for up to 3 minutes until your spot is secured.',
        },
      ],
    },
    changelog: {
      label: 'Changelog',
      entries: [
        {
          version: '1.9.2',
          date: '2026-04-07',
          changes: [
            'Sentry error tracking with source map uploads',
            'Dependency updates across the board',
          ],
        },
        {
          version: '1.8.8',
          date: '2026-04-07',
          changes: [
            'Token freshness check before session restore',
            'Debug mode (--debug flag)',
            'Cookie-based auth fix for edge cases',
          ],
        },
        {
          version: '1.8.7',
          date: '2026-03-02',
          changes: [
            'Removed dead code and unused exports',
            'Cleaner quit behavior',
          ],
        },
        {
          version: '1.8.0',
          date: '2026-03-02',
          changes: [
            'Landing page and CDN binary distribution',
            'Auto-update disabled in dev mode',
            'Codebase restructured (api/ \u2192 core/)',
          ],
        },
        {
          version: '1.7.1',
          date: '2026-03-02',
          changes: [
            'Adaptive countdown intervals \u2014 faster updates as booking window approaches',
          ],
        },
        {
          version: '1.7.0',
          date: '2026-03-02',
          changes: [
            'Rapid-fire booking delayed until window actually opens',
          ],
        },
        {
          version: '1.6.0',
          date: '2026-03-02',
          changes: [
            'Bundled figlet font for compiled binary',
            '48h booking window instead of fixed 6:00 AM',
            'Custom club select with search, favorites, and back navigation',
            'Self-update via GitHub Releases',
            'Graceful exit with motivational goodbyes',
          ],
        },
        {
          version: '1.0.0',
          date: '2026-02-26',
          changes: [
            'Initial release \u2014 automated Zdrofit class booking',
          ],
        },
      ],
    },
    story: {
      label: 'Why this exists',
      nav: 'Story',
      navShort: 'Story',
      heading: 'Built with love (and frustration)',
      paragraphs: [
        'My girlfriend kept missing her favorite gym classes. Every single time — fully booked. She\'d set alarms, refresh the page like a maniac, and still end up on the waitlist. It was heartbreaking. Also slightly dramatic.',
        'So I did what any reasonable software engineer boyfriend would do: I spent way more hours than I\'d like to admit building a tool that books the class the millisecond registration opens. No human can click that fast. But a script can.',
        'Now she gets into every class she wants, zero stress, zero alarms. She just picks what she likes and forgets about it. That\'s the beauty of having an IT boyfriend — your gym problems become someone else\'s weekend coding project.',
      ],
    },
    privacy: {
      label: 'Privacy',
      points: [
        'Your password and session stay on your computer, in the system keychain (macOS Keychain, Windows Credential Manager, Secret Service on Linux).',
        'The app talks directly to Zdrofit over HTTPS. There is no server of ours in between.',
        'No accounts, no analytics, no tracking and no logs. We do not collect or keep anything about you.',
        'Update checks download a public version file and send nothing about you.',
      ],
      riskHeading: 'Use at your own risk',
      risk: [
        'Zdrofit Auto is a free, unofficial tool. It is not made, endorsed or supported by Zdrofit, Benefit Systems or PerfectGym.',
        'Bookings it makes are real bookings on your account, and Zdrofit\u2019s rules on cancellations, no-shows and fees apply to them. The app is provided as is, without any warranty.',
      ],
    },
    footer: {
      madeBy: 'stosiu.dev',
    },
  },
  pl: {
    nav: {
      home: 'Start',
      homeShort: 'Start',
      howItWorks: 'Jak to dzia\u0142a',
      howItWorksShort: 'Kroki',
      features: 'Funkcje',
      featuresShort: 'Funkcje',
      changelog: 'Zmiany',
      changelogShort: 'Zmiany',
      story: 'Historia',
      storyShort: 'Historia',
      privacy: 'Prywatno\u015b\u0107',
      privacyShort: 'Pryw.',
    },
    hero: {
      badge: 'macOS \u00b7 Windows',
      titlePrefix: 'Koniec z ',
      titleHighlight: 'pe\u0142nymi zaj\u0119ciami',
      titleSuffix: ' na si\u0142owni',
      description:
        'Narz\u0119dzie konsolowe, kt\u00f3re automatyzuje rezerwacj\u0119 zaj\u0119\u0107 w Zdrofit. Wybierz zaj\u0119cia, a aplikacja odlicza czas do otwarcia 48-godzinnego okna rezerwacji \u2014 i rezerwuje miejsce w momencie, gdy si\u0119 otworzy. \u017badnych budzik\u00f3w ani gor\u0105czkowego od\u015bwie\u017cania.',
      downloadMac: 'Pobierz na macOS',
      downloadWindows: 'Pobierz na Windows',
      noInstall: 'Bez instalacji. Jeden plik \u2014 pobierz i uruchom.',
    },
    howItWorks: {
      label: 'Jak to dzia\u0142a',
      steps: [
        {
          title: 'Zaloguj si\u0119',
          description:
            'Uruchom aplikacj\u0119 i wybierz zapisane konto \u2014 lub zaloguj si\u0119 danymi ze Zdrofit. Sesja jest przywracana automatycznie, wi\u0119c has\u0142o wpisujesz tylko raz.',
        },
        {
          title: 'Wybierz klub',
          description:
            'Przegl\u0105daj dost\u0119pne kluby i oznacz ulubione gwiazdk\u0105, by zawsze pojawia\u0142y si\u0119 na g\u00f3rze. U\u017cyj strza\u0142ek do nawigacji po li\u015bcie.',
        },
        {
          title: 'Wyszukaj zaj\u0119cia',
          description:
            'Nawiguj po grafiku strza\u0142kami lewo/prawo, filtruj wpisuj\u0105c nazw\u0119 zaj\u0119\u0107 i sprawdzaj dost\u0119pno\u015b\u0107 na pierwszy rzut oka. Zaj\u0119cia z mo\u017cliwo\u015bci\u0105 rezerwacji z wyprzedzeniem s\u0105 pod\u015bwietlone na zielono.',
        },
        {
          title: 'Zarezerwuj miejsce',
          description:
            'Wybierz zaj\u0119cia, a aplikacja zajmie si\u0119 reszt\u0105 \u2014 wy\u015bwietla odliczanie do 48-godzinnego okna rezerwacji, a nast\u0119pnie wysy\u0142a \u017c\u0105danie rezerwacji w milisekund\u0119 po otwarciu. Mechanizm szybkich ponowie\u0144 zapewnia miejsce nawet przy du\u017cym obci\u0105\u017ceniu.',
        },
      ],
    },
    features: {
      label: 'Funkcje',
      intro: 'Wszystko, czego potrzebujesz, by nigdy nie straci\u0107 miejsca \u2014 w jednym pliku.',
      items: [
        {
          title: 'Odliczanie',
          icon: '\u23f1',
          description:
            'Wylicza dok\u0142adne 48-godzinne okno rezerwacji i odlicza do sekundy. Cz\u0119stotliwo\u015b\u0107 od\u015bwie\u017cania ro\u015bnie w miar\u0119 zbli\u017cania si\u0119 okna.',
        },
        {
          title: 'B\u0142yskawiczna rezerwacja',
          icon: '\u26a1',
          description:
            'Wysy\u0142a \u017c\u0105danie rezerwacji w milisekund\u0119 po otwarciu okna. \u017baden cz\u0142owiek nie kliknie szybciej.',
        },
        {
          title: 'Wyszukiwarka zaj\u0119\u0107',
          icon: '\ud83d\udd0d',
          description:
            'Przegl\u0105daj wszystkie kluby i zaj\u0119cia z nawigacj\u0105 po datach. Filtruj interaktywnie po nazwie, godzinie lub lokalizacji.',
        },
        {
          title: 'Wiele kont',
          icon: '\ud83d\udc65',
          description:
            'Zapisuj wiele kont Zdrofit lokalnie. Prze\u0142\u0105czaj si\u0119 mi\u0119dzy karnetami bez ponownego logowania.',
        },
        {
          title: 'Ulubione kluby',
          icon: '\u2b50',
          description:
            'Oznacz ulubione kluby gwiazdk\u0105, by zawsze by\u0142y na g\u00f3rze listy. Zapami\u0119tywane mi\u0119dzy sesjami.',
        },
        {
          title: 'Automatyczna aktualizacja',
          icon: '\ud83d\udd04',
          description:
            'Sprawdza nowe wersje przy starcie i aktualizuje si\u0119 automatycznie. Zawsze najnowsza wersja.',
        },
        {
          title: 'Zero instalacji',
          icon: '\ud83d\udce6',
          description:
            'Jeden skompilowany plik. Bez Node.js, bez zale\u017cno\u015bci, bez konfiguracji PATH. Pobierz, kliknij, gotowe.',
        },
        {
          title: 'Seria szybkich pr\u00f3b',
          icon: '\ud83d\udd25',
          description:
            'Wysy\u0142a setki pr\u00f3b rezerwacji w momencie otwarcia okna. Je\u015bli pierwsza si\u0119 nie uda, ponawia co 500ms przez 3 minuty, a\u017c miejsce zostanie zabezpieczone.',
        },
      ],
    },
    changelog: {
      label: 'Zmiany',
      entries: [
        {
          version: '1.9.2',
          date: '2026-04-07',
          changes: [
            'Śledzenie błędów przez Sentry z mapowaniem kodu źródłowego',
            'Aktualizacja zależności',
          ],
        },
        {
          version: '1.8.8',
          date: '2026-04-07',
          changes: [
            'Sprawdzanie świeżości tokenu przed przywróceniem sesji',
            'Tryb debugowania (flaga --debug)',
            'Poprawka uwierzytelniania przez ciasteczka',
          ],
        },
        {
          version: '1.8.7',
          date: '2026-03-02',
          changes: [
            'Usunięcie nieużywanego kodu i eksportów',
            'Czystsze zamykanie aplikacji',
          ],
        },
        {
          version: '1.8.0',
          date: '2026-03-02',
          changes: [
            'Strona internetowa i dystrybucja binariów przez CDN',
            'Wyłączona automatyczna aktualizacja w trybie deweloperskim',
            'Restrukturyzacja kodu (api/ \u2192 core/)',
          ],
        },
        {
          version: '1.7.1',
          date: '2026-03-02',
          changes: [
            'Adaptacyjne interwały odliczania \u2014 szybsze odświeżanie w miarę zbliżania się okna rezerwacji',
          ],
        },
        {
          version: '1.7.0',
          date: '2026-03-02',
          changes: [
            'Seria szybkich prób opóźniona do faktycznego otwarcia okna',
          ],
        },
        {
          version: '1.6.0',
          date: '2026-03-02',
          changes: [
            'Dołączona czcionka figlet do skompilowanego pliku',
            '48-godzinne okno rezerwacji zamiast stałej 6:00',
            'Wybór klubu z wyszukiwaniem, ulubionymi i nawigacją wstecz',
            'Automatyczna aktualizacja przez GitHub Releases',
            'Eleganckie zamykanie z motywacyjnymi pożegnaniami',
          ],
        },
        {
          version: '1.0.0',
          date: '2026-02-26',
          changes: [
            'Pierwsze wydanie \u2014 automatyczna rezerwacja zajęć Zdrofit',
          ],
        },
      ],
    },
    story: {
      label: 'Dlaczego to powsta\u0142o',
      nav: 'Historia',
      navShort: 'Historia',
      heading: 'Zbudowane z mi\u0142o\u015bci (i frustracji)',
      paragraphs: [
        'Moja dziewczyna ci\u0105gle nie mog\u0142a si\u0119 zapisa\u0107 na ulubione zaj\u0119cia. Za ka\u017cdym razem \u2014 brak miejsc. Nastawia\u0142a budziki, od\u015bwie\u017ca\u0142a stron\u0119 jak szalona i i tak l\u0105dowa\u0142a na li\u015bcie rezerwowej. To by\u0142o smutne. I troch\u0119 dramatyczne.',
        'Wi\u0119c zrobi\u0142em to, co zrobi\u0142by ka\u017cdy rozs\u0105dny ch\u0142opak-programista: sp\u0119dzi\u0142em du\u017co wi\u0119cej godzin ni\u017c chcia\u0142bym przyzna\u0107, buduj\u0105c narz\u0119dzie, kt\u00f3re rezerwuje zaj\u0119cia w milisekund\u0119 po otwarciu zapisk\u00f3w. \u017baden cz\u0142owiek nie kliknie tak szybko. Ale skrypt \u2014 owszem.',
        'Teraz dostaje si\u0119 na ka\u017cde zaj\u0119cia, zero stresu, zero budzik\u00f3w. Po prostu wybiera co chce i zapomina o reszcie. Taka jest uroda posiadania ch\u0142opaka z IT \u2014 Twoje problemy z si\u0142owni\u0105 staj\u0105 si\u0119 czyim\u015b weekendowym projektem.',
      ],
    },
    privacy: {
      label: 'Prywatno\u015b\u0107',
      points: [
        'Twoje has\u0142o i sesja zostaj\u0105 na Twoim komputerze, w systemowym p\u0119ku kluczy (P\u0119k kluczy macOS, Mened\u017cer po\u015bwiadcze\u0144 Windows, Secret Service na Linuksie).',
        'Aplikacja \u0142\u0105czy si\u0119 bezpo\u015brednio z Zdrofit przez HTTPS. Nie ma po drodze \u017cadnego naszego serwera.',
        'Bez kont, bez analityki, bez \u015bledzenia i bez log\u00f3w. Nie zbieramy i nie przechowujemy \u017cadnych danych o Tobie.',
        'Sprawdzanie aktualizacji pobiera publiczny plik z numerem wersji i nie wysy\u0142a nic o Tobie.',
      ],
      riskHeading: 'U\u017cywasz na w\u0142asn\u0105 odpowiedzialno\u015b\u0107',
      risk: [
        'Zdrofit Auto to darmowe, nieoficjalne narz\u0119dzie. Nie jest tworzone, wspierane ani zatwierdzone przez Zdrofit, Benefit Systems ani PerfectGym.',
        'Rezerwacje robione przez aplikacj\u0119 s\u0105 prawdziwymi rezerwacjami na Twoim koncie i obowi\u0105zuj\u0105 je zasady Zdrofit dotycz\u0105ce odwo\u0142a\u0144, nieobecno\u015bci i op\u0142at. Aplikacja jest udost\u0119pniana \u201ejak jest\u201d, bez \u017cadnej gwarancji.',
      ],
    },
    footer: {
      madeBy: 'stosiu.dev',
    },
  },
} as const satisfies Record<string, Translations>;

export type Locale = keyof typeof translations;
export type TranslationKeys = Translations;
