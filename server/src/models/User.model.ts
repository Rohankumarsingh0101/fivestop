/**
 * @file User.model.ts
 * @description Mongoose schema and model for the User collection.
 *
 * Features:
 *  - email: unique, lowercase, trimmed, indexed for fast lookup
 *  - password: stored as bcrypt hash (never plain-text)
 *  - role: enum-based RBAC seed (extendable in later modules)
 *  - Pre-save hook: hashes password only when it has been modified
 *  - Instance method: `comparePassword` for safe credential verification
 *  - Automatic `createdAt` / `updatedAt` via Mongoose timestamps option
 *  - `__v` version key disabled for cleaner API responses
 */

import mongoose, { Document, Model, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

// ─── Constants ─────────────────────────────────────────────────────────────────
/** bcrypt work factor — 12 is a solid production default (≈250ms on modern hardware). */
const SALT_ROUNDS = 12;

// ─── TypeScript Interfaces ─────────────────────────────────────────────────────

/** Plain shape of a User document (mirrors DB fields). */
export interface IUser {
  email: string;
  password: string;
  role: 'user' | 'admin';
  isEmailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Instance methods added on top of the base document.
 * Separating this interface from IUser keeps types tidy.
 */
export interface IUserMethods {
  /**
   * Safely compares a plain-text candidate password against the stored hash.
   * @param candidatePassword - The raw password supplied by the user.
   * @returns `true` if the passwords match, `false` otherwise.
   */
  comparePassword(candidatePassword: string): Promise<boolean>;
}

/**
 * Full Mongoose Document type — combines document fields + instance methods.
 * Use this type in controllers / services when working with a single user doc.
 */
export type UserDocument = Document<unknown, object, IUser> &
  IUser &
  IUserMethods;

/**
 * Model type that includes static methods (none yet, but typed for future use).
 */
export type UserModel = Model<IUser, object, IUserMethods>;

// ─── Schema Definition ─────────────────────────────────────────────────────────

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    // ── Email ────────────────────────────────────────────────────────────────
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,           // Creates a unique index in MongoDB
      lowercase: true,        // Normalises to lowercase before saving
      trim: true,             // Strips leading/trailing whitespace
      match: [
        /^\S+@\S+\.\S+$/,
        'Please provide a valid email address.',
      ],
      index: true,            // Explicit index for fast auth lookups
    },

    // ── Password ─────────────────────────────────────────────────────────────
    // Stored as a bcrypt hash — NEVER the plain-text value.
    password: {
      type: String,
      required: [true, 'Password is required.'],
      minlength: [8, 'Password must be at least 8 characters.'],
      // `select: false` prevents the hash from being returned in queries
      // by default. Controllers must opt-in with `.select('+password')`.
      select: false,
    },

    // ── Role ─────────────────────────────────────────────────────────────────
    // Seed for role-based access control (RBAC). Extend enum as needed.
    role: {
      type: String,
      enum: {
        values: ['user', 'admin'],
        message: 'Role must be either "user" or "admin".',
      },
      default: 'user',
    },

    // ── Email Verification Flag ───────────────────────────────────────────────
    // Useful for email-confirmation flows in later modules.
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    // Automatically manages `createdAt` and `updatedAt` fields.
    timestamps: true,
    // Removes the internal `__v` versioning key from documents/responses.
    versionKey: false,
  }
);

// ─── Pre-Save Hook: Password Hashing ──────────────────────────────────────────
/**
 * Runs before every `.save()` call.
 * Only re-hashes the password if it has been modified (or is new),
 * preventing unnecessary bcrypt work on unrelated field updates.
 */
userSchema.pre<UserDocument>('save', async function (next) {
  // `this` refers to the document being saved.
  if (!this.isModified('password')) {
    return next();
  }

  try {
    // Generate a salt and hash the plain-text password.
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (error) {
    // Cast to Error so TypeScript is happy, then pass to Express error handler.
    return next(error as Error);
  }
});

// ─── Instance Method: comparePassword ─────────────────────────────────────────
/**
 * Compares a candidate plain-text password against the stored bcrypt hash.
 * Must be called on a document fetched with `.select('+password')`.
 */
userSchema.methods.comparePassword = async function (
  this: UserDocument,
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// ─── Model Export ──────────────────────────────────────────────────────────────
// Guard against "Cannot overwrite model once compiled" in hot-reload environments.
const User =
  (mongoose.models.User as UserModel) ||
  mongoose.model<IUser, UserModel>('User', userSchema);

export default User;
