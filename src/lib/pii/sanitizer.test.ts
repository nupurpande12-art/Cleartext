import assert from 'node:assert/strict';
import { detectPii, resolveOverlaps } from './detector.ts';
import { PseudonymSession, sanitizeDocument } from './masking.ts';
import { SAMPLE_DOCUMENT_TEXT } from './sample.ts';
import { isValidCreditCard, isValidIpv4, isValidLuhn } from './validators.ts';

function runTests() {
  let passed = 0;

  function test(name: string, fn: () => void) {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  }

  test('Luhn validation accepts valid cards and rejects invalid 16-digit numbers', () => {
    assert.equal(isValidLuhn('4532015112830366'), true);
    assert.equal(isValidLuhn('4532015112830367'), false);
    assert.equal(isValidCreditCard('4532-0151-1283-0366'), true);
    assert.equal(isValidCreditCard('4532 0151 1283 0366'), true);
    assert.equal(isValidCreditCard('4532-0151-1283-0367'), false);
    assert.equal(isValidCreditCard('0000-0000-0000-0000'), false);
    assert.equal(isValidCreditCard('1234-5678-9012'), false);
  });

  test('IPv4 validation accepts 0-255 octets and rejects out-of-range octets', () => {
    assert.equal(isValidIpv4('192.168.14.22'), true);
    assert.equal(isValidIpv4('0.0.0.0'), true);
    assert.equal(isValidIpv4('255.255.255.255'), true);
    assert.equal(isValidIpv4('256.0.0.1'), false);
    assert.equal(isValidIpv4('999.168.1.400'), false);
    assert.equal(isValidIpv4('192.168.01.1'), false);
  });

  test('Invalid 16-digit card is rejected and never sliced into Aadhaar or phone', () => {
    const text = 'Batch ref: 4532-0151-1283-0367 should remain intact.';
    const { matches, rejections } = detectPii(text);
    assert.equal(matches.length, 0);
    assert.equal(rejections.invalidCreditCards, 1);
  });

  test('Invalid IPv4 is rejected and tracked without redaction', () => {
    const text = 'Malformed IP 999.168.1.400 vs valid IP 10.24.8.105.';
    const { matches, rejections } = detectPii(text);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].type, 'ipv4');
    assert.equal(matches[0].value, '10.24.8.105');
    assert.equal(rejections.invalidIpv4s, 1);
  });

  test('Sample document detects all 6 entity types accurately with exact counts', () => {
    const session = new PseudonymSession();
    const res = sanitizeDocument(SAMPLE_DOCUMENT_TEXT, 'pseudonym', session);

    assert.equal(res.counts.email, 3);
    assert.equal(res.counts.phone, 3);
    assert.equal(res.counts.ipv4, 3);
    assert.equal(res.counts.pan, 2);
    assert.equal(res.counts.aadhaar, 2);
    assert.equal(res.counts.credit_card, 2);
    assert.equal(res.totalMatches, 15);
    assert.equal(res.rejections.invalidCreditCards, 1);
    assert.equal(res.rejections.invalidIpv4s, 1);

    // Invalid 16-digit card and invalid IP must remain untouched in sanitized text
    assert.ok(res.sanitizedText.includes('4532-0151-1283-0367'));
    assert.ok(res.sanitizedText.includes('999.168.1.400'));

    // Repeated values reuse the exact same placeholder
    assert.equal((res.sanitizedText.match(/USER_01/g) || []).length, 2);
    assert.equal((res.sanitizedText.match(/USER_02/g) || []).length, 1);
    assert.equal((res.sanitizedText.match(/CARD_01/g) || []).length, 2);
    assert.equal((res.sanitizedText.match(/PAN_01/g) || []).length, 2);
    assert.equal((res.sanitizedText.match(/AADHAAR_01/g) || []).length, 2);
    assert.equal((res.sanitizedText.match(/IP_01/g) || []).length, 2);
    assert.equal((res.sanitizedText.match(/IP_02/g) || []).length, 1);
    assert.equal((res.sanitizedText.match(/PHONE_01/g) || []).length, 2);
    assert.equal((res.sanitizedText.match(/PHONE_02/g) || []).length, 1);
  });

  test('Full mask replaces every match with [REDACTED]', () => {
    const session = new PseudonymSession();
    const text = 'Contact priya@example.com or card 4532-0151-1283-0366.';
    const res = sanitizeDocument(text, 'full', session);
    assert.equal(res.sanitizedText, 'Contact [REDACTED] or card [REDACTED].');
  });

  test('Partial mask retains limited context for every entity type', () => {
    const session = new PseudonymSession();
    const text = [
      'Email: priya@example.com',
      'Phone: +91 98765 43210',
      'IP: 192.168.14.22',
      'PAN: ABCDE1234F',
      'Aadhaar: 2345 6789 0123',
      'Card: 4532-0151-1283-0366',
    ].join('\n');

    const res = sanitizeDocument(text, 'partial', session);
    assert.ok(res.sanitizedText.includes('p***@example.com'));
    assert.ok(res.sanitizedText.includes('+91 XXXXX X3210'));
    assert.ok(res.sanitizedText.includes('192.XXX.XXX.XXX'));
    assert.ok(res.sanitizedText.includes('AB*******F'));
    assert.ok(res.sanitizedText.includes('XXXX XXXX 0123'));
    assert.ok(res.sanitizedText.includes('XXXX-XXXX-XXXX-0366'));
  });

  test('Pseudonym session uses independent counters per entity type and clears on reset', () => {
    const session = new PseudonymSession();
    const first = sanitizeDocument(
      'a@example.com and b@example.com with PAN ABCDE1234F',
      'pseudonym',
      session
    );
    assert.ok(first.sanitizedText.includes('USER_01'));
    assert.ok(first.sanitizedText.includes('USER_02'));
    assert.ok(first.sanitizedText.includes('PAN_01'));

    session.reset();
    assert.equal(session.getUniqueCount(), 0);

    const second = sanitizeDocument('c@example.com', 'pseudonym', session);
    assert.equal(second.sanitizedText, 'USER_01');
  });

  test('Overlap resolution guarantees non-overlapping spans and prefers longest / highest specificity', () => {
    const { resolved, discardedCount } = resolveOverlaps([
      { type: 'phone', value: '1234567890', start: 0, end: 10, validationNote: 'phone' },
      { type: 'credit_card', value: '1234567890123456', start: 0, end: 16, validationNote: 'card' },
      { type: 'aadhaar', value: '123456789012', start: 2, end: 14, validationNote: 'aadhaar' },
    ]);

    assert.equal(resolved.length, 1);
    assert.equal(resolved[0].type, 'credit_card');
    assert.equal(discardedCount, 2);
  });

  test('CSV structure (commas, quotes, headers, newlines) is preserved during sanitization', () => {
    const session = new PseudonymSession();
    const csv = [
      'name,email,phone,pan,card',
      '"Priya Nair",priya@example.com,+91 98765 43210,ABCDE1234F,4532-0151-1283-0366',
      '"Repeat Row",priya@example.com,+91-98765-43210,ABCDE1234F,4532 0151 1283 0366',
    ].join('\n');

    const res = sanitizeDocument(csv, 'pseudonym', session);
    const lines = res.sanitizedText.split('\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[0], 'name,email,phone,pan,card');
    assert.equal(lines[1], '"Priya Nair",USER_01,PHONE_01,PAN_01,CARD_01');
    assert.equal(lines[2], '"Repeat Row",USER_01,PHONE_01,PAN_01,CARD_01');
  });

  console.log(`\nAll ${passed} PII engine verification tests passed.`);
}

runTests();
