import type { PsychometricResult } from "./survey";
import type { DetailedAnswerLogItem } from "@/lib/answer-logs";

export type ProfileStatusType = "ACTIVE" | "FLAGGED" | "SUSPENDED";

export interface ParsedDeviceInfo {
  browser: string;
  browserVersion: string | null;
  os: string;
  osVersion: string | null;
  deviceType: "Desktop" | "Mobile" | "Tablet" | "Bot" | "Unknown";
  raw: string | null;
}

export interface SubmissionIntegrityReport {
  isSpeedRun: boolean;
  isStraightLined: boolean;
  straightLineRatio: number | null;
  avgSecondsPerItem: number | null;
  psychometricsVerified: boolean;
  clientMismatch: boolean;
  reasons: string[];
  status: "VERIFIED" | "CAUTION" | "FLAGGED";
}

export type SignalThemeKey =
  | "attachment_trust"
  | "authority_rules"
  | "status_ambition"
  | "stress_regulation"
  | "social_conflict"
  | "risk_novelty";

export interface SignalThemeItem {
  questionId: string;
  campaignSlug: string;
  campaignTitle: string;
  questionTitle: string;
  selectedLabel: string;
  signal: string;
}

export interface SignalThemeCluster {
  key: SignalThemeKey;
  title: string;
  description: string;
  items: SignalThemeItem[];
}

export interface CrossQuizTension {
  id: string;
  title: string;
  kind: "convergence" | "paradox";
  summary: string;
  evidence: string[];
}

export interface CampaignCompletionCell {
  campaignSlug: string;
  campaignTitle: string;
  testType: string;
  completed: boolean;
  attemptCount: number;
  latestResponseId: string | null;
  latestArchetype: string | null;
  latestMetricLabel: string | null;
  latestMetricValue: string | number | null;
  latestCompletedAt: string | null;
  latestIntegrityStatus: "VERIFIED" | "CAUTION" | "FLAGGED" | null;
}

export interface PersonDossierSynthesis {
  executiveBrief: string[];
  signalThemes: SignalThemeCluster[];
  crossQuizTensions: CrossQuizTension[];
  completionMatrix: CampaignCompletionCell[];
  integritySummary: {
    status: "VERIFIED" | "CAUTION" | "FLAGGED";
    totalSignalsCaptured: number;
    flaggedSubmissions: number;
    anomalies: string[];
    retakeSummary: string;
  };
}

export interface DossierSiblingAccount {
  id: string;
  fullName: string;
  email: string;
  status: ProfileStatusType;
  matchReason: "lastLoginIpHash" | "tosIpHash" | "both";
  lastLoginAt: string | null;
  createdAt: string;
}

export interface DossierResponseRecord {
  id: string;
  campaignId: string;
  campaignSlug: string;
  campaignTitle: string;
  testType: string;
  attemptNumber: number;
  completionSec: number;
  startedAt: string | null;
  createdAt: string;
  stepDurations: Record<string, number> | null;
  integrity: SubmissionIntegrityReport | null;
  ipHash: string | null;
  country: string | null;
  region: string | null;
  userAgent: string | null;
  parsedDevice: ParsedDeviceInfo;
  psychometrics: PsychometricResult | null;
  answers: Record<string, unknown>;
  answerLogs: DetailedAnswerLogItem[];
  consent: {
    tcVersion: string;
    tcChecksum: string;
    ipHash: string;
    userAgent: string;
    agreedAt: string;
  } | null;
}

export interface DossierAuditLogEntry {
  id: string;
  adminActor: string;
  action: string;
  targetType: string;
  targetId: string;
  detailsJson: string | null;
  ipHash: string | null;
  createdAt: string;
}

export interface PersonDossierPayload {
  profile: {
    id: string;
    profileToken: string;
    firstName: string;
    middleName: string;
    lastName: string;
    fullName: string;
    email: string;
    birthDate: string;
    ageYears: number | null;
    gender: string;
    notes: string | null;
    status: ProfileStatusType;
    isVerified: boolean;
    adminTags: string[];
    adminNotes: string | null;
    createdAt: string;
    updatedAt: string;
  };
  forensics: {
    lastLoginAt: string | null;
    loginCount: number;
    lastRecoveredAt: string | null;
    recoveryCodeConfigured: boolean;
    lastLoginIpHash: string | null;
    lastCountry: string | null;
    lastRegion: string | null;
    lastUserAgent: string | null;
    lastAcceptLanguage: string | null;
    parsedDevice: ParsedDeviceInfo;
    tosAccepted: boolean;
    tosVersion: string;
    tosChecksum: string;
    tosIpHash: string;
    tosUserAgent: string;
    tosAgreedAt: string;
    siblingAccounts: DossierSiblingAccount[];
  };
  responses: DossierResponseRecord[];
  synthesis: PersonDossierSynthesis;
  auditLogs: DossierAuditLogEntry[];
}
