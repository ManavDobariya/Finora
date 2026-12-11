import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Dialog } from '../../components/ui/Dialog';
import { Input, Select } from '../../components/ui/Input';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatInr } from '../../lib/currency';
import { formatIstDateTime } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { Category, Transaction } from '../../types/domain';

export const TransactionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [voidDialogOpen, setVoidDialogOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('Duplicate or mistaken entry');

  const txQ = useQuery({
    queryKey: ['transactions', 'detail', id],
    queryFn: () => apiRequest<{ transaction: Transaction }>(`/transactions/${id}`),
    enabled: Boolean(id)
  });

  const catsQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/categories')
  });

  const tx = txQ.data?.transaction;

  useEffect(() => {
    if (tx) {
      setMerchant(tx.merchant || '');
      setDescription(tx.description || '');
      setNotes(tx.notes || '');
      setCategoryId(tx.categoryId || '');
    }
  }, [tx]);

  const updateMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/transactions/${id}`, {
        method: 'PATCH',
        body: {
          merchant,
          description,
          notes,
          ...(categoryId && !tx?.transferId ? { categoryId } : {})
        }
      }),
    onSuccess: async () => {
      pushToast('Transaction metadata updated.', 'success');
      await qc.invalidateQueries({ queryKey: ['transactions'] });
      await qc.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const voidMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/transactions/${id}/void`, {
        method: 'POST',
        body: { reason: voidReason }
      }),
    onSuccess: async () => {
      pushToast('Transaction voided and wallet balance restored.', 'success');
      setVoidDialogOpen(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['wallets'] }),
        qc.invalidateQueries({ queryKey: ['analytics'] }),
        qc.invalidateQueries({ queryKey: ['budgets'] })
      ]);
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  if (txQ.isLoading) return <Skeleton className="h-72 w-full" />;

  if (txQ.isError || !tx) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[var(--color-danger)]">
          Transaction not found or you do not have access.
        </p>
        <Button className="mt-4" variant="secondary" onClick={() => navigate('/app/transactions')}>
          Back to Transactions
        </Button>
      </Card>
    );
  }

  const permittedCategories = (catsQ.data?.categories || []).filter((c) => c.type === tx.type);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaction Detail"
        subtitle={`Recorded ${formatIstDateTime(tx.occurredAt)} · Source: ${tx.source.toUpperCase()}`}
        actions={
          <Button variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <StatusBadge
              tone={tx.status === 'voided' ? 'danger' : 'success'}
              label={tx.status === 'voided' ? 'Voided' : 'Posted'}
            />
            <span className="text-xs uppercase text-[var(--color-text-muted)]">{tx.type}</span>
          </div>
          <div className="mt-4 text-3xl font-bold tabular-nums text-[var(--color-text-primary)]">
            {formatInr(tx.amountPaise)}
          </div>
          <dl className="mt-5 space-y-2.5 border-t border-[var(--color-border)] pt-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Wallet</dt>
              <dd className="font-medium text-[var(--color-text-primary)]">{tx.walletName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Category</dt>
              <dd className="font-medium text-[var(--color-text-primary)]">{tx.categoryName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Currency / Timezone</dt>
              <dd className="font-medium text-[var(--color-text-primary)]">
                {tx.currency} · {tx.sourceTimezone}
              </dd>
            </div>
            {tx.voidedAt ? (
              <div className="rounded-xl border border-[var(--color-danger)]/35 bg-[var(--color-danger)]/10 p-3 text-[var(--color-danger)]">
                Voided on {formatIstDateTime(tx.voidedAt)} — Reason: {tx.voidReason}
              </div>
            ) : null}
          </dl>

          {tx.status === 'posted' && !tx.transferId ? (
            <Button
              variant="danger"
              className="mt-6 w-full"
              onClick={() => setVoidDialogOpen(true)}
            >
              Void Transaction
            </Button>
          ) : null}
        </Card>

        <Card className="p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
            Edit Permitted Metadata
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Posted amounts and wallets are immutable for ledger integrity. To correct an amount,
            void this entry and record a new one.
          </p>

          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
          >
            <Input
              label="Merchant"
              disabled={tx.status === 'voided'}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
            />
            <Input
              label="Description"
              disabled={tx.status === 'voided'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {!tx.transferId && permittedCategories.length > 0 ? (
              <Select
                label="Category"
                disabled={tx.status === 'voided'}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {permittedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            ) : null}
            <Input
              label="Notes"
              disabled={tx.status === 'voided'}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={tx.status === 'voided'}
                loading={updateMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Dialog
        open={voidDialogOpen}
        onClose={() => setVoidDialogOpen(false)}
        title="Void this transaction?"
        description="Voiding marks the record as voided in the audit trail, reverses its wallet balance impact, and excludes it from income/expense analytics."
      >
        <div className="space-y-4">
          <Input
            label="Reason for voiding"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setVoidDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={voidMutation.isPending}
              onClick={() => voidMutation.mutate()}
            >
              Confirm Void
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
