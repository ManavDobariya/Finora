import gsap from 'gsap';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { useAuth } from '../../providers/AuthProvider';
import { FinoraBrand } from '../brand/FinoraBrand';
import { Button } from '../ui/Button';

interface StartupTransitionProps {
  onComplete: () => void;
}

const MIN_LOADER_HOLD_MS = 1050;

export const StartupTransition: React.FC<StartupTransitionProps> = ({ onComplete }) => {
  const { bootstrapState, bootstrapError, retryBootstrap } = useAuth();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const logoWrapperRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [done, setDone] = useState(false);
  const [minHoldElapsed, setMinHoldElapsed] = useState(() => prefersReducedMotion());
  const hasAnimatedRef = useRef(false);

  // Give the centered FINORA emblem a calm, unhurried beat before gliding to the brand slot
  useEffect(() => {
    if (minHoldElapsed) return;
    const timer = setTimeout(() => setMinHoldElapsed(true), MIN_LOADER_HOLD_MS);
    return () => clearTimeout(timer);
  }, [minHoldElapsed]);

  // Smooth progress shimmer while loading
  useEffect(() => {
    if (done || prefersReducedMotion() || !progressRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        progressRef.current,
        { xPercent: -100 },
        { xPercent: 220, duration: 1.35, repeat: -1, ease: 'power1.inOut' }
      );
    });
    return () => ctx.revert();
  }, [done]);

  useLayoutEffect(() => {
    if (bootstrapState !== 'ready' || !minHoldElapsed || hasAnimatedRef.current || done) return;
    hasAnimatedRef.current = true;

    const finish = () => {
      setDone(true);
      onComplete();
    };

    if (prefersReducedMotion()) {
      const ctx = gsap.context(() => {
        gsap.to(overlayRef.current, {
          opacity: 0,
          duration: 0.18,
          onComplete: finish
        });
      });
      return () => ctx.revert();
    }

    // Measure actual mounted destination brand slot (desktop sidebar or mobile header)
    const slots = Array.from(document.querySelectorAll<HTMLElement>('[data-brand-slot="true"]'));
    const targetSlot = slots.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });

    if (!targetSlot || !logoWrapperRef.current || !backdropRef.current) {
      const ctx = gsap.context(() => {
        gsap.to(overlayRef.current, {
          opacity: 0,
          duration: 0.35,
          onComplete: finish
        });
      });
      return () => ctx.revert();
    }

    const startRect = logoWrapperRef.current.getBoundingClientRect();
    const targetRect = targetSlot.getBoundingClientRect();

    const scale = Math.min(
      targetRect.width / Math.max(startRect.width, 1),
      targetRect.height / Math.max(startRect.height, 1)
    );

    const startCenterX = startRect.left + startRect.width / 2;
    const startCenterY = startRect.top + startRect.height / 2;
    const targetCenterX = targetRect.left + targetRect.width / 2;
    const targetCenterY = targetRect.top + targetRect.height / 2;

    const deltaX = targetCenterX - startCenterX;
    const deltaY = targetCenterY - startCenterY;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.inOut' },
        onComplete: finish
      });

      tl.to('.startup-loading-meta', { opacity: 0, y: 8, duration: 0.25 }, 0)
        .to(
          logoWrapperRef.current,
          {
            x: deltaX,
            y: deltaY,
            scale: Math.max(0.45, Math.min(scale, 1)),
            duration: 0.98,
            transformOrigin: 'center center'
          },
          0.1
        )
        .to(backdropRef.current, { opacity: 0, duration: 0.55 }, 0.55);
    });

    return () => ctx.revert();
  }, [bootstrapState, minHoldElapsed, done, onComplete]);

  if (done) return null;

  return (
    <div
      ref={overlayRef}
      data-testid="startup-transition-overlay"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center pointer-events-auto"
    >
      <div ref={backdropRef} className="absolute inset-0 bg-[var(--color-canvas)]">
        <div
          className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, var(--color-primary) 0%, var(--color-teal) 55%, transparent 75%)'
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center">
        <div ref={logoWrapperRef} data-testid="startup-logo-element" className="will-change-transform">
          <FinoraBrand variant="horizontal" size={56} />
        </div>

        <div className="startup-loading-meta mt-8 flex flex-col items-center gap-3.5">
          {bootstrapState === 'error' ? (
            <div className="flex max-w-sm flex-col items-center gap-3 rounded-3xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] p-5 text-center shadow-xl">
              <p className="text-xs font-medium text-[var(--color-text-primary)]">
                {bootstrapError || 'Could not initialize your workspace.'}
              </p>
              <Button size="sm" onClick={() => void retryBootstrap()}>
                Retry Connection
              </Button>
            </div>
          ) : (
            <>
              <div className="h-1 w-48 overflow-hidden rounded-full bg-[var(--color-border)]">
                <div
                  ref={progressRef}
                  className="h-full w-24 rounded-full"
                  style={{
                    background: 'linear-gradient(90deg, var(--color-primary), var(--color-teal))'
                  }}
                />
              </div>
              <p className="text-xs font-medium tracking-wide text-[var(--color-text-secondary)]">
                Preparing your cozy financial workspace…
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
