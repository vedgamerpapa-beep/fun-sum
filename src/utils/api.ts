const PUBLIC_FALLBACK_BACKEND_URL =
  'https://ais-pre-ao5xrsxa6fltovk5qu6ipg-1014677476595.asia-southeast1.run.app';

export interface ProviderStatus {
  defaultProvider?: string;
  chatgptConfigured: boolean;
  geminiConfigured: boolean;
  openAiModel?: string;
}

let resolvedBasePromise: Promise<string> | null = null;
let cachedProviderStatusPromise: Promise<ProviderStatus | null> | null = null;
let lastResolvedProviderStatus: ProviderStatus | null = null;

function getConfiguredBase(): string {
  const envBase = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_BASE_URL;
  return envBase ? envBase.replace(/\/+$/, '') : '';
}

async function probeApiBase(base: string): Promise<ProviderStatus | null> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`${base}/api/curriculum/providers`, {
      method: 'GET',
      // Use same-origin credentials on relative /api calls so preview/auth proxies work; omit on cross-origin fallback
      credentials: base ? 'omit' : 'same-origin',
      mode: base ? 'cors' : 'same-origin',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return null;
    }
    return (await res.json()) as ProviderStatus;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function resolveApiBase(): Promise<string> {
  const configured = getConfiguredBase();
  if (configured) {
    return configured;
  }

  if (!resolvedBasePromise) {
    resolvedBasePromise = (async () => {
      // 1. Same-origin /api (localhost, ais-dev, ais-pre, reverse proxies, Express servers)
      const sameOrigin = await probeApiBase('');
      if (sameOrigin) {
        lastResolvedProviderStatus = sameOrigin;
        return '';
      }
      // 2. Cross-origin fallback only when hosted purely statically on a separate domain
      if (
        typeof window !== 'undefined' &&
        window.location.origin !== PUBLIC_FALLBACK_BACKEND_URL
      ) {
        const publicOrigin = await probeApiBase(PUBLIC_FALLBACK_BACKEND_URL);
        if (publicOrigin) {
          lastResolvedProviderStatus = publicOrigin;
          return PUBLIC_FALLBACK_BACKEND_URL;
        }
      }
      return '';
    })();
  }

  return resolvedBasePromise;
}

export async function fetchProviderStatus(): Promise<ProviderStatus | null> {
  if (lastResolvedProviderStatus) {
    return lastResolvedProviderStatus;
  }
  if (!cachedProviderStatusPromise) {
    cachedProviderStatusPromise = (async () => {
      const base = await resolveApiBase();
      if (lastResolvedProviderStatus) {
        return lastResolvedProviderStatus;
      }
      const status = await probeApiBase(base);
      if (status) {
        lastResolvedProviderStatus = status;
      }
      return status;
    })();
  }
  return cachedProviderStatusPromise;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = await resolveApiBase();
  const url = `${base}${normalizedPath}`;

  const response = await fetch(url, {
    ...init,
    credentials: base ? 'omit' : 'same-origin',
    mode: base ? 'cors' : init.mode ?? 'same-origin',
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html') && !response.ok) {
    throw new Error(
      'AI service endpoint could not be reached from this domain. Please open the published app URL or ensure the backend server is running.'
    );
  }

  return response;
}
