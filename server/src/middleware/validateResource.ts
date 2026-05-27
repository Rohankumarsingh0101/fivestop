/**
 * @file validateResource.ts
 * @description Generic Zod validation middleware for Express routes.
 *
 * Usage:
 *   import { validateResource } from '../middleware/validateResource';
 *   import { registerSchema } from '../validators/auth.validator';
 *
 *   router.post('/register', validateResource(registerSchema), registerHandler);
 *
 * Design decisions:
 *  - `schema.safeParse()` is used instead of `schema.parse()` so we control
 *    the error response format rather than letting Zod throw a raw exception.
 *  - Zod's `flatten()` produces a clean `{ fieldErrors, formErrors }` object
 *    that maps directly to per-field frontend error messages.
 *  - Only `req.body` is validated here. Add `req.query` / `req.params` schemas
 *    by extending the `RequestSchema` type and the middleware logic.
 */

import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodEffects, ZodError } from 'zod';

/**
 * Accept both plain `z.object()` schemas and schemas wrapped with `.refine()`,
 * which Zod wraps in a `ZodEffects` type.
 */
type RequestSchema = AnyZodObject | ZodEffects<AnyZodObject>;

/**
 * Standardised error response shape for validation failures.
 * The `errors` object mirrors Zod's flattened field-error structure
 * so the frontend can map errors directly to form field states.
 */
interface ValidationErrorResponse {
  success: false;
  message: string;
  errors: {
    [field: string]: string[] | undefined;
    _form?: string[];
  };
}

/**
 * Factory function that returns an Express middleware validating `req.body`
 * against the provided Zod schema.
 *
 * On success : calls `next()` and attaches the parsed (transformed) data
 *              back onto `req.body` (so controllers receive cleaned data).
 * On failure : responds immediately with a 422 and structured field errors.
 *
 * @param schema - A Zod object schema (or schema with `.refine()`) to validate against.
 */
export const validateResource =
  (schema: RequestSchema) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const flattened = (result.error as ZodError).flatten();

      const errorResponse: ValidationErrorResponse = {
        success: false,
        message: 'Validation failed. Please correct the highlighted fields.',
        errors: {
          // Per-field errors (e.g., { email: ['Invalid email'] })
          ...flattened.fieldErrors,
          // Top-level / cross-field errors from `.refine()` calls
          ...(flattened.formErrors.length > 0
            ? { _form: flattened.formErrors }
            : {}),
        },
      };

      res.status(422).json(errorResponse);
      return;
    }

    // Replace req.body with the Zod-parsed (and transformed) data.
    // This ensures downstream controllers receive cleaned values
    // (e.g., email is already lowercased, name is trimmed).
    req.body = result.data;
    next();
  };
