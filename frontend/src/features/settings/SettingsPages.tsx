import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, ShieldAlert, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatIstDateTime } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { User } from '../../types/domain';

const SettingsNav: React.FC = () => (
  <div className="mb-6 flex flex-wrap gap-2">
    {[
      { to: '/app/settings/profile', label: 'Profile' },
      { to: '/app/settings/preferences', label: 'Themes & Preferences' },
      { to: '/app/settings/security', label: 'Security & Sessions' },
      { to: '/app/settings/data', label: 'Data & Export' }
    ].map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        className={({ isActive }) =>
          `rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
            isActive
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-text-primary)]'
              : 'border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)]'
          }`
        }
      >
        {item.label}
      </NavLink>
    ))}
  </div>
);

export const SettingsProfilePage: React.FC = () => {
  const { user, setAuthenticatedUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const { pushToast } = useToast();

  const updateM = useMutation({
    mutationFn: () =>
      apiRequest<{ user: User }>('/users/me', { method: 'PATCH', body: { name: name.trim() } }),
    onSuccess: (res) => {
      setAuthenticatedUser(res.user);
      pushToast('Profile updated.', 'success');
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage your FINORA profile, themes, sessions, and data" />
      <SettingsNav />
      <Card className="max-w-xl p-6">
        <h2 className="text-base font-semibold">Profile Details</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            updateM.mutate();
          }}
        >
          <Input label="Display Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Email Address" value={user?.email || ''} disabled />
          <div className="flex justify-end">
            <Button type="submit" loading={updateM.isPending}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export const SettingsPreferencesPage: React.FC = () => {
  const { user, updateThemePreference, setAuthenticatedUser } = useAuth();
  const { themes, themeId } = useTheme();
  const { pushToast } = useToast();
  const [threshold, setThreshold] = useState(
    String(user?.preferences?.budgetAlertThresholdPercent ?? 75)
  );
  const [notifEnabled, setNotifEnabled] = useState(
    user?.preferences?.notificationsEnabled ?? true
  );

  const savePrefsM = useMutation({
    mutationFn: () =>
      apiRequest<{ user: User }>('/users/me', {
        method: 'PATCH',
        body: {
          preferences: {
            notificationsEnabled: notifEnabled,
            budgetAlertThresholdPercent: Number(threshold) || 75
          }
        }
      }),
    onSuccess: (res) => {
      setAuthenticatedUser(res.user);
      pushToast('Preferences saved.', 'success');
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div>
      <PageHeader title="Settings" subtitle="Customize your 4 visual themes, locale, and budget alerts" />
      <SettingsNav />

      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="text-base font-semibold">Color Themes (6 Curated Palettes)</h2>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            Includes pure black (Pure Noir), pure white (Pure Alabaster), and cozy mood palettes —
            synced automatically to your account.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {themes.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    void updateThemePreference(t.id);
                    pushToast(`Theme switched to ${t.name}`, 'info');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30 bg-[var(--color-raised)]'
                      : 'border-[var(--color-border)] bg-[var(--color-deep)] hover:border-[var(--color-primary)]/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[var(--color-text-primary)]">
                        {t.name}
                      </span>
                      {active ? <Check className="h-4 w-4 text-[var(--color-teal)]" /> : null}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                      {t.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5">
                    {[t.tokens.canvas, t.tokens.card, t.tokens.primary, t.tokens.teal].map((hex) => (
                      <span
                        key={hex}
                        className="h-5 w-5 rounded-md border border-white/15"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="max-w-xl p-6">
          <h2 className="text-base font-semibold">Alerts &amp; Regional Defaults</h2>
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              savePrefsM.mutate();
            }}
          >
            <Input label="Currency & Timezone" value="INR (₹) · Asia/Kolkata (en-IN)" disabled />
            <Input
              label="Default Budget Warning Threshold (%)"
              type="number"
              min={50}
              max={100}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
            <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--color-text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={notifEnabled}
                onChange={(e) => setNotifEnabled(e.target.checked)}
              />
              Enable in-app budget &amp; bill reminder notifications
            </label>
            <div className="flex justify-end">
              <Button type="submit" loading={savePrefsM.isPending}>
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};

interface ActiveSessionItem {
  id: string;
  userAgent: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}

export const SettingsSecurityPage: React.FC = () => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const { logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const sessionsQ = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: () => apiRequest<{ sessions: ActiveSessionItem[] }>('/auth/sessions')
  });

  const revokeM = useMutation({
    mutationFn: (id: string) => apiRequest(`/auth/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      pushToast('Session revoked.', 'info');
      void qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    }
  });

  const logoutAllM = useMutation({
    mutationFn: () => apiRequest('/auth/logout-all', { method: 'POST' }),
    onSuccess: async () => {
      await logout();
      navigate('/login');
    }
  });

  const changePwM = useMutation({
    mutationFn: () =>
      apiRequest('/users/me/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword }
      }),
    onSuccess: () => {
      pushToast('Password changed successfully.', 'success');
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage password and active device sessions" />
      <SettingsNav />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-5">
          <h2 className="text-base font-semibold">Change Password</h2>
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              changePwM.mutate();
            }}
          >
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Button type="submit" loading={changePwM.isPending}>
              Update Password
            </Button>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Active Sessions</h2>
            <Button
              size="sm"
              variant="danger"
              loading={logoutAllM.isPending}
              onClick={() => logoutAllM.mutate()}
            >
              Sign Out All Devices
            </Button>
          </div>
          <div className="divide-y divide-[var(--color-border)]">
            {(sessionsQ.data?.sessions || []).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-[var(--color-text-primary)]">
                      {s.userAgent}
                    </span>
                    {s.current ? <StatusBadge tone="teal" label="Current" /> : null}
                  </div>
                  <div className="text-[var(--color-text-muted)]">
                    Last used: {formatIstDateTime(s.lastUsedAt)}
                  </div>
                </div>
                {!s.current ? (
                  <Button size="sm" variant="outline" onClick={() => revokeM.mutate(s.id)}>
                    Revoke
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const SettingsDataPage: React.FC = () => {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const handleExportJson = async () => {
    try {
      const data = await apiRequest<Record<string, unknown>>('/users/me/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `finora-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('Personal ledger data exported.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  };

  const deleteAccountM = useMutation({
    mutationFn: () => apiRequest('/users/me', { method: 'DELETE' }),
    onSuccess: async () => {
      await logout();
      navigate('/');
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div>
      <PageHeader title="Settings" subtitle="Export your ledger data or close your account" />
      <SettingsNav />

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold">Export Personal Data (JSON)</h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Download a complete snapshot of your profile, wallets, categories, transactions, and
            budgets.
          </p>
          <Button variant="secondary" onClick={() => void handleExportJson()}>
            <Download className="h-4 w-4" /> Download Data Snapshot
          </Button>
        </Card>

        <Card className="border-[var(--color-danger)]/35 p-6 space-y-3">
          <div className="flex items-center gap-2 text-[var(--color-danger)]">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-base font-semibold">Delete Account</h2>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Deactivates your account and immediately revokes all active sessions. Audit retention
            policies apply.
          </p>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" /> Delete Account
          </Button>
        </Card>
      </div>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Permanently close your FINORA account?"
        description="You will be signed out across all devices immediately."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={deleteAccountM.isPending}
            onClick={() => deleteAccountM.mutate()}
          >
            Confirm Account Deletion
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
