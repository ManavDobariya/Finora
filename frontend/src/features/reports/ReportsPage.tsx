import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatInr } from '../../lib/currency';
import { formatIstDateTime } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { useTheme } from '../../providers/ThemeProvider';
import { PeriodPreset } from '../../types/domain';

interface ReportMeta {
  id: string;
  type: string;
  filename: string;
  status: string;
  checksum: string | null;
  createdAt: string;
}

export const ReportsPage: React.FC = () => {
  const [preset, setPreset] = useState<PeriodPreset>('this_month');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const { activeTheme } = useTheme();

  const summaryQ = useQuery({
    queryKey: ['analytics', 'summary', preset],
    queryFn: () =>
      apiRequest<{
        period: { from: string; to: string; timezone: string };
        totalIncomePaise: number;
        totalExpensePaise: number;
        netCashFlowPaise: number;
        walletBreakdown: Array<{ walletId: string; name: string; type: string; currentBalancePaise: number }>;
      }>(`/analytics/summary?preset=${preset}`)
  });

  const categoriesQ = useQuery({
    queryKey: ['analytics', 'categories', preset],
    queryFn: () =>
      apiRequest<{
        categories: Array<{
          categoryId: string;
          name: string;
          color: string;
          totalPaise: number;
          sharePercent: number;
        }>;
      }>(`/analytics/categories?preset=${preset}`)
  });

  const cashFlowQ = useQuery({
    queryKey: ['analytics', 'cash-flow', preset],
    queryFn: () =>
      apiRequest<{
        series: Array<{ bucket: string; incomePaise: number; expensePaise: number }>;
      }>(`/analytics/cash-flow?preset=${preset}`)
  });

  const reportsQ = useQuery({
    queryKey: ['reports'],
    queryFn: () => apiRequest<{ reports: ReportMeta[] }>('/reports')
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ report: ReportMeta }>('/reports', {
        method: 'POST',
        body: { type: 'transactions_csv', preset }
      }),
    onSuccess: () => {
      pushToast('Formula-safe CSV report generated and ready to download.', 'success');
      void qc.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const cats = categoriesQ.data?.categories || [];
  const pieData = cats.map((c) => ({
    name: c.name,
    value: Number((c.totalPaise / 100).toFixed(2)),
    color: c.color,
    categoryId: c.categoryId
  }));
  const barData = (cashFlowQ.data?.series || []).map((s) => ({
    bucket: s.bucket,
    income: Number((s.incomePaise / 100).toFixed(2)),
    expense: Number((s.expensePaise / 100).toFixed(2))
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports"
        subtitle={
          summaryQ.data
            ? `INR · ${summaryQ.data.period.timezone} · ${summaryQ.data.period.from} to ${summaryQ.data.period.to}`
            : 'Verified analytics and formula-safe exports'
        }
        actions={
          <>
            <select
              aria-label="Report period"
              value={preset}
              onChange={(e) => setPreset(e.target.value as PeriodPreset)}
              className="h-10 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-xs font-medium text-[var(--color-text-primary)] cursor-pointer"
            >
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="this_year">This Year</option>
            </select>
            <Button loading={generateMutation.isPending} onClick={() => generateMutation.mutate()}>
              <LordIcon name="reports" size={18} trigger="hover" primaryColor="#FFFFFF" secondaryColor="#20C7B0" />
              Export CSV Report
            </Button>
          </>
        }
      />

      {summaryQ.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <span className="text-xs text-[var(--color-text-secondary)]">Period Income</span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-success)]">
              {formatInr(summaryQ.data?.totalIncomePaise || 0, { showSign: true })}
            </div>
          </Card>
          <Card className="p-5">
            <span className="text-xs text-[var(--color-text-secondary)]">Period Expenses</span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-danger)]">
              {formatInr(summaryQ.data?.totalExpensePaise || 0)}
            </div>
          </Card>
          <Card className="p-5">
            <span className="text-xs text-[var(--color-text-secondary)]">Net Cash Flow</span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text-primary)]">
              {formatInr(summaryQ.data?.netCashFlowPaise || 0, { showSign: true })}
            </div>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6">
          <h2 className="mb-3 text-base font-semibold">Category Share</h2>
          {pieData.length === 0 ? (
            <EmptyState
              icon="reports"
              title="No data for this period"
              description="No posted expense categories found in this date range."
            />
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-2">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: activeTheme.tokens.card,
                        borderColor: 'var(--color-border)',
                        borderRadius: '10px',
                        color: activeTheme.tokens.textPrimary,
                        fontSize: '12px'
                      }}
                      formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {cats.map((c) => (
                  <button
                    key={c.categoryId}
                    type="button"
                    onClick={() => navigate(`/app/transactions?categoryId=${c.categoryId}`)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[var(--color-raised)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatInr(c.totalPaise)} ({c.sharePercent}%)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-6">
          <h2 className="mb-3 text-base font-semibold">Cash-Flow Trend</h2>
          {barData.length === 0 ? (
            <EmptyState
              icon="reports"
              title="No data for this period"
              description="Cash-flow bars appear once transactions exist in the selected range."
            />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: activeTheme.tokens.card,
                      borderColor: 'var(--color-border)',
                      borderRadius: '10px',
                      color: activeTheme.tokens.textPrimary,
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="income" name="Income (₹)" fill="#36B37E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expense (₹)" fill="#F16F7A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Generated CSV Downloads */}
      <Card className="p-5">
        <h2 className="mb-3 text-base font-semibold">Generated CSV Exports</h2>
        {(reportsQ.data?.reports || []).length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            Click &ldquo;Export CSV Report&rdquo; above to generate a spreadsheet-injection-safe CSV export.
          </p>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {reportsQ.data!.reports.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <div className="font-semibold text-[var(--color-text-primary)]">{r.filename}</div>
                  <div className="text-[var(--color-text-muted)]">
                    Created {formatIstDateTime(r.createdAt)} · SHA256: {r.checksum?.slice(0, 12)}...
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge tone="success" label={r.status} />
                  <a
                    href={`/api/v1/reports/${r.id}/download`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-raised)] px-3 py-1.5 font-medium text-[var(--color-text-primary)] hover:border-[var(--color-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" /> Download CSV
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
