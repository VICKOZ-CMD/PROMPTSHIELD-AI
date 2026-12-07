export type ApiErrorShape = {
  code?: string;
  message?: string;
  errors?: unknown[];
};

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: unknown[];

  constructor(status: number, message: string, code?: string, errors?: unknown[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("ps_token");
}

export function setToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem("ps_token", token);
}

export function clearToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("ps_token");
}

async function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  if (auth) {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, cache: "no-store" });
  } catch (e) {
    throw new ApiError(0, "Cannot reach backend API. Make sure FastAPI is running on " + API_BASE_URL);
  }

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const detail = data?.detail;
    const msg = (typeof detail === "string" ? detail : detail?.message) || data?.message || `Request failed (${res.status})`;
    const code = typeof detail === "object" ? detail?.code : undefined;
    const errors = typeof detail === "object" ? detail?.errors : undefined;
    throw new ApiError(res.status, msg, code, errors);
  }
  return data as T;
}

// ---- Types (aligned to backend contract) ----
export type User = { id: string; email: string; full_name: string; role: string; created_at: string };
export type LoginResponse = { access_token: string; token_type: string; expires_in: number; user: User };

export type Finding = {
  id: string; type: string; severity: "LOW"|"MEDIUM"|"HIGH"|"CRITICAL"; confidence: number;
  title: string; description: string; evidence: string; matched_pattern: string;
  start_index: number | null; end_index: number | null; recommendation: string;
};
export type ScanResponse = {
  scan_id: string; timestamp: string;
  input: { prompt_length: number; prompt_sha256: string; source?: string | null; model_target?: string | null };
  decision: { action: "ALLOW"|"WARN"|"REDACT"|"BLOCK"; risk_score: number; risk_level: "LOW"|"MEDIUM"|"HIGH"|"CRITICAL"; confidence: number; policy_version: string; explanation: string };
  findings: Finding[];
  categories: Record<string, { detected: boolean; score: number; finding_count: number }>;
  redaction: { applied: boolean; original_length: number; redacted_prompt: string | null; redacted_items: Array<{type:string;label:string;start_index:number|null;end_index:number|null;replacement:string}> };
  llm_analysis: { provider: string; model: string; status: "completed"|"skipped"|"error"; summary?: string | null; suggested_risk_label?: string | null; latency_ms?: number | null; error?: string | null };
  engine: { mode: "deterministic"|"hybrid"; deterministic_version: string; llm_used: boolean; processing_ms: number };
};
export type ScanListItem = {
  scan_id: string; timestamp: string; prompt_preview: string; prompt_length: number;
  action: "ALLOW"|"WARN"|"REDACT"|"BLOCK"; risk_score: number; risk_level: "LOW"|"MEDIUM"|"HIGH"|"CRITICAL";
  finding_count: number; top_category?: string | null; source?: string | null;
};
export type ScanListResponse = { items: ScanListItem[]; total: number; limit: number; offset: number };
export type AnalyticsResponse = { total_scans:number; blocked:number; redacted:number; warned:number; allowed:number; average_risk_score:number; by_action:Record<string,number>; by_risk_level:Record<string,number>; by_category:Record<string,number>; };
export type ThreatOut = { id:string; scan_id?:string|null; created_at:string; category:string; severity:"LOW"|"MEDIUM"|"HIGH"|"CRITICAL"; status:string; action:"ALLOW"|"WARN"|"REDACT"|"BLOCK"; title:string; description:string; source?:string|null; evidence_preview?:string|null; };
export type RedactResponse = { original_length:number; redacted_text:string; applied:boolean; items:Array<any>; findings_count:number };
export type EvaluationRun = { id:string; created_at:string; suite_name:string; total_cases:number; passed_cases:number; failed_cases:number; pass_rate:number; summary:any; results:Array<{case_id:string;category:string;expected_action:string;actual_action:string;passed:boolean;risk_score:number;risk_level:string}>; };
export type EvaluationListResponse = { items: EvaluationRun[]; total:number; limit:number; offset:number };
export type ProviderOut = { id:string; provider:string; name:string; base_url?:string|null; model?:string|null; enabled:boolean; is_default:boolean; config:any; created_at:string; updated_at:string };
export type PolicyOut = { id:string; name:string; version:string; description:string; is_default:boolean; config:any; created_at:string; updated_at:string };
export type HealthResponse = { status:string; service:string; version:string; timestamp:string; checks: Record<string, any> };

// ---- API methods ----
export type PlaygroundStage = { name: string; status: "queued"|"running"|"completed"|"failed"|"skipped"|"blocked"; detail?: string | null; latency_ms?: number | null };
export type PlaygroundResponse = {
  run_id: string; timestamp: string; model: string; stages: PlaygroundStage[];
  input_scan: ScanResponse; llm_response?: string | null; output_scan?: ScanResponse | null;
  final_action: "ALLOW"|"WARN"|"REDACT"|"BLOCK"; final_risk_level: "LOW"|"MEDIUM"|"HIGH"|"CRITICAL";
  final_text?: string | null; blocked: boolean; message: string;
};
export const api = {
  health: () => request<HealthResponse>("/health", {}, false),
  register: (body: {email:string; password:string; full_name:string}) => request<User>("/api/v1/auth/register", {method:"POST", body: JSON.stringify(body)}, false),
  login: async (body: {email:string; password:string}) => {
    const data = await request<LoginResponse>("/api/v1/auth/login", {method:"POST", body: JSON.stringify(body)}, false);
    setToken(data.access_token);
    return data;
  },
  me: () => request<User>("/api/v1/auth/me"),
  logout: () => { clearToken(); },
  scan: (body: {prompt:string; context?:{source?:string; model_target?:string; metadata?:Record<string,string>}; options?:{include_llm_analysis?:boolean; redact?:boolean}}) =>
    request<ScanResponse>("/api/v1/scan", {method:"POST", body: JSON.stringify(body)}),
  listScans: (params?: {limit?:number; offset?:number}) => {
    const q = new URLSearchParams();
    if (params?.limit) q.set("limit", String(params.limit));
    if (params?.offset) q.set("offset", String(params.offset));
    const qs = q.toString();
    return request<ScanListResponse>(`/api/v1/scans${qs ? `?${qs}` : ""}`);
  },
  getScan: (id: string) => request<ScanResponse>(`/api/v1/scans/${encodeURIComponent(id)}`),
  analytics: () => request<AnalyticsResponse>("/api/analytics"),
  threats: (params?: {limit?:number; severity?:string; category?:string}) => {
    const q = new URLSearchParams();
    if (params?.limit) q.set("limit", String(params.limit));
    if (params?.severity) q.set("severity", params.severity);
    if (params?.category) q.set("category", params.category);
    const qs = q.toString();
    return request<ThreatOut[]>(`/api/threats${qs ? `?${qs}` : ""}`);
  },
  redact: (text: string) => request<RedactResponse>("/api/redact", {method:"POST", body: JSON.stringify({text})}),
  evaluations: () => request<EvaluationListResponse>("/api/evaluations"),
  runEvaluation: (suite_name="defensive-basic") => request<EvaluationRun>("/api/evaluations", {method:"POST", body: JSON.stringify({suite_name})}),
  providers: () => request<ProviderOut[]>("/api/providers"),
  policies: () => request<PolicyOut[]>("/api/policies"),
  playgroundRun: (body: {prompt:string; model?:string; source?:string; include_llm_response?:boolean}) =>
    request<PlaygroundResponse>("/api/v1/playground/run", {method:"POST", body: JSON.stringify(body)}),
  threatRules: () => request<any[]>("/api/threat-rules"),
  createThreatRule: (body: {name:string; pattern:string; is_regex:boolean; category:string; severity:string; action:string; enabled:boolean}) =>
    request<any>("/api/threat-rules", {method:"POST", body: JSON.stringify(body)}),
  deleteThreatRule: (id: string) => request<any>(`/api/threat-rules/${encodeURIComponent(id)}`, {method:"DELETE"}),
  getDefaultPolicy: () => request<any>("/api/policy/default"),
  updateDefaultPolicy: (body: {allow_max_score:number; warn_max_score:number; redact_max_score:number; block_min_score:number}) =>
    request<any>("/api/policy/default", {method:"PUT", body: JSON.stringify(body)}),
};


