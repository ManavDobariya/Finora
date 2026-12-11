import { AiConversationModel } from '../../../models/AiConversation.model';
import { AiMessageModel, IAiStructuredPayload } from '../../../models/AiMessage.model';

export async function findOrCreateConversation(
  userId: string,
  conversationId: string | undefined,
  initialTitle: string
) {
  if (conversationId) {
    const existing = await AiConversationModel.findOne({ _id: conversationId, userId });
    if (existing) return existing;
  }

  return AiConversationModel.create({
    userId,
    title: initialTitle.slice(0, 120) || 'FINORA Financial Chat',
    lastMessageAt: new Date()
  });
}

export async function getBoundedHistory(userId: string, conversationId: string, limit = 6) {
  const messages = await AiMessageModel.find({ userId, conversationId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return messages.reverse().map((m) => ({
    id: m._id.toString(),
    role: m.role,
    content: m.content,
    structuredPayload: m.structuredPayload,
    createdAt: m.createdAt
  }));
}

export async function saveChatExchange(params: {
  userId: string;
  conversationId: string;
  userMessage: string;
  assistantPayload: IAiStructuredPayload;
  modelName: string;
  latencyMs: number;
  tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number } | null;
}) {
  const [userMsg, assistantMsg] = await Promise.all([
    AiMessageModel.create({
      conversationId: params.conversationId,
      userId: params.userId,
      role: 'user',
      content: params.userMessage
    }),
    AiMessageModel.create({
      conversationId: params.conversationId,
      userId: params.userId,
      role: 'assistant',
      content: params.assistantPayload.answer,
      structuredPayload: params.assistantPayload,
      modelName: params.modelName,
      latencyMs: params.latencyMs,
      tokenUsage: params.tokenUsage
    })
  ]);

  await AiConversationModel.updateOne(
    { _id: params.conversationId, userId: params.userId },
    { $set: { lastMessageAt: new Date() } }
  );

  return { userMsg, assistantMsg };
}

export async function listUserConversations(userId: string) {
  const list = await AiConversationModel.find({ userId })
    .sort({ lastMessageAt: -1 })
    .limit(30)
    .lean();

  return list.map((c) => ({
    id: c._id.toString(),
    title: c.title,
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt
  }));
}

export async function getConversationMessages(userId: string, conversationId: string) {
  const conv = await AiConversationModel.findOne({ _id: conversationId, userId }).lean();
  if (!conv) return null;

  const messages = await AiMessageModel.find({ userId, conversationId })
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();

  return {
    conversation: {
      id: conv._id.toString(),
      title: conv.title,
      lastMessageAt: conv.lastMessageAt
    },
    messages: messages.map((m) => ({
      id: m._id.toString(),
      role: m.role,
      content: m.content,
      structuredPayload: m.structuredPayload,
      createdAt: m.createdAt
    }))
  };
}
