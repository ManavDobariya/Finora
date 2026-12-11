import { motion } from 'framer-motion';
import React from 'react';
import { prefersReducedMotion } from '../../lib/motion';

export type LordIconName =
  | 'dashboard'
  | 'transactions'
  | 'wallets'
  | 'budgets'
  | 'reports'
  | 'receipts'
  | 'imports'
  | 'qr'
  | 'assistant'
  | 'bell'
  | 'settings'
  | 'plus'
  | 'theme'
  | 'shield'
  | 'check'
  | 'alert';

export interface LordIconProps {
  name: LordIconName;
  size?: number;
  trigger?: 'hover' | 'click' | 'in' | 'loop' | 'loop-on-hover' | 'morph' | 'boomerang';
  target?: string;
  primaryColor?: string;
  secondaryColor?: string;
  stroke?: 'light' | 'regular' | 'bold';
  className?: string;
  label?: string;
}

/**
 * Custom FINORA animated SVG icon system.
 * Always-visible inline vector geometry (never disappears across route transitions)
 * with subtle Framer Motion micro-interactions and theme-aware dual-tone strokes.
 */
export const LordIcon: React.FC<LordIconProps> = ({
  name,
  size = 22,
  trigger = 'hover',
  primaryColor = 'currentColor',
  secondaryColor = 'var(--color-teal, #20C7B0)',
  stroke = 'regular',
  className = '',
  label
}) => {
  const sw = stroke === 'light' ? 1.7 : stroke === 'bold' ? 2.4 : 2;
  const reduced = prefersReducedMotion();
  const isLoop = trigger === 'loop' && !reduced;

  const renderGlyph = () => {
    switch (name) {
      case 'dashboard':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <rect x="3.5" y="3.5" width="7" height="7" rx="2.2" stroke={primaryColor} />
            <motion.rect
              x="13.5"
              y="3.5"
              width="7"
              height="7"
              rx="2.2"
              stroke={secondaryColor}
              fill={secondaryColor}
              fillOpacity={0.18}
              animate={isLoop ? { scale: [1, 1.08, 1] } : undefined}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '17px 7px' }}
            />
            <rect x="3.5" y="13.5" width="7" height="7" rx="2.2" stroke={primaryColor} />
            <rect x="13.5" y="13.5" width="7" height="7" rx="2.2" stroke={primaryColor} />
          </g>
        );

      case 'transactions':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 8h13l-3.2-3.2" stroke={primaryColor} />
            <path d="M19 16H6l3.2 3.2" stroke={secondaryColor} />
          </g>
        );

      case 'wallets':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5.5" width="18" height="13.5" rx="3.5" stroke={primaryColor} />
            <path d="M3 9.5h18" stroke={primaryColor} strokeOpacity={0.5} />
            <rect
              x="14.5"
              y="12"
              width="4.5"
              height="3.5"
              rx="1.2"
              stroke={secondaryColor}
              fill={secondaryColor}
              fillOpacity={0.25}
            />
          </g>
        );

      case 'budgets':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" stroke={primaryColor} strokeOpacity={0.35} />
            <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke={secondaryColor} />
            <path d="M12 12l4.5-4.5" stroke={primaryColor} />
            <circle cx="12" cy="12" r="1.6" fill={secondaryColor} />
          </g>
        );

      case 'reports':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5h16" stroke={primaryColor} strokeOpacity={0.45} />
            <rect x="5.5" y="12" width="3" height="5.5" rx="1.2" stroke={primaryColor} />
            <rect
              x="10.5"
              y="6"
              width="3"
              height="11.5"
              rx="1.2"
              stroke={secondaryColor}
              fill={secondaryColor}
              fillOpacity={0.2}
            />
            <rect x="15.5" y="9" width="3" height="8.5" rx="1.2" stroke={primaryColor} />
          </g>
        );

      case 'receipts':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M6.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v15.5l-2.3-1.4-2.3 1.4-2.4-1.4-2.4 1.4-2.3-1.4L5 20.5V5a1.5 1.5 0 0 1 1.5-1.5Z"
              stroke={primaryColor}
            />
            <path d="M8.5 8.5h7" stroke={secondaryColor} />
            <path d="M8.5 12h7" stroke={primaryColor} strokeOpacity={0.75} />
            <path d="M8.5 15.5h4" stroke={primaryColor} strokeOpacity={0.55} />
          </g>
        );

      case 'imports':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 14.5v3a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-3" stroke={primaryColor} />
            <path d="M12 4.5v10.5" stroke={secondaryColor} />
            <path d="M8.5 11.5 12 15l3.5-3.5" stroke={secondaryColor} />
          </g>
        );

      case 'qr':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8" stroke={primaryColor} />
            <path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8" stroke={primaryColor} />
            <path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16" stroke={primaryColor} />
            <path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" stroke={primaryColor} />
            <rect x="7.5" y="7.5" width="3.5" height="3.5" rx="0.8" stroke={secondaryColor} />
            <rect x="13" y="13" width="3.5" height="3.5" rx="0.8" stroke={secondaryColor} />
            <path d="M13 8h3.5v2.5" stroke={primaryColor} />
            <path d="M7.5 14.5H10" stroke={primaryColor} />
          </g>
        );

      case 'assistant':
        // Custom FINORA RAG Neural Prism + Orbiting Knowledge Nodes
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <motion.ellipse
              cx="12"
              cy="12"
              rx="9"
              ry="4.2"
              transform="rotate(-32 12 12)"
              stroke={secondaryColor}
              strokeOpacity={0.75}
              animate={isLoop ? { rotate: [-32, 328] } : undefined}
              transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
              style={{ transformOrigin: '12px 12px' }}
            />
            <path
              d="M12 4.2 14.1 9.9 19.8 12l-5.7 2.1L12 19.8l-2.1-5.7L4.2 12l5.7-2.1L12 4.2Z"
              stroke={primaryColor}
              fill={secondaryColor}
              fillOpacity={0.22}
            />
            <circle cx="18.2" cy="6.2" r="1.4" fill={secondaryColor} />
            <circle cx="5.8" cy="17.8" r="1.2" fill={primaryColor} />
          </g>
        );

      case 'bell':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 3.2 1.2 4.8 2 5.5H4.5c.8-.7 2-2.3 2-5.5Z"
              stroke={primaryColor}
            />
            <path d="M10 18.5a2.2 2.2 0 0 0 4 0" stroke={secondaryColor} />
            <circle cx="17.5" cy="5.5" r="1.6" fill={secondaryColor} />
          </g>
        );

      case 'settings':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" stroke={secondaryColor} />
            <path
              d="M12 3.8v2M12 18.2v2M4.9 7.9l1.7 1M17.4 15.1l1.7 1M4.9 16.1l1.7-1M17.4 8.9l1.7-1"
              stroke={primaryColor}
            />
            <circle cx="12" cy="12" r="7" stroke={primaryColor} strokeOpacity={0.65} />
          </g>
        );

      case 'plus':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" stroke={primaryColor} strokeOpacity={0.35} />
            <path d="M12 7.5v9M7.5 12h9" stroke={secondaryColor} />
          </g>
        );

      case 'theme':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" stroke={primaryColor} />
            <path
              d="M12 3.5A8.5 8.5 0 0 0 12 20.5V3.5Z"
              fill={secondaryColor}
              fillOpacity={0.28}
              stroke={secondaryColor}
            />
            <circle cx="15.5" cy="9.5" r="1.2" fill={primaryColor} />
            <circle cx="15.5" cy="14.5" r="1.2" fill={secondaryColor} />
          </g>
        );

      case 'shield':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M12 3.5 19 6.5v5c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9v-5l7-3Z"
              stroke={primaryColor}
            />
            <path d="m9.2 12.2 2 2 3.8-4" stroke={secondaryColor} />
          </g>
        );

      case 'check':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" stroke={secondaryColor} />
            <path d="m8.5 12.3 2.4 2.4 4.8-5.2" stroke={primaryColor} />
          </g>
        );

      case 'alert':
        return (
          <g fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M10.4 4.8 3.6 17a1.8 1.8 0 0 0 1.6 2.7h13.6a1.8 1.8 0 0 0 1.6-2.7L13.6 4.8a1.8 1.8 0 0 0-3.2 0Z"
              stroke={secondaryColor}
            />
            <path d="M12 9.5v4" stroke={primaryColor} />
            <circle cx="12" cy="16.2" r="1" fill={primaryColor} />
          </g>
        );
    }
  };

  return (
    <motion.span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      whileHover={reduced ? undefined : { scale: 1.1, rotate: name === 'settings' ? 22 : 0 }}
      whileTap={reduced ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      aria-hidden={label ? undefined : true}
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block"
      >
        {renderGlyph()}
      </svg>
    </motion.span>
  );
};
