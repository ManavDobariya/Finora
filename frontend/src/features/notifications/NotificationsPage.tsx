import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, RefreshCw } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatIstDateTime } from '../../lib/dates';
import { NotificationItem } from '../../types/domain';

export const NotificationsPage: React.FC = () => {
  const [onlyUnread, setOnlyUnread] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const notifQ = useQuery({
    queryKey: ['notifications', onlyUnread],
    queryFn: () =>
      apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>(
        `/notifications?unread=${onlyUnread}`
      )
  });

  const evaluateM = useMutation({
    mutationFn: () => apiRequest('/notifications/evaluate', { method: 'POST' }),
    onSuccess: () => {
      pushToast('Checked budgets, overdue bills, and upcoming renewals.', 'success');
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    }
  });

  const readAllM = useMutation({
    mutationFn: () => apiRequest('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] })
  });

  const readOneM = useMutation({
    mutationFn: (id: string) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] })
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        subtitle="Budget thresholds, due bills, subscription renewals, OCR & CSV status alerts"
        actions={
          <>
            <Button
              size="sm"
              variant={onlyUnread ? 'primary' : 'outline'}
              onClick={() => setOnlyUnread((u) => !u)}
            >
              {onlyUnread ? 'Showing Unread' : 'Filter Unread'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={evaluateM.isPending}
              onClick={() => evaluateM.mutate()}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Alerts
            </Button>
            <Button size="sm" variant="outline" onClick={() => readAllM.mutate()}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </Button>
          </>
        }
      />

      <Card className="p-5">
        {notifQ.isLoading ? (
          <Skeleton className="h-44 w-full" />
        ) : (notifQ.data?.notifications || []).length === 0 ? (
          <EmptyState
            icon="bell"
            title="You're all caught up"
            description="No alerts match this filter. Click Refresh Alerts to evaluate budgets and upcoming bills."
          />
        ) : (
          <div className="space-y-2.5">
            {notifQ.data!.notifications.map((n) => {
              const tone =
                n.severity === 'critical'
                  ? 'danger'
                  : n.severity === 'warning'
                  ? 'warning'
                  : n.severity === 'success'
                  ? 'success'
                  : 'info';
              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.readAt) readOneM.mutate(n.id);
                    if (n.actionUrl) navigate(n.actionUrl);
                  }}
                  className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                    n.readAt
                      ? 'border-[var(--color-border)] bg-[var(--color-deep)]/50 opacity-80'
                      : 'border-[var(--color-primary)]/40 bg-[var(--color-raised)]/65'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={tone} label={n.severity} />
                      <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {n.title}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {formatIstDateTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">{n.message}</p>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
