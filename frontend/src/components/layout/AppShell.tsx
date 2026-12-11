import { AnimatePresence, motion } from 'framer-motion';
import Lenis from 'lenis';
import { ChevronLeft, ChevronRight, LogOut, Menu, Plus, User as UserIcon, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MOTION_DURATION, pageTransitionVariants, prefersReducedMotion } from '../../lib/motion';
import { useAuth } from '../../providers/AuthProvider';
import { FinoraBrand } from '../brand/FinoraBrand';
import { Button } from '../ui/Button';
import { LordIcon, LordIconName } from '../ui/LordIcon';
import { NotificationBell } from './NotificationBell';
import { ThemeSwitcher } from './ThemeSwitcher';

interface NavItem {
  to: string;
  label: string;
  icon: LordIconName;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/app/transactions', label: 'Transactions', icon: 'transactions' },
  { to: '/app/wallets', label: 'Wallets', icon: 'wallets' },
  { to: '/app/budgets', label: 'Budgets & Bills', icon: 'budgets' },
  { to: '/app/reports', label: 'Reports', icon: 'reports' }
];

const WORKFLOW_NAV: NavItem[] = [
  { to: '/app/receipts', label: 'Receipts OCR', icon: 'receipts' },
  { to: '/app/imports', label: 'CSV Imports', icon: 'imports' },
  { to: '/app/qr', label: 'QR Draft Scan', icon: 'qr' },
  { to: '/app/assistant', label: 'FINORA AI RAG', icon: 'assistant' },
  { to: '/app/notifications', label: 'Notifications', icon: 'bell' }
];

export const AppShell: React.FC<{
  startupComplete: boolean;
  onOpenAddTransaction: (preset?: 'expense' | 'income' | 'transfer') => void;
}> = ({ startupComplete, onOpenAddTransaction }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion() || window.innerWidth < 1024 || !mainScrollRef.current) {
      return;
    }
    const lenis = new Lenis({
      wrapper: mainScrollRef.current,
      content: mainScrollRef.current.firstElementChild as HTMLElement,
      smoothWheel: true,
      duration: 0.9
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [profileMenuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLink = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      className={({ isActive }) =>
        `group relative flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all ${
          isActive
            ? 'bg-[var(--color-surface-tint)] text-[var(--color-text-primary)] border border-[var(--color-primary)]/35 shadow-sm'
            : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)] border border-transparent'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <LordIcon
            name={item.icon}
            size={20}
            trigger={item.icon === 'assistant' ? 'loop' : 'hover'}
            secondaryColor={isActive ? 'var(--color-teal)' : 'var(--color-glow)'}
          />
          {!collapsed ? <span className="truncate">{item.label}</span> : null}
        </>
      )}
    </NavLink>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--color-canvas)] text-[var(--color-text-primary)]">
      {/* Desktop Persistent Cozy Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden lg:flex flex-col border-r border-[var(--color-border)] bg-[var(--color-deep)]/95 backdrop-blur-md transition-all duration-200 ${
          collapsed ? 'w-[84px]' : 'w-[264px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--color-border)] px-4">
          <div
            data-brand-slot="true"
            className={`transition-opacity duration-200 ${
              startupComplete ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <NavLink to="/app/dashboard" aria-label="FINORA Dashboard">
              <FinoraBrand variant={collapsed ? 'icon' : 'horizontal'} size={34} />
            </NavLink>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-xl p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <div className="p-3.5">
          <Button
            onClick={() => onOpenAddTransaction('expense')}
            className="w-full justify-center"
            size="md"
          >
            <LordIcon
              name="plus"
              size={18}
              trigger="hover"
              primaryColor="var(--color-primary-fg, #FFFFFF)"
              secondaryColor="var(--color-primary-fg, #FFFFFF)"
            />
            {!collapsed ? <span>Add Transaction</span> : null}
          </Button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-1">
          <div>
            {!collapsed ? (
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                Overview
              </div>
            ) : null}
            <div className="space-y-1">{PRIMARY_NAV.map(renderNavLink)}</div>
          </div>

          <div>
            {!collapsed ? (
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                Tools &amp; RAG Intelligence
              </div>
            ) : null}
            <div className="space-y-1">{WORKFLOW_NAV.map(renderNavLink)}</div>
          </div>

          <div>
            {!collapsed ? (
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                Account
              </div>
            ) : null}
            <div className="space-y-1">
              {renderNavLink({ to: '/app/settings/profile', label: 'Settings', icon: 'settings' })}
            </div>
          </div>
        </nav>

        <div className="border-t border-[var(--color-border)] p-3">
          {!collapsed ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-[11px] text-[var(--color-text-secondary)]">
              <div className="font-semibold text-[var(--color-text-primary)]">INR · Asia/Kolkata</div>
              <div className="mt-0.5 text-[var(--color-text-muted)]">
                Tracked wallets (manual &amp; imports)
              </div>
            </div>
          ) : null}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-deep)]/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-raised)] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div
              data-brand-slot="true"
              className={`lg:hidden transition-opacity duration-200 ${
                startupComplete ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <NavLink to="/app/dashboard" aria-label="FINORA Home">
                <FinoraBrand variant="compact" size={30} />
              </NavLink>
            </div>
            <span className="hidden lg:inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--color-teal)]" />
              Verified Ledger · Cozy Mode
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <NotificationBell />

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                aria-expanded={profileMenuOpen}
                aria-label="Profile menu"
                className="flex min-h-[40px] items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 text-xs font-medium text-[var(--color-text-primary)] hover:border-[var(--color-primary)]/50 cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-surface-tint)] text-[var(--color-glow)]">
                  <UserIcon className="h-3.5 w-3.5" />
                </span>
                <span className="hidden sm:inline max-w-[120px] truncate">{user?.name || 'Account'}</span>
              </button>

              <AnimatePresence>
                {profileMenuOpen ? (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: MOTION_DURATION.micro }}
                    className="absolute right-0 z-50 mt-2 w-56 rounded-3xl border border-[var(--color-border)] bg-[var(--color-card)] p-2 shadow-2xl"
                  >
                    <div className="border-b border-[var(--color-border)] px-3 py-2">
                      <div className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                        {user?.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--color-text-muted)]">
                        {user?.email}
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigate('/app/settings/profile');
                          setProfileMenuOpen(false);
                        }}
                        className="rounded-xl px-3 py-2.5 text-left text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)] cursor-pointer"
                      >
                        Profile &amp; Preferences
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate('/app/settings/preferences');
                          setProfileMenuOpen(false);
                        }}
                        className="rounded-xl px-3 py-2.5 text-left text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)] cursor-pointer"
                      >
                        Themes (6 Palettes)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate('/app/settings/security');
                          setProfileMenuOpen(false);
                        }}
                        className="rounded-xl px-3 py-2.5 text-left text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)] cursor-pointer"
                      >
                        Security &amp; Sessions
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate('/app/settings/data');
                          setProfileMenuOpen(false);
                        }}
                        className="rounded-xl px-3 py-2.5 text-left text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)] cursor-pointer"
                      >
                        Data Export &amp; Privacy
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign Out
                      </button>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Scrollable Route Outlet */}
        <main
          id="main-content"
          ref={mainScrollRef}
          tabIndex={-1}
          className="flex-1 overflow-y-auto px-4 py-5 pb-28 lg:px-8 lg:py-6 lg:pb-8 focus:outline-none"
        >
          <div className="mx-auto max-w-[1320px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                variants={pageTransitionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Cozy Floating Pill Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed right-3 bottom-3 left-3 z-40 flex h-[64px] items-center justify-around rounded-[24px] border border-[var(--color-border)] bg-[var(--color-deep)]/95 px-2 shadow-2xl backdrop-blur-xl lg:hidden"
        >
          <NavLink
            to="/app/dashboard"
            className={({ isActive }) =>
              `flex min-w-[52px] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
              }`
            }
          >
            <LordIcon name="dashboard" size={20} trigger="click" />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/app/transactions"
            className={({ isActive }) =>
              `flex min-w-[52px] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
              }`
            }
          >
            <LordIcon name="transactions" size={20} trigger="click" />
            <span>Ledger</span>
          </NavLink>

          {/* Elevated Thumb-Zone Quick Add Button */}
          <button
            type="button"
            onClick={() => onOpenAddTransaction('expense')}
            aria-label="Add transaction"
            className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-2xl bg-[var(--color-primary)] text-[var(--color-primary-fg,#FFFFFF)] shadow-lg shadow-[var(--color-primary)]/35 active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>

          <NavLink
            to="/app/wallets"
            className={({ isActive }) =>
              `flex min-w-[52px] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
              }`
            }
          >
            <LordIcon name="wallets" size={20} trigger="click" />
            <span>Wallets</span>
          </NavLink>

          <NavLink
            to="/app/assistant"
            className={({ isActive }) =>
              `flex min-w-[52px] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
              }`
            }
          >
            <LordIcon name="assistant" size={21} trigger="loop" />
            <span>AI RAG</span>
          </NavLink>
        </nav>
      </div>

      {/* Cozy Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: MOTION_DURATION.standard }}
              className="relative z-10 flex h-full w-76 flex-col rounded-r-3xl border-r border-[var(--color-border)] bg-[var(--color-deep)] p-4 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <FinoraBrand variant="horizontal" size={30} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-xl p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-raised)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 space-y-1.5 overflow-y-auto pb-8">
                {[...PRIMARY_NAV, ...WORKFLOW_NAV].map(renderNavLink)}
                {renderNavLink({ to: '/app/settings/profile', label: 'Settings', icon: 'settings' })}
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
