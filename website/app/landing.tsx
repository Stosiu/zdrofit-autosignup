import type { CSSProperties } from 'react';
import { COMMIT, DOWNLOADS, REPO_URL, VERSION, content, type Locale } from './content';

function Arrow() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

function Shot({
  src,
  alt,
  priority,
  className = '',
  size = [1600, 1031],
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
  size?: [number, number];
}) {
  return (
    <div className={`shot ${className}`}>
      <div className="shot__bar" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="shot__view">
        <img src={src} alt={alt} width={size[0]} height={size[1]} fetchPriority={priority ? 'high' : undefined} loading={priority ? undefined : 'lazy'} />
      </div>
    </div>
  );
}

export function Landing({ locale }: { locale: Locale }) {
  const t = content[locale];
  const corner = { '--ax': '56px', '--ay': '56px', '--w': '760px' } as CSSProperties;

  return (
    <>
      <header className="nav nav--centre">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">
            {t.skip}
          </a>
          <a className="nav__logo" href="#top">
            <img className="nav__icon" src="/logo.svg" alt="" width={28} height={28} />
            Zdrofit Auto
          </a>
          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <a className="nav__link" href="#app">{t.nav.app}</a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#booking">{t.nav.booking}</a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#features">{t.nav.features}</a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#privacy">{t.nav.privacy}</a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#faq">{t.nav.faq}</a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href={t.otherLocale.href} hrefLang={t.otherLocale.lang} lang={t.otherLocale.lang}>
                {t.otherLocale.label}
              </a>
            </div>
          </nav>
          <div className="nav__actions">
            <a className="btn btn--primary" href={DOWNLOADS.mac}>
              {t.download.mac}
            </a>
          </div>
          <button className="nav__toggle" type="button" aria-expanded="false" aria-label={t.menu}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero hero--centred" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__c">
                <a className="pill" href="#app">
                  <span>{t.hero.pill}</span>
                  <span className="muted">{t.hero.pillMuted}</span>
                </a>
                <h1 id="hero-h">{t.hero.h1}</h1>
                <p className="hero__lead">{t.hero.lead}</p>
                <div className="btn-row">
                  <a className="btn btn--primary" href={DOWNLOADS.mac}>
                    {t.download.mac}
                    <Arrow />
                  </a>
                  <a className="btn btn--secondary" href={DOWNLOADS.windows}>
                    {t.download.windows}
                  </a>
                </div>
              </div>
              <div className="hero__window" data-fx="painterly-landscape" data-fx-seed="7">
                <Shot className="ly-piece" src="/screens/04-schedule-today.webp" alt={t.hero.alt} priority />
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="app" aria-labelledby="app-h">
          <div className="wrap">
            <div className="grid">
              <h2 id="app-h" className="span-5">
                {t.app.h2} <span className="muted">{t.app.h2Muted}</span>
              </h2>
              <div className="span-6 start-7 stack-4">
                <p>{t.app.body}</p>
                <a className="link" href="#booking">
                  {t.app.link}
                </a>
              </div>
            </div>
            <Shot className="app-shot fill" src="/screens/07-bookings.webp" alt={t.app.alt} />
          </div>
        </section>

        <section className="section" id="booking" aria-labelledby="booking-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5 stack-6">
                <h2 id="booking-h">{t.booking.h2}</h2>
                <p className="t-lead">{t.booking.body}</p>
                <ul className="facts">
                  {t.booking.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
                <a className="link" href="#faq">
                  {t.booking.link}
                </a>
              </div>
              <div className="frame frame--split span-6 start-7">
                <div className="stage stage--fade-br">
                  <div className="at-corner wide" style={corner}>
                    <Shot src="/screens/split-booking.webp" alt={t.booking.alt} size={[1400, 875]} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section statement" id="story" data-moment="word-highlight" aria-label={t.story.label}>
          <div className="wrap">
            <p className="t-label">{t.story.label}</p>
            <p className="mo-wh__text">
              {t.story.before} <strong>{t.story.strong}</strong> {t.story.after}
            </p>
          </div>
        </section>

        <section className="section g2" id="features" aria-labelledby="features-h">
          <div className="wrap">
            <div className="group">
              <div className="section-head">
                <h2 id="features-h">
                  {t.features.h2} <span className="muted">{t.features.h2Muted}</span>
                </h2>
              </div>
              <div className="grid">
                {t.features.cards.slice(0, 2).map((card) => (
                  <FeatureCard key={card.title} {...card} />
                ))}
              </div>
            </div>
            <div className="grid">
              {t.features.cards.slice(2).map((card) => (
                <FeatureCard key={card.title} {...card} />
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="privacy" aria-labelledby="privacy-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5 stack-6">
                <h2 id="privacy-h">{t.privacy.h2}</h2>
                <p className="t-lead">{t.privacy.body}</p>
                <ul className="facts">
                  {t.privacy.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
                <a className="link" href={REPO_URL}>
                  {t.privacy.link}
                </a>
              </div>
              <div className="frame frame--split span-6 start-7">
                <div className="stage stage--fade-br">
                  <div className="at-corner wide" style={corner}>
                    <Shot src="/screens/split-privacy.webp" alt={t.privacy.alt} size={[1400, 875]} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="faq" aria-labelledby="faq-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5 stack-4">
                <h2 id="faq-h">{t.faq.h2}</h2>
                <p>{t.faq.body}</p>
                <a className="link" href={`${REPO_URL}/issues`}>
                  {t.faq.link}
                </a>
                <Shot className="faq-shot" src="/screens/faq-trust.webp" alt={t.faq.alt} size={[1000, 500]} />
              </div>
              <div className="faq span-6 start-7">
                {t.faq.items.map((item) => (
                  <div className="faq__item" key={item.q}>
                    <h3>{item.q}</h3>
                    <p>{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer closing" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--word">
            <div className="section-head--split">
              <div>
                <h2 id="close-h">{t.close.h2}</h2>
                <p className="t-lead">{t.close.lead}</p>
              </div>
              <a className="btn btn--primary" href={DOWNLOADS.mac}>
                {t.download.mac}
                <Arrow />
              </a>
            </div>
            <p className="close__word" aria-hidden="true">
              Zdrofit Auto
            </p>
          </div>
          <div className="closing__links">
            <div className="grid">
              <div className="span-4 stack-4">
                <a className="nav__logo" href="#top">
                  <img className="nav__icon" src="/logo.svg" alt="" width={28} height={28} />
                  Zdrofit Auto
                </a>
                <p className="footer__lede">{t.footer.lede}</p>
              </div>
              <div className="span-2 footer__col">
                <h3>{t.footer.app}</h3>
                <ul>
                  <li>
                    <a href="#app">{t.nav.app}</a>
                  </li>
                  <li>
                    <a href="#booking">{t.nav.booking}</a>
                  </li>
                  <li>
                    <a href="#features">{t.nav.features}</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>{t.footer.downloads}</h3>
                <ul>
                  <li>
                    <a href={DOWNLOADS.mac}>macOS</a>
                  </li>
                  <li>
                    <a href={DOWNLOADS.windows}>Windows</a>
                  </li>
                  <li>
                    <a href={DOWNLOADS.linux}>Linux</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>{t.footer.project}</h3>
                <ul>
                  <li>
                    <a href={REPO_URL}>{t.footer.source}</a>
                  </li>
                  <li>
                    <a href={`${REPO_URL}/releases`}>{t.footer.releases}</a>
                  </li>
                  <li>
                    <a href="https://www.stosiu.dev/">{t.footer.author}</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>{t.footer.help}</h3>
                <ul>
                  <li>
                    <a href="#privacy">{t.nav.privacy}</a>
                  </li>
                  <li>
                    <a href="#faq">{t.nav.faq}</a>
                  </li>
                  <li>
                    <a href={t.otherLocale.href} hrefLang={t.otherLocale.lang} lang={t.otherLocale.lang}>
                      {t.otherLocale.label}
                    </a>
                  </li>
                </ul>
              </div>
            </div>
            <div className="footer__legal">
              <span>
                © 2026 Zdrofit Auto · {t.footer.legal}
              </span>
              <div className="socials" />
              <span>
                v{VERSION}
                {COMMIT ? ` · ${COMMIT}` : ''}
              </span>
            </div>
          </div>
        </div>
      </footer>
      <nav className="actionbar" aria-label={t.menu}>
        <a className="btn btn--primary" href={DOWNLOADS.mac}>
          {t.download.mac}
        </a>
      </nav>
    </>
  );
}

const rise = { '--fit-max': '520px', '--ax': 'max(24px, 50% - 260px)', '--ay': '40px', '--ay-sm': '24px' } as CSSProperties;

function FeatureCard({ title, body, image, alt }: { title: string; body: string; image: string; alt: string }) {
  return (
    <article className="card card--row card--open span-6">
      <h3>{title}</h3>
      <p>{body}</p>
      <div className="panel">
        <div className="stage stage--fade-b">
          <div className="at-rise fit" style={rise}>
            <Shot src={image} alt={alt} size={[1200, 750]} />
          </div>
        </div>
      </div>
    </article>
  );
}
