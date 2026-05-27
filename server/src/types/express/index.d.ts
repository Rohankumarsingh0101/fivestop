/**
 * @file src/types/express/index.d.ts
 * @description Global type augmentation for the Express Request interface.
 *
 * Why this file exists:
 *   Express's `Request` type doesn't know about `req.user` by default.
 *   This declaration merges our `JwtPayload` into the Express global namespace
 *   so every file in the project gets `req.user` typed correctly — no casting,
 *   no `as unknown`, no per-file workarounds.
 *
 * How TypeScript picks this up:
 *   The `"include": ["src/**\/*"]` glob in tsconfig.json ensures this file is
 *   always part of the compilation unit. The `declare global { namespace Express }`
 *   pattern is the officially supported way to augment Express types (see
 *   @types/express-serve-static-core which defines the base Request interface).
 *
 * Why `import type` instead of a plain ambient declaration:
 *   Having at least one import/export makes this file a *module* in TypeScript's
 *   eyes. Without it, the file is treated as a *script* and `declare global`
 *   behaves differently (it would need to live in a .d.ts with no imports at all).
 *   Using `import type` keeps the augmentation global while also satisfying the
 *   module requirement — and since it's `import type`, it produces zero JS output.
 */

// This import is what makes the file a TypeScript module.
// It must stay here — removing it breaks the `declare global` augmentation.
import type { JwtPayload } from '../../utils/jwt.utils';

declare global {
  // Merging into the Express namespace augments ALL Express Request objects
  // project-wide without needing to re-import anything at usage sites.
  namespace Express {
    interface Request {
      /**
       * Populated by `requireAuth` middleware after successful JWT verification.
       * `undefined` on public routes — use `requireAuth` before accessing this.
       *
       * Contains: { userId: string, email: string, role: 'user' | 'admin' }
       */
      user?: JwtPayload;
    }
  }
}

// Required: This empty export keeps the file as a TypeScript module.
// Without it, the file becomes a script and the `declare global` semantics change.
export {};
