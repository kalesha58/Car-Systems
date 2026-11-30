import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { API_BASE_URL } from '@config/env';
import { getString, remove, setString, StorageKeys } from '@storage/index';
import { NO_CONNECTION_MESSAGE, SLOW_SERVER_MESSAGE } from '@utils/apiHelpers';

/**
 * 60s made a slow or sleeping server look like a frozen app. 20s, plus one automatic retry for
 * reads, covers a cold server start without leaving users staring at a spinner for a minute.
 * Uploads and business registration set their own longer timeouts.
 */
const DEFAULT_REQUEST_TIMEOUT_MS = 20000;
const RETRY_DELAY_MS = 800;

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean; _networkRetry?: boolean };

/** Timeouts and dropped connections (no response at all) on GET requests are safe to repeat once. */
function shouldRetryNetworkError(error: AxiosError): boolean {
  const config = error.config as RetriableConfig | undefined;
  if (!config || config._networkRetry || error.response) return false;
  if ((config.method ?? 'get').toLowerCase() !== 'get') return false;
  return error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.message === 'Network Error';
}

/**
 * Replace axios' raw texts ("timeout of 20000ms exceeded", "Network Error") so every screen that
 * shows error.message gets a readable sentence. The original `code` is kept for logic.
 */
function withFriendlyMessage(error: AxiosError): AxiosError {
  if (!error.response) {
    if (error.code === 'ECONNABORTED' || /timeout of \d+ms exceeded/i.test(error.message)) {
      error.message = SLOW_SERVER_MESSAGE;
    } else if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      error.message = NO_CONNECTION_MESSAGE;
    }
  }
  return error;
}

async function retryOnce(client: typeof api, error: AxiosError) {
  const config = error.config as RetriableConfig;
  config._networkRetry = true;
  await new Promise<void>((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return client(config);
}

export const publicApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(callback: (token: string) => void) {
  refreshSubscribers.push(callback);
}

function onTokenRefreshed(token: string) {
  refreshSubscribers.forEach(callback => callback(token));
  refreshSubscribers = [];
}

export async function clearAuthTokens(): Promise<void> {
  await Promise.all([
    remove(StorageKeys.ACCESS_TOKEN),
    remove(StorageKeys.REFRESH_TOKEN),
    remove(StorageKeys.AUTH_TOKEN),
  ]);
}

export async function refreshAccessToken(): Promise<string> {
  const refreshToken = await getString(StorageKeys.REFRESH_TOKEN);
  if (!refreshToken) {
    throw new Error('No refresh token');
  }

  const response = await publicApi.post<{
    accessToken: string;
    refreshToken: string;
  }>('/refresh-token', {
    refershToken: refreshToken,
  });

  const { accessToken, refreshToken: newRefreshToken } = response.data;

  await setString(StorageKeys.ACCESS_TOKEN, accessToken);
  await setString(StorageKeys.REFRESH_TOKEN, newRefreshToken);
  await setString(StorageKeys.AUTH_TOKEN, accessToken);

  return accessToken;
}

publicApi.interceptors.response.use(
  response => response,
  (error: AxiosError) =>
    shouldRetryNetworkError(error)
      ? retryOnce(publicApi, error)
      : Promise.reject(withFriendlyMessage(error)),
);

api.interceptors.request.use(async config => {
  const accessToken = await getString(StorageKeys.ACCESS_TOKEN);

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

api.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    if (shouldRetryNetworkError(error)) {
      return retryOnce(api, error);
    }

    const originalRequest = error.config as RetriableConfig;

    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
      return Promise.reject(withFriendlyMessage(error));
    }

    const refreshToken = await getString(StorageKeys.REFRESH_TOKEN);
    if (!refreshToken) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise(resolve => {
        subscribeTokenRefresh((token: string) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          resolve(api(originalRequest));
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const newAccessToken = await refreshAccessToken();
      onTokenRefreshed(newAccessToken);
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      await clearAuthTokens();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);
