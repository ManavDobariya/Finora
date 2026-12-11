import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import jsQR from 'jsqr';
import { Camera, StopCircle } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { LordIcon } from '../../components/ui/LordIcon';
import { PageHeader } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { paiseToRupeesInput, rupeesInputToPaise } from '../../lib/currency';
import { extractErrorMessage } from '../../lib/errors';
import { Category, Wallet } from '../../types/domain';

interface QrParseResponse {
  scheme: string;
  supported: boolean;
  draft: {
    payeeLabel: string;
    paymentAddress: string | null;
    requestedAmountPaise: number | null;
    currency: 'INR';
    note: string;
  };
  warnings: string[];
}

export const QrPage: React.FC = () => {
  const [payload, setPayload] = useState('');
  const [parsed, setParsed] = useState<QrParseResponse | null>(null);
  const [merchant, setMerchant] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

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

  const stopCamera = () => {
    setScanning(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => () => stopCamera(), []);

  const parseM = useMutation({
    mutationFn: (rawPayload: string) =>
      apiRequest<QrParseResponse>('/qr/parse', {
        method: 'POST',
        body: { payload: rawPayload }
      }),
    onSuccess: (res) => {
      setParsed(res);
      setMerchant(res.draft.payeeLabel || res.draft.paymentAddress || '');
      setAmountRupees(
        res.draft.requestedAmountPaise ? paiseToRupeesInput(res.draft.requestedAmountPaise) : ''
      );
      if (!walletId && wallets[0]) setWalletId(wallets[0].id);
      if (!categoryId && expenseCats[0]) setCategoryId(expenseCats[0].id);
      pushToast('QR parsed into draft. Confirm details only if payment actually happened.', 'info');
    },
    onError: (err) => pushToast(extractErrorMessage(err), 'error')
  });

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Paste the QR URI manually.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);
    } catch {
      setCameraError('Camera permission denied or unavailable. Enter the UPI QR payload manually below.');
    }
  };

  useEffect(() => {
    if (!scanning) return;
    let rafId = 0;
    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height);
          if (code?.data) {
            setPayload(code.data);
            stopCamera();
            parseM.mutate(code.data);
            return;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const confirmDraftM = useMutation({
    mutationFn: () => {
      const amountPaise = rupeesInputToPaise(amountRupees);
      if (!amountPaise) throw new Error('Enter a valid positive INR amount');
      return apiRequest('/transactions', {
        method: 'POST',
        idempotencyKey: crypto.randomUUID(),
        body: {
          walletId: walletId || wallets[0]?.id,
          type: 'expense',
          amountPaise,
          currency: 'INR',
          categoryId: categoryId || expenseCats[0]?.id,
          merchant: merchant.trim(),
          description: parsed?.draft.note || 'QR Draft Expense',
          source: 'qr'
        }
      });
    },
    onSuccess: async () => {
      pushToast('Expense transaction saved from QR draft.', 'success');
      setParsed(null);
      setPayload('');
      await Promise.all([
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
        title="QR Payment URI Draft Parser"
        subtitle="Extracts payee & amount into an editable draft. Scanning never initiates UPI payment or proves funds moved."
        actions={
          scanning ? (
            <Button variant="danger" onClick={stopCamera}>
              <StopCircle className="h-4 w-4" /> Stop Camera
            </Button>
          ) : (
            <Button onClick={() => void startCamera()}>
              <Camera className="h-4 w-4" /> Scan QR with Camera
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">1. Scan or Paste UPI URI</h2>
            <LordIcon name="qr" size={24} trigger="hover" />
          </div>

          {cameraError ? (
            <div className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-3 text-xs text-[var(--color-warning)]">
              {cameraError}
            </div>
          ) : null}

          {scanning ? (
            <div className="overflow-hidden rounded-xl border border-[var(--color-primary)]">
              <video ref={videoRef} className="w-full max-h-64 object-cover" muted playsInline />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          ) : null}

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              parseM.mutate(payload);
            }}
          >
            <Input
              label="UPI Payment URI"
              placeholder="upi://pay?pa=merchant@upi&pn=Cafe%20Aroma&am=259.00&cu=INR"
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setPayload('upi://pay?pa=cafearoma@okaxis&pn=Cafe%20Aroma&am=259.00&cu=INR&tn=Lunch')
                }
                className="text-xs text-[var(--color-teal)] hover:underline cursor-pointer"
              >
                Fill sample UPI QR payload
              </button>
              <Button type="submit" loading={parseM.isPending}>
                Parse QR Draft
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-5 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">2. Review &amp; Save Draft</h2>
            <StatusBadge tone="warning" label="Draft only · No payment verification" />
          </div>

          {!parsed ? (
            <p className="py-10 text-center text-xs text-[var(--color-text-muted)]">
              Parse a UPI QR URI on the left to review extracted payee and amount before saving.
            </p>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                confirmDraftM.mutate();
              }}
            >
              <div className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-3 text-xs text-[var(--color-warning)]">
                {parsed.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>

              <Input
                label="Merchant / Payee"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                required
              />
              <Input
                label="Amount Paid (INR ₹)"
                inputMode="decimal"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Paid From Wallet"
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
              </div>
              <div className="flex justify-end pt-2">
                <Button type="submit" loading={confirmDraftM.isPending}>
                  Record Confirmed Expense
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};
