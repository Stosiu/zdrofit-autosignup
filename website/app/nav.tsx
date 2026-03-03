'use client';

import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { id: 'hero', label: 'Home' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'features', label: 'Features' },
  { id: 'privacy', label: 'Privacy' },
];

export function FloatingNav() {
  const [activeSection, setActiveSection] = useState('hero');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 100);

      const sections = NAV_ITEMS.map(({ id }) => {
        const el = document.getElementById(id);
        if (!el) return { id, top: Infinity };
        const rect = el.getBoundingClientRect();
        return { id, top: Math.abs(rect.top) };
      });

      const closest = sections.reduce((a, b) => (a.top < b.top ? a : b));
      setActiveSection(closest.id);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] transition-all duration-300"
      style={{
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        transform: `translateX(-50%) translateY(${visible ? 0 : -20}px)`,
      }}
    >
      <div className="flex items-center gap-1 px-1.5 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur-md">
        {NAV_ITEMS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => scrollTo(id)}
            className="relative px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer"
            style={{
              color: activeSection === id ? 'var(--color-bg)' : 'var(--color-text-muted)',
              background: activeSection === id ? 'var(--color-accent)' : 'transparent',
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
