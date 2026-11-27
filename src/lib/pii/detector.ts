import { ENTITY_DEFINITIONS } from './defaults';
import type { DetectionCandidate, RejectionStats } from './types';
import {
  digitsOnly,
  isValidAadhaarCandidate,
  isValidCreditCard,
  isValidEmail,
  isValidIpv4,
  isValidPan,
  isValidPhone,
} from './validators';

export interface DetectionOutput {
  matches: DetectionCandidate[];
  rejections: RejectionStats;
}

interface SpanRange {
  start: number;
  end: number;
}

function overlapsAny(start: number, end: number, ranges: SpanRange[]): boolean {
  return ranges.some((r) => start < r.end && end > r.start);
}

/**
 * Checks whether a numeric match is embedded inside a longer hyphen/digit token
 * (for example, preventing an invalid 16-digit card number from having 12 digits
 * sliced out as an Aadhaar or 10 digits sliced out as a phone number).
 */
function hasNumericTokenBoundary(text: string, start: number, end: number): boolean {
  const before = start > 0 ? text[start - 1] : '';
  const before2 = start > 1 ? text[start - 2] : '';
  const after = end < text.length ? text[end] : '';
  const after2 = end + 1 < text.length ? text[end + 1] : '';

  if (/\d/.test(before) || /\d/.test(after)) {
    return false;
  }
  if ((before === '-' || before === '.') && /\d/.test(before2)) {
    return false;
  }
  if ((after === '-' || after === '.') && /\d/.test(after2)) {
    return false;
  }
  return true;
}

/**
 * Scans text for all supported PII entities, validates candidates,
 * records rejected card/IPv4 counts (never values), and resolves overlapping spans.
 */
export function detectPii(text: string): DetectionOutput {
  if (!text) {
    return {
      matches: [],
      rejections: {
        invalidCreditCards: 0,
        invalidIpv4s: 0,
        overlappingDiscarded: 0,
      },
    };
  }

  const candidates: DetectionCandidate[] = [];
  const rejectedCardSpans: SpanRange[] = [];
  const rejectedIpv4Spans: SpanRange[] = [];

  // 1. Emails
  const emailRegex =
    /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}(?![A-Za-z0-9._%+-])/g;
  for (const match of text.matchAll(emailRegex)) {
    const value = match[0];
    const start = match.index ?? 0;
    const end = start + value.length;
    if (isValidEmail(value)) {
      candidates.push({
        type: 'email',
        value,
        start,
        end,
        validationNote: 'RFC-style email structure verified',
      });
    }
  }

  // 2. Credit cards (13-19 digits, allowing uniform single spaces or hyphens)
  // Match grouped card shapes or continuous 13-19 digit runs with clean numeric boundaries.
  const cardRegex =
    /(?<![\d.+-])(?:\d{4}(?:[ -]\d{4}){2,3}(?:[ -]\d{1,3})?|\d{4}[ -]\d{6}[ -]\d{4,5}|\d{13,19})(?![\d]|[-.]\d)/g;
  for (const match of text.matchAll(cardRegex)) {
    const value = match[0];
    const start = match.index ?? 0;
    const end = start + value.length;
    if (!hasNumericTokenBoundary(text, start, end)) {
      continue;
    }

    const digits = digitsOnly(value);
    if (digits.length < 13 || digits.length > 19) {
      continue;
    }

    if (isValidCreditCard(value)) {
      candidates.push({
        type: 'credit_card',
        value,
        start,
        end,
        validationNote: `Luhn mod-10 valid (${digits.length} digits)`,
      });
    } else {
      rejectedCardSpans.push({ start, end });
    }
  }

  // 3. IPv4 addresses (also track invalid dotted quads like 999.10.2.1)
  // Allow trailing sentence period (.) when not followed by another digit.
  const ipv4Regex = /(?<![0-9.])\d{1,3}(?:\.\d{1,3}){3}(?![0-9]|\.[0-9])/g;
  for (const match of text.matchAll(ipv4Regex)) {
    const value = match[0];
    const start = match.index ?? 0;
    const end = start + value.length;
    if (isValidIpv4(value)) {
      candidates.push({
        type: 'ipv4',
        value,
        start,
        end,
        validationNote: 'All 4 octets within 0–255',
      });
    } else {
      rejectedIpv4Spans.push({ start, end });
    }
  }

  // 4. Indian PAN (5 letters, 4 digits, 1 letter)
  const panRegex = /(?<![A-Za-z0-9])[A-Za-z]{5}\d{4}[A-Za-z](?![A-Za-z0-9])/g;
  for (const match of text.matchAll(panRegex)) {
    const value = match[0];
    const start = match.index ?? 0;
    const end = start + value.length;
    if (isValidPan(value)) {
      candidates.push({
        type: 'pan',
        value,
        start,
        end,
        validationNote: 'Format match only (5 letters, 4 digits, 1 letter)',
      });
    }
  }

  // 5. Aadhaar-like 12-digit values (XXXX XXXX XXXX, XXXX-XXXX-XXXX, or 12 digits)
  // Exclude candidates that fall inside a rejected 13-19 digit card candidate.
  const aadhaarRegex =
    /(?<![\d.+-])(?:\d{4} \d{4} \d{4}|\d{4}-\d{4}-\d{4}|\d{12})(?![\d]|[-.]\d)/g;
  for (const match of text.matchAll(aadhaarRegex)) {
    const value = match[0];
    const start = match.index ?? 0;
    const end = start + value.length;

    if (!hasNumericTokenBoundary(text, start, end)) {
      continue;
    }

    // Do not match a 12-digit slice of a longer space-separated 16-digit token
    const afterText = text.slice(end);
    if (/^ \d{1,4}(?:\b|$)/.test(afterText) && value.includes(' ')) {
      if (overlapsAny(start, end, rejectedCardSpans)) {
        continue;
      }
    }

    if (overlapsAny(start, end, rejectedCardSpans)) {
      continue;
    }

    if (isValidAadhaarCandidate(value)) {
      candidates.push({
        type: 'aadhaar',
        value,
        start,
        end,
        validationNote: 'Format match only (12-digit Aadhaar-like pattern)',
      });
    }
  }

  // 6. Phone numbers (international +CC formats and formatted/regional numbers)
  const phoneRegex =
    /(?<![A-Za-z0-9.+_-])(?:\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?\d(?:[\s.-]?\d){6,13}|\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}|\d{3}[\s.-]\d{3}[\s.-]\d{4}|\d{5}[\s-]\d{5}|0\d{2,4}[\s-]\d{6,8}|[6-9]\d{9})(?![A-Za-z0-9_-]|\.[A-Za-z0-9])/g;
  for (const match of text.matchAll(phoneRegex)) {
    const value = match[0];
    const start = match.index ?? 0;
    const end = start + value.length;

    if (!hasNumericTokenBoundary(text, start, end)) {
      continue;
    }

    // Prevent slicing invalid card numbers or invalid IPv4 addresses into phone matches
    if (overlapsAny(start, end, rejectedCardSpans) || overlapsAny(start, end, rejectedIpv4Spans)) {
      continue;
    }

    if (isValidPhone(value)) {
      candidates.push({
        type: 'phone',
        value,
        start,
        end,
        validationNote: value.startsWith('+')
          ? 'International phone format'
          : 'Regional phone format',
      });
    }
  }

  const { resolved, discardedCount } = resolveOverlaps(candidates);

  return {
    matches: resolved,
    rejections: {
      invalidCreditCards: rejectedCardSpans.length,
      invalidIpv4s: rejectedIpv4Spans.length,
      overlappingDiscarded: discardedCount,
    },
  };
}

/**
 * Deterministic overlap resolution:
 * 1. Longest span length wins (full match over nested substring).
 * 2. Higher entity specificity priority wins on equal length.
 * 3. Earlier start index breaks remaining ties.
 * Accepted matches are returned in ascending offset order so each span is redacted once.
 */
export function resolveOverlaps(candidates: DetectionCandidate[]): {
  resolved: DetectionCandidate[];
  discardedCount: number;
} {
  if (candidates.length <= 1) {
    return { resolved: [...candidates], discardedCount: 0 };
  }

  const sorted = [...candidates].sort((a, b) => {
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) {
      return lenDiff;
    }
    const prioDiff = ENTITY_DEFINITIONS[b.type].priority - ENTITY_DEFINITIONS[a.type].priority;
    if (prioDiff !== 0) {
      return prioDiff;
    }
    return a.start - b.start;
  });

  const accepted: DetectionCandidate[] = [];
  let discardedCount = 0;

  for (const candidate of sorted) {
    const hasConflict = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!hasConflict) {
      accepted.push(candidate);
    } else {
      discardedCount += 1;
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  return { resolved: accepted, discardedCount };
}
