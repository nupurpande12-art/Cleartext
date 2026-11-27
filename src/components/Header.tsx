import { Download } from 'lucide-react';
import type { DocumentFormat } from '../lib/pii/types';

interface HeaderProps {
  format: DocumentFormat;
  canDownload: boolean;
  onDownload: () => void;
}

export function Header({ format, canDownload, onDownload }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#010101]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]"
        >
          Cleartext
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#CECECE]"
        >
          <a
            href="#workspace"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0AFF1F] hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]"
          >
            Sanitizer
          </a>
          <a
            href="#capabilities"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0AFF1F] hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]"
          >
            Capabilities
          </a>
          <a
            href="#prompt-log"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0AFF1F] hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]"
          >
            Prompt Log
          </a>
          <a
            href="#privacy-policy"
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0AFF1F] hover:underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]"
          >
            Privacy
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onDownload}
            disabled={!canDownload}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#0AFF1F] px-4 text-sm font-semibold text-[#010101] transition-colors hover:bg-[#38FF49] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download .{format}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
