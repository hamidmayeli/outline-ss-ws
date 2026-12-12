const API_BASE_URL = import.meta.env.VITE_API_HOST || '/api';

// Read at load, so requests sent before the first effect runs already carry the token.
let authToken: string | null = localStorage.getItem('token');
let onUnauthorized: (() => void) | null = null;
let refreshPromise: Promise<boolean> | null = null;

// Function to set the auth token
export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setOnUnauthorized(callback: (() => void) | null) {
  onUnauthorized = callback;
}

function handleUnauthorized() {
  onUnauthorized?.();
}

function getErrorMessage(errorText: string, fallback: string): string {
  const trimmed = errorText.trim();
  if (!trimmed) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(trimmed) as string | { message?: string; error?: string; title?: string };
    if (typeof parsed === 'string') return parsed || fallback;
    return parsed.message || parsed.error || parsed.title || trimmed;
  } catch {
    return trimmed;
  }
}

async function refreshAccessToken(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/v1/auth/refreshToken`, {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        return false;
      }

      const payload = await response.json() as LoginResponse;
      if (!payload?.token) {
        return false;
      }

      authToken = payload.token;
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem('token', payload.token);
      }

      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

export interface ClientUsage {
  totalBytesTransferred: number;
  bytesUploaded: number;
  bytesDownloaded: number;
  tunnelTimeSeconds: number;
  totalConnections: number;
}

export interface HourlyDataPoint {
  timestamp: string;
  bytesTransferred: number;
  connections: number;
}

export interface HourlyUsageResponse {
  clientId: string;
  clientName: string;
  dataPoints: HourlyDataPoint[];
}

export interface Client {
  id: string;
  name: string;
  limit?: number | null;
  expiresOn?: string | null;
  isActive: boolean;
  isSingleConnection: boolean;
  usageLast30Days?: ClientUsage;
}

export interface CreateClientRequest {
  name: string;
  limit?: number | null;
  expiresOn?: string | null;
  isSingleConnection: boolean;
}

export interface UpdateClientRequest {
  name: string;
  limit?: number | null;
  expiresOn?: string | null;
  isSingleConnection: boolean;
}

class ApiError extends Error {
  public status: number;
  
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function fetchWithAuth(url: string, options: RequestInit = {}, hasRetried = false) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(url, {
    ...options,
    credentials: options.credentials ?? 'include',
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> || {}),
    },
  });

  if (response.status === 401) {
    const isRefreshEndpoint = url.endsWith('/v1/auth/refreshToken');
    const isLoginEndpoint = url.endsWith('/v1/auth/login');

    if (!hasRetried && !isRefreshEndpoint && !isLoginEndpoint) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return fetchWithAuth(url, options, true);
      }
    }

    handleUnauthorized();
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new ApiError(response.status, getErrorMessage(errorText, response.statusText || `The server returned error ${response.status}`));
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const api = {
  async login(request: LoginRequest): Promise<LoginResponse> {
    return fetchWithAuth(`${API_BASE_URL}/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  /** Revokes the refresh token and clears its cookie. */
  async logout(): Promise<void> {
    return fetchWithAuth(`${API_BASE_URL}/v1/auth/login`, { method: 'DELETE' });
  },

  async getClients(): Promise<Client[]> {
    return fetchWithAuth(`${API_BASE_URL}/v1/clients`);
  },

  async createClient(request: CreateClientRequest): Promise<Client> {
    return fetchWithAuth(`${API_BASE_URL}/v1/clients`, {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async updateClient(id: string, request: UpdateClientRequest): Promise<Client> {
    return fetchWithAuth(`${API_BASE_URL}/v1/clients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(request),
    });
  },

  async deleteClient(id: string): Promise<void> {
    return fetchWithAuth(`${API_BASE_URL}/v1/clients/${id}`, {
      method: 'DELETE',
    });
  },

  async getHourlyUsage(hours = 24): Promise<HourlyUsageResponse[]> {
    return fetchWithAuth(`${API_BASE_URL}/v1/reports/hourly?hours=${hours}`);
  },
};

export { ApiError };
