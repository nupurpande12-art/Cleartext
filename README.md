# Cleartext

**Cleartext** is a browser-based personally identifiable information (PII) sanitizer for `.txt` and `.csv` documents. Paste text or drop a local file to detect sensitive entities, inspect highlights alongside the sanitized output, choose a redaction strategy, and download the cleaned file in its original format.

## What runs in the browser vs. on the backend

### Runs 100% in your browser
- **File reading & format validation**: `.txt` and `.csv` files are read locally with the browser's `FileReader` API.
- **PII detection & classification**: Pattern scanning for email addresses, international and regional phone numbers, IPv4 addresses, Indian PAN values, Aadhaar-like 12-digit values, and credit card numbers.
- **Validation & overlap resolution**: Credit card Luhn mod-10 checks, IPv4 `0–255` octet checks, and deterministic non-overlapping span resolution.
- **Masking & consistent pseudonymization**: Full masking (`[REDACTED]`), partial masking (`XXXX-XXXX-XXXX-0366`, `p***@example.com`), and in-memory consistent pseudonymization (`USER_01`, `CARD_01`, `PHONE_01`, `IP_01`, `PAN_01`, `AADHAAR_01`).
- **Prompt log & file export**: Local processing step log (recording only non-sensitive counts and actions) and client-side `Blob` download preserving `.txt` or `.csv`.
- **Zero persistence**: Raw text, detected values, filenames, sanitized output, and pseudonym maps are never saved to `localStorage`, `sessionStorage`, cookies, or sent over the network. Pseudonym mappings live strictly in memory for the current document and reset when you clear text, load the sample, or upload a new file.

### Runs on the minimal backend (`server.ts`)
- Serves the built frontend assets and exposes **only three read-only, non-sensitive metadata endpoints**:
  - `GET /api/health` — service status and version.
  - `GET /api/config` — supported entity types, overlap resolution policy, and feature settings.
  - `GET /api/policy` — privacy guarantees, retention policy (`none`), and accuracy disclaimers.
- Rejects non-GET methods (`405`), request bodies (`400`), unexpected query parameters (`400`), and disallowed CORS origins (`403`).
- Never parses or logs request bodies or user content.
- If the backend is offline or unreachable, Cleartext automatically falls back to built-in local configuration and continues sanitizing documents without interruption.

## Accuracy notice

Format matching cannot prove that a detected PAN or Aadhaar-like number is genuine or officially issued. Pattern-based detection can also miss unusual or obfuscated formats and occasionally flag benign identifiers that resemble sensitive patterns. Always review the highlighted original and sanitized output before sharing documents externally.

## Setup & commands

### Prerequisites
- Node.js 20+ and npm

### Install dependencies
```bash
npm install
```

### Run in development (port 3000)
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### Build & run for production
```bash
npm run build
NODE_ENV=production npm start
```

### Run checks & automated tests
```bash
npm run lint
npm test
```

## Environment variables

See `.env.example` for optional non-secret runtime settings:
- `PORT` — server port (default `3000`).
- `APP_URL` — public origin URL added to the CORS allowlist.
- `ALLOWED_ORIGINS` — optional comma-separated list of additional allowed CORS origins.
