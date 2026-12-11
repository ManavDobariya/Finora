import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Dialog } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input, Select } from '../../components/ui/Input';
import { LordIcon } from '../../components/ui/LordIcon';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatInr, rupeesInputToPaise } from '../../lib/currency';
import { formatIstDate } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { BudgetWithProgress, Category } from '../../types/domain';

interface BillItem {
  id: string;
  name: string;
  amountPaise: number;
  dueDate: string;
  cadence: string;
  status: string;
}

interface SubscriptionItem {
  id: string;
  name: string;
  merchant: string;
  amountPaise: number;
  cadence: string;
  nextRenewalDate: string;
  status: string;
}

interface SavingsGoalItem {
  id: string;
  name: string;
  targetAmountPaise: number;
  currentSavedPaise: number;
  status: string;
  percentComplete: number;
}

export const BudgetsPage: React.FC = () => {
  const [tab, setTab] = useState<'budgets' | 'bills' | 'subscriptions' | 'goals'>('budgets');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const [categoryId, setCategoryId] = useState('');
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [limitRupees, setLimitRupees] = useState('5000');

  const [billName, setBillName] = useState('');
  const [billRupees, setBillRupees] = useState('');
  const [billDue, setBillDue] = useState(new Date().toISOString().slice(0, 10));

  const [subName, setSubName] = useState('');
  const [subRupees, setSubRupees] = useState('');
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));

  const [goalName, setGoalName] = useState('');
  const [goalTargetRupees, setGoalTargetRupees] = useState('');
  const [goalSavedRupees, setGoalSavedRupees] = useState('0');

  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const budgetsQ = useQuery({
    queryKey: ['budgets'],
    queryFn: () => apiRequest<{ budgets: BudgetWithProgress[] }>('/budgets')
  });

  const catsQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/categories')
  });

  const billsQ = useQuery({
    queryKey: ['planning', 'bills'],
    queryFn: () => apiRequest<{ bills: BillItem[] }>('/planning/bills')
  });

  const subsQ = useQuery({
    queryKey: ['planning', 'subscriptions'],
    queryFn: () => apiRequest<{ subscriptions: SubscriptionItem[] }>('/planning/subscriptions')
  });

  const goalsQ = useQuery({
    queryKey: ['planning', 'goals'],
    queryFn: () => apiRequest<{ goals: SavingsGoalItem[] }>('/planning/savings-goals')
  });

  const expenseCategories = (catsQ.data?.categories || []).filter((c) => c.type === 'expense');

  const createBudgetM = useMutation({
    mutationFn: () => {
      const limitPaise = rupeesInputToPaise(limitRupees);
      if (!limitPaise || limitPaise <= 0) throw new Error('Enter a valid positive INR limit');
      return apiRequest('/budgets', {
        method: 'POST',
        body: {
          categoryId: categoryId || expenseCategories[0]?.id,
          period,
          limitPaise,
          alertThresholdPercent: 75
        }
      });
    },
    onSuccess: async () => {
      pushToast('Budget created and alerts evaluated.', 'success');
      setBudgetModalOpen(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['budgets'] }),
        qc.invalidateQueries({ queryKey: ['notifications'] })
      ]);
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const archiveBudgetM = useMutation({
    mutationFn: (id: string) => apiRequest(`/budgets/${id}/archive`, { method: 'POST' }),
    onSuccess: () => {
      pushToast('Budget archived.', 'info');
      void qc.invalidateQueries({ queryKey: ['budgets'] });
    }
  });

  const createBillM = useMutation({
    mutationFn: () => {
      const amountPaise = rupeesInputToPaise(billRupees);
      if (!amountPaise) throw new Error('Invalid amount');
      return apiRequest('/planning/bills', {
        method: 'POST',
        body: { name: billName, amountPaise, dueDate: billDue, cadence: 'monthly' }
      });
    },
    onSuccess: () => {
      pushToast('Bill reminder added.', 'success');
      setBillModalOpen(false);
      setBillName('');
      setBillRupees('');
      void qc.invalidateQueries({ queryKey: ['planning', 'bills'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const markBillPaidM = useMutation({
    mutationFn: (id: string) => apiRequest(`/planning/bills/${id}/mark-paid`, { method: 'POST' }),
    onSuccess: () => {
      pushToast('Bill marked paid.', 'success');
      void qc.invalidateQueries({ queryKey: ['planning', 'bills'] });
    }
  });

  const createSubM = useMutation({
    mutationFn: () => {
      const amountPaise = rupeesInputToPaise(subRupees);
      if (!amountPaise) throw new Error('Invalid amount');
      return apiRequest('/planning/subscriptions', {
        method: 'POST',
        body: { name: subName, amountPaise, nextRenewalDate: subDate, cadence: 'monthly' }
      });
    },
    onSuccess: () => {
      pushToast('Subscription tracked.', 'success');
      setSubModalOpen(false);
      setSubName('');
      setSubRupees('');
      void qc.invalidateQueries({ queryKey: ['planning', 'subscriptions'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const createGoalM = useMutation({
    mutationFn: () => {
      const targetAmountPaise = rupeesInputToPaise(goalTargetRupees);
      const currentSavedPaise = rupeesInputToPaise(goalSavedRupees || '0') || 0;
      if (!targetAmountPaise) throw new Error('Invalid target amount');
      return apiRequest('/planning/savings-goals', {
        method: 'POST',
        body: { name: goalName, targetAmountPaise, currentSavedPaise }
      });
    },
    onSuccess: () => {
      pushToast('Savings goal created.', 'success');
      setGoalModalOpen(false);
      setGoalName('');
      setGoalTargetRupees('');
      void qc.invalidateQueries({ queryKey: ['planning', 'goals'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets, Bills & Goals"
        subtitle="Server-calculated spending limits, reminder schedules, and savings targets"
        actions={
          <Button
            onClick={() => {
              if (tab === 'budgets') setBudgetModalOpen(true);
              else if (tab === 'bills') setBillModalOpen(true);
              else if (tab === 'subscriptions') setSubModalOpen(true);
              else setGoalModalOpen(true);
            }}
          >
            <LordIcon name="budgets" size={18} trigger="hover" primaryColor="#FFFFFF" secondaryColor="#20C7B0" />
            {tab === 'budgets'
              ? 'Create Budget'
              : tab === 'bills'
              ? 'Add Bill'
              : tab === 'subscriptions'
              ? 'Add Subscription'
              : 'Add Savings Goal'}
          </Button>
        }
      />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'budgets', label: 'Category Budgets' },
            { id: 'bills', label: 'Bills & Due Dates' },
            { id: 'subscriptions', label: 'Subscriptions' },
            { id: 'goals', label: 'Savings Goals' }
          ] as const
        ).map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? 'primary' : 'secondary'}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {tab === 'budgets' ? (
        budgetsQ.isLoading ? (
          <Skeleton className="h-52 w-full" />
        ) : (budgetsQ.data?.budgets || []).length === 0 ? (
          <EmptyState
            icon="budgets"
            title="No budgets configured"
            description="Create a monthly or weekly spending limit per category to trigger alerts at 75% and 100%."
            actionLabel="Create Budget"
            onAction={() => setBudgetModalOpen(true)}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {budgetsQ.data!.budgets.map((b) => {
              const tone =
                b.progress.status === 'exceeded'
                  ? 'danger'
                  : b.progress.status === 'approaching_limit'
                  ? 'warning'
                  : 'success';
              return (
                <Card key={b.budget.id} className="p-5" interactive>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-[var(--color-text-muted)]">
                        {b.budget.period}
                      </span>
                      <h3 className="text-base font-bold text-[var(--color-text-primary)]">
                        {b.budget.categoryName}
                      </h3>
                    </div>
                    <StatusBadge
                      tone={tone}
                      label={
                        b.progress.status === 'exceeded'
                          ? 'Over Limit'
                          : b.progress.status === 'approaching_limit'
                          ? 'Approaching'
                          : 'On Track'
                      }
                    />
                  </div>

                  <div className="mt-4 flex justify-between text-xs tabular-nums">
                    <span className="text-[var(--color-text-secondary)]">
                      Spent: <strong>{formatInr(b.progress.spentPaise)}</strong>
                    </span>
                    <span className="text-[var(--color-text-secondary)]">
                      Limit: <strong>{formatInr(b.budget.limitPaise)}</strong>
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                    <div
                      className="h-full rounded-full transition-all"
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

                  <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--color-text-muted)]">
                    <span className="tabular-nums">
                      Remaining: {formatInr(b.progress.remainingPaise)}
                    </span>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/app/transactions?categoryId=${b.budget.categoryId}`)}
                        className="font-medium text-[var(--color-glow)] hover:underline cursor-pointer"
                      >
                        Transactions
                      </button>
                      <button
                        type="button"
                        onClick={() => archiveBudgetM.mutate(b.budget.id)}
                        className="text-[var(--color-danger)] hover:underline cursor-pointer"
                      >
                        Archive
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : null}

      {tab === 'bills' ? (
        <Card className="p-5">
          {(billsQ.data?.bills || []).length === 0 ? (
            <EmptyState
              icon="bell"
              title="No bills tracked"
              description="Add recurring utility, rent, or card bills to receive due-date notifications."
              actionLabel="Add Bill"
              onAction={() => setBillModalOpen(true)}
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {billsQ.data!.bills.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold text-[var(--color-text-primary)]">{b.name}</div>
                    <div className="text-xs text-[var(--color-text-muted)]">
                      Due {formatIstDate(b.dueDate)} · {b.cadence}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">{formatInr(b.amountPaise)}</span>
                    <StatusBadge
                      tone={b.status === 'paid' ? 'success' : b.status === 'overdue' ? 'danger' : 'warning'}
                      label={b.status}
                    />
                    {b.status !== 'paid' ? (
                      <Button size="sm" variant="secondary" onClick={() => markBillPaidM.mutate(b.id)}>
                        Mark Paid
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {tab === 'subscriptions' ? (
        <Card className="p-5">
          {(subsQ.data?.subscriptions || []).length === 0 ? (
            <EmptyState
              icon="budgets"
              title="No subscriptions tracked"
              description="Track streaming, cloud, and SaaS renewals so FINORA AI can catch recurring leakage."
              actionLabel="Add Subscription"
              onAction={() => setSubModalOpen(true)}
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {subsQ.data!.subscriptions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold text-[var(--color-text-primary)]">{s.name}</div>
                    <div className="text-xs text-[var(--color-text-muted)]">
                      Renews {formatIstDate(s.nextRenewalDate)} · {s.cadence}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">{formatInr(s.amountPaise)}</span>
                    <StatusBadge tone={s.status === 'active' ? 'teal' : 'neutral'} label={s.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {tab === 'goals' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {(goalsQ.data?.goals || []).length === 0 ? (
            <div className="sm:col-span-2">
              <EmptyState
                icon="wallets"
                title="No savings goals yet"
                description="Set an emergency fund or purchase goal to measure progress alongside your tracked wallets."
                actionLabel="Add Savings Goal"
                onAction={() => setGoalModalOpen(true)}
              />
            </div>
          ) : (
            goalsQ.data!.goals.map((g) => (
              <Card key={g.id} className="p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[var(--color-text-primary)]">{g.name}</h3>
                  <StatusBadge tone="teal" label={`${g.percentComplete}%`} />
                </div>
                <div className="mt-3 flex justify-between text-xs tabular-nums text-[var(--color-text-secondary)]">
                  <span>Saved: {formatInr(g.currentSavedPaise)}</span>
                  <span>Target: {formatInr(g.targetAmountPaise)}</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-teal)]"
                    style={{ width: `${g.percentComplete}%` }}
                  />
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {/* Modals */}
      <Dialog open={budgetModalOpen} onClose={() => setBudgetModalOpen(false)} title="Create Category Budget">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createBudgetM.mutate();
          }}
        >
          <Select
            label="Expense Category"
            value={categoryId || expenseCategories[0]?.id || ''}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as typeof period)}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </Select>
            <Input
              label="Limit (INR ₹)"
              inputMode="decimal"
              value={limitRupees}
              onChange={(e) => setLimitRupees(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setBudgetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createBudgetM.isPending}>
              Save Budget
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={billModalOpen} onClose={() => setBillModalOpen(false)} title="Add Bill Reminder">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createBillM.mutate();
          }}
        >
          <Input label="Bill Name" value={billName} onChange={(e) => setBillName(e.target.value)} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Amount (INR ₹)" value={billRupees} onChange={(e) => setBillRupees(e.target.value)} required />
            <Input label="Due Date" type="date" value={billDue} onChange={(e) => setBillDue(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setBillModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createBillM.isPending}>
              Save Bill
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={subModalOpen} onClose={() => setSubModalOpen(false)} title="Add Subscription">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createSubM.mutate();
          }}
        >
          <Input label="Service Name" value={subName} onChange={(e) => setSubName(e.target.value)} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Monthly Amount (INR ₹)" value={subRupees} onChange={(e) => setSubRupees(e.target.value)} required />
            <Input label="Next Renewal" type="date" value={subDate} onChange={(e) => setSubDate(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSubModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createSubM.isPending}>
              Save Subscription
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={goalModalOpen} onClose={() => setGoalModalOpen(false)} title="Add Savings Goal">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createGoalM.mutate();
          }}
        >
          <Input label="Goal Name" value={goalName} onChange={(e) => setGoalName(e.target.value)} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Target Amount (INR ₹)" value={goalTargetRupees} onChange={(e) => setGoalTargetRupees(e.target.value)} required />
            <Input label="Current Saved (INR ₹)" value={goalSavedRupees} onChange={(e) => setGoalSavedRupees(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createGoalM.isPending}>
              Save Goal
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
