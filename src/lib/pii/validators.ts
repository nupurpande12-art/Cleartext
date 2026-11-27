/**
 * Pure validation utilities for Cleartext PII entity candidates.
 * Every validator operates purely on in-memory strings with zero side effects.
 */

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Standard Luhn mod-10 checksum algorithm.
 */
export function isValidLuhn(digits: string): boolean {
  if (!/^\d+$/.test(digits) || digits.length < 13 || digits.length > 19) {
    return false;
  }

  // Reject sequences composed of a single repeated digit (e.g., 0000000000000000)
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = digits.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Validates a credit card candidate:
 * - 13 to 19 digits
 * - Starts with a valid non-zero payment network leading digit (1-9)
 * - Uses consistent separators (spaces, hyphens, or none)
 * - Passes Luhn mod-10 checksum
 */
export function isValidCreditCard(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^\d(?:[\d -]*\d)$/.test(trimmed)) {
    return false;
  }

  // Reject mixed separators or consecutive separators (e.g. "4532--1488" or "4532-1488 0343")
  if (/[ -]{2,}/.test(trimmed)) {
    return false;
  }
  const hasSpaces = trimmed.includes(' ');
  const hasHyphens = trimmed.includes('-');
  if (hasSpaces && hasHyphens) {
    return false;
  }

  const digits = digitsOnly(trimmed);
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  if (digits.startsWith('0')) {
    return false;
  }

  return isValidLuhn(digits);
}

/**
 * Validates a dotted IPv4 address.
 * Each of the 4 octets must be a decimal integer in 0..255 with no multi-digit leading zeros.
 */
export function isValidIpv4(raw: string): boolean {
  const parts = raw.split('.');
  if (parts.length !== 4) {
    return false;
  }

  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return false;
    }
    if (part.length > 1 && part.startsWith('0')) {
      return false;
    }
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) {
      return false;
    }
  }

  return true;
}

/**
 * Validates an email address candidate beyond basic regex matching.
 */
export function isValidEmail(raw: string): boolean {
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0 || atIndex !== raw.lastIndexOf('@')) {
    return false;
  }

  const local = raw.slice(0, atIndex);
  const domain = raw.slice(atIndex + 1);

  if (local.length > 64 || domain.length > 253) {
    return false;
  }

  if (
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    domain.includes('..')
  ) {
    return false;
  }

  const labels = domain.split('.');
  if (labels.length < 2) {
    return false;
  }

  const tld = labels[labels.length - 1];
  if (!/^[A-Za-z]{2,24}$/.test(tld)) {
    return false;
  }

  for (const label of labels) {
    if (!label || label.length > 63 || label.startsWith('-') || label.endsWith('-')) {
      return false;
    }
  }

  return true;
}

/**
 * Validates Indian PAN format: 5 letters, 4 digits, 1 letter.
 * Note: Format validation does NOT prove the PAN is officially issued or genuine.
 */
export function isValidPan(raw: string): boolean {
  return /^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(raw);
}

/**
 * Validates Aadhaar-like 12-digit values allowing common spaces or hyphens.
 * Accepts "XXXX XXXX XXXX", "XXXX-XXXX-XXXX", or "XXXXXXXXXXXX".
 * Rejects all-identical digit sequences (e.g. 0000 0000 0000).
 * Note: Format validation does NOT prove the value is a genuine Aadhaar number.
 */
export function isValidAadhaarCandidate(raw: string): boolean {
  const matchesFormat =
    /^\d{4} \d{4} \d{4}$/.test(raw) ||
    /^\d{4}-\d{4}-\d{4}$/.test(raw) ||
    /^\d{12}$/.test(raw);

  if (!matchesFormat) {
    return false;
  }

  const digits = digitsOnly(raw);
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  return true;
}

/**
 * Validates phone number candidates including common international formats.
 * Rejects dates, IPv4-like quads, balanced-paren violations, and Aadhaar 4-4-4 shapes.
 */
export function isValidPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }

  // Check balanced parentheses
  const openParens = (trimmed.match(/\(/g) || []).length;
  const closeParens = (trimmed.match(/\)/g) || []).length;
  if (openParens !== closeParens || openParens > 1) {
    return false;
  }

  // Reject IPv4-like dotted quads (e.g., 192.168.10.22)
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(trimmed)) {
    return false;
  }

  // Reject ISO dates or slash dates
  if (/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(trimmed)) {
    return false;
  }

  // Reject 4-4-4 Aadhaar-like grouping unless prefixed with '+'
  if (!trimmed.startsWith('+') && /^\d{4}[ -]\d{4}[ -]\d{4}$/.test(trimmed)) {
    return false;
  }

  const digits = digitsOnly(trimmed);
  const isInternational = trimmed.startsWith('+');

  if (isInternational) {
    // E.164 international phone numbers: 8 to 15 digits
    if (digits.length < 8 || digits.length > 15) {
      return false;
    }
  } else {
    // Local/national phone numbers: 10 to 12 digits
    if (digits.length < 10 || digits.length > 12) {
      return false;
    }
  }

  // Reject all identical digits
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  // Reject unformatted 12-digit numbers (treated as Aadhaar-like candidates)
  if (!isInternational && /^\d{12}$/.test(trimmed)) {
    return false;
  }

  return true;
}
