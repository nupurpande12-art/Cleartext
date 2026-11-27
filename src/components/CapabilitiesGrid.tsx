const CAPABILITIES = [
  {
    index: '01.',
    title: 'Luhn & IPv4 Structural Validation',
    summary:
      'Every 13–19 digit payment card candidate must pass Luhn mod-10 validation and boundary checks; dotted quads with octets outside 0–255 are rejected rather than over-redacted.',
    detail: 'Prevents false positives on batch references, version strings, and malformed logs.',
    spanClass: 'lg:col-span-7',
  },
  {
    index: '02.',
    title: 'Deterministic Overlap Resolution',
    summary:
      'When multiple entity patterns touch the same characters, the longest validated span wins, with entity-specificity tie-breaking so every span is counted and redacted exactly once.',
    detail: 'Email > Credit Card > PAN > Aadhaar > IPv4 > Phone priority chain.',
    spanClass: 'lg:col-span-5',
  },
  {
    index: '03.',
    title: 'In-Memory Consistent Pseudonymization',
    summary:
      'Repeated identical values of the same entity type map to the same typed placeholder (such as USER_01 or CARD_01) strictly inside browser RAM for the active document.',
    detail: 'Separate counter sequences per entity type; wiped on clear, upload, or sample reload.',
    spanClass: 'lg:col-span-5',
  },
  {
    index: '04.',
    title: 'Zero-Upload Architecture & Offline Resilience',
    summary:
      'File parsing, highlighting, redaction, and format-preserving .txt/.csv export execute natively in the browser. Sanitization continues seamlessly even if the backend is unavailable.',
    detail: 'Zero localStorage, zero cookies, zero outbound document payloads.',
    spanClass: 'lg:col-span-7',
  },
];

export function CapabilitiesGrid() {
  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#0AFF1F]">Protection architecture</p>
          <h2
            id="capabilities-heading"
            className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl [text-wrap:balance]"
          >
            Built for strict data boundaries and human verification
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-[#8A8F8C]">
          Every stage of detection, validation, and export happens locally with transparent audit steps.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-px border border-white/12 bg-white/10 lg:grid-cols-12">
        {CAPABILITIES.map((cap) => (
          <article
            key={cap.index}
            className={`flex flex-col justify-between gap-5 bg-[#0A0B0A] p-6 sm:p-7 ${cap.spanClass}`}
          >
            <div>
              <div className="font-mono text-xs font-medium text-[#0AFF1F]">
                {cap.index}
              </div>
              <h3 className="mt-2.5 text-base font-semibold tracking-tight text-white">
                {cap.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#CECECE]">
                {cap.summary}
              </p>
            </div>
            <p className="border-t border-white/10 pt-3.5 text-xs text-[#8A8F8C]">
              {cap.detail}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
