import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCheck } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../lib/apiClient';
import { formatIstDateTime } from '../../lib/dates';
import { MOTION_DURATION } from '../../lib/motion';
import { NotificationItem } from '../../types/domain';
import { LordIcon } from '../ui/LordIcon';
import { StatusBadge } from '../ui/StatusBadge';

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'),
    refetchInterval: 45_000
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] })
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiRequest('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] })
  });

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const unreadCount = data?.unreadCount ?? 0;
  const items = data?.notifications ?? [];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)]/50 cursor-pointer"
      >
        <LordIcon name="bell" size={19} trigger="hover" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: MOTION_DURATION.micro }}
            className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                Alerts & Notifications
              </span>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-teal)] hover:underline cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              ) : null}
            </div>

            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">
                No notifications yet. Budget warnings and bill reminders appear here.
              </p>
            ) : (
              <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
                {items.slice(0, 8).map((n) => {
                  const tone =
                    n.severity === 'critical'
                      ? 'danger'
                      : n.severity === 'warning'
                      ? 'warning'
                      : n.severity === 'success'
                      ? 'success'
                      : 'info';
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.readAt) markReadMutation.mutate(n.id);
                        if (n.actionUrl) navigate(n.actionUrl);
                        setOpen(false);
                      }}
                      className={`flex flex-col gap-1 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        n.readAt
                          ? 'border-transparent bg-[var(--color-deep)]/50 opacity-75 hover:opacity-100'
                          : 'border-[var(--color-primary)]/30 bg-[var(--color-raised)]/80 hover:border-[var(--color-primary)]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge tone={tone} label={n.severity} className="text-[10px]" />
                        <span className="text-[10px] text-[var(--color-text-muted)]">
                          {formatIstDateTime(n.createdAt)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                        {n.title}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
                        {n.message}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-2 border-t border-[var(--color-border)] pt-2">
              <button
                type="button"
                onClick={() => {
                  navigate('/app/notifications');
                  setOpen(false);
                }}
                className="w-full rounded-lg py-1.5 text-center text-xs font-medium text-[var(--color-glow)] hover:bg-[var(--color-raised)] cursor-pointer"
              >
                Open Notification Center
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
