import { ENTITY_DEFINITIONS, ENTITY_ORDER, ENTITY_STYLE_CLASSES } from '../lib/pii/defaults';
import type { EntityType, RedactionMode, RejectionStats } from '../lib/pii/types';

interface EntityCountsBarProps {
  counts: Record<EntityType, number>;
  totalMatches: number;
  uniquePseudonyms: number;
  mode: RedactionMode;
  rejections: RejectionStats;
  activeFilter: EntityType | 'all';
  onFilterChange: (filter: EntityType | 'all') => void;
}

export function EntityCountsBar({
  counts,
  totalMatches,
  uniquePseudonyms,
  mode,
  rejections,
  activeFilter,
  onFilterChange,
}: EntityCountsBarProps) {
  return (
    <section
      aria-label="Detected entity counts"
      className="border border-white/12 bg-[#0A0B0A]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold text-white">Detected entities</span>
          <span aria-hidden="true" className="text-[#5A5C5B]">
            ·
          </span>
          <span className="font-mono tabular-nums text-[#0AFF1F]" aria-live="polite">
            {totalMatches} total {totalMatches === 1 ? 'match' : 'matches'}
          </span>
          {mode === 'pseudonym' && uniquePseudonyms > 0 && (
            <>
              <span aria-hidden="true" className="text-[#5A5C5B]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#CECECE]">
                {uniquePseudonyms} unique {uniquePseudonyms === 1 ? 'placeholder' : 'placeholders'} in memory
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8A8F8C]">
          {rejections.invalidCreditCards > 0 && (
            <span className="font-mono tabular-nums text-[#CECECE]">
              {rejections.invalidCreditCards} invalid card{' '}
              {rejections.invalidCreditCards === 1 ? 'candidate' : 'candidates'} rejected (Luhn)
            </span>
          )}
          {rejections.invalidCreditCards > 0 && rejections.invalidIpv4s > 0 && (
            <span aria-hidden="true" className="text-[#5A5C5B]">
              ·
            </span>
          )}
          {rejections.invalidIpv4s > 0 && (
            <span className="font-mono tabular-nums text-[#CECECE]">
              {rejections.invalidIpv4s} invalid IPv4{' '}
              {rejections.invalidIpv4s === 1 ? 'candidate' : 'candidates'} rejected
            </span>
          )}
          {rejections.invalidCreditCards === 0 && rejections.invalidIpv4s === 0 && (
            <span>Select a category below to focus highlights</span>
          )}
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter highlights by entity type"
        className="grid grid-cols-2 divide-y divide-white/10 sm:grid-cols-4 lg:grid-cols-7 lg:divide-y-0 lg:divide-x"
      >
        <button
          type="button"
          onClick={() => onFilterChange('all')}
          aria-pressed={activeFilter === 'all'}
          className={`flex min-h-[56px] items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0AFF1F] ${
            activeFilter === 'all'
              ? 'bg-[#0AFF1F]/12 text-white'
              : 'bg-[#0A0B0A] text-[#CECECE] hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <span className="text-xs font-semibold whitespace-nowrap">All types</span>
          <span className="font-mono text-base font-semibold tabular-nums text-white">
            {totalMatches}
          </span>
        </button>

        {ENTITY_ORDER.map((type) => {
          const meta = ENTITY_DEFINITIONS[type];
          const styles = ENTITY_STYLE_CLASSES[type];
          const count = counts[type];
          const isActive = activeFilter === type;

          return (
            <button
              key={type}
              type="button"
              onClick={() => onFilterChange(isActive ? 'all' : type)}
              aria-pressed={isActive}
              className={`flex min-h-[56px] items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0AFF1F] ${
                isActive
                  ? 'bg-[#0AFF1F]/12 text-white'
                  : 'bg-[#0A0B0A] text-[#CECECE] hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-xs ${styles.swatch}`}
                />
                <span className="truncate text-xs font-medium">{meta.shortLabel}</span>
              </span>
              <span
                className={`font-mono text-base font-semibold tabular-nums ${
                  count > 0 ? 'text-white' : 'text-[#5A5C5B]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
