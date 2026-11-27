import type { ApiConfig, ApiPolicy, EntityMetadata, EntityType } from './types';

export const APP_VERSION = '1.0.0';
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ENTITY_ORDER: EntityType[] = [
  'email',
  'phone',
  'ipv4',
  'pan',
  'aadhaar',
  'credit_card',
];

export const ENTITY_DEFINITIONS: Record<EntityType, EntityMetadata> = {
  email: {
    type: 'email',
    label: 'Email address',
    shortLabel: 'Email',
    pseudonymPrefix: 'USER',
    patternSummary: 'Standard local@domain.tld format with domain label checks',
    partialExample: 'p***@example.com',
    priority: 6,
  },
  credit_card: {
    type: 'credit_card',
    label: 'Credit card',
    shortLabel: 'Card',
    pseudonymPrefix: 'CARD',
    patternSummary: '13–19 digits (spaces or hyphens) passing Luhn mod-10 validation',
    partialExample: 'XXXX-XXXX-XXXX-0366',
    priority: 5,
  },
  pan: {
    type: 'pan',
    label: 'Indian PAN',
    shortLabel: 'PAN',
    pseudonymPrefix: 'PAN',
    patternSummary: '5 letters, 4 digits, 1 letter (format match only)',
    partialExample: 'AB*******F',
    priority: 4,
  },
  aadhaar: {
    type: 'aadhaar',
    label: 'Aadhaar-like ID',
    shortLabel: 'Aadhaar',
    pseudonymPrefix: 'AADHAAR',
    patternSummary: '12 digits with optional spaces or hyphens (format match only)',
    partialExample: 'XXXX XXXX 0123',
    priority: 3,
  },
  ipv4: {
    type: 'ipv4',
    label: 'IPv4 address',
    shortLabel: 'IPv4',
    pseudonymPrefix: 'IP',
    patternSummary: 'Four decimal octets each strictly between 0 and 255',
    partialExample: '192.XXX.XXX.XXX',
    priority: 2,
  },
  phone: {
    type: 'phone',
    label: 'Phone number',
    shortLabel: 'Phone',
    pseudonymPrefix: 'PHONE',
    patternSummary: 'International (+CC) and regional phone formats (8–15 digits)',
    partialExample: '+91 XXXXX X3210',
    priority: 1,
  },
};

export const ENTITY_STYLE_CLASSES: Record<
  EntityType,
  {
    highlight: string;
    activeRing: string;
    swatch: string;
    labelText: string;
  }
> = {
  email: {
    highlight: 'bg-[#0AFF1F]/18 text-white border-b-2 border-[#0AFF1F] hover:bg-[#0AFF1F]/28',
    activeRing: 'ring-2 ring-white',
    swatch: 'bg-[#0AFF1F]',
    labelText: 'text-[#0AFF1F]',
  },
  phone: {
    highlight: 'bg-cyan-400/20 text-white border-b-2 border-cyan-400 hover:bg-cyan-400/30',
    activeRing: 'ring-2 ring-white',
    swatch: 'bg-cyan-400',
    labelText: 'text-cyan-300',
  },
  ipv4: {
    highlight: 'bg-violet-400/22 text-white border-b-2 border-violet-400 hover:bg-violet-400/32',
    activeRing: 'ring-2 ring-white',
    swatch: 'bg-violet-400',
    labelText: 'text-violet-300',
  },
  pan: {
    highlight: 'bg-white/16 text-white border-b-2 border-[#CECECE] hover:bg-white/26',
    activeRing: 'ring-2 ring-[#0AFF1F]',
    swatch: 'bg-[#CECECE]',
    labelText: 'text-[#CECECE]',
  },
  aadhaar: {
    highlight: 'bg-amber-400/20 text-white border-b-2 border-amber-400 hover:bg-amber-400/30',
    activeRing: 'ring-2 ring-white',
    swatch: 'bg-amber-400',
    labelText: 'text-amber-300',
  },
  credit_card: {
    highlight: 'bg-rose-500/24 text-white border-b-2 border-rose-400 hover:bg-rose-500/34',
    activeRing: 'ring-2 ring-white',
    swatch: 'bg-rose-400',
    labelText: 'text-rose-300',
  },
};

export const DEFAULT_API_CONFIG: ApiConfig = {
  version: APP_VERSION,
  processingLocation: 'browser-only',
  defaultRedactionMode: 'partial',
  supportedFormats: ['txt', 'csv'],
  maxFileSizeBytes: MAX_FILE_SIZE_BYTES,
  overlapResolutionPolicy:
    'Longest validated span wins; ties break by entity specificity (Email > Credit Card > PAN > Aadhaar > IPv4 > Phone), then earliest offset. Every character span is counted and redacted at most once.',
  entities: ENTITY_ORDER.map((type) => ENTITY_DEFINITIONS[type]),
  redactionModes: [
    {
      id: 'full',
      label: 'Full mask',
      description: 'Replace every detected match with [REDACTED].',
    },
    {
      id: 'partial',
      label: 'Partial mask',
      description: 'Retain limited context such as XXXX-XXXX-XXXX-0366 or p***@example.com.',
    },
    {
      id: 'pseudonym',
      label: 'Consistent pseudonymization',
      description: 'Map repeated identical values of the same type to the same in-memory placeholder (e.g. USER_01, CARD_01).',
    },
  ],
};

export const DEFAULT_API_POLICY: ApiPolicy = {
  version: APP_VERSION,
  processingModel: 'All text inspection, validation, redaction, pseudonymization, and file export run locally in your browser.',
  dataRetention: 'none',
  serverContentAcceptance: false,
  pseudonymPersistence:
    'Pseudonym mappings are held strictly in browser memory for the active document and are cleared whenever you clear text, load a new file, load the sample, or close the tab. Nothing is written to local storage, cookies, or any server.',
  guarantees: [
    'Raw text, uploaded files, filenames, detected values, pseudonym mappings, and sanitized output never leave your browser.',
    'The backend serves only static application files and three read-only metadata endpoints (/api/health, /api/config, /api/policy).',
    'The backend rejects request bodies on API routes and never logs user content.',
    'Sanitization continues working offline or whenever the backend is unreachable.',
  ],
  disclaimers: [
    'Format matching does not prove that a detected PAN or Aadhaar-like number is genuine, active, or officially issued.',
    'Pattern-based detection can miss unusual, obfuscated, or non-standard formats and may occasionally flag benign identifiers that share a sensitive pattern.',
    'Always review the highlighted original and sanitized output before sharing documents externally.',
  ],
};
