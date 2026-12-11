import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { MOTION_DURATION } from '../../lib/motion';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { LordIcon } from '../ui/LordIcon';

export const ThemeSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { themeId, themes, activeTheme } = useTheme();
  const { updateThemePreference } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch application theme"
        className="flex min-h-[40px] items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)]/50 cursor-pointer"
      >
        <LordIcon name="theme" size={18} trigger="hover" />
        {!compact ? <span className="hidden md:inline">{activeTheme.name}</span> : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: MOTION_DURATION.micro }}
            role="listbox"
            aria-label="Available themes"
            className="absolute right-0 z-50 mt-2 w-72 rounded-3xl border border-[var(--color-border)] bg-[var(--color-card)] p-2.5 shadow-2xl"
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Choose Vibe ({themes.length} Themes)
            </div>
            <div className="flex flex-col gap-1">
              {themes.map((t) => {
                const selected = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      void updateThemePreference(t.id);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between rounded-2xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--color-surface-tint)] border border-[var(--color-primary)]/35 text-[var(--color-text-primary)]'
                        : 'border border-transparent hover:bg-[var(--color-raised)] text-[var(--color-text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-xl border border-[var(--color-border)] shadow-inner"
                        style={{ backgroundColor: t.tokens.canvas }}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: t.tokens.primary }}
                        />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                          {t.name}
                        </div>
                        <div className="text-[10px] text-[var(--color-text-muted)] capitalize">
                          {t.mode} theme
                        </div>
                      </div>
                    </div>
                    {selected ? <Check className="h-4 w-4 text-[var(--color-teal)]" /> : null}
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
