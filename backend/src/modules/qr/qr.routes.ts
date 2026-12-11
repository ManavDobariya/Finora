import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { Errors } from '../../utils/errors';
import { parseDecimalRupeesToPaise } from '../../utils/money';

const qrParseSchema = z.object({
  payload: z.string().trim().min(3, 'QR payload is required').max(1024, 'QR payload too long')
});

export const qrRouter = Router();
qrRouter.use(requireAuth);

qrRouter.post(
  '/parse',
  validate({ body: qrParseSchema }),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = req.body.payload.trim();
      const warnings: string[] = [
        'QR scanning only extracts draft details and never initiates payment or verifies that money moved.'
      ];

      // Allowlisted payment URI format: upi://pay?...
      if (raw.toLowerCase().startsWith('upi://pay')) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(raw);
        } catch {
          throw Errors.validation('Malformed UPI QR URI');
        }

        const pa = parsedUrl.searchParams.get('pa')?.trim() || null;
        const pn = parsedUrl.searchParams.get('pn')?.trim() || null;
        const amRaw = parsedUrl.searchParams.get('am')?.trim() || null;
        const tn = parsedUrl.searchParams.get('tn')?.trim() || null;
        const cu = parsedUrl.searchParams.get('cu')?.trim().toUpperCase() || 'INR';

        let requestedAmountPaise: number | null = null;
        if (amRaw) {
          const converted = parseDecimalRupeesToPaise(amRaw);
          if (converted !== null && converted > 0) {
            requestedAmountPaise = converted;
          } else {
            warnings.push('Requested amount in QR could not be parsed cleanly; please enter manually.');
          }
        } else {
          warnings.push('No amount encoded in QR; enter the exact paid amount.');
        }

        if (!pa) {
          warnings.push('Payee payment address (pa) missing in QR payload.');
        }

        if (cu !== 'INR') {
          warnings.push(`QR currency "${cu}" differs from INR; verify converted amount.`);
        }

        sendSuccess(res, req, {
          scheme: 'upi',
          supported: true,
          draft: {
            payeeLabel: pn || pa || '',
            paymentAddress: pa,
            requestedAmountPaise,
            currency: 'INR',
            note: tn || ''
          },
          warnings
        });
        return;
      }

      // Reject disallowed / dangerous URI schemes explicitly (javascript:, http:, file:, etc.)
      throw Errors.semantic(
        'Unsupported QR scheme. Only allowlisted UPI payment URIs (upi://pay?...) are supported.'
      );
    } catch (err) {
      next(err);
    }
  }
);
