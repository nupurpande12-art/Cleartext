/**
 * Realistic noisy sample text containing:
 * - Repeated PII values across lines (email, phone, IPv4, PAN, valid credit card)
 * - A Luhn-valid 16-digit credit card number (4532-0151-1283-0366, repeated with spaces)
 * - An invalid 16-digit number that fails Luhn (4532-0151-1283-0367) — must NOT be redacted
 * - Valid IPv4 (192.168.14.22) and invalid IPv4 (999.168.1.400) — invalid IP must NOT be redacted
 * - Indian PAN (ABCDE1234F, repeated) and Aadhaar-like 12-digit value (2345 6789 0123)
 * - International phone numbers (+91 98765 43210 repeated, +1 (415) 555-0192)
 */
export const SAMPLE_DOCUMENT_TEXT = `INCIDENT HANDOFF #INC-2026-4419 (Escalation Desk)
Timestamp: 2026-11-26T14:22:08Z | Region: AP-South | Build: v2.14.3

1. Reporter & Escalation Contacts
Primary contact: Priya Nair <priya.nair@acme-ops.example>
Callback phone: +91 98765 43210 (alt US bridge: +1 (415) 555-0192)
Secondary reviewer: audit.desk@northstar.org
Follow-up CC: priya.nair@acme-ops.example | Confirmed mobile: +91-98765-43210

2. KYC & Billing Verification Notes
Customer PAN on ticket: ABCDE1234F (re-verified as ABCDE1234F in billing log)
Aadhaar-like reference: 2345 6789 0123 (secondary copy: 2345-6789-0123)
Valid card on file (Luhn OK): 4532-0151-1283-0366
Same card repeated in receipt: 4532 0151 1283 0366
Corrupted 16-digit batch ref (invalid Luhn, keep intact): 4532-0151-1283-0367

3. Network Trace Snippet
Origin node: 192.168.14.22 -> Edge gateway: 10.24.8.105
Retry logged from 192.168.14.22 after malformed header 999.168.1.400 (out-of-range octets)
Ticket queue ID: 88412 | Reference code: INV-90421-B`;
