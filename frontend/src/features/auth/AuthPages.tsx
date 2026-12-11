import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { FinoraBrand } from '../../components/brand/FinoraBrand';
import { ThemeSwitcher } from '../../components/layout/ThemeSwitcher';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { extractErrorMessage } from '../../lib/errors';
import { useAuth } from '../../providers/AuthProvider';
import { User } from '../../types/domain';

const AuthShell: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="flex min-h-screen flex-col justify-between bg-[var(--color-canvas)] px-4 py-6">
    <div className="mx-auto flex w-full max-w-md items-center justify-between">
      <Link to="/" data-brand-slot="true" aria-label="Back to FINORA home">
        <FinoraBrand variant="horizontal" size={32} />
      </Link>
      <ThemeSwitcher compact />
    </div>

    <div className="mx-auto my-8 w-full max-w-md">
      <Card className="p-6 sm:p-8" elevated>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)]">{title}</h1>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </div>

    <p className="text-center text-[11px] text-[var(--color-text-muted)]">
      FINORA Personal Finance · Integer INR Paise Ledger · Secure Cookie Sessions
    </p>
  </div>
);

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

export const LoginPage: React.FC = () => {
  const { user, setAuthenticatedUser } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [showPw, setShowPw] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema)
  });

  if (user) return <Navigate to="/app/dashboard" replace />;

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError(null);
    try {
      const res = await apiRequest<{ user: User; csrfToken: string }>('/auth/login', {
        method: 'POST',
        body: values,
        skipAuthRefresh: true
      });
      setAuthenticatedUser(res.user, res.csrfToken);
      pushToast(`Welcome back, ${res.user.name}!`, 'success');
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Invalid email or password'));
    }
  };

  return (
    <AuthShell title="Sign in to FINORA" subtitle="Access your tracked wallets, budgets, and AI insights">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3 py-2.5 text-xs text-[var(--color-danger)]"
          >
            {serverError}
          </div>
        ) : null}

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPw ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            aria-label={showPw ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-[30px] rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setValue('email', 'demo@finora.app');
              setValue('password', 'FinoraDemo123');
            }}
            className="text-[var(--color-teal)] hover:underline cursor-pointer"
          >
            Fill seeded demo account
          </button>
          <Link to="/forgot-password" className="text-[var(--color-glow)] hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
          Sign in
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--color-text-secondary)]">
          New to FINORA?{' '}
          <Link to="/register" className="font-semibold text-[var(--color-glow)] hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/[0-9]/, 'Include at least one number')
});

export const RegisterPage: React.FC = () => {
  const { user, setAuthenticatedUser } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema)
  });

  if (user) return <Navigate to="/app/dashboard" replace />;

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError(null);
    try {
      const res = await apiRequest<{ user: User; csrfToken: string }>('/auth/register', {
        method: 'POST',
        body: values,
        skipAuthRefresh: true
      });
      setAuthenticatedUser(res.user, res.csrfToken);
      pushToast('Workspace created! Add your first wallet to start tracking.', 'success');
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err));
    }
  };

  return (
    <AuthShell
      title="Create your FINORA account"
      subtitle="Start tracking INR expenses, transfers, budgets & AI insights"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3 py-2.5 text-xs text-[var(--color-danger)]"
          >
            {serverError}
          </div>
        ) : null}

        <Input label="Full name" placeholder="Aarav Sharma" error={errors.name?.message} {...register('name')} />
        <Input
          label="Email address"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          placeholder="Minimum 8 chars with letters & numbers"
          hint="Never use your bank or UPI PIN."
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
          Create Workspace
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--color-text-secondary)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--color-glow)] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email },
        skipAuthRefresh: true
      });
      setSubmittedMsg(res.message);
    } catch (err) {
      setSubmittedMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="We will send single-use recovery instructions if an account exists">
      {submittedMsg ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--color-teal)]/40 bg-[var(--color-teal)]/10 p-3 text-xs text-[var(--color-text-primary)]">
            {submittedMsg}
          </div>
          <Link to="/login" className="block">
            <Button variant="secondary" className="w-full">
              Return to Sign in
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Button type="submit" loading={loading} className="w-full">
            Request Password Reset
          </Button>
          <div className="text-center text-xs">
            <Link to="/login" className="text-[var(--color-glow)] hover:underline">
              Back to Sign in
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
        skipAuthRefresh: true
      });
      setStatus({ ok: true, msg: 'Password updated and existing sessions revoked. You can now sign in.' });
    } catch (err) {
      setStatus({ ok: false, msg: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Set new password" subtitle="Enter your reset token and choose a strong password">
      <form onSubmit={handleSubmit} className="space-y-4">
        {status ? (
          <div
            className={`rounded-xl border p-3 text-xs ${
              status.ok
                ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]'
                : 'border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 text-[var(--color-danger)]'
            }`}
          >
            {status.msg}
          </div>
        ) : null}
        <Input
          label="Reset token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          required
          placeholder="Paste single-use token"
        />
        <Input
          label="New password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          placeholder="At least 8 characters with letters & numbers"
        />
        <Button type="submit" loading={loading} className="w-full">
          Update Password
        </Button>
        <div className="text-center text-xs">
          <Link to="/login" className="text-[var(--color-glow)] hover:underline">
            Go to Sign in
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};
