import { AnimatedBackground } from './background';

const CDN = 'https://cdn.stosiu.dev/zdrofit-autosignup/latest';

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedBackground />
      <div className="scanline fixed inset-0 z-50" />

      {/* Hero */}
      <section className="relative z-10 px-6 pt-24 pb-32">
        <div className="mx-auto max-w-3xl">
          <div className="fade-in mb-6 text-[var(--color-text-muted)] text-xs tracking-widest uppercase">
            v{process.env.NEXT_PUBLIC_VERSION} &middot; macOS &middot; Windows
          </div>

          <h1
            className="fade-in-up text-4xl sm:text-5xl font-bold leading-tight tracking-tight mb-6"
            style={{ fontFamily: 'var(--font-display)', animationDelay: '0.1s' }}
          >
            Never miss a{' '}
            <span className="text-[var(--color-accent)] glow-text">fully-booked</span>{' '}
            class again
          </h1>

          <p
            className="fade-in-up text-lg text-[var(--color-text-muted)] mb-10 max-w-xl leading-relaxed"
            style={{ animationDelay: '0.2s' }}
          >
            Automated booking for Zdrofit gym classes. Picks your class, waits for the
            48-hour booking window, and reserves your spot the instant it opens.
          </p>

          <div className="fade-in-up flex flex-wrap gap-4" style={{ animationDelay: '0.3s' }}>
            <a href={`${CDN}/zdrofit-mac.zip`} className="btn-primary">
              <AppleIcon />
              Download for macOS
            </a>
            <a href={`${CDN}/zdrofit.exe`} className="btn-secondary">
              <WindowsIcon />
              Download for Windows
            </a>
          </div>

          <div
            className="fade-in-up mt-6 text-xs text-[var(--color-text-muted)]"
            style={{ animationDelay: '0.4s' }}
          >
            No installation required. Single binary — download and run.
          </div>
        </div>
      </section>

      {/* Demo video */}
      <section className="relative z-10 px-6 pb-32">
        <div className="mx-auto max-w-3xl">
          <div
            className="fade-in-up rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden"
            style={{ animationDelay: '0.5s' }}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--color-border)]">
              <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
              <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
              <span className="w-3 h-3 rounded-full bg-[#28c840]" />
              <span className="ml-3 text-xs text-[var(--color-text-muted)]">zdrofit-autosignup</span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://cdn.stosiu.dev/zdrofit-autosignup/demo.gif"
              alt="zdrofit-autosignup demo — logging in, browsing classes, and booking automatically"
              className="w-full"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="relative z-10 px-6 pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>Features</SectionLabel>
          <div className="grid sm:grid-cols-2 gap-6">
            <Feature title="Countdown Timer" icon="⏱">
              Calculates the exact 48-hour booking window and counts down to the second.
              Adaptive refresh intervals speed up as the window approaches.
            </Feature>
            <Feature title="Instant Booking" icon="⚡">
              Fires the booking request the millisecond the window opens. No human can
              click faster.
            </Feature>
            <Feature title="Class Search" icon="🔍">
              Browse all clubs and classes with date navigation. Filter by name, time, or
              location interactively.
            </Feature>
            <Feature title="Multi-Account" icon="👥">
              Save multiple Zdrofit accounts locally. Switch between gym memberships
              without re-entering credentials.
            </Feature>
            <Feature title="Auto-Update" icon="🔄">
              Checks for new versions on startup and can update itself in-place. Always
              running the latest build.
            </Feature>
            <Feature title="Zero Install" icon="📦">
              Single compiled binary. No Node.js, no dependencies, no PATH config. Download, double-click, done.
            </Feature>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 px-6 pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>How it works</SectionLabel>
          <div className="space-y-8">
            <Step n={1} title="Pick your class">
              Launch the app, log in with your Zdrofit credentials, and browse the class
              schedule. Select the class you want to book.
            </Step>
            <Step n={2} title="Wait (or don&apos;t)">
              The app calculates when the booking window opens and displays a live
              countdown. Leave it running — it handles the rest.
            </Step>
            <Step n={3} title="Show up">
              The instant the window opens, your spot is reserved. You get a confirmation
              and your class appears in your Zdrofit schedule.
            </Step>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section className="relative z-10 px-6 pb-32">
        <div className="mx-auto max-w-3xl">
          <SectionLabel>Privacy</SectionLabel>
          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg p-6 text-sm leading-relaxed text-[var(--color-text-muted)]">
            <p className="mb-3">
              Your credentials are sent directly to the Zdrofit API over HTTPS. Nothing
              passes through any third-party server. Saved accounts are stored locally in{' '}
              <code className="text-[var(--color-text)] bg-[var(--color-surface-hover)] px-1.5 py-0.5 rounded text-xs">
                ~/.zdrofit-accounts.json
              </code>{' '}
              on your machine.
            </p>
            <p>
              The source code is available for audit upon request.
            </p>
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
              stosiu.dev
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

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-5">
      <div className="flex-none w-8 h-8 rounded-full border border-[var(--color-accent)] text-[var(--color-accent)] flex items-center justify-center text-xs font-bold">
        {n}
      </div>
      <div>
        <div className="font-semibold mb-1" style={{ fontFamily: 'var(--font-display)' }}>
          {title}
        </div>
        <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{children}</p>
      </div>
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
