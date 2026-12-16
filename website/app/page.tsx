'use client';

import { AnimatedBackground } from './background';
import { useTranslation } from './i18n/context';
import { FloatingNav } from './nav';

const CDN = 'https://cdn.stosiu.dev/zdrofit-autosignup';
const VERSION = `v${process.env.NEXT_PUBLIC_VERSION}`;

const STEP_IMAGES = [
  '/steps/step-1-authenticate.png',
  '/steps/step-2-pick-club.png',
  '/steps/step-3-search-classes.gif',
  '/steps/step-4-book.png',
];

export default function Home() {
  const { t } = useTranslation();

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedBackground />
      <FloatingNav />
      <div className="scanline fixed inset-0 z-50" />

      {/* Hero */}
      <section id="hero" className="relative z-10 px-6 pt-16 sm:pt-24 pb-16 sm:pb-32">
        <div className="mx-auto max-w-3xl">
          <div className="fade-in mb-6 text-[var(--color-text-muted)] text-xs tracking-widest uppercase">
            v{process.env.NEXT_PUBLIC_VERSION} &middot; {t.hero.badge}
          </div>

          <h1
            className="fade-in-up text-3xl sm:text-4xl md:text-5xl font-bold leading-tight tracking-tight mb-6"
            style={{ fontFamily: 'var(--font-display)', animationDelay: '0.1s' }}
          >
            {t.hero.titlePrefix}
            <span className="text-[var(--color-accent)] glow-text">{t.hero.titleHighlight}</span>
            {t.hero.titleSuffix}
          </h1>

          <p
            className="fade-in-up text-base sm:text-lg text-[var(--color-text-muted)] mb-10 max-w-xl leading-relaxed"
            style={{ animationDelay: '0.2s' }}
          >
            {t.hero.description}
          </p>

          <div className="fade-in-up flex flex-col sm:flex-row gap-3 sm:gap-4" style={{ animationDelay: '0.3s' }}>
            <a href={`${CDN}/${VERSION}/zdrofit-mac-${VERSION}.zip`} className="btn-primary">
              <AppleIcon />
              {t.hero.downloadMac}
            </a>
            <a href={`${CDN}/${VERSION}/zdrofit-${VERSION}.exe`} className="btn-secondary">
              <WindowsIcon />
              {t.hero.downloadWindows}
            </a>
          </div>

          <div
            className="fade-in-up mt-6 text-xs text-[var(--color-text-muted)]"
            style={{ animationDelay: '0.4s' }}
          >
            {t.hero.noInstall}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="relative z-10 px-6 pb-16 sm:pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>{t.howItWorks.label}</SectionLabel>
          <div className="space-y-16 sm:space-y-24">
            {t.howItWorks.steps.map((step, i) => (
              <div key={i} className={`flex flex-col ${i % 2 === 1 ? 'md:flex-row-reverse' : 'md:flex-row'} gap-6 md:gap-10 items-center`}>
                <div className="md:w-1/2 flex-shrink-0">
                  <img
                    src={STEP_IMAGES[i]}
                    alt={step.title}
                    className="w-full rounded-lg border border-[var(--color-border)]"
                  />
                </div>
                <div className="md:w-1/2">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex-none w-8 h-8 rounded-full border border-[var(--color-accent)] text-[var(--color-accent)] flex items-center justify-center text-xs font-bold">
                      {i + 1}
                    </div>
                    <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-display)' }}>
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 px-6 pb-16 sm:pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>{t.features.label}</SectionLabel>
          <p className="text-sm text-[var(--color-text-muted)] mb-6 leading-relaxed">
            {t.features.intro}
          </p>
          <div className="grid sm:grid-cols-2 gap-6">
            {t.features.items.map((feature) => (
              <Feature key={feature.title} title={feature.title} icon={feature.icon}>
                {feature.description}
              </Feature>
            ))}
          </div>
        </div>
      </section>

      {/* Changelog */}
      <section id="changelog" className="relative z-10 px-6 pb-16 sm:pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>{t.changelog.label}</SectionLabel>
          <div className="space-y-6">
            {t.changelog.entries.map((entry) => (
              <div
                key={entry.version}
                className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg p-5 transition-colors hover:border-[var(--color-border-bright)]"
              >
                <div className="flex items-baseline gap-3 mb-3">
                  <span className="text-sm font-bold text-[var(--color-accent)]" style={{ fontFamily: 'var(--font-mono)' }}>
                    v{entry.version}
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">{entry.date}</span>
                </div>
                <ul className="space-y-1.5">
                  {entry.changes.map((change, i) => (
                    <li key={i} className="text-sm text-[var(--color-text-muted)] leading-relaxed flex gap-2">
                      <span className="text-[var(--color-text-muted)]/50 flex-none">&#8226;</span>
                      {change}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Story */}
      <section id="story" className="relative z-10 px-6 pb-16 sm:pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>{t.story.label}</SectionLabel>
          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg p-6 sm:p-8">
            <h3
              className="text-lg sm:text-xl font-semibold mb-6"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {t.story.heading}
            </h3>
            <div className="space-y-4 text-sm text-[var(--color-text-muted)] leading-relaxed">
              {t.story.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="relative z-10 px-6 pb-16 sm:pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>{t.privacy.label}</SectionLabel>
          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg p-6 text-sm leading-relaxed text-[var(--color-text-muted)]">
            <ul className="space-y-2 mb-6">
              {t.privacy.points.map((point, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-[var(--color-accent)]">&#10003;</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <p className="mb-2 font-semibold text-[var(--color-text)]">{t.privacy.riskHeading}</p>
            {t.privacy.risk.map((line, i) => (
              <p key={i} className="mb-2 last:mb-0">
                {line}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-12 border-t border-[var(--color-border)]">
        <div className="mx-auto max-w-3xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--color-text-muted)]">
          <span>&copy; {new Date().getFullYear()} zdrofit-autosignup</span>
          <div className="flex items-center gap-4">
            <span>
              v{process.env.NEXT_PUBLIC_VERSION}
              <span className="ml-1 text-[var(--color-text-muted)]/50">
                ({process.env.NEXT_PUBLIC_COMMIT})
              </span>
            </span>
            <a
              href="https://www.stosiu.dev/"
              className="hover:text-[var(--color-accent)] transition-colors"
            >
              {t.footer.madeBy}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-8 text-xs tracking-widest uppercase text-[var(--color-text-muted)]">
      {children}
    </div>
  );
}

function Feature({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <div className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg p-5 transition-colors hover:border-[var(--color-border-bright)]">
      <div className="text-lg mb-2">
        {icon}{' '}
        <span className="text-sm font-semibold text-[var(--color-text)]">{title}</span>
      </div>
      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{children}</p>
    </div>
  );
}

function AppleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}

function WindowsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 12V6.5l8-1.1v6.6H3zm0 .5h8v6.6l-8-1.1V12.5zm9 0h9V3l-9 1.2v8.3zm0 .5v8.3L21 22v-9.5h-9z" />
    </svg>
  );
}
