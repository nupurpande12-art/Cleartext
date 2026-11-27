import { ArrowDownRight, Fingerprint, Upload } from 'lucide-react';
import { useState } from 'react';

interface HeroSectionProps {
  totalMatches: number;
  onLoadSampleAndScroll: () => void;
  onTriggerUpload: () => void;
}

const HERO_FINGERPRINT_SRC = '/src/assets/images/cyber_fingerprint_hero_1795766148233.jpg';

export function HeroSection({
  totalMatches,
  onLoadSampleAndScroll,
  onTriggerUpload,
}: HeroSectionProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <section id="top" aria-labelledby="hero-heading" className="relative">
      {/* Main 2-Column Architectural Hero Frame */}
      <div className="relative grid grid-cols-1 items-stretch overflow-hidden border border-white/12 bg-[#070807] lg:grid-cols-12">
        {/* Corner Registration Marks */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2 top-2 font-mono text-[10px] leading-none text-[#5A5C5B] select-none"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-2 font-mono text-[10px] leading-none text-[#5A5C5B] select-none"
        >
          +
        </span>

        {/* Left Column: Editorial Headline & Primary Actions */}
        <div className="flex flex-col justify-between gap-8 p-7 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#8A8F8C]">
              <span className="text-[#0AFF1F]">Browser-only PII sanitizer</span>
              <span aria-hidden="true">·</span>
              <span>Zero server retention</span>
              <span aria-hidden="true">·</span>
              <span>Offline ready</span>
            </div>

            <h1
              id="hero-heading"
              className="max-w-xl text-[clamp(2.25rem,4.1vw,3.65rem)] font-bold leading-[1.06] tracking-tight text-white [text-wrap:balance]"
            >
              Sanitize sensitive identity data before it leaves your browser
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#CECECE] sm:text-base">
              Cleartext inspects text and CSV files locally in memory — detecting emails, international phone numbers, IPv4 addresses, Indian PANs, Aadhaar-like numbers, and Luhn-validated credit cards with side-by-side redaction review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onLoadSampleAndScroll}
              className="inline-flex h-11 items-center gap-2 rounded-md bg-[#0AFF1F] px-5 text-sm font-semibold text-[#010101] transition-colors hover:bg-[#38FF49] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070807]"
            >
              <span>Load sample & inspect</span>
              <ArrowDownRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex h-11 items-center gap-2 rounded-md border border-white/20 bg-transparent px-5 text-sm font-medium text-white transition-colors hover:border-[#0AFF1F]/60 hover:bg-white/[0.04] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070807]"
            >
              <Upload className="h-4 w-4 shrink-0 text-[#0AFF1F]" aria-hidden="true" />
              <span>Upload .txt / .csv</span>
            </button>
          </div>
        </div>

        {/* Right Column: Iconic Biometric Fingerprint Visual Anchor */}
        <div className="relative min-h-[280px] border-t border-white/10 bg-[#010101] lg:col-span-5 lg:min-h-full lg:border-l lg:border-t-0">
          {!imageError ? (
            <>
              <img
                src={HERO_FINGERPRINT_SRC}
                alt="Geometric biometric fingerprint rendered with glowing green and silver contour ridges on obsidian black"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#010101]/80 via-transparent to-[#010101]/25"
              />
            </>
          ) : (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_center,rgba(10,255,31,0.14)_0%,#010101_70%)] p-8 text-center">
              <Fingerprint className="h-20 w-20 text-[#0AFF1F]/80" aria-hidden="true" />
              <span className="text-xs font-mono text-[#CECECE]">
                Local biometric identity boundary
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 px-5 py-4 text-xs text-[#CECECE]">
            <span className="font-mono text-[#0AFF1F]">Client-side inspection</span>
            <span className="font-mono text-white/70">Zero network upload</span>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Enterprise Metrics & Coverage Strip */}
      <div className="grid grid-cols-2 divide-y divide-white/10 border-x border-b border-white/12 bg-[#0A0B0A] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <div className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
            06
          </div>
          <div className="mt-1 text-xs font-medium text-[#CECECE]">Entity classifiers</div>
          <div className="mt-0.5 text-[11px] text-[#8A8F8C]">
            Email · Phone · IPv4 · PAN · Aadhaar · Card
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#0AFF1F] sm:text-3xl">
            0 B
          </div>
          <div className="mt-1 text-xs font-medium text-[#CECECE]">Server retention</div>
          <div className="mt-0.5 text-[11px] text-[#8A8F8C]">
            Raw text and mappings stay in RAM
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
            03
          </div>
          <div className="mt-1 text-xs font-medium text-[#CECECE]">Redaction modes</div>
          <div className="mt-0.5 text-[11px] text-[#8A8F8C]">
            Full mask · Partial mask · Pseudonym
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
            {String(totalMatches).padStart(2, '0')}
          </div>
          <div className="mt-1 text-xs font-medium text-[#CECECE]">Active matches</div>
          <div className="mt-0.5 text-[11px] text-[#8A8F8C]">
            Detected in current document
          </div>
        </div>
      </div>
    </section>
  );
}
