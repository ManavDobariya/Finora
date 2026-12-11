import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input, Select } from '../../components/ui/Input';
import { LordIcon } from '../../components/ui/LordIcon';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { paiseToRupeesInput, rupeesInputToPaise } from '../../lib/currency';
import { formatIstDateTime, toLocalDateTimeInputValue } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { Category, Receipt, Wallet } from '../../types/domain';

export const ReceiptsPage: React.FC = () => {
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [merchant, setMerchant] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [occurredAtLocal, setOccurredAtLocal] = useState(toLocalDateTimeInputValue());

  const qc = useQueryClient();
  const { pushToast } = useToast();

  const receiptsQ = useQuery({
    queryKey: ['receipts'],
    queryFn: () => apiRequest<{ receipts: Receipt[] }>('/receipts')
  });
  const walletsQ = useQuery({
    queryKey: ['wallets'],
    queryFn: () => apiRequest<{ wallets: Wallet[] }>('/wallets')
  });
  const catsQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/categories')
  });

  const expenseCats = (catsQ.data?.categories || []).filter((c) => c.type === 'expense');

  const hydrateDraft = (r: Receipt) => {
    setSelectedReceipt(r);
    setMerchant(r.extractedDraft?.merchant || '');
    setAmountRupees(
      r.extractedDraft?.totalPaise ? paiseToRupeesInput(r.extractedDraft.totalPaise) : ''
    );
    if (r.extractedDraft?.occurredAt) {
      setOccurredAtLocal(toLocalDateTimeInputValue(new Date(r.extractedDraft.occurredAt)));
    }
    if (!walletId && walletsQ.data?.wallets[0]) setWalletId(walletsQ.data.wallets[0].id);
    if (!categoryId && expenseCats[0]) setCategoryId(expenseCats[0].id);
  };

  const uploadM = useMutation({
    mutationFn: async (file: File) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        throw new Error('Only PNG, JPEG, and WebP receipt images are allowed.');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Receipt image must be under 5 MB.');
      }
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await apiRequest<{ receipt: Receipt }>('/receipts', {
        method: 'POST',
        body: fd
      });
      // Trigger OCR processing
      const processed = await apiRequest<{ receipt: Receipt }>(
        `/receipts/${uploaded.receipt.id}/process`,
        { method: 'POST' }
      );
      return processed.receipt;
    },
    onSuccess: (receipt) => {
      pushToast('Receipt scanned into draft. Review and confirm before posting.', 'info');
      hydrateDraft(receipt);
      void qc.invalidateQueries({ queryKey: ['receipts'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const processM = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ receipt: Receipt }>(`/receipts/${id}/process`, { method: 'POST' }),
    onSuccess: (res) => {
      hydrateDraft(res.receipt);
      void qc.invalidateQueries({ queryKey: ['receipts'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const confirmM = useMutation({
    mutationFn: () => {
      if (!selectedReceipt) throw new Error('Select a receipt');
      const amountPaise = rupeesInputToPaise(amountRupees);
      if (!amountPaise || amountPaise <= 0) throw new Error('Enter a valid positive INR amount');
      return apiRequest<{ receipt: Receipt }>(`/receipts/${selectedReceipt.id}/confirm`, {
        method: 'POST',
        body: {
          walletId: walletId || walletsQ.data?.wallets[0]?.id,
          categoryId: categoryId || expenseCats[0]?.id,
          amountPaise,
          merchant: merchant.trim(),
          description: `Receipt: ${selectedReceipt.originalFilename}`,
          occurredAt: new Date(occurredAtLocal).toISOString()
        }
      });
    },
    onSuccess: async (res) => {
      pushToast('Receipt confirmed and linked to posted expense transaction.', 'success');
      setSelectedReceipt(res.receipt);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['receipts'] }),
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['wallets'] }),
        qc.invalidateQueries({ queryKey: ['analytics'] })
      ]);
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Receipts & OCR Review"
        subtitle="OCR extracts an untrusted draft — nothing posts to your ledger until you review and confirm"
        actions={
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] bg-[var(--color-primary)] px-4 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)]">
            <Upload className="h-4 w-4" />
            <span>{uploadM.isPending ? 'Scanning...' : 'Upload Receipt Image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={uploadM.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadM.mutate(file);
                e.currentTarget.value = '';
              }}
            />
          </label>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 text-base font-semibold">Uploaded Receipts</h2>
          {receiptsQ.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (receiptsQ.data?.receipts || []).length === 0 ? (
            <EmptyState
              icon="receipts"
              title="No receipts uploaded"
              description="Upload a PNG, JPEG, or WebP receipt photo (max 5 MB) to extract merchant, date, and total."
            />
          ) : (
            <div className="space-y-2">
              {receiptsQ.data!.receipts.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => hydrateDraft(r)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selectedReceipt?.id === r.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                      : 'border-[var(--color-border)] bg-[var(--color-deep)]/60 hover:bg-[var(--color-raised)]/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{r.originalFilename}</div>
                    <div className="text-[11px] text-[var(--color-text-muted)]">
                      {formatIstDateTime(r.createdAt)}
                    </div>
                  </div>
                  <StatusBadge
                    tone={
                      r.ocrStatus === 'linked_to_transaction'
                        ? 'success'
                        : r.ocrStatus === 'review_required'
                        ? 'warning'
                        : 'info'
                    }
                    label={r.ocrStatus.replace(/_/g, ' ')}
                  />
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-7">
          {!selectedReceipt ? (
            <EmptyState
              icon="receipts"
              title="Select or upload a receipt"
              description="Click any receipt on the left to inspect its private image preview, OCR warnings, and confirm the expense."
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">OCR Review Draft</h2>
                <StatusBadge
                  tone={selectedReceipt.ocrStatus === 'linked_to_transaction' ? 'success' : 'warning'}
                  label={selectedReceipt.ocrStatus.replace(/_/g, ' ')}
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-deep)] p-2">
                <img
                  src={`/api/v1/receipts/${selectedReceipt.id}/file`}
                  alt={selectedReceipt.originalFilename}
                  className="mx-auto max-h-56 rounded-lg object-contain"
                />
              </div>

              {selectedReceipt.extractedDraft?.warnings?.length ? (
                <div className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-3 text-xs text-[var(--color-warning)]">
                  {selectedReceipt.extractedDraft.warnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              ) : null}

              {selectedReceipt.ocrStatus === 'uploaded' ? (
                <Button onClick={() => processM.mutate(selectedReceipt.id)} loading={processM.isPending}>
                  <LordIcon name="receipts" size={18} trigger="hover" /> Run OCR Extraction
                </Button>
              ) : selectedReceipt.ocrStatus === 'linked_to_transaction' ? (
                <div className="rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 p-4 text-xs">
                  Confirmed and linked to transaction.{' '}
                  {selectedReceipt.transactionId ? (
                    <Link
                      to={`/app/transactions/${selectedReceipt.transactionId}`}
                      className="font-semibold text-[var(--color-teal)] underline"
                    >
                      View Transaction →
                    </Link>
                  ) : null}
                </div>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    confirmM.mutate();
                  }}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Merchant"
                      value={merchant}
                      onChange={(e) => setMerchant(e.target.value)}
                      required
                    />
                    <Input
                      label="Final Total (INR ₹)"
                      inputMode="decimal"
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Select
                      label="Wallet"
                      value={walletId || walletsQ.data?.wallets[0]?.id || ''}
                      onChange={(e) => setWalletId(e.target.value)}
                    >
                      {(walletsQ.data?.wallets || []).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </Select>
                    <Select
                      label="Category"
                      value={categoryId || expenseCats[0]?.id || ''}
                      onChange={(e) => setCategoryId(e.target.value)}
                    >
                      {expenseCats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label="Date & Time"
                      type="datetime-local"
                      value={occurredAtLocal}
                      onChange={(e) => setOccurredAtLocal(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end pt-2">
                    <Button type="submit" loading={confirmM.isPending}>
                      Confirm &amp; Create Expense
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
