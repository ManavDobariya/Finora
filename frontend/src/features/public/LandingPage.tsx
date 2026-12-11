import gsap from 'gsap';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FinoraBrand } from '../../components/brand/FinoraBrand';
import { ThemeSwitcher } from '../../components/layout/ThemeSwitcher';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LordIcon, LordIconName } from '../../components/ui/LordIcon';
import { prefersReducedMotion } from '../../lib/motion';
import { useAuth } from '../../providers/AuthProvider';

const HIGHLIGHTS: Array<{ icon: LordIconName; title: string; desc: string }> = [
  {
    icon: 'wallets',
    title: 'Integer-Paise Ledger & Wallets',
    desc: 'Track Bank, Cash, UPI, Card and Savings wallets with atomic transfers that never distort income or expense totals.'
  },
  {
    icon: 'budgets',
    title: 'Smart Budgets & Alert Engine',
    desc: 'Real-time threshold warnings at 75% and 100%, bill due reminders, and subscription renewal alerts.'
  },
  {
    icon: 'assistant',
    title: 'Gemini RAG Money Coach',
    desc: 'Ask questions in plain English. Get answers grounded strictly in your verified INR numbers, plus personalized instructions and money-problem solutions.'
  },
  {
    icon: 'receipts',
    title: 'OCR Receipts, CSV & QR Drafts',
    desc: 'Upload receipts, preview bank CSV statements with duplicate checks, or parse UPI QRs — always with human review before posting.'
  }
];

export const LandingPage: React.FC<{ startupComplete: boolean }> = ({ startupComplete }) => {
  const { user } = useAuth();
  const heroRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion() || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform'
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  if (user) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return (
    <div
      ref={heroRef}
      className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text-primary)]"
    >
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-deep)]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div
            data-brand-slot="true"
            className={`transition-opacity duration-200 ${
              startupComplete ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <FinoraBrand variant="horizontal" size={34} />
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeSwitcher compact />
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="hero-reveal inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-teal)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              INR · Asia/Kolkata · 6 Cozy Themes
            </div>
            <h1 className="hero-reveal mt-5 text-4xl font-extrabold tracking-tight text-[var(--color-text-primary)] sm:text-5xl leading-[1.12]">
              Cozy financial clarity,{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(90deg, var(--color-primary), var(--color-teal))'
                }}
              >
                precision ledger
              </span>{' '}
              &amp; grounded AI solutions.
            </h1>
            <p className="hero-reveal mt-5 max-w-xl text-base leading-relaxed text-[var(--color-text-secondary)]">
              FINORA tracks every rupee across your Cash, Bank, UPI, and Savings wallets in exact
              integer paise — pairing deterministic analytics with Gemini RAG coaching to surface
              notifications and solve money bottlenecks before they grow.
            </p>
            <div className="hero-reveal mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register">
                <Button size="lg">
                  Create Free Workspace <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" size="lg">
                  Sign in to Existing Account
                </Button>
              </Link>
            </div>
          </div>

          <div className="hero-reveal lg:col-span-5">
            <Card className="p-6" elevated>
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
                <div>
                  <div className="text-xs font-medium text-[var(--color-text-muted)]">
                    WORKSPACE PREVIEW
                  </div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text-primary)]">
                    ₹3,54,720.00
                  </div>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)]">
                  <LordIcon name="dashboard" size={28} trigger="loop" />
                </div>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-3.5">
                  <span className="text-[var(--color-text-secondary)]">Monthly Income</span>
                  <span className="font-semibold tabular-nums text-[var(--color-success)]">
                    +₹95,000.00
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-3.5">
                  <span className="text-[var(--color-text-secondary)]">Monthly Expenses</span>
                  <span className="font-semibold tabular-nums text-[var(--color-danger)]">
                    -₹38,280.00
                  </span>
                </div>
                <div className="rounded-2xl border border-[var(--color-primary)]/35 bg-[var(--color-surface-tint)] p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-[var(--color-glow)]">
                    <LordIcon name="assistant" size={20} trigger="loop" />
                    AI Money Solution Ready
                  </div>
                  <p className="mt-1 text-[var(--color-text-secondary)]">
                    Shopping budget reached 120%. Pause discretionary orders for 5 days to recover
                    ₹900.00 buffer.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>

        <section className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => (
            <Card key={item.title} className="hero-reveal p-6" interactive>
              <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-tint)]">
                <LordIcon name={item.icon} size={24} trigger="hover" />
              </div>
              <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                {item.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                {item.desc}
              </p>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
};
