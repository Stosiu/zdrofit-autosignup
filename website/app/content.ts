export type Locale = 'en' | 'pl';

export const VERSION = process.env.NEXT_PUBLIC_VERSION ?? '0.0.0';
export const COMMIT = process.env.NEXT_PUBLIC_COMMIT ?? '';
export const SITE_URL = 'https://zdrofit.stosiu.dev';
export const REPO_URL = 'https://github.com/Stosiu/zdrofit-autosignup';

const CDN = `https://cdn.stosiu.dev/zdrofit-autosignup/v${VERSION}`;

export const DOWNLOADS = {
  mac: `${CDN}/zdrofit-mac-v${VERSION}.zip`,
  windows: `${CDN}/zdrofit-v${VERSION}.exe`,
  linux: `${CDN}/zdrofit-linux-v${VERSION}.tar.gz`,
};

export type Platform = keyof typeof DOWNLOADS;

type Card = { title: string; body: string; image: string; alt: string };
type Faq = { q: string; a: string };

export type Content = {
  meta: { title: string; description: string };
  skip: string;
  menu: string;
  nav: { app: string; booking: string; features: string; privacy: string; faq: string };
  otherLocale: { label: string; href: string; lang: Locale };
  download: { mac: string; windows: string; linux: string };
  hero: { pill: string; pillMuted: string; h1: string; lead: string; alt: string };
  app: { h2: string; h2Muted: string; body: string; link: string; alt: string };
  booking: { h2: string; body: string; facts: string[]; link: string; alt: string };
  story: { label: string; before: string; strong: string; after: string };
  features: { h2: string; h2Muted: string; cards: Card[] };
  privacy: { h2: string; body: string; facts: string[]; link: string; alt: string };
  faq: { h2: string; body: string; link: string; alt: string; items: Faq[] };
  close: { h2: string; lead: string };
  footer: {
    lede: string;
    app: string;
    downloads: string;
    project: string;
    help: string;
    source: string;
    releases: string;
    author: string;
    legal: string;
  };
};

const en: Content = {
  meta: {
    title: 'Zdrofit Auto: automatic class booking for Zdrofit members',
    description:
      'A free desktop app that books your Zdrofit class the second registration opens, 48 hours before it starts. For macOS, Windows and Linux.',
  },
  skip: 'Skip to content',
  menu: 'Menu',
  nav: { app: 'App', booking: 'Booking', features: 'Features', privacy: 'Privacy', faq: 'Questions' },
  otherLocale: { label: 'Polski', href: '/pl/', lang: 'pl' },
  download: { mac: 'Download for macOS', windows: 'Download for Windows', linux: 'Download for Linux' },
  hero: {
    pill: 'Version 2.0',
    pillMuted: 'Now a desktop app',
    h1: 'Auto-booking for Zdrofit classes',
    lead: 'Pick a class and Zdrofit Auto books your spot the second registration opens, 48 hours before it starts. Free for macOS, Windows and Linux.',
    alt: 'Zdrofit Auto showing today’s classes at a Zdrofit club, with free spots and booking status for each',
  },
  app: {
    h2: 'Every booking in one list.',
    h2Muted: 'Booked, waitlisted or waiting to open.',
    body: 'My bookings shows the classes you hold at Zdrofit, your place on each waitlist and the bookings the app is still waiting to make.',
    link: 'See how booking works',
    alt: 'The My bookings screen with two scheduled classes, one booked class and one waitlist place',
  },
  booking: {
    h2: 'Books the class the second it opens',
    body: 'Zdrofit opens registration 48 hours before a class. A minute earlier the app renews your session, then asks for your spot about twice a second for up to 3 minutes.',
    facts: [
      'Several classes can wait at the same time.',
      'Every attempt shows up in the activity list.',
      'The app stays open and the computer awake until it is done.',
    ],
    link: 'Read the questions',
    alt: 'A scheduled Stretching class with a countdown to the moment registration opens',
  },
  story: {
    label: 'Why it exists',
    before:
      'It started with one person who kept ending up on the waitlist for her favourite class, alarm set and all. Now she picks the class two days early, and the app books it at',
    strong: 'the second',
    after: 'registration opens.',
  },
  features: {
    h2: 'Everything around the booking.',
    h2Muted: 'Accounts, clubs, results and updates.',
    cards: [
      {
        title: 'Keeps several Zdrofit accounts',
        body: 'Save yours and a partner’s, then switch with one click. Passwords go to the system keychain.',
        image: '/screens/card-accounts.webp',
        alt: 'Two saved Zdrofit accounts, one signed in',
      },
      {
        title: 'Pins your favourite Zdrofit clubs',
        body: 'Star the clubs you train at and they stay at the top, searchable by street or city.',
        image: '/screens/card-clubs.webp',
        alt: 'The club list with one favourite club starred',
      },
      {
        title: 'Tells you when a class is booked',
        body: 'The booking page shows the attempt that got you in, with each step in the activity list.',
        image: '/screens/card-booked.webp',
        alt: 'A booking marked Booked, got a spot on attempt 4',
      },
      {
        title: 'Updates the app by itself',
        body: 'New versions download in the background, are checked against their SHA-256 sum and install on restart.',
        image: '/screens/card-update.webp',
        alt: 'A notice that a new version is ready, with a Restart to update button',
      },
    ],
  },
  privacy: {
    h2: 'The app keeps your password on your computer',
    body: 'Zdrofit Auto keeps your password and session in the system keychain and talks only to Zdrofit. We run no server, no analytics and keep no logs.',
    facts: [
      'An unofficial app, not made or endorsed by Zdrofit.',
      'Its bookings are real, and Zdrofit’s fees and no-show rules apply.',
      'You use it at your own risk, without any warranty.',
    ],
    link: 'Read the source code',
    alt: 'The About and privacy screen of the app, with the own-risk notice and the privacy points',
  },
  faq: {
    h2: 'Questions',
    body: 'About the app, your account and the risks.',
    link: 'Report a problem on GitHub',
    alt: 'The login screen with the notes that the password stays on the computer and that the app is unofficial',
    items: [
      {
        q: 'Is this an official Zdrofit app?',
        a: 'No. One person made it, for free, and Zdrofit, Benefit Systems and PerfectGym have nothing to do with it. You use it at your own risk.',
      },
      {
        q: 'Does the app need my computer on?',
        a: 'Yes. A scheduled booking runs only while the app is open and the computer is awake. If you quit, it picks up again the next time you open the same account, unless the class has already started.',
      },
      {
        q: 'Can it cancel a class?',
        a: 'Yes, in My bookings. Before it cancels, the app shows the warnings Zdrofit sends, such as a late-cancellation fee, and asks you to confirm. Zdrofit’s rules on late cancellations apply.',
      },
      {
        q: 'What does the app send, and where?',
        a: 'Your login and booking requests go straight to Zdrofit over HTTPS. The update check downloads a public version file and sends nothing about you.',
      },
      {
        q: 'How do I open the app the first time on a Mac?',
        a: 'Double-click Start Zdrofit.command from the zip. The app is not signed by Apple, and macOS asks once for keychain access after each update.',
      },
    ],
  },
  close: {
    h2: 'Download Zdrofit Auto',
    lead: `Free. Version ${VERSION} for macOS on Apple Silicon, Windows and Linux.`,
  },
  footer: {
    lede: 'Books Zdrofit classes when registration opens.',
    app: 'App',
    downloads: 'Download',
    project: 'Project',
    help: 'Help',
    source: 'Source code',
    releases: 'Releases',
    author: 'stosiu.dev',
    legal: 'Unofficial app. Use at your own risk.',
  },
};

const pl: Content = {
  meta: {
    title: 'Zdrofit Auto: automatyczne zapisy na zajęcia w Zdrofit',
    description:
      'Darmowa aplikacja na komputer, która zapisuje cię na zajęcia w Zdrofit w sekundzie otwarcia zapisów, 48 godzin przed startem. Na macOS, Windows i Linuxa.',
  },
  skip: 'Przejdź do treści',
  menu: 'Menu',
  nav: { app: 'Aplikacja', booking: 'Zapisy', features: 'Funkcje', privacy: 'Prywatność', faq: 'Pytania' },
  otherLocale: { label: 'English', href: '/', lang: 'en' },
  download: { mac: 'Pobierz na macOS', windows: 'Pobierz na Windows', linux: 'Pobierz na Linuxa' },
  hero: {
    pill: 'Wersja 2.0',
    pillMuted: 'Teraz jako aplikacja',
    h1: 'Auto-zapisy na zajęcia w Zdrofit',
    lead: 'Wybierz zajęcia, a Zdrofit Auto zapisze cię w sekundzie otwarcia zapisów, 48 godzin przed startem. Za darmo na macOS, Windows i Linuxa.',
    alt: 'Zdrofit Auto z dzisiejszym grafikiem klubu Zdrofit, wolnymi miejscami i stanem zapisu przy każdych zajęciach',
  },
  app: {
    h2: 'Wszystkie zapisy na jednej liście.',
    h2Muted: 'Zapisane, na liście rezerwowej albo czekające.',
    body: 'Moje zapisy pokazują zajęcia, na które jesteś zapisana lub zapisany w Zdrofit, miejsce na liście rezerwowej i zapisy, na które aplikacja jeszcze czeka.',
    link: 'Zobacz, jak działa zapis',
    alt: 'Ekran Moje zapisy z dwoma zaplanowanymi zajęciami, jednym zapisem i miejscem na liście rezerwowej',
  },
  booking: {
    h2: 'Zapisuje w sekundzie otwarcia',
    body: 'Zdrofit otwiera zapisy 48 godzin przed zajęciami. Minutę wcześniej aplikacja odnawia sesję, a potem mniej więcej dwa razy na sekundę prosi o miejsce, przez najwyżej 3 minuty.',
    facts: [
      'Na kilka zajęć może czekać jednocześnie.',
      'Każda próba pojawia się na liście aktywności.',
      'Aplikacja zostaje otwarta, a komputer nie usypia, aż do końca.',
    ],
    link: 'Przeczytaj pytania',
    alt: 'Zaplanowany Stretching z odliczaniem do otwarcia zapisów',
  },
  story: {
    label: 'Skąd się wzięła',
    before:
      'Zaczęło się od jednej osoby, która z budzikiem w ręku i tak lądowała na liście rezerwowej swoich ulubionych zajęć. Teraz wybiera zajęcia dwa dni wcześniej, a aplikacja zapisuje ją w',
    strong: 'sekundzie',
    after: 'otwarcia zapisów.',
  },
  features: {
    h2: 'Wszystko wokół zapisu.',
    h2Muted: 'Konta, kluby, wyniki i aktualizacje.',
    cards: [
      {
        title: 'Trzyma kilka kont Zdrofit',
        body: 'Zapisz swoje konto i konto partnera, a potem przełączaj się jednym kliknięciem. Hasła trafiają do pęku kluczy systemu.',
        image: '/screens/card-accounts.webp',
        alt: 'Dwa zapisane konta Zdrofit, jedno zalogowane',
      },
      {
        title: 'Przypina ulubione kluby Zdrofit',
        body: 'Oznacz gwiazdką kluby, w których trenujesz, a zostaną na górze listy. Szukasz po ulicy albo mieście.',
        image: '/screens/card-clubs.webp',
        alt: 'Lista klubów z jednym ulubionym klubem',
      },
      {
        title: 'Mówi, kiedy zajęcia są zarezerwowane',
        body: 'Strona zapisu pokazuje próbę, która dała ci miejsce, a każdy krok jest na liście aktywności.',
        image: '/screens/card-booked.webp',
        alt: 'Zapis oznaczony jako udany, miejsce w czwartej próbie',
      },
      {
        title: 'Aplikacja aktualizuje się sama',
        body: 'Nowe wersje pobierają się w tle, są sprawdzane sumą SHA-256 i instalują się przy restarcie.',
        image: '/screens/card-update.webp',
        alt: 'Komunikat o gotowej nowej wersji z przyciskiem restartu',
      },
    ],
  },
  privacy: {
    h2: 'Aplikacja trzyma hasło na twoim komputerze',
    body: 'Zdrofit Auto trzyma hasło i sesję w pęku kluczy systemu i łączy się tylko ze Zdrofit. Nie mamy serwera ani analityki i nie trzymamy żadnych logów.',
    facts: [
      'To nieoficjalna aplikacja, niezwiązana ze Zdrofit.',
      'Jej zapisy są prawdziwe, obowiązują opłaty i zasady Zdrofit za nieobecność.',
      'Używasz jej na własną odpowiedzialność, bez żadnej gwarancji.',
    ],
    link: 'Zobacz kod źródłowy',
    alt: 'Ekran O aplikacji i prywatności z informacją o używaniu na własną odpowiedzialność',
  },
  faq: {
    h2: 'Pytania',
    body: 'O aplikacji, twoim koncie i ryzyku.',
    link: 'Zgłoś problem na GitHubie',
    alt: 'Ekran logowania z informacją, że hasło zostaje na komputerze, a aplikacja jest nieoficjalna',
    items: [
      {
        q: 'Czy to oficjalna aplikacja Zdrofit?',
        a: 'Nie. Zrobiła ją jedna osoba, za darmo, a Zdrofit, Benefit Systems i PerfectGym nie mają z nią nic wspólnego. Używasz jej na własną odpowiedzialność.',
      },
      {
        q: 'Czy aplikacja potrzebuje włączonego komputera?',
        a: 'Tak. Zaplanowany zapis działa tylko przy otwartej aplikacji i nieuśpionym komputerze. Po zamknięciu aplikacji wraca przy następnym otwarciu tego samego konta, chyba że zajęcia już się zaczęły.',
      },
      {
        q: 'Czy może wypisać mnie z zajęć?',
        a: 'Tak, w zakładce My bookings. Przed wypisaniem aplikacja pokazuje ostrzeżenia od Zdrofit, na przykład o opłacie za późne wypisanie, i prosi o potwierdzenie. Obowiązują zasady Zdrofit o późnym wypisaniu.',
      },
      {
        q: 'Co aplikacja wysyła i dokąd?',
        a: 'Logowanie i zapisy idą prosto do Zdrofit przez HTTPS. Sprawdzenie aktualizacji pobiera publiczny plik z wersją i nic o tobie nie wysyła.',
      },
      {
        q: 'Jak pierwszy raz otworzyć aplikację na Macu?',
        a: 'Kliknij dwa razy Start Zdrofit.command z archiwum. Aplikacja nie jest podpisana przez Apple, a po każdej aktualizacji macOS raz pyta o dostęp do pęku kluczy.',
      },
    ],
  },
  close: {
    h2: 'Pobierz Zdrofit Auto',
    lead: `Za darmo. Wersja ${VERSION} na macOS z Apple Silicon, Windows i Linuxa.`,
  },
  footer: {
    lede: 'Zapisuje na zajęcia Zdrofit, gdy ruszają zapisy.',
    app: 'Aplikacja',
    downloads: 'Pobierz',
    project: 'Projekt',
    help: 'Pomoc',
    source: 'Kod źródłowy',
    releases: 'Wydania',
    author: 'stosiu.dev',
    legal: 'Nieoficjalna aplikacja. Używasz na własną odpowiedzialność.',
  },
};

export const content: Record<Locale, Content> = { en, pl };
