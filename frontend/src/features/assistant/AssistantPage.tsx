import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { LordIcon } from '../../components/ui/LordIcon';
import { PageHeader, Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { apiRequest } from '../../lib/apiClient';
import { formatInr } from '../../lib/currency';
import { formatIstDateTime } from '../../lib/dates';
import { extractErrorMessage } from '../../lib/errors';
import { AiStructuredResponse } from '../../types/domain';

interface ConversationSummary {
  id: string;
  title: string;
  lastMessageAt: string;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  structuredPayload: AiStructuredResponse | null;
  createdAt: string;
}

const SUGGESTED_PROMPTS = [
  'Where did I spend the most this month?',
  'What money problems do I have and how do I fix them?',
  'Summarize my active notifications and upcoming bills',
  'Am I close to any budget limits?',
  'How can I boost my savings rate this month?'
];

export const AssistantPage: React.FC = () => {
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [optimisticMessages, setOptimisticMessages] = useState<ChatMessageItem[]>([]);

  const qc = useQueryClient();
  const { pushToast } = useToast();

  const convsQ = useQuery({
    queryKey: ['ai', 'conversations'],
    queryFn: () => apiRequest<{ conversations: ConversationSummary[] }>('/ai/conversations')
  });

  const detailQ = useQuery({
    queryKey: ['ai', 'conversation', activeConversationId],
    queryFn: () =>
      apiRequest<{ conversation: ConversationSummary; messages: ChatMessageItem[] }>(
        `/ai/conversations/${activeConversationId}`
      ),
    enabled: Boolean(activeConversationId)
  });

  const sendM = useMutation({
    mutationFn: (text: string) =>
      apiRequest<{
        conversation: { id: string; title: string };
        modelUsed: string;
        response: AiStructuredResponse;
      }>('/ai/chat', {
        method: 'POST',
        body: {
          message: text,
          ...(activeConversationId ? { conversationId: activeConversationId } : {})
        }
      }),
    onMutate: (text) => {
      setOptimisticMessages((prev) => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          role: 'user',
          content: text,
          structuredPayload: null,
          createdAt: new Date().toISOString()
        }
      ]);
      setQuestion('');
    },
    onSuccess: async (res) => {
      setOptimisticMessages([]);
      setActiveConversationId(res.conversation.id);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['ai', 'conversations'] }),
        qc.invalidateQueries({ queryKey: ['ai', 'conversation', res.conversation.id] })
      ]);
    },
    onError: (err, originalText) => {
      setOptimisticMessages([]);
      setQuestion(originalText);
      pushToast(extractErrorMessage(err), 'error');
    }
  });

  const deleteConvM = useMutation({
    mutationFn: (id: string) => apiRequest(`/ai/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      if (activeConversationId === id) setActiveConversationId(null);
      void qc.invalidateQueries({ queryKey: ['ai', 'conversations'] });
    }
  });

  const messages = [
    ...(activeConversationId ? detailQ.data?.messages || [] : []),
    ...optimisticMessages
  ];

  const handleAsk = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sendM.isPending) return;
    sendM.mutate(trimmed);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="FINORA AI RAG Assistant"
        subtitle="Answers grounded strictly in your verified backend INR ledger, notifications & money-solution playbooks"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setActiveConversationId(null);
              setOptimisticMessages([]);
            }}
          >
            <MessageSquarePlus className="h-4 w-4" /> New Chat
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Conversation History Sidebar */}
        <Card className="p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Conversations
            </span>
            <LordIcon name="assistant" size={20} trigger="hover" />
          </div>
          {convsQ.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (convsQ.data?.conversations || []).length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              Ask a question to start your first conversation.
            </p>
          ) : (
            <div className="space-y-1.5">
              {convsQ.data!.conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-xs transition-colors ${
                    activeConversationId === c.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15'
                      : 'border-transparent hover:bg-[var(--color-raised)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(c.id)}
                    className="min-w-0 flex-1 text-left truncate font-medium text-[var(--color-text-primary)] cursor-pointer"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={() => deleteConvM.mutate(c.id)}
                    className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Main Chat Area */}
        <Card className="flex min-h-[540px] flex-col p-5 lg:col-span-9">
          <div className="flex-1 space-y-5 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="py-8">
                <div className="mx-auto max-w-xl text-center">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-raised)]">
                    <LordIcon name="assistant" size={34} trigger="loop" />
                  </div>
                  <h2 className="text-base font-bold">Ask FINORA About Your Money</h2>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    FINORA retrieves your exact INR aggregates, active notifications, and personalized
                    solution playbooks before Gemini explains them.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleAsk(p)}
                      className="rounded-full border border-[var(--color-border)] bg-[var(--color-deep)] px-3.5 py-2 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)] cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                if (m.role === 'user') {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-xl rounded-2xl rounded-br-sm bg-[var(--color-primary)] px-4 py-2.5 text-sm text-white">
                        {m.content}
                      </div>
                    </div>
                  );
                }

                const sp = m.structuredPayload;
                return (
                  <div key={m.id} className="space-y-3">
                    <div className="max-w-3xl rounded-2xl rounded-bl-sm border border-[var(--color-border)] bg-[var(--color-deep)] p-4 space-y-4">
                      {sp?.period ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2 text-[11px] text-[var(--color-text-muted)]">
                          <span>
                            Verified Scope: {sp.period.from} to {sp.period.to} ({sp.period.timezone})
                          </span>
                          <span>{formatIstDateTime(m.createdAt)}</span>
                        </div>
                      ) : null}

                      <p className="text-sm leading-relaxed text-[var(--color-text-primary)]">
                        {sp?.answer || m.content}
                      </p>

                      {/* Verified Facts */}
                      {sp?.facts?.length ? (
                        <div>
                          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                            Verified Backend Figures
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {sp.facts.map((f, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs"
                              >
                                <span className="text-[var(--color-text-secondary)]">{f.label}</span>
                                <span className="font-bold tabular-nums text-[var(--color-text-primary)]">
                                  {formatInr(f.amountPaise)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Personalized Instructions */}
                      {sp?.personalizedInstructions?.length ? (
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-teal)]">
                            Personalized Instructions
                          </div>
                          <ul className="space-y-1.5 text-xs text-[var(--color-text-secondary)]">
                            {sp.personalizedInstructions.map((step, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="mt-0.5 text-[var(--color-teal)]">•</span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {/* Money Problem Solutions */}
                      {sp?.moneySolutions?.length ? (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-glow)]">
                            Money Problem Solutions
                          </div>
                          {sp.moneySolutions.map((sol, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[var(--color-primary)]/35 bg-[var(--color-card)] p-3 text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[var(--color-text-primary)]">
                                  {sol.title}
                                </span>
                                <StatusBadge
                                  tone={sol.priority === 'high' ? 'danger' : 'warning'}
                                  label={`${sol.priority} priority`}
                                />
                              </div>
                              <p className="text-[var(--color-text-secondary)]">{sol.problemDetected}</p>
                              <ol className="list-decimal pl-4 space-y-0.5 text-[var(--color-text-primary)]">
                                {sol.steps.map((st, sIdx) => (
                                  <li key={sIdx}>{st}</li>
                                ))}
                              </ol>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {/* Active Notification Highlights */}
                      {sp?.notificationHighlights?.length ? (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-warning)]">
                            Active Notifications
                          </div>
                          {sp.notificationHighlights.map((nh, i) => (
                            <div
                              key={i}
                              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs"
                            >
                              <span className="font-semibold">{nh.title}: </span>
                              <span className="text-[var(--color-text-secondary)]">{nh.message}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {sp?.limitations?.length ? (
                        <div className="rounded-lg bg-[var(--color-raised)] px-3 py-2 text-[11px] text-[var(--color-text-muted)]">
                          Note: {sp.limitations.join(' ')}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}

            {sendM.isPending ? (
              <div className="max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-deep)] p-4 text-xs text-[var(--color-text-secondary)]">
                Retrieving verified ledger figures &amp; consulting Gemini RAG...
              </div>
            ) : null}
          </div>

          {/* Input Form */}
          <form
            className="mt-4 flex gap-2 border-t border-[var(--color-border)] pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(question);
            }}
          >
            <div className="flex-1">
              <Input
                aria-label="Ask FINORA AI assistant"
                placeholder="Ask about spending, notifications, budgets, or money solutions..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={sendM.isPending}
              />
            </div>
            <Button type="submit" loading={sendM.isPending} disabled={!question.trim()}>
              <Send className="h-4 w-4" /> Ask
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
