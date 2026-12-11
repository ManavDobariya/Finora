import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../middleware/response';
import { PeriodPreset } from '../../utils/dates';
import { Errors } from '../../utils/errors';
import { getProactiveRagInsights, processAiChat } from './ai.service';
import {
  getConversationMessages,
  listUserConversations
} from './repositories/conversation.repository';
import { AiConversationModel } from '../../models/AiConversation.model';
import { AiMessageModel } from '../../models/AiMessage.model';

export async function aiChatController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await processAiChat(req.auth!.userId, req.body);
    sendSuccess(res, req, result);
  } catch (err) {
    next(err);
  }
}

export async function listConversationsController(req: Request, res: Response, next: NextFunction) {
  try {
    const conversations = await listUserConversations(req.auth!.userId);
    sendSuccess(res, req, { conversations });
  } catch (err) {
    next(err);
  }
}

export async function getConversationController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getConversationMessages(req.auth!.userId, String(req.params.conversationId));
    if (!data) throw Errors.notFound('Conversation not found');
    sendSuccess(res, req, data);
  } catch (err) {
    next(err);
  }
}

export async function deleteConversationController(req: Request, res: Response, next: NextFunction) {
  try {
    const conv = await AiConversationModel.findOneAndDelete({
      _id: req.params.conversationId,
      userId: req.auth!.userId
    });
    if (!conv) throw Errors.notFound('Conversation not found');
    await AiMessageModel.deleteMany({
      conversationId: conv._id,
      userId: req.auth!.userId
    });
    sendSuccess(res, req, { deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function getProactiveInsightsController(req: Request, res: Response, next: NextFunction) {
  try {
    const preset = (req.query.preset as PeriodPreset) || 'this_month';
    const insights = await getProactiveRagInsights(req.auth!.userId, preset);
    sendSuccess(res, req, insights);
  } catch (err) {
    next(err);
  }
}
