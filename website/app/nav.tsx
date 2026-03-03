'use client';

import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { id: 'hero', label: 'Home', shortLabel: 'Home' },
  { id: 'how-it-works', label: 'How it works', shortLabel: 'Steps' },
  { id: 'features', label: 'Features', shortLabel: 'Features' },
  { id: 'privacy', label: 'Privacy', shortLabel: 'Privacy' },
];

export function FloatingNav() {
  const [activeSection, setActiveSection] = useState('hero');
  const [visible, setVisible] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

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
      className="fixed top-4 z-[60] left-1/2 transition-all duration-300 max-w-[calc(100vw-2rem)]"
      style={{
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        transform: `translateX(-50%) translateY(${visible ? 0 : -20}px)`,
      }}
    >
      <div className="flex items-center gap-0.5 sm:gap-1 px-1 sm:px-1.5 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur-md">
        {NAV_ITEMS.map(({ id, label, shortLabel }) => {
          const isActive = activeSection === id;
          const isHovered = hoveredId === id;
          const showDot = isHovered && !isActive;

          return (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              onMouseEnter={() => setHoveredId(id)}
              onMouseLeave={() => setHoveredId(null)}
              className="relative px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap"
              style={{
                color: isActive ? 'var(--color-bg)' : 'var(--color-text-muted)',
                background: isActive ? 'var(--color-accent)' : 'transparent',
              }}
            >
              {showDot && (
                <span
                  className="absolute top-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                  style={{
                    background: 'var(--color-accent)',
                    boxShadow: '0 0 4px var(--color-accent)',
                    animation: 'navPulse 1.5s ease-in-out infinite',
                  }}
                />
              )}
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
