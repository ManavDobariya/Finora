import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import React from 'react';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-2xl font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--color-primary)] text-[var(--color-primary-fg,#FFFFFF)] hover:bg-[var(--color-primary-hover)] shadow-md shadow-[var(--color-primary)]/20',
        secondary:
          'bg-[var(--color-raised)] text-[var(--color-text-primary)] border border-[var(--color-border)] hover:border-[var(--color-primary)]/45 hover:bg-[var(--color-raised)]/85',
        outline:
          'bg-transparent text-[var(--color-text-primary)] border border-[var(--color-border)] hover:bg-[var(--color-raised)]',
        ghost:
          'bg-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-raised)]',
        danger:
          'bg-[var(--color-danger)]/15 text-[var(--color-danger)] border border-[var(--color-danger)]/40 hover:bg-[var(--color-danger)] hover:text-white',
        teal:
          'bg-[var(--color-teal)]/15 text-[var(--color-teal)] border border-[var(--color-teal)]/40 hover:bg-[var(--color-teal)] hover:text-[var(--color-canvas)]'
      },
      size: {
        sm: 'min-h-[36px] px-3.5 text-xs',
        md: 'min-h-[42px] px-4.5 text-sm',
        lg: 'min-h-[46px] px-5.5 text-sm font-semibold'
      }
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md'
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant, size, loading, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${buttonVariants({ variant, size })} ${className}`}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
