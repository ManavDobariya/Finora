import React from 'react';

export interface FinoraMarkProps {
  size?: number;
  variant?: 'default' | 'monochrome' | 'light' | 'dark';
  className?: string;
  title?: string;
  withBackdrop?: boolean;
}

/**
 * Proprietary FINORA "F-Flow" geometric symbol (Section 20).
 * Combines a confident vertical stem and two balanced horizontal strokes where the
 * middle stroke flows into a curved route terminating at a teal circular endpoint.
 * Preserves crisp geometry from 16px to 256px.
 */
export const FinoraMark: React.FC<FinoraMarkProps> = ({
  size = 36,
  variant = 'default',
  className = '',
  title = 'FINORA F-Flow emblem',
  withBackdrop = true
}) => {
  const isCompact = size <= 24;
  const stemWidth = isCompact ? 6.5 : 5.8;
  const flowWidth = isCompact ? 6 : 5.4;

  const primaryStroke =
    variant === 'monochrome'
      ? 'currentColor'
      : 'var(--color-primary, #8065FF)';
  const secondaryStroke =
    variant === 'monochrome'
      ? 'currentColor'
      : 'var(--color-glow, #A895FF)';
  const endpointFill =
    variant === 'monochrome'
      ? 'currentColor'
      : 'var(--color-teal, #20C7B0)';
  const backdropFill =
    variant === 'light'
      ? '#FFFFFF'
      : variant === 'monochrome'
      ? 'transparent'
      : 'var(--color-canvas, #0B1020)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      className={`shrink-0 select-none ${className}`}
    >
      {title ? <title>{title}</title> : null}
      {withBackdrop ? (
        <rect
          width="64"
          height="64"
          rx="16"
          fill={backdropFill}
          stroke={variant === 'monochrome' ? 'currentColor' : 'var(--color-border, #293550)'}
          strokeWidth="1.5"
        />
      ) : null}
      {/* Strong vertical stem + top horizontal bar */}
      <path
        d="M19 49V17C19 15.8954 19.8954 15 21 15H44"
        stroke={primaryStroke}
        strokeWidth={stemWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Balanced middle stroke flowing smoothly into curved route */}
      <path
        d="M19 31H31C35.4183 31 38.5 33.8 39.8 37.5C40.7 40.2 42.6 42 45.5 42"
        stroke={secondaryStroke}
        strokeWidth={flowWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Circular endpoint node */}
      <circle cx="47.2" cy="42" r={isCompact ? 5 : 4.5} fill={endpointFill} />
    </svg>
  );
};
