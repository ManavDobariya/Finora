import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import React from 'react';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'teal';

const toneStyles: Record<Tone, string> = {
  success: 'bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/35',
  warning: 'bg-[var(--color-warning)]/15 text-[var(--color-warning)] border-[var(--color-warning)]/35',
  danger: 'bg-[var(--color-danger)]/15 text-[var(--color-danger)] border-[var(--color-danger)]/35',
  info: 'bg-[var(--color-primary)]/15 text-[var(--color-glow)] border-[var(--color-primary)]/35',
  teal: 'bg-[var(--color-teal)]/15 text-[var(--color-teal)] border-[var(--color-teal)]/35',
  neutral: 'bg-[var(--color-raised)] text-[var(--color-text-secondary)] border-[var(--color-border)]'
};

export interface StatusBadgeProps {
  tone?: Tone;
  label: string;
  showIcon?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  tone = 'neutral',
  label,
  showIcon = true,
  className = ''
}) => {
  const Icon =
    tone === 'success' || tone === 'teal'
      ? CheckCircle2
      : tone === 'warning'
      ? AlertTriangle
      : tone === 'danger'
      ? XCircle
      : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneStyles[tone]} ${className}`}
    >
      {showIcon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
      <span>{label}</span>
    </span>
  );
};
