import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input, Select } from '../../components/ui/Input';
import { LordIcon } from '../../components/ui/LordIcon';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiRequest } from '../../lib/apiClient';
import { formatInr } from '../../lib/currency';
import { formatIstDateTime } from '../../lib/dates';
import { Category, Transaction, Wallet } from '../../types/domain';

interface TransactionsListResponse {
  transactions: Transaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const TransactionsPage: React.FC<{
  onOpenAddTransaction: (mode?: 'expense' | 'income' | 'transfer') => void;
}> = ({ onOpenAddTransaction }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const typeFilter = searchParams.get('type') || '';
  const walletFilter = searchParams.get('walletId') || '';
  const categoryFilter = searchParams.get('categoryId') || '';
  const statusFilter = searchParams.get('status') || '';
  const sortBy = searchParams.get('sortBy') || 'occurredAt';
  const sortDir = searchParams.get('sortDir') || 'desc';
  const page = Number(searchParams.get('page') || '1');

  // Debounced search sync
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) {
        next.set('search', searchInput.trim());
      } else {
        next.delete('search');
      }
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const setFilterParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const queryString = searchParams.toString();

  const txQuery = useQuery({
    queryKey: ['transactions', 'list', queryString],
    queryFn: () => apiRequest<TransactionsListResponse>(`/transactions?${queryString}`)
  });

  const walletsQ = useQuery({
    queryKey: ['wallets'],
    queryFn: () => apiRequest<{ wallets: Wallet[] }>('/wallets')
  });

  const catsQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/categories')
  });

  const hasFilters = Boolean(
    searchParams.get('search') || typeFilter || walletFilter || categoryFilter || statusFilter
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transactions"
        subtitle="Complete server-paginated INR ledger with audit voiding"
        actions={
          <Button onClick={() => onOpenAddTransaction('expense')}>
            <LordIcon name="plus" size={18} trigger="hover" primaryColor="#FFFFFF" secondaryColor="#20C7B0" />
            Add Transaction
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--color-text-muted)]" />
            <Input
              aria-label="Search merchant or description"
              placeholder="Search merchant or description..."
              className="pl-9 pr-8"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="absolute top-2.5 right-2.5 rounded p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <Select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setFilterParam('type', e.target.value)}
          >
            <option value="">All types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer_out">Transfer Out</option>
            <option value="transfer_in">Transfer In</option>
          </Select>

          <Select
            aria-label="Filter by wallet"
            value={walletFilter}
            onChange={(e) => setFilterParam('walletId', e.target.value)}
          >
            <option value="">All wallets</option>
            {(walletsQ.data?.wallets || []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setFilterParam('categoryId', e.target.value)}
          >
            <option value="">All categories</option>
            {(catsQ.data?.categories || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Sort transactions"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(':');
              const next = new URLSearchParams(searchParams);
              next.set('sortBy', sb);
              next.set('sortDir', sd);
              setSearchParams(next);
            }}
          >
            <option value="occurredAt:desc">Newest first</option>
            <option value="occurredAt:asc">Oldest first</option>
            <option value="amountPaise:desc">Highest amount</option>
            <option value="amountPaise:asc">Lowest amount</option>
          </Select>
        </div>

        {hasFilters ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3">
            <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
              Active filters:
            </span>
            {typeFilter ? (
              <button
                type="button"
                onClick={() => setFilterParam('type', '')}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/15 px-2.5 py-0.5 text-xs text-[var(--color-glow)] cursor-pointer"
              >
                Type: {typeFilter} <X className="h-3 w-3" />
              </button>
            ) : null}
            {walletFilter ? (
              <button
                type="button"
                onClick={() => setFilterParam('walletId', '')}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/15 px-2.5 py-0.5 text-xs text-[var(--color-glow)] cursor-pointer"
              >
                Wallet filtered <X className="h-3 w-3" />
              </button>
            ) : null}
            {categoryFilter ? (
              <button
                type="button"
                onClick={() => setFilterParam('categoryId', '')}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/15 px-2.5 py-0.5 text-xs text-[var(--color-glow)] cursor-pointer"
              >
                Category filtered <X className="h-3 w-3" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-medium text-[var(--color-teal)] hover:underline cursor-pointer"
            >
              Clear all
            </button>
          </div>
        ) : null}
      </Card>

      {/* Table / Responsive List */}
      <Card className="overflow-hidden">
        {txQuery.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : txQuery.isError ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[var(--color-danger)]">
              Failed to load transactions.
            </p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => txQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : (txQuery.data?.transactions || []).length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon="transactions"
              title={hasFilters ? 'No matching transactions' : 'No transactions yet'}
              description={
                hasFilters
                  ? 'Try removing some filters or clearing your search query.'
                  : 'Add your first expense or income to start tracking.'
              }
              actionLabel={hasFilters ? 'Clear Filters' : 'Add Transaction'}
              onAction={hasFilters ? clearAllFilters : () => onOpenAddTransaction('expense')}
            />
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-deep)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Date (IST)</th>
                    <th className="px-4 py-3">Merchant / Description</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Wallet</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {txQuery.data!.transactions.map((tx) => {
                    const isCredit = tx.type === 'income' || tx.type === 'transfer_in';
                    const isTransfer = tx.type === 'transfer_in' || tx.type === 'transfer_out';
                    return (
                      <tr
                        key={tx.id}
                        onClick={() => navigate(`/app/transactions/${tx.id}`)}
                        className="transition-colors hover:bg-[var(--color-raised)]/50 cursor-pointer"
                      >
                        <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                          {formatIstDateTime(tx.occurredAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[var(--color-text-primary)]">
                            {tx.merchant || tx.description || '—'}
                          </div>
                          {tx.merchant && tx.description ? (
                            <div className="text-xs text-[var(--color-text-muted)]">
                              {tx.description}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                          {tx.categoryName}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                          {tx.walletName}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            tone={tx.status === 'voided' ? 'neutral' : isTransfer ? 'info' : 'success'}
                            label={tx.status === 'voided' ? 'Voided' : tx.source}
                          />
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-semibold tabular-nums ${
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-[var(--color-border)] md:hidden">
              {txQuery.data!.transactions.map((tx) => {
                const isCredit = tx.type === 'income' || tx.type === 'transfer_in';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => navigate(`/app/transactions/${tx.id}`)}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-[var(--color-raised)]/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                        {tx.merchant || tx.description || tx.categoryName}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                        {tx.categoryName} · {tx.walletName} · {formatIstDateTime(tx.occurredAt)}
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        tx.status === 'voided'
                          ? 'line-through text-[var(--color-text-muted)]'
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

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-deep)] px-4 py-3 text-xs text-[var(--color-text-secondary)]">
              <span>
                Page {txQuery.data!.pagination.page} of {txQuery.data!.pagination.totalPages} (
                {txQuery.data!.pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setFilterParam('page', String(page - 1))}
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= txQuery.data!.pagination.totalPages}
                  onClick={() => setFilterParam('page', String(page + 1))}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
