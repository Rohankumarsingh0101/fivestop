'use client';

/**
 * @file src/app/(auth)/register/page.tsx
 * @description Register page — wired to the backend API (Module 6).
 *
 * Flow on submit:
 *  1. Validate form via Zod (client-side, immediate).
 *  2. Call authService.register() → POST /api/auth/register.
 *  3. Success: store user + accessToken in Zustand → redirect to /dashboard.
 *  4. Error 409: show "email already exists" on the email field.
 *     Error 422: map field errors back onto RHF.
 *     Other errors: show generic banner.
 */

import { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { isAxiosError } from '@/lib/axios';

import { registerSchema, type RegisterFormData } from '@/validations/auth';
import { register as registerService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import type { ApiErrorResponse } from '@/types/auth.types';

// ─── Password Strength ─────────────────────────────────────────────────────────

type StrengthLevel = 0 | 1 | 2 | 3 | 4;
const getPasswordStrength = (p: string): StrengthLevel => {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p)) s++;
  if (/[0-9]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s as StrengthLevel;
};
const strengthMap: Record<StrengthLevel, { label: string; color: string; width: string }> = {
  0: { label: '', color: 'bg-white/10', width: 'w-0' },
  1: { label: 'Weak', color: 'bg-red-500', width: 'w-1/4' },
  2: { label: 'Fair', color: 'bg-orange-400', width: 'w-2/4' },
  3: { label: 'Good', color: 'bg-yellow-400', width: 'w-3/4' },
  4: { label: 'Strong', color: 'bg-emerald-400', width: 'w-full' },
};

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth, setLoading, isLoading } = useAuthStore();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
  });

  const passwordValue = watch('password', '');
  const strength = getPasswordStrength(passwordValue);
  const strengthInfo = strengthMap[strength];

  // ── Error Parser ────────────────────────────────────────────────────────────
  const handleApiError = useCallback(
    (error: unknown) => {
      if (isAxiosError(error) && error.response) {
        const { status, data } = error.response as {
          status: number;
          data: ApiErrorResponse;
        };

        if (status === 409) {
          setError('email', { type: 'server', message: data.message });
        } else if (status === 422 && data.errors) {
          (Object.entries(data.errors) as Array<[string, string[] | undefined]>).forEach(([field, messages]) => {
            if (messages && field !== '_form') {
              setError(field as keyof RegisterFormData, { type: 'server', message: messages[0] });
            }
          });
          const formErrors = data.errors['_form'];
          if (formErrors) setServerError(formErrors[0] ?? data.message);
        } else {
          setServerError(data.message ?? 'Something went wrong. Please try again.');
        }
      } else {
        setServerError('Unable to connect to the server. Please check your connection.');
      }
    },
    [setError]
  );

  // ── Submit Handler ──────────────────────────────────────────────────────────
  const onSubmit = useCallback(
    async (data: RegisterFormData) => {
      setServerError(null);
      setLoading(true);

      try {
        const { user, accessToken } = await registerService({
          name: data.name,
          email: data.email,
          password: data.password,
          confirmPassword: data.confirmPassword,
        });

        setAuth(user, accessToken);
        router.push('/dashboard');
      } catch (error) {
        handleApiError(error);
        setLoading(false);
      }
    },
    [registerService, setAuth, setLoading, router, handleApiError]
  );

  // ── Eye Toggle ──────────────────────────────────────────────────────────────
  const EyeBtn = ({ show, onToggle, label }: { show: boolean; onToggle: () => void; label: string }) => (
    <button type="button" onClick={onToggle} aria-label={show ? `Hide ${label}` : `Show ${label}`}
      className="absolute right-3 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-white/30 hover:text-white/60 transition-colors">
      {show ? (
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
      ) : (
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M3.28 2.22a.75.75 0 00-1.06 1.06l14.5 14.5a.75.75 0 101.06-1.06l-14.5-14.5zM4.68 5.74A9.954 9.954 0 001.459 10c1.274 4.057 5.064 7 9.541 7a9.97 9.97 0 005.012-1.346l-1.44-1.44A7.97 7.97 0 0110 17c-3.816 0-7.108-2.492-8.373-6 .624-1.99 1.876-3.7 3.52-4.854L4.68 5.74z" /></svg>
      )}
    </button>
  );

  const FieldError = ({ id, message }: { id: string; message?: string }) =>
    message ? (
      <p id={id} role="alert" className="flex items-center gap-1.5 text-xs text-red-400 animate-fade-up">
        <svg className="h-3 w-3 flex-shrink-0" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M6 1a5 5 0 100 10A5 5 0 006 1zm-.75 2.75a.75.75 0 011.5 0v2.5a.75.75 0 01-1.5 0v-2.5zm.75 5a.75.75 0 100-1.5.75.75 0 000 1.5z" />
        </svg>
        {message}
      </p>
    ) : null;

  const inputClass = (hasError: boolean) => `
    w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/25
    transition-all duration-200 outline-none disabled:opacity-50 disabled:cursor-not-allowed
    ${hasError
      ? 'border border-red-500/70 bg-red-500/5 focus:border-red-400 focus:ring-2 focus:ring-red-500/20'
      : 'border border-white/10 bg-white/[0.05] focus:border-indigo-500/70 focus:bg-white/[0.08] focus:ring-2 focus:ring-indigo-500/20'
    }
  `;

  return (
    <section aria-labelledby="register-heading">
      <div className="stagger flex flex-col gap-6">

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-1">
          <h1 id="register-heading" className="text-2xl font-semibold tracking-tight text-white">
            Create your account
          </h1>
          <p className="text-sm text-white/50">
            Already have one?{' '}
            <Link href="/login" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors underline-offset-4 hover:underline">
              Sign in instead
            </Link>
          </p>
        </div>

        {/* ── Server Error Banner ──────────────────────────────────────────── */}
        {serverError && (
          <div role="alert" aria-live="assertive"
            className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300 animate-fade-up"
          >
            <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" />
            </svg>
            <span>{serverError}</span>
          </div>
        )}

        {/* ── Form ────────────────────────────────────────────────────────── */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4" aria-label="Registration form">

          {/* Name */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-medium text-white/70">Full name</label>
            <input id="name" type="text" autoComplete="name" placeholder="Jane Smith"
              aria-describedby={errors.name ? 'name-error' : undefined} aria-invalid={!!errors.name}
              disabled={isLoading} className={inputClass(!!errors.name)} {...register('name')} />
            <FieldError id="name-error" message={errors.name?.message} />
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reg-email" className="text-sm font-medium text-white/70">Email address</label>
            <input id="reg-email" type="email" autoComplete="email" placeholder="jane@example.com"
              aria-describedby={errors.email ? 'reg-email-error' : undefined} aria-invalid={!!errors.email}
              disabled={isLoading} className={inputClass(!!errors.email)} {...register('email')} />
            <FieldError id="reg-email-error" message={errors.email?.message} />
          </div>

          {/* Password + strength */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reg-password" className="text-sm font-medium text-white/70">Password</label>
            <div className="relative">
              <input id="reg-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                placeholder="Min. 8 characters" disabled={isLoading}
                aria-describedby="reg-password-error reg-password-strength" aria-invalid={!!errors.password}
                className={`${inputClass(!!errors.password)} pr-12`} {...register('password')} />
              <EyeBtn show={showPassword} onToggle={() => setShowPassword(p => !p)} label="password" />
            </div>
            {passwordValue.length > 0 && (
              <div id="reg-password-strength" aria-live="polite" className="flex flex-col gap-1">
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div className={`strength-bar h-full rounded-full transition-all duration-500 ${strengthInfo.color} ${strengthInfo.width}`}
                    role="progressbar" aria-valuenow={strength} aria-valuemin={0} aria-valuemax={4} aria-label={`Password strength: ${strengthInfo.label}`} />
                </div>
                {strengthInfo.label && (
                  <span className="text-xs text-white/40">
                    Strength: <span className={`font-medium ${strength === 4 ? 'text-emerald-400' : strength === 3 ? 'text-yellow-400' : strength === 2 ? 'text-orange-400' : 'text-red-400'}`}>{strengthInfo.label}</span>
                  </span>
                )}
              </div>
            )}
            <FieldError id="reg-password-error" message={errors.password?.message} />
          </div>

          {/* Confirm Password */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirmPassword" className="text-sm font-medium text-white/70">Confirm password</label>
            <div className="relative">
              <input id="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password"
                placeholder="Repeat your password" disabled={isLoading}
                aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined} aria-invalid={!!errors.confirmPassword}
                className={`${inputClass(!!errors.confirmPassword)} pr-12`} {...register('confirmPassword')} />
              <EyeBtn show={showConfirmPassword} onToggle={() => setShowConfirmPassword(p => !p)} label="confirm password" />
            </div>
            <FieldError id="confirm-error" message={errors.confirmPassword?.message} />
          </div>

          {/* Submit */}
          <button type="submit" id="register-submit-btn" disabled={isLoading} aria-busy={isLoading}
            className="relative mt-2 w-full overflow-hidden rounded-xl py-3 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            style={{ background: 'linear-gradient(135deg, #6366f1 0%, #7c3aed 50%, #a855f7 100%)', boxShadow: '0 4px 24px -4px rgba(99,102,241,0.5)' }}
          >
            <span aria-hidden="true" className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-300" style={{ background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 50%, transparent 100%)' }} />
            <span className="relative flex items-center justify-center gap-2">
              {isLoading ? (
                <><svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Creating account…</>
              ) : ('Create account')}
            </span>
          </button>
        </form>

        {/* Terms */}
        <p className="text-center text-xs text-white/30 leading-relaxed">
          By creating an account you agree to our{' '}
          <a href="#" className="text-white/50 hover:text-white/70 underline underline-offset-4 transition-colors">Terms of Service</a>
          {' '}and{' '}
          <a href="#" className="text-white/50 hover:text-white/70 underline underline-offset-4 transition-colors">Privacy Policy</a>.
        </p>
      </div>
    </section>
  );
}
