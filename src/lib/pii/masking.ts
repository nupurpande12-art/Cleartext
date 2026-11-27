import { ENTITY_DEFINITIONS, ENTITY_ORDER } from './defaults';
import { detectPii } from './detector';
import type {
  DetectionMatch,
  EntityType,
  RedactionMode,
  SanitizationResult,
} from './types';
import { digitsOnly } from './validators';

/**
 * Normalizes a detected entity value so repeated identical values of the same
 * type map to the same pseudonym even across minor formatting differences
 * (e.g. email letter case or credit card spaces vs. hyphens).
 */
export function normalizeEntityValue(type: EntityType, value: string): string {
  switch (type) {
    case 'email':
      return value.trim().toLowerCase();
    case 'pan':
      return value.trim().toUpperCase();
    case 'credit_card':
    case 'aadhaar':
      return digitsOnly(value);
    case 'phone': {
      const trimmed = value.trim();
      const prefix = trimmed.startsWith('+') ? '+' : '';
      return `${prefix}${digitsOnly(trimmed)}`;
    }
    case 'ipv4':
      return value.trim();
  }
}

/**
 * In-memory pseudonym session scoped strictly to the active document.
 * Never persists to localStorage, sessionStorage, cookies, or any backend.
 */
export class PseudonymSession {
  private readonly maps: Record<EntityType, Map<string, string>>;
  private readonly counters: Record<EntityType, number>;

  constructor() {
    this.maps = {
      email: new Map(),
      phone: new Map(),
      ipv4: new Map(),
      pan: new Map(),
      aadhaar: new Map(),
      credit_card: new Map(),
    };
    this.counters = {
      email: 0,
      phone: 0,
      ipv4: 0,
      pan: 0,
      aadhaar: 0,
      credit_card: 0,
    };
  }

  public getOrCreate(type: EntityType, rawValue: string): string {
    const key = normalizeEntityValue(type, rawValue);
    const entityMap = this.maps[type];
    const existing = entityMap.get(key);
    if (existing) {
      return existing;
    }

    this.counters[type] += 1;
    const prefix = ENTITY_DEFINITIONS[type].pseudonymPrefix;
    const indexStr = String(this.counters[type]).padStart(2, '0');
    const token = `${prefix}_${indexStr}`;
    entityMap.set(key, token);
    return token;
  }

  public reset(): void {
    for (const type of ENTITY_ORDER) {
      this.maps[type].clear();
      this.counters[type] = 0;
    }
  }

  public getUniqueCount(): number {
    let total = 0;
    for (const type of ENTITY_ORDER) {
      total += this.maps[type].size;
    }
    return total;
  }
}

/**
 * Masks all digits except the final `keepLast` digits while preserving
 * non-digit separators (spaces, hyphens, parentheses).
 */
function maskDigitsPreserveLast(value: string, keepLast: number, keepLeadingPlusCode = false): string {
  const chars = Array.from(value);
  let startMaskIndex = 0;

  // Optionally preserve international country code like +91 or +1
  if (keepLeadingPlusCode && value.startsWith('+')) {
    const codeMatch = value.match(/^\+\d{1,3}/);
    if (codeMatch) {
      startMaskIndex = codeMatch[0].length;
    }
  }

  const digitIndices: number[] = [];
  for (let i = startMaskIndex; i < chars.length; i += 1) {
    if (/\d/.test(chars[i])) {
      digitIndices.push(i);
    }
  }

  const maskCount = Math.max(0, digitIndices.length - keepLast);
  for (let i = 0; i < maskCount; i += 1) {
    chars[digitIndices[i]] = 'X';
  }

  return chars.join('');
}

/**
 * Produces a partial mask that retains limited recognizable context.
 */
export function applyPartialMask(type: EntityType, value: string): string {
  switch (type) {
    case 'email': {
      const atIndex = value.indexOf('@');
      if (atIndex <= 0) {
        return '[REDACTED]';
      }
      const local = value.slice(0, atIndex);
      const domain = value.slice(atIndex + 1);
      return `${local[0]}***@${domain}`;
    }
    case 'credit_card':
      return maskDigitsPreserveLast(value, 4, false);
    case 'aadhaar':
      return maskDigitsPreserveLast(value, 4, false);
    case 'phone':
      return maskDigitsPreserveLast(value, 4, true);
    case 'ipv4': {
      const firstOctet = value.split('.')[0];
      return `${firstOctet}.XXX.XXX.XXX`;
    }
    case 'pan': {
      if (value.length !== 10) {
        return '[REDACTED]';
      }
      return `${value.slice(0, 2)}*******${value.slice(-1)}`;
    }
  }
}

export function applyRedaction(
  type: EntityType,
  value: string,
  mode: RedactionMode,
  session: PseudonymSession
): string {
  switch (mode) {
    case 'full':
      return '[REDACTED]';
    case 'partial':
      return applyPartialMask(type, value);
    case 'pseudonym':
      return session.getOrCreate(type, value);
  }
}

/**
 * Runs complete in-browser PII detection, validation, overlap resolution,
 * masking/pseudonymization, and entity counting.
 */
export function sanitizeDocument(
  text: string,
  mode: RedactionMode,
  session: PseudonymSession
): SanitizationResult {
  const { matches: rawMatches, rejections } = detectPii(text);

  const counts: Record<EntityType, number> = {
    email: 0,
    phone: 0,
    ipv4: 0,
    pan: 0,
    aadhaar: 0,
    credit_card: 0,
  };

  // Track unique pseudonyms active in this document snapshot
  const activePseudonymKeys = new Set<string>();
  const matches: DetectionMatch[] = [];
  const chunks: string[] = [];
  let cursor = 0;

  rawMatches.forEach((candidate, idx) => {
    counts[candidate.type] += 1;
    const normalizedKey = normalizeEntityValue(candidate.type, candidate.value);
    const replacement = applyRedaction(candidate.type, candidate.value, mode, session);

    if (mode === 'pseudonym') {
      activePseudonymKeys.add(`${candidate.type}:${normalizedKey}`);
    }

    chunks.push(text.slice(cursor, candidate.start));
    chunks.push(replacement);
    cursor = candidate.end;

    matches.push({
      ...candidate,
      id: `match-${idx}-${candidate.start}-${candidate.end}`,
      replacement,
      normalizedKey,
    });
  });

  chunks.push(text.slice(cursor));

  return {
    originalText: text,
    sanitizedText: chunks.join(''),
    mode,
    matches,
    counts,
    totalMatches: matches.length,
    uniquePseudonyms: activePseudonymKeys.size,
    rejections,
  };
}
