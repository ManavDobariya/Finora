import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input, Select } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { rupeesInputToPaise } from '../../lib/currency';
import { toLocalDateTimeInputValue } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { Category, Wallet } from '../../types/domain';

interface AddTransactionModalProps {
  open: boolean;
  initialMode?: 'expense' | 'income' | 'transfer';
  onClose: () => void;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  open,
  initialMode = 'expense',
  onClose
}) => {
  const [mode, setMode] = useState<'expense' | 'income' | 'transfer'>(initialMode);
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [occurredAtLocal, setOccurredAtLocal] = useState(toLocalDateTimeInputValue());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const qc = useQueryClient();
  const { pushToast } = useToast();

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setIdempotencyKey(crypto.randomUUID());
      setOccurredAtLocal(toLocalDateTimeInputValue());
    }
  }, [open, initialMode]);

  const { data: walletsData } = useQuery({
    queryKey: ['wallets'],
    queryFn: () => apiRequest<{ wallets: Wallet[] }>('/wallets'),
    enabled: open
  });

  const { data: catsData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/categories'),
    enabled: open
  });

  const wallets = walletsData?.wallets || [];
  const filteredCategories = (catsData?.categories || []).filter((c) => c.type === mode);

  useEffect(() => {
    if (wallets.length > 0 && !walletId) {
      setWalletId(wallets[0].id);
    }
    if (wallets.length > 1 && !toWalletId) {
      setToWalletId(wallets[1].id);
    }
  }, [wallets, walletId, toWalletId]);

  useEffect(() => {
    if (filteredCategories.length > 0) {
      const stillValid = filteredCategories.some((c) => c.id === categoryId);
      if (!stillValid) setCategoryId(filteredCategories[0].id);
    }
  }, [mode, filteredCategories, categoryId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amountPaise = rupeesInputToPaise(amountRupees);
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a valid positive INR amount with up to 2 decimal places.');
      return;
    }

    const isoOccurredAt = new Date(occurredAtLocal).toISOString();

    if (mode === 'transfer') {
      if (!walletId || !toWalletId) {
        setError('Select both source and destination wallets.');
        return;
      }
      if (walletId === toWalletId) {
        setError('Source and destination wallets must be different.');
        return;
      }
    } else {
      if (!walletId || !categoryId) {
        setError('Select an active wallet and category.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'transfer') {
        await apiRequest('/transfers', {
          method: 'POST',
          idempotencyKey,
          body: {
            fromWalletId: walletId,
            toWalletId,
            amountPaise,
            currency: 'INR',
            note: description.trim(),
            occurredAt: isoOccurredAt
          }
        });
        pushToast('Wallet transfer completed cleanly without altering income/expense totals.', 'success');
      } else {
        await apiRequest('/transactions', {
          method: 'POST',
          idempotencyKey,
          body: {
            walletId,
            type: mode,
            amountPaise,
            currency: 'INR',
            categoryId,
            merchant: merchant.trim(),
            description: description.trim(),
            occurredAt: isoOccurredAt,
            source: 'manual'
          }
        });
        pushToast(`${mode === 'income' ? 'Income' : 'Expense'} recorded and ledger updated.`, 'success');
      }

      await Promise.all([
        qc.invalidateQueries({ queryKey: ['wallets'] }),
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['analytics'] }),
        qc.invalidateQueries({ queryKey: ['budgets'] }),
        qc.invalidateQueries({ queryKey: ['notifications'] }),
        qc.invalidateQueries({ queryKey: ['ai-insights'] })
      ]);

      setAmountRupees('');
      setMerchant('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Record Financial Entry"
      description="Amounts are entered in INR and transmitted as exact integer paise."
    >
      {/* Mode selector tabs */}
      <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-deep)] p-1">
        {(['expense', 'income', 'transfer'] as const).map((tab) => {
          const active = mode === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setMode(tab)}
              className={`relative rounded-lg py-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--color-text-primary)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="add-tx-tab-pill"
                  className="absolute inset-0 rounded-lg bg-[var(--color-primary)]/20 border border-[var(--color-primary)]/40"
                />
              ) : null}
              <span className="relative z-10">{tab}</span>
            </button>
          );
        })}
      </div>

      {wallets.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-4 text-xs text-[var(--color-text-primary)]">
          You need at least one active wallet before recording transactions. Create a wallet from
          the Wallets page first.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]"
            >
              {error}
            </div>
          ) : null}

          <Input
            label="Amount (INR ₹)"
            type="text"
            inputMode="decimal"
            placeholder="250.00"
            className="tabular-nums text-base font-semibold"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            required
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label={mode === 'transfer' ? 'From Wallet' : 'Wallet'}
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              required
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (₹{(w.currentBalancePaise / 100).toLocaleString('en-IN')})
                </option>
              ))}
            </Select>

            {mode === 'transfer' ? (
              <Select
                label="To Wallet"
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                required
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            ) : (
              <Select
                label="Category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          {mode !== 'transfer' ? (
            <Input
              label="Merchant / Payee"
              placeholder={mode === 'income' ? 'Employer or Client' : 'e.g. Cafe Aroma'}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
            />
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={mode === 'transfer' ? 'Transfer Note' : 'Description'}
              placeholder={mode === 'transfer' ? 'Cash withdrawal / savings move' : 'Optional note'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Input
              label="Date & Time"
              type="datetime-local"
              value={occurredAtLocal}
              onChange={(e) => setOccurredAtLocal(e.target.value)}
              required
            />
          </div>

          {mode === 'transfer' ? (
            <p className="rounded-xl border border-[var(--color-teal)]/30 bg-[var(--color-teal)]/10 px-3 py-2 text-[11px] text-[var(--color-text-secondary)]">
              Transfers create linked debit &amp; credit ledger entries and keep your combined
              balance unchanged — never counted as income or expense.
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {mode === 'transfer' ? 'Complete Transfer' : `Save ${mode}`}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
};
