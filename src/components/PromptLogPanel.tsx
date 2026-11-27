import { Trash2 } from 'lucide-react';
import type { PromptLogEntry } from '../lib/pii/types';

interface PromptLogPanelProps {
  entries: PromptLogEntry[];
  onClearLog: () => void;
}

const CATEGORY_LABELS: Record<PromptLogEntry['category'], string> = {
  input: 'Input',
  scan: 'Scan',
  mode: 'Mode',
  export: 'Export',
  system: 'System',
};

export function PromptLogPanel({ entries, onClearLog }: PromptLogPanelProps) {
  return (
    <section
      id="prompt-log"
      aria-labelledby="prompt-log-heading"
      className="border border-white/12 bg-[#0A0B0A]"
    >
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
        <div>
          <h2 id="prompt-log-heading" className="text-base font-semibold text-white">
            Prompt log
          </h2>
          <p className="mt-0.5 text-xs text-[#8A8F8C]">
            Processing steps recorded locally without user text, filenames, or detected values.
          </p>
        </div>

        <button
          type="button"
          onClick={onClearLog}
          disabled={entries.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-[#040504] px-3 text-xs font-medium text-[#CECECE] transition-colors hover:border-[#0AFF1F]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0A]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear log</span>
        </button>
      </div>

      <div className="max-h-72 overflow-y-auto px-5 py-3" aria-live="polite">
        {entries.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8A8F8C]">
            No processing steps logged yet. Paste text, load the sample, or upload a file to trace local sanitization steps.
          </p>
        ) : (
          <ol className="divide-y divide-white/[0.07]">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-baseline sm:gap-3"
              >
                <div className="flex items-center gap-2 shrink-0 text-[#8A8F8C]">
                  <time className="font-mono tabular-nums">{entry.timestamp}</time>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-[#0AFF1F] w-14">
                    {CATEGORY_LABELS[entry.category]}
                  </span>
                </div>
                <p className="text-[#CECECE] leading-relaxed">{entry.message}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
