import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatInr } from '../../lib/currency';
import { formatIstDate } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { Category, ImportJob, ImportRowPreview, Wallet } from '../../types/domain';

const SAMPLE_CSV = `date,description,debit,credit,reference
2026-12-01,Cafe Aroma Lunch,259.00,,UTR1001
2026-12-02,Freelance Milestone,,15000.00,UTR1002
2026-12-03,Metro Smart Card Recharge,400.00,,UTR1003
`;

export const ImportsPage: React.FC = () => {
  const [walletId, setWalletId] = useState('');
  const [activeJob, setActiveJob] = useState<ImportJob | null>(null);
  const [rows, setRows] = useState<ImportRowPreview[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [defaultExpCat, setDefaultExpCat] = useState('');
  const [defaultIncCat, setDefaultIncCat] = useState('');
  const [commitKey, setCommitKey] = useState(() => crypto.randomUUID());

  const qc = useQueryClient();
  const { pushToast } = useToast();

  const walletsQ = useQuery({
    queryKey: ['wallets'],
    queryFn: () => apiRequest<{ wallets: Wallet[] }>('/wallets')
  });
  const catsQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/categories')
  });

  const wallets = walletsQ.data?.wallets || [];
  const expenseCats = (catsQ.data?.categories || []).filter((c) => c.type === 'expense');
  const incomeCats = (catsQ.data?.categories || []).filter((c) => c.type === 'income');

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'finora-sample-statement.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadAndPreviewM = useMutation({
    mutationFn: async (file: File) => {
      const targetWallet = walletId || wallets[0]?.id;
      if (!targetWallet) throw new Error('Select a wallet first.');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('walletId', targetWallet);
      const up = await apiRequest<{ importJob: ImportJob }>('/imports', {
        method: 'POST',
        body: fd
      });
      const prev = await apiRequest<{ importJob: ImportJob; rows: ImportRowPreview[] }>(
        `/imports/${up.importJob.id}/preview`,
        { method: 'POST', body: {} }
      );
      return prev;
    },
    onSuccess: (res) => {
      setActiveJob(res.importJob);
      setRows(res.rows);
      setSelectedIds(new Set(res.rows.filter((r) => r.selected).map((r) => r.id)));
      setCommitKey(crypto.randomUUID());
      pushToast('CSV parsed into preview. Review duplicate warnings before committing.', 'info');
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const commitM = useMutation({
    mutationFn: () => {
      if (!activeJob) throw new Error('No import job');
      return apiRequest<{ importJob: ImportJob }>(`/imports/${activeJob.id}/commit`, {
        method: 'POST',
        idempotencyKey: commitKey,
        body: {
          selectedRowIds: Array.from(selectedIds),
          defaultExpenseCategoryId: defaultExpCat || expenseCats[0]?.id,
          defaultIncomeCategoryId: defaultIncCat || incomeCats[0]?.id
        }
      });
    },
    onSuccess: async (res) => {
      setActiveJob(res.importJob);
      pushToast(
        `Committed ${res.importJob.committedCount} rows (skipped ${res.importJob.skippedCount}, failed ${res.importJob.failedCount}).`,
        'success'
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['wallets'] }),
        qc.invalidateQueries({ queryKey: ['analytics'] }),
        qc.invalidateQueries({ queryKey: ['notifications'] })
      ]);
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bank CSV Import"
        subtitle="Upload CSV (max 2 MB / 1,000 rows), inspect duplicate fingerprints, and approve rows before commit"
        actions={
          <Button variant="secondary" size="sm" onClick={downloadSample}>
            <Download className="h-4 w-4" /> Sample CSV
          </Button>
        }
      />

      <Card className="p-5">
        <div className="grid items-end gap-4 sm:grid-cols-3">
          <Select
            label="Target Wallet"
            value={walletId || wallets[0]?.id || ''}
            onChange={(e) => setWalletId(e.target.value)}
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>

          <Select
            label="Default Expense Category"
            value={defaultExpCat || expenseCats[0]?.id || ''}
            onChange={(e) => setDefaultExpCat(e.target.value)}
          >
            {expenseCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-[var(--color-primary)] px-4 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)]">
            <Upload className="h-4 w-4" />
            <span>{uploadAndPreviewM.isPending ? 'Parsing CSV...' : 'Upload & Preview CSV'}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              disabled={uploadAndPreviewM.isPending || wallets.length === 0}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadAndPreviewM.mutate(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
      </Card>

      {!activeJob ? (
        <EmptyState
          icon="imports"
          title="No active CSV preview"
          description="Upload a bank statement CSV or download our sample CSV above to test validation and duplicate detection."
        />
      ) : (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold">{activeJob.filename}</span>
              <StatusBadge tone="info" label={`Valid: ${activeJob.validRows ?? 0}`} />
              <StatusBadge tone="warning" label={`Duplicates: ${activeJob.duplicateRows ?? 0}`} />
              <StatusBadge tone="danger" label={`Invalid: ${activeJob.invalidRows ?? 0}`} />
            </div>

            {activeJob.status === 'completed' ? (
              <StatusBadge
                tone="success"
                label={`Committed ${activeJob.committedCount} · Skipped ${activeJob.skippedCount}`}
              />
            ) : (
              <Button
                disabled={selectedIds.size === 0}
                loading={commitM.isPending}
                onClick={() => commitM.mutate()}
              >
                Commit {selectedIds.size} Selected Rows
              </Button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--color-border)] text-[var(--color-text-muted)] uppercase">
                <tr>
                  <th className="py-2 pr-3">Import</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3">
                      <input
                        type="checkbox"
                        aria-label={`Select row ${r.rowIndex}`}
                        disabled={r.validationStatus === 'invalid' || activeJob.status === 'completed'}
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleRow(r.id)}
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      {r.normalized.occurredAt ? formatIstDate(r.normalized.occurredAt) : 'Invalid'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div>{r.normalized.description || '—'}</div>
                      {r.validationErrors.length > 0 ? (
                        <div className="text-[11px] text-[var(--color-danger)]">
                          {r.validationErrors.join(', ')}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        tone={
                          r.validationStatus === 'valid'
                            ? 'success'
                            : r.validationStatus === 'possible_duplicate'
                            ? 'warning'
                            : 'danger'
                        }
                        label={r.validationStatus.replace(/_/g, ' ')}
                      />
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {r.normalized.amountPaise ? formatInr(r.normalized.amountPaise) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
