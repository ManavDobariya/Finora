import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { CategoryModel, ICategory } from '../../models/Category.model';
import { ensureSystemSeedData } from '../../services/seed.service';
import { Errors } from '../../utils/errors';

const categoryIdParamsSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid categoryId')
});

const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(48),
  type: z.enum(['expense', 'income']),
  icon: z.string().trim().min(1).max(40).default('tag'),
  color: z.string().trim().min(4).max(20).default('#8065FF')
});

const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(48).optional(),
  icon: z.string().trim().min(1).max(40).optional(),
  color: z.string().trim().min(4).max(20).optional()
});

export function serializeCategory(c: ICategory) {
  return {
    id: c._id.toString(),
    scope: c.scope,
    name: c.name,
    type: c.type,
    icon: c.icon,
    color: c.color,
    isArchived: c.isArchived
  };
}

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth);

categoriesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await ensureSystemSeedData();
    const categories = await CategoryModel.find({
      isArchived: false,
      $or: [{ scope: 'system' }, { scope: 'user', userId: req.auth!.userId }]
    }).sort({ scope: 1, name: 1 });

    sendSuccess(res, req, { categories: categories.map(serializeCategory) });
  } catch (err) {
    next(err);
  }
});

categoriesRouter.post(
  '/',
  validate({ body: createCategorySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cat = await CategoryModel.create({
        userId: req.auth!.userId,
        scope: 'user',
        name: req.body.name,
        type: req.body.type,
        icon: req.body.icon,
        color: req.body.color
      });

      sendSuccess(res, req, { category: serializeCategory(cat) }, 201);
    } catch (err) {
      next(err);
    }
  }
);

categoriesRouter.patch(
  '/:categoryId',
  validate({ params: categoryIdParamsSchema, body: updateCategorySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cat = await CategoryModel.findOne({
        _id: req.params.categoryId,
        scope: 'user',
        userId: req.auth!.userId
      });
      if (!cat) throw Errors.notFound('Custom category not found');

      if (req.body.name !== undefined) cat.name = req.body.name;
      if (req.body.icon !== undefined) cat.icon = req.body.icon;
      if (req.body.color !== undefined) cat.color = req.body.color;
      await cat.save();

      sendSuccess(res, req, { category: serializeCategory(cat) });
    } catch (err) {
      next(err);
    }
  }
);

categoriesRouter.delete(
  '/:categoryId',
  validate({ params: categoryIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cat = await CategoryModel.findOneAndUpdate(
        {
          _id: req.params.categoryId,
          scope: 'user',
          userId: req.auth!.userId
        },
        { $set: { isArchived: true } },
        { new: true }
      );
      if (!cat) throw Errors.notFound('Custom category not found');

      sendSuccess(res, req, { archived: true });
    } catch (err) {
      next(err);
    }
  }
);
