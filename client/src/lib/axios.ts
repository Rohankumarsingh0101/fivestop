/**
 * @file src/lib/axios.ts
 * @description Configured Axios instance with request + response interceptors.
 *
 * Axios 1.6.8 under moduleResolution: bundler exposes only the default export.
 * Named types/classes (AxiosError, AxiosResponse, etc.) cannot be imported as
 * values — only as types. This file uses duck-typing guards to avoid the issue.
 *
 * Request interceptor: injects Zustand accessToken into Authorization header.
 * Response interceptor: silently refreshes on 401 token_expired with a queue
 * pattern to prevent concurrent refresh storms.
 */

import axios from 'axios';
import { useAuthStore } from '@/store/auth.store';
import type {
  ApiErrorResponse,
  RefreshResponseData,
  ApiSuccessResponse,
} from '@/types/auth.types';

// ─── Axios error shape (duck-typed, no class import needed) ───────────────────

interface AxiosErrorLike {
  isAxiosError: true;
  response?: {
    status: number;
    data: ApiErrorResponse;
  };
  config?: AxiosConfigLike;
}

interface AxiosConfigLike {
  _retry?: boolean;
  headers?: Record<string, string>;
  url?: string;
  method?: string;
  baseURL?: string;
  data?: unknown;
  params?: unknown;
  [key: string]: unknown;
}

// ─── Type-safe Axios error guard ──────────────────────────────────────────────
// Axios stamps `.isAxiosError = true` on all error instances at runtime.
export const isAxiosError = (val: unknown): val is AxiosErrorLike =>
  typeof val === 'object' &&
  val !== null &&
  (val as Record<string, unknown>)['isAxiosError'] === true;

// ─── Instance ─────────────────────────────────────────────────────────────────

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
  timeout: 15_000,
});

// ─── Silent Refresh Queue ──────────────────────────────────────────────────────

let isRefreshing = false;

type QueueItem = {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
};

let pendingQueue: QueueItem[] = [];

const drainQueue = (error: unknown, token: string | null = null): void => {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token!);
  });
  pendingQueue = [];
};

// ─── Request Interceptor ──────────────────────────────────────────────────────

apiClient.interceptors.request.use(
  (config) => {
    const { accessToken } = useAuthStore.getState();
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error: unknown) => Promise.reject(error)
);

// ─── Response Interceptor ─────────────────────────────────────────────────────

apiClient.interceptors.response.use(
  (response) => response,

  async (error: unknown) => {
    if (!isAxiosError(error)) return Promise.reject(error);

    const status = error.response?.status;
    const code = error.response?.data?.code;
    const originalConfig = error.config;

    if (!originalConfig) return Promise.reject(error);

    const is401 = status === 401;
    const isTokenExpired = code === 'token_expired';
    const alreadyRetried = originalConfig._retry === true;

    if (!is401 || !isTokenExpired || alreadyRetried) {
      return Promise.reject(error);
    }

    // Another refresh in-flight — queue this request
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingQueue.push({
          resolve: (token: string) => {
            if (originalConfig.headers) {
              originalConfig.headers.Authorization = `Bearer ${token}`;
            }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            resolve(apiClient(originalConfig as any));
          },
          reject,
        });
      });
    }

    originalConfig._retry = true;
    isRefreshing = true;

    try {
      const { data } = await apiClient.post<ApiSuccessResponse<RefreshResponseData>>(
        '/auth/refresh'
      );
      const newToken = data.data.accessToken;
      useAuthStore.getState().setAccessToken(newToken);
      drainQueue(null, newToken);
      if (originalConfig.headers) {
        originalConfig.headers.Authorization = `Bearer ${newToken}`;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return apiClient(originalConfig as any);
    } catch (refreshError) {
      drainQueue(refreshError, null);
      useAuthStore.getState().clearAuth();
      if (typeof window !== 'undefined') window.location.href = '/login';
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
