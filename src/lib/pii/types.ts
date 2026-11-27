export type EntityType =
  | 'email'
  | 'phone'
  | 'ipv4'
  | 'pan'
  | 'aadhaar'
  | 'credit_card';

export type RedactionMode = 'full' | 'partial' | 'pseudonym';

export type DocumentFormat = 'txt' | 'csv';

export interface DetectionCandidate {
  type: EntityType;
  value: string;
  start: number;
  end: number;
  validationNote: string;
}

export interface DetectionMatch extends DetectionCandidate {
  id: string;
  replacement: string;
  normalizedKey: string;
}

export interface RejectionStats {
  invalidCreditCards: number;
  invalidIpv4s: number;
  overlappingDiscarded: number;
}

export interface SanitizationResult {
  originalText: string;
  sanitizedText: string;
  mode: RedactionMode;
  matches: DetectionMatch[];
  counts: Record<EntityType, number>;
  totalMatches: number;
  uniquePseudonyms: number;
  rejections: RejectionStats;
}

export interface EntityMetadata {
  type: EntityType;
  label: string;
  shortLabel: string;
  pseudonymPrefix: string;
  patternSummary: string;
  partialExample: string;
  priority: number;
}

export interface ApiHealth {
  status: 'ok';
  service: string;
  version: string;
  timestamp: string;
}

export interface ApiConfig {
  version: string;
  processingLocation: 'browser-only';
  defaultRedactionMode: RedactionMode;
  supportedFormats: DocumentFormat[];
  maxFileSizeBytes: number;
  overlapResolutionPolicy: string;
  entities: EntityMetadata[];
  redactionModes: Array<{
    id: RedactionMode;
    label: string;
    description: string;
  }>;
}

export interface ApiPolicy {
  version: string;
  processingModel: string;
  dataRetention: 'none';
  serverContentAcceptance: false;
  pseudonymPersistence: string;
  guarantees: string[];
  disclaimers: string[];
}

export interface PromptLogEntry {
  id: string;
  timestamp: string;
  category: 'input' | 'scan' | 'mode' | 'export' | 'system';
  message: string;
}
