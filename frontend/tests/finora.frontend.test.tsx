import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FinoraBrand } from '../src/components/brand/FinoraBrand';
import { FinoraMark } from '../src/components/brand/FinoraMark';
import { formatInr, rupeesInputToPaise } from '../src/lib/currency';
import { FINORA_THEMES, ThemeProvider, useTheme } from '../src/providers/ThemeProvider';

describe('FINORA Frontend Core Utilities, Brand & Themes', () => {
  it('converts INR rupees to exact integer paise and formats Indian grouping', () => {
    expect(rupeesInputToPaise('125.50')).toBe(12550);
    expect(rupeesInputToPaise('1,000')).toBe(100000);
    expect(rupeesInputToPaise('12.345')).toBeNull();
    expect(rupeesInputToPaise('-50')).toBeNull();
    expect(formatInr(12500000)).toBe('₹1,25,000.00');
  });

  it('renders custom FINORA F-Flow mark and horizontal lockup', () => {
    const { container } = render(
      <div>
        <FinoraMark size={24} />
        <FinoraBrand variant="horizontal" size={32} />
      </div>
    );
    expect(screen.getByText('FINORA')).toBeInTheDocument();
    expect(container.querySelectorAll('svg').length).toBe(2);
    expect(container.querySelectorAll('circle').length).toBe(2);
  });

  it('supports switching across all 6 FINORA themes cleanly', () => {
    const Harness = () => {
      const { themeId, themes, setThemeId } = useTheme();
      return (
        <div>
          <span data-testid="active-theme">{themeId}</span>
          {themes.map((t) => (
            <button key={t.id} onClick={() => setThemeId(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
      );
    };

    render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>
    );

    expect(FINORA_THEMES).toHaveLength(6);
    expect(screen.getByTestId('active-theme')).toHaveTextContent('midnight-violet');
    expect(document.documentElement.getAttribute('data-theme')).toBe('midnight-violet');

    fireEvent.click(screen.getByText('Pure Noir (Black)'));
    expect(screen.getByTestId('active-theme')).toHaveTextContent('pure-obsidian');
    expect(document.documentElement.getAttribute('data-theme')).toBe('pure-obsidian');

    fireEvent.click(screen.getByText('Pure Alabaster (White)'));
    expect(screen.getByTestId('active-theme')).toHaveTextContent('pure-alabaster');
    expect(document.documentElement.getAttribute('data-theme')).toBe('pure-alabaster');

    fireEvent.click(screen.getByText('Cozy Mocha'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('warm-espresso');
  });
});
