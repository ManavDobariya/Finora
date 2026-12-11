import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  elevated = false,
  interactive = false,
  ...props
}) => {
  return (
    <div
      className={`rounded-[24px] border border-[var(--color-border)] ${
        elevated ? 'bg-[var(--color-raised)]' : 'bg-[var(--color-card)]'
      } ${
        interactive
          ? 'transition-all duration-250 hover:-translate-y-0.5 hover:border-[var(--color-primary)]/45 hover:shadow-xl'
          : ''
      } ${className}`}
      style={{
        boxShadow: '0 12px 32px -14px var(--color-shadow), inset 0 1px 0 0 rgba(255,255,255,0.03)'
      }}
      {...props}
    >
      {children}
    </div>
  );
};
