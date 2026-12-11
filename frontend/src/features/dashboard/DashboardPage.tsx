import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { LordIcon } from '../../components/ui/LordIcon';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiRequest } from '../../lib/apiClient';
import { formatInr } from '../../lib/currency';
import { formatIstDate } from '../../lib/dates';
import { prefersReducedMotion } from '../../lib/motion';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { BudgetWithProgress, PeriodPreset, Transaction } from '../../types/domain';

interface AnalyticsSummaryResponse {
  period: { from: string; to: string; timezone: string };
  totalIncomePaise: number;
  totalExpensePaise: number;
  netCashFlowPaise: number;
  savingsRatePercent: number;
  totalTrackedBalancePaise: number;
  bankVerified: boolean;
  walletBreakdown: Array<{
    walletId: string;
    name: string;
    type: string;
    currentBalancePaise: number;
  }>;
}

interface CategoryBreakdownResponse {
  categories: Array<{
    categoryId: string;
    name: string;
    color: string;
    totalPaise: number;
    count: number;
    sharePercent: number;
  }>;
}

interface CashFlowResponse {
  series: Array<{
    bucket: string;
    incomePaise: number;
    expensePaise: number;
    netPaise: number;
  }>;
}

interface ProactiveInsightsResponse {
  detectedProblems: Array<{
    code: string;
    title: string;
    severity: 'high' | 'medium' | 'low';
    problemDetected: string;
    recommendedSteps: string[];
  }>;
  personalizedInstructions: string[];
}

export const DashboardPage: React.FC<{
  onOpenAddTransaction: (mode?: 'expense' | 'income' | 'transfer') => void;
}> = ({ onOpenAddTransaction }) => {
  const [preset, setPreset] = useState<PeriodPreset>('this_month');
  const { user } = useAuth();
  const { activeTheme } = useTheme();
  const navigate = useNavigate();
  const gridRef = useRef<HTMLDivElement | null>(null);

  const summaryQ = useQuery({
    queryKey: ['analytics', 'summary', preset],
    queryFn: () => apiRequest<AnalyticsSummaryResponse>(`/analytics/summary?preset=${preset}`)
  });

  const categoriesQ = useQuery({
    queryKey: ['analytics', 'categories', preset],
    queryFn: () => apiRequest<CategoryBreakdownResponse>(`/analytics/categories?preset=${preset}`)
  });

  const cashFlowQ = useQuery({
    queryKey: ['analytics', 'cash-flow', preset],
    queryFn: () => apiRequest<CashFlowResponse>(`/analytics/cash-flow?preset=${preset}`)
  });

  const budgetsQ = useQuery({
    queryKey: ['budgets'],
    queryFn: () => apiRequest<{ budgets: BudgetWithProgress[] }>('/budgets')
  });

  const recentTxQ = useQuery({
    queryKey: ['transactions', 'recent'],
    queryFn: () => apiRequest<{ transactions: Transaction[] }>('/transactions?limit=6')
  });

  const insightsQ = useQuery({
    queryKey: ['ai-insights', preset],
    queryFn: () => apiRequest<ProactiveInsightsResponse>(`/ai/insights?preset=${preset}`)
  });

  useEffect(() => {
    if (prefersReducedMotion() || !gridRef.current || summaryQ.isLoading) return;
    const ctx = gsap.context(() => {
      gsap.from('.dash-card', {
        y: 14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.05,
        ease: 'power2.out',
        clearProps: 'transform'
      });
    }, gridRef);
    return () => ctx.revert();
  }, [summaryQ.isLoading]);

  const summary = summaryQ.data;
  const chartData = (cashFlowQ.data?.series || []).map((pt) => ({
    bucket: pt.bucket,
    income: Number((pt.incomePaise / 100).toFixed(2)),
    expense: Number((pt.expensePaise / 100).toFixed(2))
  }));

  return (
    <div ref={gridRef} className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'there'}`}
        subtitle={
          summary
            ? `Verified ledger summary · ${summary.period.from} to ${summary.period.to} (IST)`
            : 'Loading your verified ledger summary...'
        }
        actions={
          <>
            <select
              aria-label="Dashboard period"
              value={preset}
              onChange={(e) => setPreset(e.target.value as PeriodPreset)}
              className="min-h-[42px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-xs font-medium text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none cursor-pointer"
            >
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="this_year">This Year</option>
            </select>
            <Button onClick={() => onOpenAddTransaction('expense')}>
              <LordIcon
                name="plus"
                size={18}
                trigger="hover"
                primaryColor="var(--color-primary-fg, #FFFFFF)"
                secondaryColor="var(--color-primary-fg, #FFFFFF)"
              />
              Add Transaction
            </Button>
          </>
        }
      />

      {/* Top KPI Grid (12 columns) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {/* Tracked Balance */}
        <Card className="dash-card p-5 lg:col-span-4" interactive>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Total Tracked Balance
              </span>
              {summaryQ.isLoading ? (
                <Skeleton className="mt-2 h-8 w-40" />
              ) : (
                <div className="mt-1.5 text-3xl font-bold tracking-tight tabular-nums text-[var(--color-text-primary)]">
                  {formatInr(summary?.totalTrackedBalancePaise || 0)}
                </div>
              )}
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)]">
              <LordIcon name="wallets" size={24} trigger="hover" />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <StatusBadge tone="neutral" label="Tracked wallets · not bank-verified" />
            <Link
              to="/app/wallets"
              className="text-xs font-semibold text-[var(--color-glow)] hover:underline"
            >
              {summary?.walletBreakdown.length || 0} wallets →
            </Link>
          </div>
        </Card>

        {/* Period Income */}
        <Card
          className="dash-card p-5 lg:col-span-4 cursor-pointer"
          interactive
          onClick={() => navigate('/app/transactions?type=income')}
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Period Income
              </span>
              {summaryQ.isLoading ? (
                <Skeleton className="mt-2 h-8 w-36" />
              ) : (
                <div className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--color-success)]">
                  {formatInr(summary?.totalIncomePaise || 0, { showSign: true })}
                </div>
              )}
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-success)]/15 text-[var(--color-success)]">
              <ArrowUpRight className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--color-text-muted)]">
            Net cash flow:{' '}
            <span className="font-semibold tabular-nums text-[var(--color-text-primary)]">
              {formatInr(summary?.netCashFlowPaise || 0, { showSign: true })}
            </span>{' '}
            ({summary?.savingsRatePercent ?? 0}% savings rate)
          </p>
        </Card>

        {/* Period Expense */}
        <Card
          className="dash-card p-5 lg:col-span-4 cursor-pointer"
          interactive
          onClick={() => navigate('/app/transactions?type=expense')}
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Period Expenses
              </span>
              {summaryQ.isLoading ? (
                <Skeleton className="mt-2 h-8 w-36" />
              ) : (
                <div className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--color-danger)]">
                  {formatInr(summary?.totalExpensePaise || 0)}
                </div>
              )}
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-danger)]/15 text-[var(--color-danger)]">
              <ArrowDownRight className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--color-text-muted)]">
            Transfers are excluded automatically from income &amp; expense totals.
          </p>
        </Card>
      </div>

      {/* Quick Actions Bar (scrollable on mobile, cozy pills) */}
      <Card className="dash-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Quick Actions
          </span>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => onOpenAddTransaction('expense')}>
              <LordIcon name="plus" size={16} trigger="hover" /> Expense
            </Button>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => onOpenAddTransaction('income')}>
              <LordIcon name="transactions" size={16} trigger="hover" /> Income
            </Button>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => onOpenAddTransaction('transfer')}>
              <LordIcon name="wallets" size={16} trigger="hover" /> Transfer
            </Button>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => navigate('/app/receipts')}>
              <LordIcon name="receipts" size={16} trigger="hover" /> Upload Receipt
            </Button>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => navigate('/app/imports')}>
              <LordIcon name="imports" size={16} trigger="hover" /> Import CSV
            </Button>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => navigate('/app/qr')}>
              <LordIcon name="qr" size={16} trigger="hover" /> Scan QR
            </Button>
            <Button size="sm" variant="teal" className="shrink-0" onClick={() => navigate('/app/assistant')}>
              <LordIcon name="assistant" size={17} trigger="loop" /> Ask Gemini RAG
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Analytics + RAG Money Solutions */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Cash Flow Chart */}
        <Card className="dash-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Income vs Expense Cash Flow
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Verified INR cash-flow series (transfers excluded)
              </p>
            </div>
            <Link to="/app/reports" className="text-xs font-medium text-[var(--color-glow)] hover:underline">
              Full Reports →
            </Link>
          </div>

          {cashFlowQ.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : chartData.length === 0 ? (
            <EmptyState
              icon="reports"
              title="No cash-flow activity in this period"
              description="Record an expense or income to visualize your daily and monthly cash-flow trend."
              actionLabel="Add Transaction"
              onAction={() => onOpenAddTransaction('expense')}
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="bucket"
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: activeTheme.tokens.card,
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      color: activeTheme.tokens.textPrimary,
                      fontSize: '12px'
                    }}
                    formatter={(val: number) => [`₹${val.toLocaleString('en-IN')}`, undefined]}
                  />
                  <Bar dataKey="income" name="Income" fill="#36B37E" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill="#F16F7A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Category Spending */}
        <Card className="dash-card p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Where Spending Occurred
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Click any category to filter transactions
              </p>
            </div>
          </div>

          {categoriesQ.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (categoriesQ.data?.categories || []).length === 0 ? (
            <EmptyState
              icon="budgets"
              title="No expenses yet"
              description="Once you log expenses, your top spending categories and percentages appear here."
            />
          ) : (
            <div className="space-y-3">
              {(categoriesQ.data?.categories || []).slice(0, 6).map((cat) => (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => navigate(`/app/transactions?categoryId=${cat.categoryId}`)}
                  className="w-full rounded-xl border border-transparent bg-[var(--color-deep)]/60 p-2.5 text-left transition-colors hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-raised)]/60 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-[var(--color-text-primary)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--color-text-primary)]">
                      {formatInr(cat.totalPaise)}{' '}
                      <span className="text-[var(--color-text-muted)]">({cat.sharePercent}%)</span>
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, cat.sharePercent)}%`,
                        backgroundColor: cat.color
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Row: Budgets, Proactive AI Solutions, Recent Transactions */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Budgets */}
        <Card className="dash-card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--color-text-primary)]">Budget Health</h2>
            <Link to="/app/budgets" className="text-xs font-medium text-[var(--color-glow)] hover:underline">
              Manage →
            </Link>
          </div>
          {budgetsQ.isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : (budgetsQ.data?.budgets || []).length === 0 ? (
            <EmptyState
              icon="budgets"
              title="No active budgets"
              description="Set monthly category caps to receive 75% and 100% alert notifications."
              actionLabel="Create Budget"
              onAction={() => navigate('/app/budgets')}
            />
          ) : (
            <div className="space-y-3">
              {(budgetsQ.data?.budgets || []).slice(0, 4).map((b) => {
                const tone =
                  b.progress.status === 'exceeded'
                    ? 'danger'
                    : b.progress.status === 'approaching_limit'
                    ? 'warning'
                    : 'success';
                return (
                  <div
                    key={b.budget.id}
                    onClick={() => navigate(`/app/transactions?categoryId=${b.budget.categoryId}`)}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-deep)]/60 p-3 hover:border-[var(--color-primary)]/40 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                        {b.budget.categoryName}
                      </span>
                      <StatusBadge
                        tone={tone}
                        label={`${b.progress.percentUsed}%`}
                        className="tabular-nums"
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                      <span>Spent: {formatInr(b.progress.spentPaise)}</span>
                      <span>Limit: {formatInr(b.budget.limitPaise)}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, b.progress.percentUsed)}%`,
                          backgroundColor:
                            tone === 'danger'
                              ? 'var(--color-danger)'
                              : tone === 'warning'
                              ? 'var(--color-warning)'
                              : 'var(--color-success)'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Proactive RAG Money Solutions */}
        <Card className="dash-card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LordIcon name="assistant" size={20} trigger="loop" />
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Money Problem Solutions
              </h2>
            </div>
            <Link to="/app/assistant" className="text-xs font-medium text-[var(--color-teal)] hover:underline">
              Ask AI →
            </Link>
          </div>
          {insightsQ.isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : (insightsQ.data?.detectedProblems || []).length === 0 ? (
            <div className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 p-4 text-xs">
              <div className="font-semibold text-[var(--color-success)]">
                Healthy Cash Flow Detected
              </div>
              <p className="mt-1 text-[var(--color-text-secondary)]">
                {insightsQ.data?.personalizedInstructions?.[0] ||
                  'No budget overruns or overdue bills detected in this period. Ask FINORA AI for custom savings strategies.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {insightsQ.data!.detectedProblems.slice(0, 3).map((prob) => (
                <div
                  key={prob.code + prob.title}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-deep)]/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {prob.title}
                    </span>
                    <StatusBadge
                      tone={prob.severity === 'high' ? 'danger' : 'warning'}
                      label={prob.severity}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                    {prob.problemDetected}
                  </p>
                  {prob.recommendedSteps[0] ? (
                    <p className="mt-1.5 text-[11px] font-medium text-[var(--color-teal)]">
                      Action: {prob.recommendedSteps[0]}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Transactions */}
        <Card className="dash-card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
              Recent Activity
            </h2>
            <Link to="/app/transactions" className="text-xs font-medium text-[var(--color-glow)] hover:underline">
              View All →
            </Link>
          </div>

          {recentTxQ.isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : (recentTxQ.data?.transactions || []).length === 0 ? (
            <EmptyState
              icon="transactions"
              title="No transactions yet"
              description="Add your first expense or income to start tracking."
              actionLabel="Add Transaction"
              onAction={() => onOpenAddTransaction('expense')}
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {(recentTxQ.data?.transactions || []).map((tx) => {
                const isCredit = tx.type === 'income' || tx.type === 'transfer_in';
                const isTransfer = tx.type === 'transfer_in' || tx.type === 'transfer_out';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => navigate(`/app/transactions/${tx.id}`)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--color-raised)]/40 rounded-lg px-1.5 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                        {tx.merchant || tx.description || tx.categoryName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                        {tx.categoryName} · {tx.walletName} · {formatIstDate(tx.occurredAt)}
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-xs font-bold tabular-nums ${
                        tx.status === 'voided'
                          ? 'line-through text-[var(--color-text-muted)]'
                          : isTransfer
                          ? 'text-[var(--color-glow)]'
                          : isCredit
                          ? 'text-[var(--color-success)]'
                          : 'text-[var(--color-danger)]'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatInr(tx.amountPaise)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
