import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowLeft, RefreshCw } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
import { formatIstDateTime } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { Transaction, Wallet, WalletType } from '../../types/domain';

export const WalletsPage: React.FC = () => {
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [openingRupees, setOpeningRupees] = useState('0');
  const [institution, setInstitution] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const walletsQ = useQuery({
    queryKey: ['wallets', includeArchived],
    queryFn: () =>
      apiRequest<{ wallets: Wallet[]; totalTrackedBalancePaise: number }>(
        `/wallets?includeArchived=${includeArchived}`
      )
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const openingBalancePaise = rupeesInputToPaise(openingRupees || '0');
      if (openingBalancePaise === null) {
        throw new Error('Enter a valid non-negative INR opening balance.');
      }
      return apiRequest('/wallets', {
        method: 'POST',
        body: {
          name: name.trim(),
          type,
          currency: 'INR',
          openingBalancePaise,
          institutionLabel: institution.trim() || undefined
        }
      });
    },
    onSuccess: async () => {
      pushToast('Wallet created. Opening balance is tracked explicitly (not as income).', 'success');
      setCreateOpen(false);
      setName('');
      setOpeningRupees('0');
      setInstitution('');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['wallets'] }),
        qc.invalidateQueries({ queryKey: ['analytics'] })
      ]);
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallets"
        subtitle={`Combined active tracked balance: ${formatInr(
          walletsQ.data?.totalTrackedBalancePaise || 0
        )} (not bank-verified)`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIncludeArchived((a) => !a)}
            >
              {includeArchived ? 'Hide Archived' : 'Show Archived'}
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <LordIcon name="wallets" size={18} trigger="hover" primaryColor="#FFFFFF" secondaryColor="#20C7B0" />
              Add Wallet
            </Button>
          </>
        }
      />

      {walletsQ.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : (walletsQ.data?.wallets || []).length === 0 ? (
        <EmptyState
          icon="wallets"
          title="No wallets yet"
          description="Create a Cash, Bank, UPI, Card, or Savings wallet to begin tracking balances."
          actionLabel="Create First Wallet"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {walletsQ.data!.wallets.map((w) => (
            <Card
              key={w.id}
              interactive
              onClick={() => navigate(`/app/wallets/${w.id}`)}
              className="p-5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                    {w.type} {w.institutionLabel ? `· ${w.institutionLabel}` : ''}
                  </span>
                  <h2 className="mt-1 text-base font-bold text-[var(--color-text-primary)]">
                    {w.name}
                  </h2>
                </div>
                <StatusBadge
                  tone={w.archivedAt ? 'neutral' : 'teal'}
                  label={w.archivedAt ? 'Archived' : 'Active'}
                />
              </div>

              <div className="mt-4 text-2xl font-bold tabular-nums text-[var(--color-text-primary)]">
                {formatInr(w.currentBalancePaise)}
              </div>
              <p className="mt-1 text-[11px] tabular-nums text-[var(--color-text-muted)]">
                Opening balance: {formatInr(w.openingBalancePaise)}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Tracked Wallet"
        description="Opening balance initializes your tracked ledger without counting as period income."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <Input
            label="Wallet Name"
            placeholder="e.g. HDFC Savings, Everyday UPI, Cash"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Wallet Type"
              value={type}
              onChange={(e) => setType(e.target.value as WalletType)}
            >
              <option value="bank">Bank Account</option>
              <option value="upi">UPI Wallet</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="savings">Savings Reserve</option>
            </Select>
            <Input
              label="Opening Balance (INR ₹)"
              inputMode="decimal"
              className="tabular-nums"
              value={openingRupees}
              onChange={(e) => setOpeningRupees(e.target.value)}
              required
            />
          </div>
          <Input
            label="Bank / Label (optional, display only)"
            placeholder="Never enter passwords, PINs or card numbers"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create Wallet
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export const WalletDetailPage: React.FC<{
  onOpenAddTransaction: (mode?: 'expense' | 'income' | 'transfer') => void;
}> = ({ onOpenAddTransaction }) => {
  const { walletId } = useParams<{ walletId: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  const walletQ = useQuery({
    queryKey: ['wallets', 'detail', walletId],
    queryFn: () => apiRequest<{ wallet: Wallet }>(`/wallets/${walletId}`),
    enabled: Boolean(walletId)
  });

  const ledgerQ = useQuery({
    queryKey: ['transactions', 'wallet', walletId],
    queryFn: () =>
      apiRequest<{ transactions: Transaction[] }>(`/transactions?walletId=${walletId}&limit=30`),
    enabled: Boolean(walletId)
  });

  const reconcileMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ discrepancyPaise: number }>(`/wallets/${walletId}/reconcile`, {
        method: 'POST'
      }),
    onSuccess: async (res) => {
      pushToast(
        res.discrepancyPaise === 0
          ? 'Wallet balance matches ledger entries 100%.'
          : `Reconciled discrepancy of ${formatInr(res.discrepancyPaise)}.`,
        'success'
      );
      await qc.invalidateQueries({ queryKey: ['wallets'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const archiveMutation = useMutation({
    mutationFn: () => apiRequest(`/wallets/${walletId}/archive`, { method: 'POST' }),
    onSuccess: async () => {
      pushToast('Wallet archive state updated. Historical entries remain intact.', 'success');
      setArchiveConfirmOpen(false);
      await qc.invalidateQueries({ queryKey: ['wallets'] });
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  if (walletQ.isLoading) return <Skeleton className="h-64 w-full" />;
  const wallet = walletQ.data?.wallet;
  if (!wallet) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[var(--color-danger)]">Wallet not found.</p>
        <Button className="mt-4" variant="secondary" onClick={() => navigate('/app/wallets')}>
          Back to Wallets
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={wallet.name}
        subtitle={`${wallet.type.toUpperCase()} · Tracked Balance: ${formatInr(
          wallet.currentBalancePaise
        )}`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/app/wallets')}>
              <ArrowLeft className="h-4 w-4" /> Wallets
            </Button>
            <Button
              variant="secondary"
              loading={reconcileMutation.isPending}
              onClick={() => reconcileMutation.mutate()}
            >
              <RefreshCw className="h-4 w-4" /> Reconcile Ledger
            </Button>
            <Button variant="outline" onClick={() => setArchiveConfirmOpen(true)}>
              <Archive className="h-4 w-4" /> {wallet.archivedAt ? 'Unarchive' : 'Archive'}
            </Button>
            {!wallet.archivedAt ? (
              <Button onClick={() => onOpenAddTransaction('expense')}>Add Transaction</Button>
            ) : null}
          </>
        }
      />

      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold text-[var(--color-text-primary)]">
          Wallet Ledger History
        </h2>
        {ledgerQ.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (ledgerQ.data?.transactions || []).length === 0 ? (
          <EmptyState
            icon="transactions"
            title="No transactions in this wallet yet"
            description="Transactions and transfers involving this wallet will appear here."
          />
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {ledgerQ.data!.transactions.map((tx) => {
              const isCredit = tx.type === 'income' || tx.type === 'transfer_in';
              return (
                <div
                  key={tx.id}
                  onClick={() => navigate(`/app/transactions/${tx.id}`)}
                  className="flex items-center justify-between py-3 px-2 hover:bg-[var(--color-raised)]/40 rounded-lg cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--color-text-primary)]">
                      {tx.merchant || tx.description || tx.categoryName}
                    </div>
                    <div className="text-xs text-[var(--color-text-muted)]">
                      {tx.categoryName} · {formatIstDateTime(tx.occurredAt)}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums ${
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
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Dialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        title={wallet.archivedAt ? 'Restore Wallet?' : 'Archive Wallet?'}
        description="Archived wallets cannot receive new transactions, but all historical ledger entries and analytics remain preserved."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setArchiveConfirmOpen(false)}>
            Cancel
          </Button>
          <Button loading={archiveMutation.isPending} onClick={() => archiveMutation.mutate()}>
            Confirm
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
