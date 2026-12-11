import React from 'react';
import { FinoraMark } from './FinoraMark';

export interface FinoraBrandProps {
  variant?: 'horizontal' | 'icon' | 'compact';
  size?: number;
  themeMode?: 'default' | 'monochrome' | 'light' | 'dark';
  className?: string;
}

export const FinoraBrand: React.FC<FinoraBrandProps> = ({
  variant = 'horizontal',
  size = 34,
  themeMode = 'default',
  className = ''
}) => {
  if (variant === 'icon') {
    return (
      <div className={`inline-flex items-center justify-center p-1 ${className}`}>
        <FinoraMark size={size} variant={themeMode} />
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <FinoraMark size={size} variant={themeMode} />
      <div className="flex flex-col leading-none">
        <span
          className={`font-bold tracking-[0.18em] text-[var(--color-text-primary)] ${
            variant === 'compact' ? 'text-sm' : 'text-[17px]'
          }`}
        >
          FINORA
        </span>
        {variant === 'horizontal' ? (
          <span className="mt-0.5 text-[10px] font-medium tracking-[0.14em] text-[var(--color-text-muted)] uppercase">
            Money Clarity
          </span>
        ) : null}
      </div>
    </div>
  );
};
