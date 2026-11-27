import { MAX_FILE_SIZE_BYTES } from './pii/defaults';
import type { DocumentFormat } from './pii/types';

export interface ParsedFileResult {
  content: string;
  format: DocumentFormat;
  displayLabel: string;
  sizeBytes: number;
}

const ALLOWED_EXTENSIONS: Record<string, DocumentFormat> = {
  '.txt': 'txt',
  '.csv': 'csv',
};

const ALLOWED_MIME_TYPES = new Set([
  '',
  'text/plain',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
]);

export function detectFormatFromFilename(filename: string): DocumentFormat | null {
  const lower = filename.trim().toLowerCase();
  for (const [ext, format] of Object.entries(ALLOWED_EXTENSIONS)) {
    if (lower.endsWith(ext)) {
      return format;
    }
  }
  return null;
}

/**
 * Validates and reads a user-selected .txt or .csv file strictly inside the browser.
 * Never uploads the file or filename anywhere.
 */
export async function readLocalDocumentFile(
  file: File,
  maxBytes: number = MAX_FILE_SIZE_BYTES
): Promise<ParsedFileResult> {
  const format = detectFormatFromFilename(file.name);
  if (!format) {
    throw new Error(
      'Unsupported file type. Please choose a plain text (.txt) or comma-separated values (.csv) file.'
    );
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error(
      'This file does not appear to be plain text or CSV. Only .txt and .csv files are supported.'
    );
  }

  if (file.size === 0) {
    throw new Error('The selected file is empty. Please choose a file containing text.');
  }

  if (file.size > maxBytes) {
    const limitMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`File exceeds the ${limitMb} MB browser processing limit.`);
  }

  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not decode file contents as UTF-8 text.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Failed to read the file locally. Check file permissions and try again.'));
    };
    reader.onabort = () => {
      reject(new Error('File reading was interrupted.'));
    };
    try {
      reader.readAsText(file, 'utf-8');
    } catch {
      reject(new Error('Unable to start reading the selected file.'));
    }
  });

  // Reject binary files disguised with .txt/.csv extensions (contains NUL bytes)
  if (content.includes('\u0000')) {
    throw new Error('Binary content detected. Please upload a valid UTF-8 .txt or .csv file.');
  }

  return {
    content,
    format,
    displayLabel: file.name,
    sizeBytes: file.size,
  };
}

/**
 * Builds a safe local download filename preserving the .txt or .csv extension.
 */
export function buildSanitizedDownloadName(
  sourceFilename: string | null,
  format: DocumentFormat
): string {
  const ext = `.${format}`;
  if (!sourceFilename) {
    return `cleartext-sanitized${ext}`;
  }

  const stripped = sourceFilename
    .replace(/\.(txt|csv)$/i, '')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);

  const base = stripped || 'cleartext';
  return `${base}-sanitized${ext}`;
}

/**
 * Triggers a local browser download of the sanitized output in .txt or .csv format.
 */
export function downloadSanitizedDocument(
  sanitizedText: string,
  format: DocumentFormat,
  sourceFilename: string | null
): string {
  const mimeType =
    format === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8';
  const filename = buildSanitizedDownloadName(sourceFilename, format);

  const blob = new Blob([sanitizedText], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release object URL after download initiation
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
