/**
 * Centralized API Client for Revox Telecom
 * Strictly interacts with the backend over HTTP REST APIs.
 * Credentials (HttpOnly cookies) are included on all requests.
 */

import type { SmsMessage } from "../types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "OPERATOR" | "USER";
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  avatar?: string | null;
  phone?: string | null;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "OPERATOR" | "USER";
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  avatar?: string | null;
  phone?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  mobileNetworkId?: string | null;
  mobileCountryId?: string | null;
  mccSnapshot?: string | null;
  mncSnapshot?: string | null;
  operatorNameSnapshot?: string | null;
  updatedAt?: string;
}

export interface ListUsersResponse {
  items: AdminUserRecord[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  details?: unknown;
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const defaultHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  // Cross-domain fallback: attach Bearer token from localStorage if present
  if (typeof window !== "undefined") {
    try {
      const storedToken = localStorage.getItem("revox_access_token");
      if (storedToken) {
        defaultHeaders["Authorization"] = `Bearer ${storedToken}`;
      }
    } catch {
      // Ignore localStorage access restrictions if in restrictive iframe
    }
  }

  const response = await fetch(url, {
    ...options,
    credentials: "include", // Required for sending & receiving secure HttpOnly cookies
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  });

  const rawText = await response.text();
  let json: any = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const errorMessage =
      json?.message ||
      json?.error ||
      `Request failed with status ${response.status}`;
    throw new ApiClientError(errorMessage, response.status, json?.details);
  }

  return json as ApiResponse<T>;
}

// Authentication APIs
export const authApi = {
  /**
   * POST /api/v1/auth/login
   * Authenticates user, issues secure HttpOnly access & refresh cookies
   */
  async login(credentials: {
    email: string;
    password: string;
    remember?: boolean;
  }): Promise<
    ApiResponse<{ user: AuthUser; accessToken?: string; refreshToken?: string }>
  > {
    const res = await apiClient<{
      user: AuthUser;
      accessToken?: string;
      refreshToken?: string;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    if (res.data?.accessToken && typeof window !== "undefined") {
      try {
        localStorage.setItem("revox_access_token", res.data.accessToken);
      } catch {
        // Ignore localStorage errors
      }
    }
    return res;
  },

  /**
   * POST /api/v1/auth/logout
   * Revokes session on backend and clears HttpOnly auth cookies
   */
  async logout(): Promise<ApiResponse<{ loggedOut: boolean }>> {
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("revox_access_token");
      } catch {
        // Ignore localStorage errors
      }
    }
    return apiClient<{ loggedOut: boolean }>("/auth/logout", {
      method: "POST",
    });
  },

  /**
   * GET /api/v1/auth/me
   * Fetches currently authenticated administrator profile using HttpOnly cookie
   */
  async getMe(): Promise<
    ApiResponse<{ user: AuthUser; lastLoginAt?: string; createdAt?: string }>
  > {
    return apiClient<{
      user: AuthUser;
      lastLoginAt?: string;
      createdAt?: string;
    }>("/auth/me", {
      method: "GET",
    });
  },

  /**
   * POST /api/v1/auth/refresh
   * Explicitly refreshes the access token using the HttpOnly refresh cookie
   */
  async refresh(): Promise<ApiResponse<{ user: AuthUser }>> {
    return apiClient<{ user: AuthUser }>("/auth/refresh", {
      method: "POST",
    });
  },

  /**
   * POST /api/v1/auth/change-password
   * Updates password, revokes previous sessions, sets new cookies
   */
  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<ApiResponse<{ user: AuthUser }>> {
    return apiClient<{ user: AuthUser }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

// Admin Users APIs
export const usersApi = {
  /**
   * GET /api/v1/users
   * Lists administrative users from the database
   */
  async list(query: {
    page?: number;
    limit?: number;
    search?: string;
  } = {}): Promise<ApiResponse<ListUsersResponse>> {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListUsersResponse>(`/users${qs}`, {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/users/:id
   */
  async getById(id: string): Promise<ApiResponse<AdminUserRecord>> {
    return apiClient<AdminUserRecord>(`/users/${id}`, {
      method: "GET",
    });
  },

  /**
   * POST /api/v1/users
   * Creates a new administrative user in the database
   */
  async create(data: {
    name: string;
    email: string;
    password?: string;
    role?: string;
  }): Promise<ApiResponse<AdminUserRecord>> {
    return apiClient<AdminUserRecord>("/users", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * PATCH /api/v1/users/:id
   * Updates an administrative user profile or role
   */
  async update(
    id: string,
    data: Partial<{
      name: string;
      email: string;
      role: string;
      password?: string;
    }>,
  ): Promise<ApiResponse<AdminUserRecord>> {
    return apiClient<AdminUserRecord>(`/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  /**
   * DELETE /api/v1/users/:id
   * Deletes an administrative user
   */
  async remove(id: string): Promise<void> {
    await apiClient(`/users/${id}`, {
      method: "DELETE",
    });
  },

  /**
   * GET /api/v1/users/sessions/all
   * Fetches all live administrator sessions from database
   */
  async listSessions(): Promise<ApiResponse<AdminSessionRecord[]>> {
    return apiClient<AdminSessionRecord[]>("/users/sessions/all", {
      method: "GET",
    });
  },

  /**
   * DELETE /api/v1/users/sessions/:id
   * Revokes/terminates an administrator session
   */
  async revokeSession(id: string): Promise<ApiResponse<{ revoked: boolean; id: string }>> {
    return apiClient<{ revoked: boolean; id: string }>(`/users/sessions/${id}`, {
      method: "DELETE",
    });
  },
};

export interface AdminSessionRecord {
  id: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
  };
  tokenPrefix: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  isExpired: boolean;
  isActive: boolean;
}

// ==========================================
// SUPPLIER TYPES & CLIENT APIS
// ==========================================

export interface SupplierRecord {
  id: string;
  code: string;
  name: string;
  companyName?: string | null;
  country: string;
  supportedDestinations?: string[];
  protocol: "HTTP" | "SMPP";
  apiBaseUrl?: string | null;
  authType: "API_KEY" | "BEARER" | "BASIC" | "SMPP_CREDENTIALS" | "QUERY_PARAM" | "CUSTOM";
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "MAINTENANCE";
  connectionStatus: "CONNECTED" | "DEGRADED" | "DISCONNECTED" | "TESTING";
  defaultCurrency: string;
  currency?: string;
  costPerSms?: number;
  tpsLimit: number;
  timeoutMs: number;
  retryCount: number;
  dlrSupported: boolean;
  balanceMonitoring: boolean;
  currentTps: number;
  latencyMs: number;
  dailyTraffic: number;
  dailyMessageLimitMin?: number | null;
  dailyMessageLimit?: number | null;
  deliverySuccessRate: number;
  defaultSenderId?: string | null;
  notes?: string | null;
  metadata?: any;
  balance: number;
  giftBalance?: number;
  username?: string | null;
  apiKey?: string | null;
  hasPassword?: boolean;
  hasApiKey?: boolean;
  endpoint?: string | null;
  dlrCallbackUrl?: string | null;
  connections?: any[];
  endpoints?: any[];
  createdAt: string;
  updatedAt: string;
}

export interface SupplierStats {
  totalSuppliers: number;
  activeSuppliers: number;
  totalBalance: number;
  totalDailyTraffic: number;
}

export interface ListSuppliersResponse {
  items: SupplierRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: SupplierStats;
}

export interface CreateSupplierPayload {
  code?: string;
  name: string;
  companyName?: string;
  country: string;
  protocol: "HTTP" | "SMPP";
  apiBaseUrl?: string;
  endpoint?: string;
  authType: "API_KEY" | "BEARER" | "BASIC" | "SMPP_CREDENTIALS" | "QUERY_PARAM" | "CUSTOM";
  username?: string;
  password?: string;
  apiKey?: string;
  defaultSenderId?: string;
  costPerSms?: number;
  currency?: string;
  balance?: number;
  tpsLimit?: number;
  dailyMessageLimitMin?: number | null;
  dailyMessageLimit?: number | null;
  timeoutMs?: number;
  retryCount?: number;
  dlrSupported?: boolean;
  dlrCallbackUrl?: string;
  balanceMonitoring?: boolean;
  status?: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "MAINTENANCE";
  notes?: string;
  metadata?: any;
}

export interface ConnectionTestResult {
  supplierId: string;
  supplierName: string;
  success: boolean;
  statusCode: number;
  latencyMs: number;
  status: "CONNECTED" | "DEGRADED" | "DISCONNECTED";
  message: string;
  details?: any;
}

export interface SupplierBalanceResult {
  supplierId: string;
  supplierName: string;
  balance: number;
  giftBalance?: number;
  currency: string;
  isLiveSynced: boolean;
  error?: string | null;
}

export const suppliersApi = {
  /**
   * GET /api/v1/suppliers
   */
  async list(options: {
    page?: number;
    limit?: number;
    search?: string;
    protocol?: string;
    status?: string;
    country?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    startDate?: string;
    endDate?: string;
    signal?: AbortSignal;
  } = {}): Promise<ApiResponse<ListSuppliersResponse>> {
    const params = new URLSearchParams();
    if (options.page) params.set("page", String(options.page));
    if (options.limit) params.set("limit", String(options.limit));
    if (options.search) params.set("search", options.search);
    if (options.protocol && options.protocol !== "ALL") params.set("protocol", options.protocol);
    if (options.status && options.status !== "ALL") params.set("status", options.status);
    if (options.country) params.set("country", options.country);
    if (options.sortBy) params.set("sortBy", options.sortBy);
    if (options.sortOrder) params.set("sortOrder", options.sortOrder);
    if (options.startDate) params.set("startDate", options.startDate);
    if (options.endDate) params.set("endDate", options.endDate);

    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListSuppliersResponse>(`/suppliers${qs}`, {
      method: "GET",
      signal: options.signal,
    });
  },

  /**
   * GET /api/v1/suppliers/:id
   */
  async getById(id: string): Promise<ApiResponse<SupplierRecord>> {
    return apiClient<SupplierRecord>(`/suppliers/${id}`, {
      method: "GET",
    });
  },

  /**
   * POST /api/v1/suppliers
   */
  async create(data: CreateSupplierPayload): Promise<ApiResponse<SupplierRecord>> {
    return apiClient<SupplierRecord>("/suppliers", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * PUT /api/v1/suppliers/:id
   */
  async update(id: string, data: Partial<CreateSupplierPayload>): Promise<ApiResponse<SupplierRecord>> {
    return apiClient<SupplierRecord>(`/suppliers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  /**
   * PATCH /api/v1/suppliers/:id/status
   */
  async toggleStatus(id: string, status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "MAINTENANCE"): Promise<ApiResponse<SupplierRecord>> {
    return apiClient<SupplierRecord>(`/suppliers/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  /**
   * DELETE /api/v1/suppliers/:id
   */
  async remove(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
    return apiClient<{ deleted: boolean }>(`/suppliers/${id}`, {
      method: "DELETE",
    });
  },

  /**
   * POST /api/v1/suppliers/:id/test-connection
   */
  async testConnection(id: string): Promise<ApiResponse<ConnectionTestResult>> {
    return apiClient<ConnectionTestResult>(`/suppliers/${id}/test-connection`, {
      method: "POST",
    });
  },

  /**
   * GET /api/v1/suppliers/:id/balance
   */
  async getBalance(id: string): Promise<ApiResponse<SupplierBalanceResult>> {
    return apiClient<SupplierBalanceResult>(`/suppliers/${id}/balance`, {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/suppliers/:id/logs
   */
  async getLogs(id: string, limit = 20): Promise<ApiResponse<{ supplierId: string; requestLogs: any[]; healthLogs: any[] }>> {
    return apiClient(`/suppliers/${id}/logs?limit=${limit}`, {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/suppliers/all-rates
   */
  async listAllRates(): Promise<ApiResponse<SupplierRateRecord[]>> {
    return apiClient<SupplierRateRecord[]>("/suppliers/all-rates", {
      method: "GET",
    });
  },
};


// ==========================================
// CUSTOMER TYPES & CLIENT APIS
// ==========================================

export interface CustomerRecord {
  id: string;
  customerCode: string;
  companyName?: string | null;
  displayName: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  country: string;
  billingCurrency: string;
  connectionType: "HTTP" | "SMPP" | "BOTH";
  accountStatus: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  creditLimit: number;
  maximumTPS: number;
  notes?: string | null;
  metadata?: any;
  walletBalance: number;
  reservedBalance: number;
  availableBalance: number;
  apiConfiguration?: any;
  apiCredentials?: CustomerCredentialRecord[];
  contacts?: any[];
  allowedIps?: any[];
  rates?: any[];
  webhooks?: any[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerCredentialRecord {
  id: string;
  name: string;
  apiKeyId: string;
  secretPrefix: string;
  status: "ACTIVE" | "REVOKED" | "EXPIRED";
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface ListCustomersResponse {
  items: CustomerRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    totalCustomers: number;
    activeCustomers: number;
    httpCustomers?: number;
    smppCustomers?: number;
    activeCredentialsCount?: number;
    totalBalance: number;
    totalTpsCapacity: number;
  };
}

export interface CreateCustomerPayload {
  displayName: string;
  companyName?: string;
  customerCode?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  country?: string;
  billingCurrency?: string;
  connectionType?: "HTTP" | "SMPP" | "BOTH";
  accountStatus?: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  creditLimit?: number;
  maximumTPS?: number;
  initialBalance?: number;
  notes?: string;
}

export interface CreateApiCredentialResult {
  credential: CustomerCredentialRecord;
  apiSecret: string;
  apiKeyId?: string;
}

export const customersApi = {
  /**
   * GET /api/v1/customers
   */
  async list(options: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    connectionType?: string;
    country?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    startDate?: string;
    endDate?: string;
    signal?: AbortSignal;
  } = {}): Promise<ApiResponse<ListCustomersResponse>> {
    const params = new URLSearchParams();
    if (options.page) params.set("page", String(options.page));
    if (options.limit) params.set("limit", String(options.limit));
    if (options.search) params.set("search", options.search);
    if (options.status && options.status !== "ALL") params.set("status", options.status);
    if (options.connectionType && options.connectionType !== "ALL")
      params.set("connectionType", options.connectionType);
    if (options.country) params.set("country", options.country);
    if (options.sortBy) params.set("sortBy", options.sortBy);
    if (options.sortOrder) params.set("sortOrder", options.sortOrder);
    if (options.startDate) params.set("startDate", options.startDate);
    if (options.endDate) params.set("endDate", options.endDate);

    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListCustomersResponse>(`/customers${qs}`, {
      method: "GET",
      signal: options.signal,
    });
  },

  /**
   * GET /api/v1/customers/:id
   */
  async getById(id: string): Promise<ApiResponse<CustomerRecord>> {
    return apiClient<CustomerRecord>(`/customers/${id}`, {
      method: "GET",
    });
  },

  /**
   * POST /api/v1/customers
   */
  async create(data: CreateCustomerPayload): Promise<ApiResponse<CustomerRecord>> {
    return apiClient<CustomerRecord>("/customers", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * PUT /api/v1/customers/:id
   */
  async update(id: string, data: Partial<CreateCustomerPayload>): Promise<ApiResponse<CustomerRecord>> {
    return apiClient<CustomerRecord>(`/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  /**
   * PATCH /api/v1/customers/:id/status
   */
  async toggleStatus(
    id: string,
    status: "ACTIVE" | "INACTIVE" | "SUSPENDED"
  ): Promise<ApiResponse<CustomerRecord>> {
    return apiClient<CustomerRecord>(`/customers/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  /**
   * POST /api/v1/customers/:id/api-credentials
   */
  async createApiCredential(
    id: string,
    data: { name?: string; environment?: "live" | "test"; expiresInDays?: number } = {}
  ): Promise<ApiResponse<CreateApiCredentialResult>> {
    return apiClient<CreateApiCredentialResult>(`/customers/${id}/api-credentials`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * GET /api/v1/customers/:id/api-credentials
   */
  async listApiCredentials(id: string): Promise<ApiResponse<CustomerCredentialRecord[]>> {
    return apiClient<CustomerCredentialRecord[]>(`/customers/${id}/api-credentials`, {
      method: "GET",
    });
  },

  /**
   * POST /api/v1/customers/:id/api-credentials/:credentialId/revoke
   */
  async revokeApiCredential(
    id: string,
    credentialId: string
  ): Promise<ApiResponse<{ revoked: boolean; apiKeyId: string }>> {
    return apiClient(`/customers/${id}/api-credentials/${credentialId}/revoke`, {
      method: "POST",
    });
  },

  /**
   * POST /api/v1/customers/:id/api-credentials/:credentialId/rotate
   */
  async rotateApiCredential(
    id: string,
    credentialId: string
  ): Promise<ApiResponse<CreateApiCredentialResult>> {
    return apiClient<CreateApiCredentialResult>(
      `/customers/${id}/api-credentials/${credentialId}/rotate`,
      {
        method: "POST",
      }
    );
  },

  /**
   * GET /api/v1/customers/:id/wallet
   */
  async getWallet(id: string): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/wallet`, {
      method: "GET",
    });
  },

  /**
   * POST /api/v1/customers/:id/wallet/adjust
   */
  async adjustWallet(
    id: string,
    data: { type: "DEPOSIT" | "REFUND" | "CREDIT_ADJUSTMENT"; amount: number; description: string }
  ): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/wallet/adjust`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * GET /api/v1/customers/:id/traffic
   */
  async getTraffic(id: string): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/traffic`, {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/customers/:id/logs
   */
  async getLogs(id: string): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/logs`, {
      method: "GET",
    });
  },

  /**
   * PUT /api/v1/customers/:id/api-configuration
   */
  async updateApiConfig(id: string, data: any): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/api-configuration`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  /**
   * POST /api/v1/customers/:id/allowed-ips
   */
  async addAllowedIp(
    id: string,
    data: { ipAddress: string; description?: string }
  ): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/allowed-ips`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * DELETE /api/v1/customers/:id/allowed-ips/:ipId
   */
  async removeAllowedIp(id: string, ipId: string): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/allowed-ips/${ipId}`, {
      method: "DELETE",
    });
  },

  /**
   * POST /api/v1/customers/:id/rates
   */
  async setRate(
    id: string,
    data: { country: string; prefix: string; rate: number; currency?: string }
  ): Promise<ApiResponse<any>> {
    return apiClient(`/customers/${id}/rates`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * GET /api/v1/customers/all-credentials
   * Fetches all customer HTTP API credentials across the platform
   */
  async listAllCredentials(): Promise<ApiResponse<ListAllCredentialsResponse>> {
    return apiClient<ListAllCredentialsResponse>("/customers/all-credentials", {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/customers/gateway-sessions
   * Lists live downstream gateway ingress sessions & active client binds
   */
  async listGatewaySessions(): Promise<ApiResponse<GatewaySessionRecord[]>> {
    return apiClient<GatewaySessionRecord[]>("/customers/gateway-sessions", {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/customers/all-rates
   * Lists all configured customer selling rates
   */
  async listAllRates(): Promise<ApiResponse<CustomerRateRecord[]>> {
    return apiClient<CustomerRateRecord[]>("/customers/all-rates", {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/customers/all-wallets
   * Lists all customer wallets with live balances and credit limits
   */
  async listAllWallets(query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    currency?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    signal?: AbortSignal;
  } = {}): Promise<ApiResponse<ListAllWalletsResponse>> {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    if (query.status && query.status !== "ALL") params.set("status", query.status);
    if (query.currency && query.currency !== "ALL") params.set("currency", query.currency);
    if (query.sortBy) params.set("sortBy", query.sortBy);
    if (query.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListAllWalletsResponse>(`/customers/all-wallets${qs}`, {
      method: "GET",
      signal: query.signal,
    });
  },

  /**
   * GET /api/v1/customers/all-transactions
   */
  async listAllTransactions(query: {
    page?: number;
    limit?: number;
    type?: string;
    search?: string;
    customerId?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    startDate?: string;
    endDate?: string;
    signal?: AbortSignal;
  } = {}): Promise<ApiResponse<ListAllTransactionsResponse>> {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    if (query.type) params.set("type", query.type);
    if (query.search) params.set("search", query.search);
    if (query.customerId) params.set("customerId", query.customerId);
    if (query.sortBy) params.set("sortBy", query.sortBy);
    if (query.sortOrder) params.set("sortOrder", query.sortOrder);
    if (query.startDate) params.set("startDate", query.startDate);
    if (query.endDate) params.set("endDate", query.endDate);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListAllTransactionsResponse>(`/customers/all-transactions${qs}`, {
      method: "GET",
      signal: query.signal,
    });
  },

  /**
   * GET /api/v1/customers/revenue-analytics
   */
  async getRevenueAnalytics(): Promise<ApiResponse<RevenueAnalyticsResponse>> {
    return apiClient<RevenueAnalyticsResponse>("/customers/revenue-analytics", {
      method: "GET",
    });
  },

  /**
   * GET /api/v1/customers/all-messages
   */
  async listAllMessages(
    query: {
      page?: number;
      limit?: number;
      status?: string;
      category?: "failed" | "pending" | "delivered";
      search?: string;
      customerId?: string;
      supplierId?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
      startDate?: string;
      endDate?: string;
      signal?: AbortSignal;
    } = {}
  ): Promise<ApiResponse<ListGatewayMessagesResponse>> {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    if (query.status) params.set("status", query.status);
    if (query.category) params.set("category", query.category);
    if (query.search) params.set("search", query.search);
    if (query.customerId) params.set("customerId", query.customerId);
    if (query.supplierId) params.set("supplierId", query.supplierId);
    if (query.sortBy) params.set("sortBy", query.sortBy);
    if (query.sortOrder) params.set("sortOrder", query.sortOrder);
    if (query.startDate) params.set("startDate", query.startDate);
    if (query.endDate) params.set("endDate", query.endDate);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListGatewayMessagesResponse>(`/customers/all-messages${qs}`, {
      method: "GET",
      signal: query.signal,
    });
  },

  /**
   * GET /api/v1/customers/dlr-callbacks
   */
  async listDlrCallbacks(): Promise<ApiResponse<ListDlrCallbacksResponse>> {
    return apiClient<ListDlrCallbacksResponse>("/customers/dlr-callbacks", {
      method: "GET",
    });
  },
};

export interface GatewayMessageRecord {
  id: string;
  internalMessageId: string;
  messageId: string;
  supplierMessageId: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  destination: string;
  destinationNumber: string;
  senderId: string;
  content: string;
  messageContent?: string;
  smsCount: number;
  segments: number;
  encoding: string;
  protocol: "HTTP" | "SMPP";
  connectionType?: "HTTP" | "SMPP";
  country?: string;
  operator?: string;
  sourceIp?: string;
  customerMessageRef?: string;
  status: "ACCEPTED" | "SUBMITTED" | "DELIVERED" | "FAILED" | "UNDELIVERED" | "REJECTED";
  deliveryStatus: "DELIVRD" | "UNDELIV" | "PENDING" | "EXPIRED" | "UNKNOWN";
  submissionStatus: string;
  rate: number;
  cost: number;
  sellingPrice: number;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  routeId: string;
  routeName: string;
  supplierStatus: string;
  supplierResponseCode: string;
  supplierResponseLatencyMs: number;
  normalizedStatus: "DELIVRD" | "UNDELIV" | "PENDING" | "EXPIRED" | "UNKNOWN";
  dlrStatus: string;
  dlrReceivedTime: string;
  customerNotificationType: "HTTP Callback" | "SMPP deliver_sm";
  customerNotificationStatus: "Acknowledged" | "Queued" | "Failed" | "Pending";
  customerCallbackStatus: "Sent" | "Pending" | "Failed" | "N/A";
  submissionTime: string;
  deliveryTime?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListGatewayMessagesResponse {
  items: GatewayMessageRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    totalSubmitted: number;
    delivered: number;
    failed: number;
    pending: number;
    expired: number;
    unknown: number;
  };
}

export interface CustomerDlrCallbackRecord {
  customerId: string;
  customerCode: string;
  displayName: string;
  companyName?: string | null;
  connectionType: "HTTP" | "SMPP" | "BOTH";
  accountStatus: string;
  webhookUrl?: string | null;
  webhookSecretConfigured: boolean;
  webhookSigningAlgorithm: string;
  webhooks: any[];
  smppBindsCount: number;
  smppStatus: string;
  httpWebhookStatus: string;
  updatedAt: string;
}

export interface ListDlrCallbacksResponse {
  items: CustomerDlrCallbackRecord[];
  stats: {
    totalCustomers: number;
    httpWebhooksConfigured: number;
    activeSmppAccounts: number;
  };
}

export interface WalletTransactionRecord {
  id: string;
  walletId: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  type: "DEPOSIT" | "SMS_DEDUCTION" | "REFUND" | "CREDIT_ADJUSTMENT";
  amount: number;
  currency: string;
  balanceBefore: number;
  balanceAfter: number;
  referenceId?: string | null;
  description: string;
  createdAt: string;
}

export interface ListAllTransactionsResponse {
  items: WalletTransactionRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    totalDeposits: number;
    totalRefunds: number;
    totalCharges: number;
    totalCount: number;
  };
}

export interface RevenueAnalyticsResponse {
  summary: {
    totalRevenue: number;
    totalCost: number;
    grossProfit: number;
    grossMarginPct: number;
    totalPrepaidBalance: number;
    totalMessages: number;
  };
  monthly: Array<{
    month: string;
    yearMonth: string;
    revenue: number;
    cost: number;
    profit: number;
    messages: number;
  }>;
}

export interface CustomerRateRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  country: string;
  prefix: string;
  rate: number;
  currency: string;
  effectiveFrom: string;
  updatedAt: string;
}

export interface SupplierRateRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  country: string;
  operator: string;
  prefix: string;
  costPerSms: number;
  currency: string;
  trafficType: string;
  effectiveFrom: string;
  updatedAt: string;
}

export interface CustomerWalletRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  companyName?: string | null;
  accountStatus: string;
  balance: number;
  creditLimit: number;
  reserved: number;
  availableBalance: number;
  currency: string;
  transactions: Array<{
    id: string;
    type: string;
    amount: number;
    balanceAfter: number;
    description: string;
    createdAt: string;
  }>;
  updatedAt: string;
}

export interface ListAllWalletsResponse {
  items: CustomerWalletRecord[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalRecords?: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
  };
  stats: {
    totalBalance: number;
    totalCreditLimit: number;
    totalWallets: number;
  };
}

export interface GlobalHttpCredentialRecord {
  id: string;
  name: string;
  apiKeyId: string;
  secretPrefix: string;
  status: "ACTIVE" | "REVOKED" | "EXPIRED";
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  customerId: string;
  customer: {
    id: string;
    customerCode: string;
    displayName: string;
    companyName?: string | null;
    accountStatus: string;
    maximumTPS: number;
    allowedIps: Array<{ id: string; ipAddress: string; description?: string }>;
    webhookUrl?: string | null;
    dailyTrafficLimit: number;
    messageCount: number;
    requestCount: number;
  };
}

export interface ListAllCredentialsResponse {
  items: GlobalHttpCredentialRecord[];
  stats: {
    totalCredentials: number;
    activeCredentials: number;
    revokedCredentials: number;
    totalTps: number;
  };
}

export interface GatewaySessionRecord {
  id: string;
  sessionId: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  systemId: string;
  remoteIp: string;
  bindType: string;
  connectionType: string;
  connectedAt: string;
  lastActivity: string;
  messagesSubmitted: number;
  requestsReceived: number;
  currentTps: number;
  status: "Bound" | "Idle" | "Disconnected";
}

// ==========================================
// CUSTOMER SMPP TYPES & CLIENT APIS
// ==========================================

export interface CustomerSmppAccountRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  companyName?: string | null;
  accountName: string;
  accountCode: string;
  systemId: string;
  passwordPrefix: string;
  host: string;
  port: number;
  bindType: string;
  bindTransmitterEnabled: boolean;
  bindReceiverEnabled: boolean;
  bindTransceiverEnabled: boolean;
  smppVersion: string;
  systemType: string;
  addressTon: number;
  addressNpi: number;
  addressRange?: string | null;
  maxSessions: number;
  activeSessions: number;
  tpsLimit: number;
  dailyMessageLimit?: number | null;
  accountStatus: "PENDING" | "ACTIVE" | "INACTIVE" | "SUSPENDED";
  ipWhitelistEnabled: boolean;
  allowedIps: string[];
  allowedSenderIds: string[];
  allowedDestinations: string[];
  moEnabled: boolean;
  mtEnabled: boolean;
  dlrEnabled: boolean;
  lastConnected: string;
  expiresAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListSmppAccountsResponse {
  items: CustomerSmppAccountRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    totalAccounts: number;
    activeAccounts: number;
    suspendedAccounts: number;
    pendingAccounts: number;
    inactiveAccounts: number;
    totalTpsAllocated: number;
    maxSessionsAllocated: number;
    serverListenerStatus: string;
  };
}

export interface CreateSmppAccountPayload {
  customerId: string;
  accountName: string;
  systemId?: string;
  password?: string;
  bindType?: "Transceiver" | "Transmitter" | "Receiver" | "All";
  bindTransmitterEnabled?: boolean;
  bindReceiverEnabled?: boolean;
  bindTransceiverEnabled?: boolean;
  smppVersion?: string;
  systemType?: string;
  addressTon?: number;
  addressNpi?: number;
  addressRange?: string;
  maxSessions?: number;
  tpsLimit?: number;
  dailyMessageLimit?: number;
  accountStatus?: "PENDING" | "ACTIVE" | "INACTIVE" | "SUSPENDED";
  ipWhitelistEnabled?: boolean;
  allowedIps?: string[] | string;
  allowedSenderIds?: string[] | string;
  allowedDestinations?: string[] | string;
  moEnabled?: boolean;
  mtEnabled?: boolean;
  dlrEnabled?: boolean;
  notes?: string;
  expiresAt?: string;
}

export interface CreateSmppAccountResult {
  account: CustomerSmppAccountRecord;
  generatedPassword: string;
}

export interface RotateSmppPasswordResult {
  success: boolean;
  id: string;
  systemId: string;
  customerName: string;
  generatedPassword: string;
}

export interface SmppServerStatus {
  running: boolean;
  port: number;
  protocol: string;
  host: string;
  status: string;
  message: string;
  activeConnectionsCount: number;
}

export const smppAccountsApi = {
  async list(
    query: {
      page?: number;
      limit?: number;
      search?: string;
      status?: string;
      customerId?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
      startDate?: string;
      endDate?: string;
      signal?: AbortSignal;
    } = {}
  ): Promise<ApiResponse<ListSmppAccountsResponse>> {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    if (query.status && query.status !== "ALL") params.set("status", query.status);
    if (query.customerId) params.set("customerId", query.customerId);
    if (query.sortBy) params.set("sortBy", query.sortBy);
    if (query.sortOrder) params.set("sortOrder", query.sortOrder);
    if (query.startDate) params.set("startDate", query.startDate);
    if (query.endDate) params.set("endDate", query.endDate);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<ListSmppAccountsResponse>(`/smpp-accounts${qs}`, {
      method: "GET",
      signal: query.signal,
    });
  },

  async getById(id: string): Promise<ApiResponse<any>> {
    return apiClient(`/smpp-accounts/${id}`, {
      method: "GET",
    });
  },

  async create(data: CreateSmppAccountPayload): Promise<ApiResponse<CreateSmppAccountResult>> {
    return apiClient<CreateSmppAccountResult>("/smpp-accounts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async update(id: string, data: Partial<CreateSmppAccountPayload>): Promise<ApiResponse<any>> {
    return apiClient(`/smpp-accounts/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async toggleStatus(
    id: string,
    status: "PENDING" | "ACTIVE" | "INACTIVE" | "SUSPENDED"
  ): Promise<ApiResponse<any>> {
    return apiClient(`/smpp-accounts/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async rotatePassword(id: string): Promise<ApiResponse<RotateSmppPasswordResult>> {
    return apiClient<RotateSmppPasswordResult>(`/smpp-accounts/${id}/rotate-password`, {
      method: "POST",
    });
  },

  async remove(id: string): Promise<ApiResponse<{ success: boolean; id: string }>> {
    return apiClient(`/smpp-accounts/${id}`, {
      method: "DELETE",
    });
  },

  async getServerStatus(): Promise<ApiResponse<SmppServerStatus>> {
    return apiClient<SmppServerStatus>("/smpp-accounts/server-status", {
      method: "GET",
    });
  },

  async addAllowedIp(
    id: string,
    data: { ipAddress: string; description?: string }
  ): Promise<ApiResponse<any>> {
    return apiClient(`/smpp-accounts/${id}/allowed-ips`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async removeAllowedIp(id: string, ipId: string): Promise<ApiResponse<any>> {
    return apiClient(`/smpp-accounts/${id}/allowed-ips/${ipId}`, {
      method: "DELETE",
    });
  },
};

// -------------------------------------------------------------
// Customer IP Whitelisting & Ingress Security APIs
// -------------------------------------------------------------

export interface CustomerIpWhitelistRecord {
  id: string;
  customerId: string;
  ipAddress: string;
  ipVersion: "IPV4" | "IPV6";
  targetProtocol: "HTTP_API" | "SMPP" | "BOTH";
  description: string | null;
  status: "ACTIVE" | "DISABLED" | "EXPIRED";
  expiresAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: string;
    displayName: string;
    customerCode: string;
    companyName: string | null;
    accountStatus: string;
  };
}

export interface CustomerIpPolicyRecord {
  id: string;
  customerId: string;
  smppWhitelistEnabled: boolean;
  httpApiWhitelistEnabled: boolean;
  defaultAction: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerIpSecurityOverview {
  customer: {
    id: string;
    displayName: string;
    customerCode: string;
    companyName: string | null;
    accountStatus: string;
  };
  policy: CustomerIpPolicyRecord;
  stats: {
    activeRulesCount: number;
    expiredRulesCount: number;
    disabledRulesCount: number;
    totalBlockedAttempts: number;
    lastSuccessfulAccess: { createdAt: string; sourceIp: string; targetProtocol: string } | null;
    lastBlockedAccess: { createdAt: string; sourceIp: string; targetProtocol: string; reason: string } | null;
  };
  rules?: CustomerIpWhitelistRecord[];
}

export interface SecuritySummary {
  totalActiveRules: number;
  totalDisabledRules: number;
  totalExpiredRules: number;
  protectedCustomersCount: number;
  blockedAttempts24h: number;
  blockedAttemptsTotal: number;
  allowedAttempts24h: number;
  allowedAttemptsTotal: number;
  protocolCounts: {
    HTTP_API: number;
    SMPP: number;
    BOTH: number;
  };
  firewallStatus: {
    active: boolean;
    layer1ApplicationActive: boolean;
    layer2NetworkActive: boolean;
    mode: string;
    label: string;
    reason: string;
  };
}

export interface CustomerIpAccessLogRecord {
  id: string;
  customerId: string | null;
  whitelistEntryId: string | null;
  sourceIp: string;
  targetProtocol: "HTTP_API" | "SMPP";
  requestPath: string | null;
  requestedSystemId: string | null;
  accessDecision: "ALLOWED" | "BLOCKED";
  reason: string;
  createdAt: string;
  customer?: {
    id: string;
    displayName: string;
    customerCode: string;
  } | null;
  whitelistEntry?: {
    id: string;
    ipAddress: string;
    description: string | null;
  } | null;
}

export interface ListIpWhitelistParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  protocol?: string;
  customerId?: string;
}

export interface CreateIpWhitelistPayload {
  customerId: string;
  ipAddress: string;
  targetProtocol: "HTTP_API" | "SMPP" | "BOTH";
  description?: string;
  status?: "ACTIVE" | "DISABLED";
  expiresAt?: string | null;
}

export interface UpdateIpWhitelistPayload {
  targetProtocol?: "HTTP_API" | "SMPP" | "BOTH";
  description?: string | null;
  status?: "ACTIVE" | "DISABLED" | "EXPIRED";
  expiresAt?: string | null;
}

export interface UpdateCustomerPolicyPayload {
  smppWhitelistEnabled: boolean;
  httpApiWhitelistEnabled: boolean;
  defaultAction?: "DENY" | "ALLOW";
}

export const ipWhitelistApi = {
  async list(params: ListIpWhitelistParams = {}): Promise<ApiResponse<CustomerIpWhitelistRecord[]>> {
    const q = new URLSearchParams();
    if (params.page) q.set("page", String(params.page));
    if (params.limit) q.set("limit", String(params.limit));
    if (params.search) q.set("search", params.search);
    if (params.status && params.status !== "ALL") q.set("status", params.status);
    if (params.protocol && params.protocol !== "ALL") q.set("protocol", params.protocol);
    if (params.customerId) q.set("customerId", params.customerId);

    return apiClient<CustomerIpWhitelistRecord[]>(`/ip-whitelist?${q.toString()}`, {
      method: "GET",
    });
  },

  async getSecuritySummary(): Promise<ApiResponse<SecuritySummary>> {
    return apiClient<SecuritySummary>("/ip-whitelist/security-summary", {
      method: "GET",
    });
  },

  async getAccessLogs(params: {
    page?: number;
    limit?: number;
    customerId?: string;
    decision?: string;
    protocol?: string;
    search?: string;
  } = {}): Promise<ApiResponse<CustomerIpAccessLogRecord[]>> {
    const q = new URLSearchParams();
    if (params.page) q.set("page", String(params.page));
    if (params.limit) q.set("limit", String(params.limit));
    if (params.customerId) q.set("customerId", params.customerId);
    if (params.decision && params.decision !== "ALL") q.set("decision", params.decision);
    if (params.protocol && params.protocol !== "ALL") q.set("protocol", params.protocol);
    if (params.search) q.set("search", params.search);

    return apiClient<CustomerIpAccessLogRecord[]>(`/ip-whitelist/access-logs?${q.toString()}`, {
      method: "GET",
    });
  },

  async getCustomerOverview(customerId: string): Promise<ApiResponse<CustomerIpSecurityOverview>> {
    return apiClient<CustomerIpSecurityOverview>(`/ip-whitelist/customers/${customerId}`, {
      method: "GET",
    });
  },

  async getCustomerPolicy(customerId: string): Promise<ApiResponse<CustomerIpSecurityOverview>> {
    return apiClient<CustomerIpSecurityOverview>(`/ip-whitelist/customers/${customerId}/policy`, {
      method: "GET",
    });
  },

  async updateCustomerPolicy(
    customerId: string,
    payload: UpdateCustomerPolicyPayload
  ): Promise<ApiResponse<CustomerIpPolicyRecord>> {
    return apiClient<CustomerIpPolicyRecord>(`/ip-whitelist/customers/${customerId}/policy`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async create(payload: CreateIpWhitelistPayload): Promise<ApiResponse<CustomerIpWhitelistRecord>> {
    return apiClient<CustomerIpWhitelistRecord>("/ip-whitelist", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(id: string, payload: UpdateIpWhitelistPayload): Promise<ApiResponse<CustomerIpWhitelistRecord>> {
    return apiClient<CustomerIpWhitelistRecord>(`/ip-whitelist/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async toggleStatus(id: string, status: "ACTIVE" | "DISABLED"): Promise<ApiResponse<CustomerIpWhitelistRecord>> {
    return apiClient<CustomerIpWhitelistRecord>(`/ip-whitelist/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async remove(id: string): Promise<ApiResponse<{ message: string; id: string }>> {
    return apiClient(`/ip-whitelist/${id}`, {
      method: "DELETE",
    });
  },
};

// -------------------------------------------------------------
// Wholesale Invoices & Billing Settlement APIs
// -------------------------------------------------------------

export interface CustomerInvoiceItemRecord {
  id: string;
  invoiceId: string;
  destination: string;
  countryCode: string;
  prefix: string | null;
  volume: number;
  segments: number;
  unitRate: number;
  totalAmount: number;
  createdAt: string;
}

export interface CustomerInvoicePaymentRecord {
  id: string;
  invoiceId: string;
  amount: number;
  paymentMethod: string;
  transactionReference: string | null;
  paymentDate: string;
  recordedBy: string | null;
  notes: string | null;
  createdAt: string;
}

export interface CustomerInvoiceRecord {
  id: string;
  invoiceNumber: string;
  customerId: string;
  invoiceType: "TRAFFIC_SETTLEMENT" | "PREPAID_TOPUP" | "POSTPAID_STATEMENT" | "ADJUSTMENT";
  status: "DRAFT" | "ISSUED" | "PAID" | "PARTIALLY_PAID" | "OVERDUE" | "VOID";
  period: string;
  periodStart: string;
  periodEnd: string;
  issueDate: string;
  dueDate: string;
  paidAt: string | null;
  currency: string;
  totalMessages: number;
  billableMessages: number;
  totalSegments: number;
  averageRate: number;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentTerms: string;
  bankDetails: any;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: string;
    displayName: string;
    customerCode: string;
    companyName: string | null;
    email: string | null;
    phone: string | null;
    country: string;
    billingCurrency: string;
    accountStatus: string;
  };
  items?: CustomerInvoiceItemRecord[];
  payments?: CustomerInvoicePaymentRecord[];
  _count?: {
    items: number;
    payments: number;
  };
}

export interface InvoiceSummary {
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  overdueCount: number;
  totalCount: number;
  statusCounts: {
    DRAFT: number;
    ISSUED: number;
    PAID: number;
    PARTIALLY_PAID: number;
    OVERDUE: number;
    VOID: number;
  };
}

export interface ListInvoicesResponse {
  items: CustomerInvoiceRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export interface CreateManualInvoicePayload {
  customerId: string;
  invoiceNumber?: string;
  invoiceType?: "TRAFFIC_SETTLEMENT" | "PREPAID_TOPUP" | "POSTPAID_STATEMENT" | "ADJUSTMENT";
  period: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  paymentTerms?: string;
  currency?: string;
  taxRate?: number;
  discountAmount?: number;
  notes?: string | null;
  items: Array<{
    destination: string;
    countryCode: string;
    prefix?: string | null;
    volume: number;
    segments?: number;
    unitRate: number;
  }>;
}

export interface GenerateTrafficInvoicePayload {
  customerId: string;
  period?: string;
  periodStart: string;
  periodEnd: string;
  dueDate?: string;
  paymentTerms?: string;
  notes?: string | null;
}

export interface RecordInvoicePaymentPayload {
  amount: number;
  paymentMethod?: string;
  transactionReference?: string | null;
  paymentDate?: string;
  notes?: string | null;
}

export const invoicesApi = {
  async getSummary(): Promise<ApiResponse<InvoiceSummary>> {
    return apiClient<InvoiceSummary>("/invoices/summary", {
      method: "GET",
    });
  },

  async list(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    customerId?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    signal?: AbortSignal;
  } = {}): Promise<ApiResponse<ListInvoicesResponse>> {
    const q = new URLSearchParams();
    if (params.page) q.set("page", String(params.page));
    if (params.limit) q.set("limit", String(params.limit));
    if (params.search) q.set("search", params.search);
    if (params.status && params.status !== "ALL") q.set("status", params.status);
    if (params.customerId) q.set("customerId", params.customerId);
    if (params.startDate) q.set("startDate", params.startDate);
    if (params.endDate) q.set("endDate", params.endDate);
    if (params.sortBy) q.set("sortBy", params.sortBy);
    if (params.sortOrder) q.set("sortOrder", params.sortOrder);

    return apiClient<ListInvoicesResponse>(`/invoices?${q.toString()}`, {
      method: "GET",
      signal: params.signal,
    });
  },

  async getById(id: string): Promise<ApiResponse<CustomerInvoiceRecord>> {
    return apiClient<CustomerInvoiceRecord>(`/invoices/${id}`, {
      method: "GET",
    });
  },

  async createManual(payload: CreateManualInvoicePayload): Promise<ApiResponse<CustomerInvoiceRecord>> {
    return apiClient<CustomerInvoiceRecord>("/invoices", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async generateFromTraffic(payload: GenerateTrafficInvoicePayload): Promise<ApiResponse<CustomerInvoiceRecord>> {
    return apiClient<CustomerInvoiceRecord>("/invoices/generate-from-traffic", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async recordPayment(id: string, payload: RecordInvoicePaymentPayload): Promise<ApiResponse<any>> {
    return apiClient(`/invoices/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateStatus(id: string, status: string): Promise<ApiResponse<CustomerInvoiceRecord>> {
    return apiClient<CustomerInvoiceRecord>(`/invoices/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async remove(id: string): Promise<ApiResponse<{ message: string; id: string }>> {
    return apiClient(`/invoices/${id}`, {
      method: "DELETE",
    });
  },
};


// ==========================================
// SENDER ID MANAGEMENT API
// ==========================================

export type SenderType = "ALPHANUMERIC" | "NUMERIC" | "OTHER";
export type SenderMessageCategory = "OTP" | "TRANSACTIONAL" | "PROMOTIONAL" | "SERVICE" | "OTHER";
export type SenderApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" | "TEST_ONLY";
export type SenderOperationalStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "ARCHIVED";
export type SenderAssignmentStatus = "ACTIVE" | "SUSPENDED" | "REVOKED";
export type SenderSupplierCompatibilityStatus = "VERIFIED" | "RESTRICTED" | "TESTING_REQUIRED" | "NOT_SUPPORTED";
export type SenderSelectionStrategy = "FIXED" | "ROUND_ROBIN" | "WEIGHTED" | "LEAST_USED" | "MANUAL";
export type SenderPolicyStatus = "ACTIVE" | "DISABLED";

export interface SenderIdSummary {
  totalSenderIds: number;
  activeSenderIds: number;
  inactiveSenderIds: number;
  pendingApprovalSenderIds: number;
  suspendedSenderIds: number;
  totalGroups: number;
  assignedCustomersCount: number;
}

export interface SenderIdRecord {
  id: string;
  senderId: string;
  displayName: string | null;
  description: string | null;
  senderType: SenderType;
  countryCode: string | null;
  messageCategory: SenderMessageCategory;
  approvalStatus: SenderApprovalStatus;
  operationalStatus: SenderOperationalStatus;
  isTest: boolean;
  isProductionEligible: boolean;
  registrationReference: string | null;
  approvalDate: string | null;
  expiryDate: string | null;
  internalNotes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;

  customerAssignments?: {
    id: string;
    customerId: string;
    assignmentStatus: SenderAssignmentStatus;
    customer?: {
      id: string;
      customerCode: string;
      displayName: string;
      companyName?: string | null;
      country?: string;
    };
  }[];
  groupMemberships?: {
    id: string;
    groupId: string;
    group?: {
      id: string;
      name: string;
      messageCategory?: string | null;
    };
  }[];
  supplierCompatibilities?: {
    id: string;
    supplierId: string;
    countryCode?: string | null;
    compatibilityStatus: SenderSupplierCompatibilityStatus;
    supplier?: {
      id: string;
      name: string;
      code: string;
    };
  }[];
  policyMemberships?: {
    id: string;
    policyId: string;
    weight: number;
    priority: number;
    enabled: boolean;
    policy?: {
      id: string;
      name: string;
      selectionStrategy: SenderSelectionStrategy;
      status: SenderPolicyStatus;
    };
  }[];
  usages?: {
    id: string;
    usageDate: string;
    submittedCount: number;
    acceptedCount: number;
    deliveredCount: number;
    failedCount: number;
  }[];
  auditLogs?: {
    id: string;
    performedBy: string;
    action: string;
    previousValues?: any;
    newValues?: any;
    createdAt: string;
  }[];
}

export interface ListSenderIdsResponse {
  items: SenderIdRecord[];
  meta: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export interface SenderIdGroupRecord {
  id: string;
  name: string;
  description: string | null;
  countryCode: string | null;
  messageCategory: SenderMessageCategory | null;
  customerId: string | null;
  status: "ACTIVE" | "INACTIVE";
  customer?: { id: string; displayName: string; companyName?: string | null } | null;
  members?: {
    id: string;
    senderIdId: string;
    senderId: SenderIdRecord;
  }[];
  _count?: {
    members: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface SenderIdSelectionPolicyRecord {
  id: string;
  name: string;
  description: string | null;
  customerId: string | null;
  groupId: string | null;
  messageCategory: SenderMessageCategory | null;
  countryCode: string | null;
  selectionStrategy: SenderSelectionStrategy;
  status: SenderPolicyStatus;
  lastIndex: number;
  customer?: { id: string; displayName: string; companyName?: string | null } | null;
  group?: { id: string; name: string } | null;
  members: {
    id: string;
    senderIdId: string;
    weight: number;
    priority: number;
    enabled: boolean;
    senderId: SenderIdRecord;
  }[];
  createdAt: string;
  updatedAt: string;
}

export const senderIdsApi = {
  async getSummary(): Promise<ApiResponse<SenderIdSummary>> {
    return apiClient<SenderIdSummary>("/sender-ids/summary", { method: "GET" });
  },

  async list(options: {
    page?: number;
    limit?: number;
    search?: string;
    countryCode?: string;
    messageCategory?: string;
    approvalStatus?: string;
    operationalStatus?: string;
    customerId?: string;
    groupId?: string;
  } = {}): Promise<ApiResponse<SenderIdRecord[]>> {
    const params = new URLSearchParams();
    if (options.page) params.set("page", String(options.page));
    if (options.limit) params.set("limit", String(options.limit));
    if (options.search) params.set("search", options.search);
    if (options.countryCode && options.countryCode !== "ALL") params.set("countryCode", options.countryCode);
    if (options.messageCategory && options.messageCategory !== "ALL") params.set("messageCategory", options.messageCategory);
    if (options.approvalStatus && options.approvalStatus !== "ALL") params.set("approvalStatus", options.approvalStatus);
    if (options.operationalStatus && options.operationalStatus !== "ALL") params.set("operationalStatus", options.operationalStatus);
    if (options.customerId && options.customerId !== "ALL") params.set("customerId", options.customerId);
    if (options.groupId && options.groupId !== "ALL") params.set("groupId", options.groupId);

    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<SenderIdRecord[]>(`/sender-ids${qs}`, { method: "GET" });
  },

  async getById(id: string): Promise<ApiResponse<SenderIdRecord>> {
    return apiClient<SenderIdRecord>(`/sender-ids/${id}`, { method: "GET" });
  },

  async create(payload: any): Promise<ApiResponse<SenderIdRecord>> {
    return apiClient<SenderIdRecord>("/sender-ids", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(id: string, payload: any): Promise<ApiResponse<SenderIdRecord>> {
    return apiClient<SenderIdRecord>(`/sender-ids/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async updateStatus(id: string, payload: { operationalStatus?: string; approvalStatus?: string; isProductionEligible?: boolean }): Promise<ApiResponse<SenderIdRecord>> {
    return apiClient<SenderIdRecord>(`/sender-ids/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async delete(id: string): Promise<ApiResponse<{ message: string }>> {
    return apiClient(`/sender-ids/${id}`, { method: "DELETE" });
  },

  async assignCustomer(id: string, customerId: string, assignmentStatus: string = "ACTIVE"): Promise<ApiResponse<any>> {
    return apiClient(`/sender-ids/${id}/customers`, {
      method: "POST",
      body: JSON.stringify({ customerId, assignmentStatus }),
    });
  },

  async removeCustomer(id: string, customerId: string): Promise<ApiResponse<any>> {
    return apiClient(`/sender-ids/${id}/customers/${customerId}`, {
      method: "DELETE",
    });
  },

  async getUsage(id: string): Promise<ApiResponse<any[]>> {
    return apiClient(`/sender-ids/${id}/usage`, { method: "GET" });
  },

  async getAuditLogs(id: string): Promise<ApiResponse<any[]>> {
    return apiClient(`/sender-ids/${id}/audit-logs`, { method: "GET" });
  },
};

export const senderIdGroupsApi = {
  async list(): Promise<ApiResponse<SenderIdGroupRecord[]>> {
    return apiClient<SenderIdGroupRecord[]>("/sender-id-groups", { method: "GET" });
  },

  async getById(id: string): Promise<ApiResponse<SenderIdGroupRecord>> {
    return apiClient<SenderIdGroupRecord>(`/sender-id-groups/${id}`, { method: "GET" });
  },

  async create(payload: any): Promise<ApiResponse<SenderIdGroupRecord>> {
    return apiClient<SenderIdGroupRecord>("/sender-id-groups", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(id: string, payload: any): Promise<ApiResponse<SenderIdGroupRecord>> {
    return apiClient<SenderIdGroupRecord>(`/sender-id-groups/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async delete(id: string): Promise<ApiResponse<{ message: string }>> {
    return apiClient(`/sender-id-groups/${id}`, { method: "DELETE" });
  },

  async addMember(groupId: string, senderIdId: string): Promise<ApiResponse<any>> {
    return apiClient(`/sender-id-groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify({ senderIdId }),
    });
  },

  async removeMember(groupId: string, senderIdId: string): Promise<ApiResponse<any>> {
    return apiClient(`/sender-id-groups/${groupId}/members/${senderIdId}`, {
      method: "DELETE",
    });
  },
};

export const senderIdPoliciesApi = {
  async list(): Promise<ApiResponse<SenderIdSelectionPolicyRecord[]>> {
    return apiClient<SenderIdSelectionPolicyRecord[]>("/sender-id-policies", { method: "GET" });
  },

  async getById(id: string): Promise<ApiResponse<SenderIdSelectionPolicyRecord>> {
    return apiClient<SenderIdSelectionPolicyRecord>(`/sender-id-policies/${id}`, { method: "GET" });
  },

  async create(payload: any): Promise<ApiResponse<SenderIdSelectionPolicyRecord>> {
    return apiClient<SenderIdSelectionPolicyRecord>("/sender-id-policies", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(id: string, payload: any): Promise<ApiResponse<SenderIdSelectionPolicyRecord>> {
    return apiClient<SenderIdSelectionPolicyRecord>(`/sender-id-policies/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async toggleStatus(id: string): Promise<ApiResponse<SenderIdSelectionPolicyRecord>> {
    return apiClient<SenderIdSelectionPolicyRecord>(`/sender-id-policies/${id}/status`, {
      method: "PATCH",
    });
  },

  async delete(id: string): Promise<ApiResponse<{ message: string }>> {
    return apiClient(`/sender-id-policies/${id}`, { method: "DELETE" });
  },

  async preview(id: string, iterations = 10, destinationNumber = "8801700000000"): Promise<ApiResponse<any>> {
    return apiClient(`/sender-id-policies/${id}/preview`, {
      method: "POST",
      body: JSON.stringify({ iterations, destinationNumber }),
    });
  },
};


// ==========================================
// NETWORK OVERVIEW API
// ==========================================

export interface NetworkOverviewSummary {
  totalCustomers: number;
  activeCustomers: number;
  totalSuppliers: number;
  activeSuppliers: number;
  totalRoutes: number;
  activeRoutes: number;
  totalSmppAccounts: number;
  activeSmppAccounts: number;
  totalWhitelistedIps: number;
  totalMessages: number;
  deliveredMessages: number;
  failedMessages: number;
  totalSenderIds: number;
  activeSenderIds: number;
  totalPolicies: number;
  activePolicies: number;
  dbLatencyMs: number;
}

export interface NetworkHubInterface {
  name: string;
  protocol: string;
  port: number;
  status: string;
  binding: string;
  description: string;
}

export interface NetworkHubEngine {
  name: string;
  code: string;
  description: string;
  status: string;
}

export interface NetworkHubInfo {
  name: string;
  location: string;
  coreStatus: "ONLINE" | "DEGRADED" | "OFFLINE";
  databaseStatus: "UP" | "DOWN";
  dbLatencyMs: number;
  uptimeSeconds: number;
  nodeVersion: string;
  processMemory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
  ingressInterfaces: NetworkHubInterface[];
  activeEngines: NetworkHubEngine[];
}

export interface NetworkDownstreamNode {
  id: string;
  code: string;
  name: string;
  companyName: string | null;
  country: string;
  connectionType: string;
  accountStatus: string;
  maximumTps: number;
  creditLimit: number;
  smppAccountsCount: number;
  whitelistedIpsCount: number;
  assignedSenderIdsCount: number;
  messagesCount: number;
  createdAt: string;
}

export interface NetworkUpstreamRoute {
  id: string;
  routeName: string;
  routeCode: string;
  prefix: string;
  priority: number;
  weight: number;
  costPerSms: number;
  status: string;
}

export interface NetworkUpstreamNode {
  id: string;
  code: string;
  name: string;
  companyName: string | null;
  country: string;
  protocol: string;
  status: string;
  connectionStatus: string;
  tpsLimit: number;
  latencyMs: number;
  deliverySuccessRate: number;
  defaultCurrency: string;
  supportedDestinations: string[];
  routesCount: number;
  connectionsCount: number;
  activeRoutes: NetworkUpstreamRoute[];
  lastHealthCheck?: {
    status: string;
    latencyMs: number;
    checkedAt: string;
  } | null;
}

export interface NetworkPeeringRoute {
  id: string;
  routeCode: string;
  routeName: string;
  prefix: string;
  destinationName: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  protocol: string;
  priority: number;
  weight: number;
  costPerSms: number;
  status: string;
}

export interface NetworkOverviewData {
  timestamp: string;
  summary: NetworkOverviewSummary;
  hub: NetworkHubInfo;
  downstreamNodes: NetworkDownstreamNode[];
  upstreamNodes: NetworkUpstreamNode[];
  peeringRoutes: NetworkPeeringRoute[];
}

export const networkOverviewApi = {
  async getTopology(): Promise<ApiResponse<NetworkOverviewData>> {
    return apiClient<NetworkOverviewData>("/network-overview", { method: "GET" });
  },
};

// ==========================================
// DASHBOARD & NOC TELEMETRY API
// ==========================================

export interface DashboardKpi {
  activeCustomersCount: number;
  totalCustomersCount: number;
  smppSessionsCount: number;
  totalSmppAccountsCount: number;
  activeHttpAccountsCount: number;
  totalHttpAccountsCount: number;
  totalTps: number;
  deliverySuccessRate: number;
  totalSmsToday: number;
  deliveredToday: number;
  failedToday: number;
  grossRevenueToday: number;
  supplierCostToday: number;
  grossProfitToday: number;
  primarySupplierBalance: number;
  primarySupplierName: string;
  totalLifetimeMessages: number;
}

export interface DashboardHourlySlot {
  time: string;
  incoming: number;
  delivered: number;
  failed: number;
  smpp: number;
  http: number;
}

export interface DashboardProtocolShare {
  name: string;
  value: number;
  count: number;
  color: string;
}

export interface DashboardSupplierShare {
  name: string;
  value: number;
  count: number;
  color: string;
}

export interface DashboardSupplierItem {
  id: string;
  name: string;
  country: string;
  protocol: string;
  endpoint: string;
  connectionStatus: string;
  latencyMs: number;
  currentTps: number;
  dailyTraffic: number;
  dailyMessageLimitMin?: number | null;
  dailyMessageLimit?: number | null;
  deliverySuccessRate: number;
  balance: number;
  costPerSms: number;
}

export interface DashboardAuditItem {
  id: string;
  timestamp: string;
  category: "SMPP" | "HTTP" | "Routing" | "Supplier" | "Security" | "Billing";
  severity: "Info" | "Warning" | "Error" | "Critical";
  title: string;
  description: string;
  actor: string;
  ipAddress?: string;
}

export interface DashboardSummaryData {
  kpi: DashboardKpi;
  hourlyTraffic: DashboardHourlySlot[];
  protocolDistribution: DashboardProtocolShare[];
  supplierDistribution: DashboardSupplierShare[];
  suppliers: DashboardSupplierItem[];
  recentMessages: SmsMessage[];
  systemEvents: DashboardAuditItem[];
  switchingOnline: boolean;
}

export interface TrafficScopeTick {
  second: string;
  incoming: number;
  outgoing: number;
  delivered: number;
  failed: number;
}

export interface TrafficMonitorData {
  instantaneousTps: number;
  egressCarrierRate: number;
  deliveryAcksRate: number;
  errorRate: number;
  expectedRejectionsText: string;
  ticks: TrafficScopeTick[];
  totalSmsToday: number;
  deliveredToday: number;
  failedToday: number;
  activeBinds: number;
  activeHttpAccounts: number;
  activeSuppliersCount: number;
  totalSuppliersCount: number;
}

export interface SystemServiceItem {
  name: string;
  status: string;
  port: string | number;
  metric: string;
  load: string;
}

export interface SystemHealthData {
  overallHealthScore: string;
  healthSubtitle: string;
  clusterCpu: string;
  clusterCpuSubtitle: string;
  memoryConsumption: string;
  memorySubtitle: string;
  dbLatencyMs: number;
  dbStatus: string;
  uptimeFormatted: string;
  services: SystemServiceItem[];
}

export const dashboardApi = {
  async getSummary(): Promise<ApiResponse<DashboardSummaryData>> {
    return apiClient<DashboardSummaryData>("/dashboard/summary", { method: "GET" });
  },
  async getAuditLogs(limit = 20): Promise<ApiResponse<DashboardAuditItem[]>> {
    return apiClient<DashboardAuditItem[]>(`/dashboard/audit-logs?limit=${limit}`, { method: "GET" });
  },
  async getTrafficMonitor(): Promise<ApiResponse<TrafficMonitorData>> {
    return apiClient<TrafficMonitorData>("/dashboard/traffic-monitor", { method: "GET" });
  },
  async getSystemHealth(): Promise<ApiResponse<SystemHealthData>> {
    return apiClient<SystemHealthData>("/dashboard/system-health", { method: "GET" });
  },
};

export interface ApiLogRecord {
  id: string;
  timestamp: string;
  customerId: string;
  customerName: string;
  method: string;
  endpoint: string;
  statusCode: number;
  latencyMs: number;
  ip: string;
  requestPayload: string;
  status: string;
}

export interface SmppPduLogRecord {
  id: string;
  timestamp: string;
  systemId: string;
  command: string;
  sequenceNumber: number;
  commandStatus: string;
  remoteIp: string;
  details: string;
}

export interface SupplierRequestLogRecord {
  id: string;
  timestamp: string;
  supplierId: string;
  supplierName: string;
  method: string;
  endpoint: string;
  statusCode: number;
  latencyMs: number;
  status: "Success" | "Failed";
}

export interface SystemEventRecord {
  id: string;
  timestamp: string;
  category: "SMPP" | "HTTP" | "Routing" | "Supplier" | "Security" | "Billing";
  severity: "Info" | "Warning" | "Error" | "Critical";
  title: string;
  description: string;
  actor: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  adminUser: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  ipAddress: string;
}

export interface FraudAlertRecord {
  id: string;
  timestamp: string;
  customerId: string;
  customerName: string;
  riskScore: number;
  ruleTriggered: string;
  type: string;
  destinationSample: string;
  status: "Flagged" | "Resolved" | "Blocked";
}

export interface MonitoringQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  category?: string;
  severity?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  startDate?: string;
  endDate?: string;
  signal?: AbortSignal;
}

export interface MonitoringPaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalRecords?: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
  };
}

function buildMonitoringParams(params: MonitoringQueryParams): string {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.limit) q.set("limit", String(params.limit));
  if (params.search) q.set("search", params.search);
  if (params.status && params.status !== "ALL") q.set("status", params.status);
  if (params.category && params.category !== "ALL") q.set("category", params.category);
  if (params.severity && params.severity !== "ALL") q.set("severity", params.severity);
  if (params.sortBy) q.set("sortBy", params.sortBy);
  if (params.sortOrder) q.set("sortOrder", params.sortOrder);
  if (params.startDate) q.set("startDate", params.startDate);
  if (params.endDate) q.set("endDate", params.endDate);
  const qs = q.toString();
  return qs ? `?${qs}` : "";
}

export const monitoringApi = {
  async getApiLogs(
    paramsOrLimit: MonitoringQueryParams | number = {},
    legacySearch?: string
  ): Promise<ApiResponse<MonitoringPaginatedResult<ApiLogRecord>>> {
    const opts: MonitoringQueryParams =
      typeof paramsOrLimit === "number"
        ? { limit: paramsOrLimit, search: legacySearch }
        : paramsOrLimit;
    return apiClient<MonitoringPaginatedResult<ApiLogRecord>>(
      `/monitoring/api-logs${buildMonitoringParams(opts)}`,
      { method: "GET", signal: opts.signal }
    );
  },
  async getSmppLogs(
    paramsOrLimit: MonitoringQueryParams | number = {},
    legacySearch?: string
  ): Promise<ApiResponse<MonitoringPaginatedResult<SmppPduLogRecord>>> {
    const opts: MonitoringQueryParams =
      typeof paramsOrLimit === "number"
        ? { limit: paramsOrLimit, search: legacySearch }
        : paramsOrLimit;
    return apiClient<MonitoringPaginatedResult<SmppPduLogRecord>>(
      `/monitoring/smpp-logs${buildMonitoringParams(opts)}`,
      { method: "GET", signal: opts.signal }
    );
  },
  async getSupplierRequestLogs(
    paramsOrLimit: MonitoringQueryParams | number = {},
    legacySearch?: string
  ): Promise<ApiResponse<MonitoringPaginatedResult<SupplierRequestLogRecord>>> {
    const opts: MonitoringQueryParams =
      typeof paramsOrLimit === "number"
        ? { limit: paramsOrLimit, search: legacySearch }
        : paramsOrLimit;
    return apiClient<MonitoringPaginatedResult<SupplierRequestLogRecord>>(
      `/monitoring/supplier-request-logs${buildMonitoringParams(opts)}`,
      { method: "GET", signal: opts.signal }
    );
  },
  async getSystemEvents(
    paramsOrLimit: MonitoringQueryParams | number = {},
    legacyCategory?: string,
    legacySeverity?: string,
    legacySearch?: string
  ): Promise<ApiResponse<MonitoringPaginatedResult<SystemEventRecord>>> {
    const opts: MonitoringQueryParams =
      typeof paramsOrLimit === "number"
        ? { limit: paramsOrLimit, category: legacyCategory, severity: legacySeverity, search: legacySearch }
        : paramsOrLimit;
    return apiClient<MonitoringPaginatedResult<SystemEventRecord>>(
      `/monitoring/system-events${buildMonitoringParams(opts)}`,
      { method: "GET", signal: opts.signal }
    );
  },
  async getAuditLogs(
    paramsOrLimit: MonitoringQueryParams | number = {},
    legacySearch?: string
  ): Promise<ApiResponse<MonitoringPaginatedResult<AuditLogRecord>>> {
    const opts: MonitoringQueryParams =
      typeof paramsOrLimit === "number"
        ? { limit: paramsOrLimit, search: legacySearch }
        : paramsOrLimit;
    return apiClient<MonitoringPaginatedResult<AuditLogRecord>>(
      `/monitoring/audit-logs${buildMonitoringParams(opts)}`,
      { method: "GET", signal: opts.signal }
    );
  },
  async getFraudAlerts(): Promise<ApiResponse<FraudAlertRecord[]>> {
    return apiClient<FraudAlertRecord[]>("/monitoring/fraud-alerts", { method: "GET" });
  },
  async resolveFraudAlert(id: string): Promise<ApiResponse<{ id: string; status: string }>> {
    return apiClient<{ id: string; status: string }>(`/monitoring/fraud-resolve/${id}`, { method: "POST" });
  },
  async blockCustomerIngress(id: string, customerId: string): Promise<ApiResponse<{ id: string; customerId: string; status: string }>> {
    return apiClient<{ id: string; customerId: string; status: string }>(`/monitoring/fraud-block/${id}`, {
      method: "POST",
      body: JSON.stringify({ customerId }),
    });
  },
};




// ---------------------------------------------------------------------------
// SMS SWITCHING, ROUTING, ROUTE GROUPS, FAILOVER & TRAFFIC API
// ---------------------------------------------------------------------------

export interface RoutingConditionRecord {
  id: string;
  conditionType: "PREFIX" | "COUNTRY" | "CUSTOMER_ID" | "MCC" | "MNC" | "OPERATOR_MCC_MNC" | "SENDER_ID" | "CATEGORY" | string;
  operator: "EQUALS" | "STARTS_WITH" | "CONTAINS" | "IN_LIST" | string;
  value: string;
  logicGate: "AND" | "OR" | string;
  mcc?: string | null;
  mnc?: string | null;
  matchMode?: "EXACT_MCC_MNC" | "MCC_ONLY" | string | null;
  operatorName?: string | null;
  country?: string | null;
  priority?: number;
  isActive?: boolean;
  mobileNetworkId?: string | null;
  mobileCountryId?: string | null;
  mccSnapshot?: string | null;
  mncSnapshot?: string | null;
  operatorNameSnapshot?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoutingRuleRecord {
  id: string;
  ruleCode: string;
  name: string;
  description?: string | null;
  policyType: "COUNTRY_BASED" | "PREFIX_BASED" | "CUSTOMER_SPECIFIC" | "OPERATOR_BASED" | "SENDER_ID_BASED" | "CATEGORY_BASED" | "PRIORITY_BASED" | "CATCH_ALL" | string;
  targetSupplierId?: string | null;
  targetSupplier?: {
    id: string;
    name: string;
    protocol: string;
    status: string;
  } | null;
  targetRouteGroupId?: string | null;
  targetRouteGroup?: {
    id: string;
    groupCode: string;
    name: string;
    strategy: string;
  } | null;
  priority: number;
  supplierBaseCost: number;
  customerSellingRate: number;
  grossMargin: number;
  currency: string;
  tpsCeiling: number;
  status: "ACTIVE" | "DISABLED" | "INACTIVE" | "SUSPENDED";
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  conditions: RoutingConditionRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface RouteSimulateRequest {
  destination: string;
  destinationNumber?: string;
  customerId?: string;
  senderId?: string;
  messageCategory?: string;
  mcc?: string;
  mnc?: string;
  country?: string;
  operatorName?: string;
}

export interface RouteSimulateResponse {
  destination: string;
  resolvedCountry?: { name: string; iso2: string; callingCode: string };
  resolvedNetwork?: { operatorName: string; mcc: string; mnc: string };
  matchedRule: RoutingRuleRecord | null;
  selectedSupplier: {
    id: string;
    name: string;
    protocol: string;
    cost: number;
  } | null;
  selectedRouteGroup?: {
    id: string;
    name: string;
    strategy: string;
  } | null;
  financials: {
    baseCost: number;
    sellingRate: number;
    margin: number;
    currency: string;
  };
  failoverChain: Array<{
    supplierId: string;
    supplierName: string;
    priority: number;
    weight: number;
    cost: number;
  }>;
  evaluationPath: string[];
}

export interface RouteGroupMemberRecord {
  id: string;
  routeGroupId: string;
  supplierId: string;
  supplier: {
    id: string;
    name: string;
    protocol: string;
    status: string;
  };
  priorityOrder: number;
  trafficWeight: number;
  supplierCostReference: number;
  tpsLimit: number;
  enabled: boolean;
  failoverEligible: boolean;
  healthStatus: "HEALTHY" | "DEGRADED" | "FAILED" | "UNKNOWN";
  createdAt: string;
  updatedAt: string;
}

export interface RouteGroupRecord {
  id: string;
  groupCode: string;
  name: string;
  description?: string | null;
  destinationCountry?: string | null;
  strategy: "PRIORITY_FAILOVER" | "WEIGHTED_ROUND_ROBIN" | "LEAST_COST" | "QUALITY_FIRST";
  status: "ACTIVE" | "INACTIVE" | "MAINTENANCE";
  defaultFallback: boolean;
  members: RouteGroupMemberRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface RouteGroupSimulateResponse {
  routeGroupId: string;
  groupName: string;
  strategy: string;
  selectedSupplier: {
    id: string;
    name: string;
    priorityOrder: number;
    weight: number;
    cost: number;
  } | null;
  tierCascade: Array<{
    supplierId: string;
    name: string;
    priorityOrder: number;
    weight: number;
    cost: number;
    status: string;
    eligible: boolean;
  }>;
  selectionReason: string;
}

export interface FailoverPolicyRecord {
  id: string;
  name: string;
  enabled: boolean;
  maxAttempts: number;
  connectionTimeoutMs: number;
  responseTimeoutMs: number;
  retryableErrorCodes: string[];
  nonRetryableErrorCodes: string[];
  failoverCooldownSec: number;
  maxFailoverDepth: number;
  isDefault: boolean;
}

export interface FailoverEventRecord {
  id: string;
  timestamp: string;
  messageId: string;
  primarySupplier: string;
  failoverSupplier: string;
  reason: string;
  attemptNumber: number;
  latencyMs: number;
  status: "SUCCESS" | "FAILED";
}

export interface TrafficSummaryRecord {
  totalMessages: number;
  deliveredMessages: number;
  failedMessages: number;
  pendingMessages: number;
  deliveryRate: number;
  failoverRate: number;
  avgLatencyMs: number;
  activeTps: number;
  totalCost: number;
  totalRevenue: number;
  grossProfit: number;
}

export interface TrafficMessageRecord {
  id: string;
  messageId: string;
  timestamp: string;
  customerName: string;
  senderId: string;
  destination: string;
  country: string;
  operator: string;
  routeRuleName: string;
  routeGroupName?: string;
  supplierName: string;
  attemptsCount: number;
  status: "DELIVERED" | "SUBMITTED" | "FAILED" | "QUEUED" | "EXPIRED";
  supplierStatusCode?: string;
  latencyMs: number;
  cost: number;
  price: number;
}

export interface SupplierAttemptRecord {
  id: string;
  attemptNumber: number;
  supplierName: string;
  protocol: string;
  statusCode: string;
  status: string;
  latencyMs: number;
  cost: number;
  supplierMessageId?: string;
  errorMessage?: string;
  timestamp: string;
}

export interface TrafficDetailRecord extends TrafficMessageRecord {
  rawPayloadSample?: string;
  fullTimeline: SupplierAttemptRecord[];
  dlrStatus?: string;
  dlrTimestamp?: string;
  mcc?: string;
  mnc?: string;
}

export const routingApi = {
  async list(status?: string, search?: string): Promise<ApiResponse<RoutingRuleRecord[]>> {
    const params = new URLSearchParams();
    if (status) params.append("status", status);
    if (search) params.append("search", search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<RoutingRuleRecord[]>(`/routing/rules${qs}`, { method: "GET" });
  },

  async getById(id: string): Promise<ApiResponse<RoutingRuleRecord>> {
    return apiClient<RoutingRuleRecord>(`/routing/rules/${id}`, { method: "GET" });
  },

  async create(data: {
    ruleCode: string;
    name: string;
    description?: string;
    policyType: string;
    targetSupplierId?: string;
    targetRouteGroupId?: string;
    priority?: number;
    supplierBaseCost?: number;
    customerSellingRate?: number;
    currency?: string;
    tpsCeiling?: number;
    conditions?: Array<{
      conditionType: string;
      operator?: string;
      value?: string;
      logicGate?: string;
      mcc?: string | null;
      mnc?: string | null;
      matchMode?: string | null;
      operatorName?: string | null;
      country?: string | null;
      priority?: number;
      mobileNetworkId?: string | null;
      mobileCountryId?: string | null;
      isActive?: boolean;
      isEnabled?: boolean;
    }>;
  }): Promise<ApiResponse<RoutingRuleRecord>> {
    return apiClient<RoutingRuleRecord>("/routing/rules", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async update(id: string, data: Record<string, any>): Promise<ApiResponse<RoutingRuleRecord>> {
    return apiClient<RoutingRuleRecord>(`/routing/rules/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async delete(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
    return apiClient<{ deleted: boolean }>(`/routing/rules/${id}`, { method: "DELETE" });
  },

  async toggleStatus(id: string, status: "ACTIVE" | "DISABLED" | "INACTIVE" | "SUSPENDED"): Promise<ApiResponse<RoutingRuleRecord>> {
    return apiClient<RoutingRuleRecord>(`/routing/rules/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async simulate(payload: RouteSimulateRequest): Promise<ApiResponse<RouteSimulateResponse>> {
    return apiClient<RouteSimulateResponse>("/routing/simulate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const routeGroupsApi = {
  async list(status?: string, search?: string): Promise<ApiResponse<RouteGroupRecord[]>> {
    const params = new URLSearchParams();
    if (status) params.append("status", status);
    if (search) params.append("search", search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiClient<RouteGroupRecord[]>(`/route-groups${qs}`, { method: "GET" });
  },

  async getById(id: string): Promise<ApiResponse<RouteGroupRecord>> {
    return apiClient<RouteGroupRecord>(`/route-groups/${id}`, { method: "GET" });
  },

  async create(data: {
    groupCode: string;
    name: string;
    description?: string;
    destinationCountry?: string;
    strategy?: string;
    defaultFallback?: boolean;
  }): Promise<ApiResponse<RouteGroupRecord>> {
    return apiClient<RouteGroupRecord>("/route-groups", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async update(id: string, data: Partial<RouteGroupRecord>): Promise<ApiResponse<RouteGroupRecord>> {
    return apiClient<RouteGroupRecord>(`/route-groups/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async delete(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
    return apiClient<{ deleted: boolean }>(`/route-groups/${id}`, { method: "DELETE" });
  },

  async addMember(
    groupId: string,
    data: {
      supplierId: string;
      priorityOrder?: number;
      trafficWeight?: number;
      supplierCostReference?: number;
      tpsLimit?: number;
      failoverEligible?: boolean;
    },
  ): Promise<ApiResponse<RouteGroupMemberRecord>> {
    return apiClient<RouteGroupMemberRecord>(`/route-groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateMember(
    memberId: string,
    data: {
      priorityOrder?: number;
      trafficWeight?: number;
      supplierCostReference?: number;
      tpsLimit?: number;
      failoverEligible?: boolean;
    },
  ): Promise<ApiResponse<RouteGroupMemberRecord>> {
    return apiClient<RouteGroupMemberRecord>(`/route-groups/members/${memberId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async deleteMember(memberId: string): Promise<ApiResponse<{ deleted: boolean }>> {
    return apiClient<{ deleted: boolean }>(`/route-groups/members/${memberId}`, {
      method: "DELETE",
    });
  },

  async toggleMember(memberId: string, enabled: boolean): Promise<ApiResponse<RouteGroupMemberRecord>> {
    return apiClient<RouteGroupMemberRecord>(`/route-groups/members/${memberId}/toggle`, {
      method: "PATCH",
      body: JSON.stringify({ enabled }),
    });
  },

  async shiftPriority(memberId: string, direction: "UP" | "DOWN"): Promise<ApiResponse<RouteGroupMemberRecord>> {
    return apiClient<RouteGroupMemberRecord>(`/route-groups/members/${memberId}/priority`, {
      method: "PATCH",
      body: JSON.stringify({ direction }),
    });
  },

  async simulate(groupId: string): Promise<ApiResponse<RouteGroupSimulateResponse>> {
    return apiClient<RouteGroupSimulateResponse>(`/route-groups/${groupId}/simulate`, {
      method: "POST",
    });
  },
};

export const failoverApi = {
  async getPolicies(): Promise<ApiResponse<FailoverPolicyRecord[]>> {
    return apiClient<FailoverPolicyRecord[]>("/failover/policies", { method: "GET" });
  },

  async updatePolicy(id: string, data: Partial<FailoverPolicyRecord>): Promise<ApiResponse<FailoverPolicyRecord>> {
    return apiClient<FailoverPolicyRecord>(`/failover/policies/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async getEvents(limit = 50): Promise<ApiResponse<FailoverEventRecord[]>> {
    return apiClient<FailoverEventRecord[]>(`/failover/events?limit=${limit}`, { method: "GET" });
  },
};

export const destinationApi = {
  async resolve(phone: string): Promise<
    ApiResponse<{
      normalized: string;
      country?: { id: string; name: string; iso2: string; callingCode: string };
      network?: { id: string; operatorName: string; mcc: string; mnc: string };
      confidence: string;
    }>
  > {
    return apiClient("/destination/resolve", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
  },

  async getCountries(): Promise<ApiResponse<Array<{ id: string; countryName: string; iso2: string; callingCode: string }>>> {
    return apiClient("/destination/countries", { method: "GET" });
  },
};

export const trafficApi = {
  async getSummary(timeRange = "24h"): Promise<ApiResponse<TrafficSummaryRecord>> {
    return apiClient<TrafficSummaryRecord>(`/traffic/summary?timeRange=${timeRange}`, { method: "GET" });
  },

  async getMessages(params: {
    page?: number;
    limit?: number;
    status?: string;
    customerId?: string;
    supplierId?: string;
    search?: string;
    destination?: string;
    senderId?: string;
    content?: string;
    revealNumbers?: boolean;
  }): Promise<
    ApiResponse<{
      items: TrafficMessageRecord[];
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>
  > {
    const qs = new URLSearchParams();
    if (params.page) qs.append("page", String(params.page));
    if (params.limit) qs.append("limit", String(params.limit));
    if (params.status) qs.append("status", params.status);
    if (params.customerId) qs.append("customerId", params.customerId);
    if (params.supplierId) qs.append("supplierId", params.supplierId);
    if (params.search) qs.append("search", params.search);
    if (params.destination) qs.append("destination", params.destination);
    if (params.senderId) qs.append("senderId", params.senderId);
    if (params.content) qs.append("content", params.content);
    if (params.revealNumbers) qs.append("revealNumbers", "true");
    return apiClient(`/traffic/messages?${qs.toString()}`, { method: "GET" });
  },

  async getMessageDetails(id: string): Promise<ApiResponse<TrafficDetailRecord>> {
    return apiClient<TrafficDetailRecord>(`/traffic/messages/${id}`, { method: "GET" });
  },
};


// ---------------------------------------------------------------------------
// OPERATOR MASTER DATABASE (ITU-T E.212) API
// ---------------------------------------------------------------------------

export interface OperatorMasterCountry {
  id: string;
  countryName: string;
  iso2: string;
  iso3: string;
  callingCode: string;
  mcc: string;
  mccs: string[];
  active: boolean;
  isShared: boolean;
  activeOperatorCount: number;
  totalOperatorCount: number;
}

export interface OperatorMasterNetwork {
  id: string;
  mobileCountryId: string | null;
  operatorName: string;
  networkName?: string | null;
  brandName?: string | null;
  mcc: string;
  mnc: string;
  networkType: string;
  assignmentStatus: string;
  status: string;
  isActive: boolean;
  sourceName: string;
  sourceReference?: string | null;
  sourcePublicationDate?: string | null;
  lastVerifiedAt?: string | null;
  country?: {
    id: string;
    countryName: string;
    iso2: string;
    iso3: string;
    callingCode: string;
  } | null;
}

export interface OperatorMasterSyncLog {
  id: string;
  sourceName: string;
  sourceReference?: string | null;
  sourceVersion?: string | null;
  status: string;
  totalProcessed: number;
  addedCount: number;
  updatedCount: number;
  reclaimedCount: number;
  unchangedCount: number;
  errorCount: number;
  performedBy?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface OperatorMasterSyncStatus {
  lastSuccessfulSyncAt: string | null;
  lastSourceName: string;
  lastSourceVersion: string | null;
  stats: {
    countryCount: number;
    totalOperators: number;
    activeOperators: number;
    reclaimedOrHistorical: number;
    sharedOperators: number;
  };
  history: OperatorMasterSyncLog[];
}

export interface OperatorMasterImportPreview {
  sourceName: string;
  sourceReference?: string;
  sourceVersion?: string;
  sourcePublicationDate?: string;
  countriesCount: number;
  totalProcessed: number;
  addedCount: number;
  updatedCount: number;
  reclaimedCount: number;
  unchangedCount: number;
  errorCount: number;
  errors: Array<{ index: number; mcc?: string; mnc?: string; message: string }>;
  changesPreview: Array<{
    action: "ADD" | "UPDATE" | "RECLAIM";
    mcc: string;
    mnc: string;
    operatorName: string;
    assignmentStatus: string;
  }>;
}

export const operatorMasterApi = {
  async listCountries(search?: string): Promise<ApiResponse<OperatorMasterCountry[]>> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return apiClient<OperatorMasterCountry[]>(`/routing/operator-master/countries${qs}`, { method: "GET" });
  },

  async getCountryOperators(
    countryId: string,
    params?: { search?: string; mcc?: string; includeInactive?: boolean; page?: number; limit?: number }
  ): Promise<
    ApiResponse<{
      country: OperatorMasterCountry;
      availableMccs: string[];
      operators: OperatorMasterNetwork[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>
  > {
    const sp = new URLSearchParams();
    if (params?.search) sp.set("search", params.search);
    if (params?.mcc) sp.set("mcc", params.mcc);
    if (params?.includeInactive) sp.set("includeInactive", "true");
    if (params?.page) sp.set("page", String(params.page));
    if (params?.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/routing/operator-master/countries/${encodeURIComponent(countryId)}/operators${qs}`, {
      method: "GET",
    });
  },

  async searchOperators(params?: {
    search?: string;
    mcc?: string;
    mnc?: string;
    countryId?: string;
    assignmentStatus?: string;
    includeInactive?: boolean;
    page?: number;
    limit?: number;
  }): Promise<
    ApiResponse<{
      items: OperatorMasterNetwork[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>
  > {
    const sp = new URLSearchParams();
    if (params?.search) sp.set("search", params.search);
    if (params?.mcc) sp.set("mcc", params.mcc);
    if (params?.mnc) sp.set("mnc", params.mnc);
    if (params?.countryId) sp.set("countryId", params.countryId);
    if (params?.assignmentStatus) sp.set("assignmentStatus", params.assignmentStatus);
    if (params?.includeInactive) sp.set("includeInactive", "true");
    if (params?.page) sp.set("page", String(params.page));
    if (params?.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/routing/operator-master/operators${qs}`, { method: "GET" });
  },

  async toggleOperatorStatus(id: string, isActive: boolean): Promise<ApiResponse<OperatorMasterNetwork>> {
    return apiClient<OperatorMasterNetwork>(`/routing/operator-master/operators/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    });
  },

  async getSyncStatus(): Promise<ApiResponse<OperatorMasterSyncStatus>> {
    return apiClient<OperatorMasterSyncStatus>("/routing/operator-master/sync/status", { method: "GET" });
  },

  async previewImport(payload?: Record<string, any>): Promise<ApiResponse<OperatorMasterImportPreview>> {
    return apiClient<OperatorMasterImportPreview>("/routing/operator-master/import/preview", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
  },

  async applyImport(payload?: Record<string, any>): Promise<ApiResponse<{ syncLog: OperatorMasterSyncLog; stats: any }>> {
    return apiClient("/routing/operator-master/import/apply", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
  },
};

export interface CustomerRetrySummaryRow {
  customerId: string;
  customerCode: string;
  customerName: string;
  displayName: string;
  accountStatus: string;
  connectionType: string;
  intelligentRetryEnabled: boolean;
  enrollmentStatus: string;
  allowGlobalFallback: boolean;
  assignedPolicyName: string;
  defaultTargetDlr: number;
  maxAttempts: number;
  assignedCountriesCount: number;
  assignedCountries: Array<{
    id: string;
    mobileCountryId: string;
    countryName: string;
    iso2: string;
    targetDlrPercentage: number;
    maxAttempts: number;
    retryEnabled: boolean;
  }>;
  totalMessages: number;
  retryVolume: number;
  recoveredCount: number;
  recoveryRate: number;
  additionalSupplierCost: number;
  lastActivity: string;
}

export const dlrRetryApi = {
  async listCustomerRetryManagement(params?: { search?: string; status?: string }): Promise<
    ApiResponse<{
      items: CustomerRetrySummaryRow[];
      summary: {
        totalCustomers: number;
        enrolledCount: number;
        disabledCount: number;
        totalRetryVolume: number;
        totalAdditionalCost: number;
      };
    }>
  > {
    const sp = new URLSearchParams();
    if (params?.search) sp.set("search", params.search);
    if (params?.status && params.status !== "ALL") sp.set("status", params.status);
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/admin/customer-retry${qs}`, { method: "GET" });
  },

  async getCustomerRetryDetail(customerId: string): Promise<ApiResponse<any>> {
    return apiClient(`/admin/customer-retry/${customerId}`, { method: "GET" });
  },

  async updateEnrollment(
    customerId: string,
    data: { enabled: boolean; status?: string; allowGlobalFallback?: boolean }
  ): Promise<ApiResponse<any>> {
    return apiClient(`/admin/customer-retry/${customerId}/enrollment`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async bulkEnable(customerIds: string[]): Promise<ApiResponse<any>> {
    return apiClient("/admin/customer-retry/bulk-enable", {
      method: "POST",
      body: JSON.stringify({ customerIds }),
    });
  },

  async bulkDisable(customerIds: string[]): Promise<ApiResponse<any>> {
    return apiClient("/admin/customer-retry/bulk-disable", {
      method: "POST",
      body: JSON.stringify({ customerIds }),
    });
  },

  async upsertCustomerPolicy(customerId: string, data: Record<string, any>): Promise<ApiResponse<any>> {
    return apiClient(`/admin/customer-retry/${customerId}/policy`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async resetCustomerPolicy(customerId: string): Promise<ApiResponse<any>> {
    return apiClient(`/admin/customer-retry/${customerId}/policy/reset`, {
      method: "POST",
    });
  },

  async upsertCustomerCountryPolicy(
    customerId: string,
    countryId: string,
    data: Record<string, any>
  ): Promise<ApiResponse<any>> {
    return apiClient(`/admin/customer-retry/${customerId}/countries/${countryId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async deleteCustomerCountryPolicy(customerId: string, countryId: string): Promise<ApiResponse<any>> {
    return apiClient(`/admin/customer-retry/${customerId}/countries/${countryId}`, {
      method: "DELETE",
    });
  },

  async listCountryPolicies(): Promise<ApiResponse<any[]>> {
    return apiClient("/admin/country-dlr-policies", { method: "GET" });
  },

  async upsertCountryPolicy(countryId: string, data: Record<string, any>): Promise<ApiResponse<any>> {
    return apiClient(`/admin/country-dlr-policies/${countryId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async assignCountryPolicy(
    countryId: string,
    customerIds: string[],
    override?: Record<string, any>
  ): Promise<ApiResponse<any>> {
    return apiClient(`/admin/country-dlr-policies/${countryId}/assign`, {
      method: "POST",
      body: JSON.stringify({ customerIds, override }),
    });
  },

  async getCustomerMetrics(params?: { window?: string; customerId?: string }): Promise<ApiResponse<any>> {
    const sp = new URLSearchParams();
    if (params?.window) sp.set("window", params.window);
    if (params?.customerId) sp.set("customerId", params.customerId);
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/admin/dlr-metrics/customers${qs}`, { method: "GET" });
  },

  async getCountryMetrics(params?: { window?: string; customerId?: string }): Promise<ApiResponse<any>> {
    const sp = new URLSearchParams();
    if (params?.window) sp.set("window", params.window);
    if (params?.customerId) sp.set("customerId", params.customerId);
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/admin/dlr-metrics/countries${qs}`, { method: "GET" });
  },

  async getSupplierMetrics(params?: { window?: string; supplierId?: string }): Promise<ApiResponse<any>> {
    const sp = new URLSearchParams();
    if (params?.window) sp.set("window", params.window);
    if (params?.supplierId) sp.set("supplierId", params.supplierId);
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/admin/dlr-metrics/suppliers${qs}`, { method: "GET" });
  },

  async listRetryJobs(params?: { status?: string; limit?: number }): Promise<ApiResponse<any[]>> {
    const sp = new URLSearchParams();
    if (params?.status) sp.set("status", params.status);
    if (params?.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiClient(`/admin/retry-jobs${qs}`, { method: "GET" });
  },

  async getMessageTimeline(messageId: string): Promise<ApiResponse<any>> {
    return apiClient(`/messages/${encodeURIComponent(messageId)}/timeline`, { method: "GET" });
  },
};

export interface ReferenceCountry {
  id: string;
  countryName: string;
  iso2: string;
  iso3: string;
  callingCode: string;
  mcc: string;
  defaultCurrencyCode?: string | null;
  active: boolean;
  isShared: boolean;
}

export interface ReferenceCurrency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  decimalPrecision: number;
  active: boolean;
}

export interface ReferenceTimezone {
  id: string;
  identifier: string;
  displayName: string;
  utcOffset: string;
  region?: string | null;
}

export interface ReferenceLanguage {
  id: string;
  code: string;
  name: string;
  nativeName?: string | null;
}

let refCountriesPromise: Promise<ApiResponse<ReferenceCountry[]>> | null = null;
let refCurrenciesPromise: Promise<ApiResponse<ReferenceCurrency[]>> | null = null;
let refTimezonesPromise: Promise<ApiResponse<ReferenceTimezone[]>> | null = null;
let refLanguagesPromise: Promise<ApiResponse<ReferenceLanguage[]>> | null = null;

export const referenceApi = {
  async listCountries(search?: string): Promise<ApiResponse<ReferenceCountry[]>> {
    if (!search?.trim()) {
      if (!refCountriesPromise) {
        refCountriesPromise = apiClient<ReferenceCountry[]>("/reference/countries", { method: "GET" }).catch((err) => {
          refCountriesPromise = null;
          throw err;
        });
      }
      return refCountriesPromise;
    }
    return apiClient<ReferenceCountry[]>(`/reference/countries?search=${encodeURIComponent(search.trim())}`, {
      method: "GET",
    });
  },

  async listCurrencies(search?: string): Promise<ApiResponse<ReferenceCurrency[]>> {
    if (!search?.trim()) {
      if (!refCurrenciesPromise) {
        refCurrenciesPromise = apiClient<ReferenceCurrency[]>("/reference/currencies", { method: "GET" }).catch((err) => {
          refCurrenciesPromise = null;
          throw err;
        });
      }
      return refCurrenciesPromise;
    }
    return apiClient<ReferenceCurrency[]>(`/reference/currencies?search=${encodeURIComponent(search.trim())}`, {
      method: "GET",
    });
  },

  async listTimezones(search?: string): Promise<ApiResponse<ReferenceTimezone[]>> {
    if (!search?.trim()) {
      if (!refTimezonesPromise) {
        refTimezonesPromise = apiClient<ReferenceTimezone[]>("/reference/timezones", { method: "GET" }).catch((err) => {
          refTimezonesPromise = null;
          throw err;
        });
      }
      return refTimezonesPromise;
    }
    return apiClient<ReferenceTimezone[]>(`/reference/timezones?search=${encodeURIComponent(search.trim())}`, {
      method: "GET",
    });
  },

  async listLanguages(search?: string): Promise<ApiResponse<ReferenceLanguage[]>> {
    if (!search?.trim()) {
      if (!refLanguagesPromise) {
        refLanguagesPromise = apiClient<ReferenceLanguage[]>("/reference/languages", { method: "GET" }).catch((err) => {
          refLanguagesPromise = null;
          throw err;
        });
      }
      return refLanguagesPromise;
    }
    return apiClient<ReferenceLanguage[]>(`/reference/languages?search=${encodeURIComponent(search.trim())}`, {
      method: "GET",
    });
  },

  async getCountryMccs(countryId: string): Promise<ApiResponse<string[]>> {
    return apiClient<string[]>(`/reference/countries/${countryId}/mcc`, { method: "GET" });
  },

  async getCountryOperators(countryId: string, mcc?: string): Promise<ApiResponse<any[]>> {
    const qs = mcc ? `?mcc=${encodeURIComponent(mcc)}` : "";
    return apiClient<any[]>(`/reference/countries/${countryId}/operators${qs}`, { method: "GET" });
  },
};
