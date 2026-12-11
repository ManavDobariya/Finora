import React from 'react';
import { Button } from './Button';
import { LordIcon, LordIconName } from './LordIcon';

export interface EmptyStateProps {
  icon?: LordIconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'dashboard',
  title,
  description,
  actionLabel,
  onAction
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-tint)] px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-sm">
        <LordIcon name={icon} size={30} trigger="loop" />
      </div>
      <h3 className="text-base font-semibold text-[var(--color-text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--color-text-secondary)]">{description}</p>
      {actionLabel && onAction ? (
        <Button onClick={onAction} className="mt-5" size="md">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
};
