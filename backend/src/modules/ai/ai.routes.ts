import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { aiRateLimiter } from '../../middleware/rateLimits';
import { validate } from '../../middleware/validate';
import {
  aiChatController,
  deleteConversationController,
  getConversationController,
  getProactiveInsightsController,
  listConversationsController
} from './ai.controller';
import { aiChatBodySchema, conversationIdParamsSchema } from './ai.validation';

export const aiRouter = Router();
aiRouter.use(requireAuth);

aiRouter.post('/chat', aiRateLimiter, validate({ body: aiChatBodySchema }), aiChatController);
aiRouter.get('/conversations', listConversationsController);
aiRouter.get(
  '/conversations/:conversationId',
  validate({ params: conversationIdParamsSchema }),
  getConversationController
);
aiRouter.delete(
  '/conversations/:conversationId',
  validate({ params: conversationIdParamsSchema }),
  deleteConversationController
);
aiRouter.get('/insights', getProactiveInsightsController);
