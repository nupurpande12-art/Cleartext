import { DEFAULT_API_CONFIG, DEFAULT_API_POLICY } from './pii/defaults';
import type { ApiConfig, ApiHealth, ApiPolicy } from './pii/types';

export interface BackendMetadataResult {
  config: ApiConfig;
  policy: ApiPolicy;
  health: ApiHealth | null;
  backendAvailable: boolean;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 2500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads non-sensitive metadata from the minimal backend (/api/health, /api/config, /api/policy).
 * Never transmits any user text, filenames, or document state.
 * Falls back transparently to built-in local defaults if the backend is unavailable.
 */
export async function loadBackendMetadata(): Promise<BackendMetadataResult> {
  try {
    const [health, config, policy] = await Promise.all([
      fetchJsonWithTimeout<ApiHealth>('/api/health'),
      fetchJsonWithTimeout<ApiConfig>('/api/config'),
      fetchJsonWithTimeout<ApiPolicy>('/api/policy'),
    ]);

    return {
      health,
      config: config?.entities?.length ? config : DEFAULT_API_CONFIG,
      policy: policy?.guarantees?.length ? policy : DEFAULT_API_POLICY,
      backendAvailable: health?.status === 'ok',
    };
  } catch {
    return {
      health: null,
      config: DEFAULT_API_CONFIG,
      policy: DEFAULT_API_POLICY,
      backendAvailable: false,
    };
  }
}
