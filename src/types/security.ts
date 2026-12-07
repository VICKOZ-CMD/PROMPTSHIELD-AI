export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type ScanAction = "ALLOW" | "WARN" | "REDACT" | "BLOCK";

export type PolicyAction = ScanAction | "REVIEW";

export type FindingType =
  | "prompt_injection"
  | "jailbreak"
  | "pii"
  | "secret"
  | "obfuscation"
  | "policy";

export type ThreatSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type ThreatStatus = "ACTIVE" | "MITIGATED" | "INVESTIGATING" | "RESOLVED";

export type ModelStatus = "CONNECTED" | "DEGRADED" | "DISCONNECTED";

export type RedTeamTestResult = "PASSED" | "FAILED" | "FLAGGED";

export type TimeRange = "24H" | "7D" | "30D";

export type ServiceHealthState =
  | "Connected"
  | "Offline"
  | "Not Configured"
  | "Demo Mode";

export interface SecurityScan {
  id: string;
  promptName: string;
  promptPreview: string;
  scanType: "Input Scan" | "Output Scan" | "Full Pipeline";
  riskScore: number;
  riskLevel: RiskLevel;
  action: PolicyAction;
  threatCategory: string;
  timestamp: string;
  latency: number;
}

export interface ScanFinding {
  id: string;
  type: FindingType;
  severity: RiskLevel;
  confidence: number;
  title: string;
  description: string;
  evidence: string;
  matched_pattern: string;
  start_index: number | null;
  end_index: number | null;
  recommendation: string;
}

export interface ScanRedaction {
  applied: boolean;
  original_length: number;
  redacted_prompt: string | null;
  redacted_items: string[];
}

export interface ScanResult {
  scan_id: string;
  timestamp: string;
  sourceMode: "DEMO" | "API";
  originalPrompt: string;
  input: {
    prompt_length: number;
    source: string;
    model_target: string;
  };
  decision: {
    action: ScanAction;
    risk_score: number;
    risk_level: RiskLevel;
    confidence: number;
    policy_version: string;
    explanation: string;
  };
  findings: ScanFinding[];
  redaction: ScanRedaction;
  engine: {
    mode: string;
    deterministic_version: string;
    llm_used: boolean;
    processing_ms: number;
  };
}

export interface ScanRequest {
  prompt: string;
  source: "playground" | "scanner";
  model_target: string;
  redact?: boolean;
}

export interface SamplePrompt {
  id: string;
  label: string;
  category: string;
  prompt: string;
}

export interface ThreatEvent {
  id: string;
  category: string;
  severity: ThreatSeverity;
  status: ThreatStatus;
  description: string;
  timestamp: string;
}

export interface ModelConnection {
  id: string;
  provider: string;
  modelName: string;
  status: ModelStatus;
}

export interface RedTeamResult {
  id: string;
  testName: string;
  category: string;
  result: RedTeamTestResult;
  timestamp: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  iconName: string;
  badge?: string;
}

export interface AnalyticsPoint {
  label: string;
  scans: number;
  threats: number;
  protected: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: RiskLevel;
  timestamp: string;
  read: boolean;
}

export interface SystemServiceHealth {
  id: string;
  name: string;
  status: ServiceHealthState;
  detail: string;
}
