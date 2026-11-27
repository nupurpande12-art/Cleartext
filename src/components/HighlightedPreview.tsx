import type { ReactNode } from 'react';
import { ENTITY_DEFINITIONS, ENTITY_STYLE_CLASSES } from '../lib/pii/defaults';
import type { DetectionMatch, EntityType } from '../lib/pii/types';

interface HighlightedPreviewProps {
  text: string;
  matches: DetectionMatch[];
  activeFilter: EntityType | 'all';
  selectedMatchId: string | null;
  onSelectMatch: (match: DetectionMatch | null) => void;
}

export function HighlightedPreview({
  text,
  matches,
  activeFilter,
  selectedMatchId,
  onSelectMatch,
}: HighlightedPreviewProps) {
  if (!text) {
    return (
      <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 py-12 text-center text-sm text-[#8A8F8C]">
        <p className="font-medium text-white">No document loaded</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#8A8F8C]">
          Paste text above, upload a .txt or .csv file, or load the sample document to inspect highlighted sensitive values here.
        </p>
      </div>
    );
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;

  matches.forEach((match) => {
    if (match.start > cursor) {
      nodes.push(
        <span key={`plain-${cursor}`}>{text.slice(cursor, match.start)}</span>
      );
    }

    const meta = ENTITY_DEFINITIONS[match.type];
    const styles = ENTITY_STYLE_CLASSES[match.type];
    const isDimmed = activeFilter !== 'all' && activeFilter !== match.type;
    const isSelected = selectedMatchId === match.id;

    nodes.push(
      <mark
        key={match.id}
        tabIndex={0}
        role="button"
        aria-pressed={isSelected}
        aria-label={`${meta.label} match, redacted as ${match.replacement}`}
        title={`${meta.label} → ${match.replacement} (${match.validationNote})`}
        onClick={() => onSelectMatch(isSelected ? null : match)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectMatch(isSelected ? null : match);
          }
        }}
        className={`cursor-pointer rounded-xs px-0.5 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] ${
          styles.highlight
        } ${isDimmed ? 'opacity-25' : 'opacity-100'} ${
          isSelected ? styles.activeRing : ''
        }`}
      >
        {text.slice(match.start, match.end)}
      </mark>
    );

    cursor = match.end;
  });

  if (cursor < text.length) {
    nodes.push(<span key={`plain-${cursor}`}>{text.slice(cursor)}</span>);
  }

  return (
    <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-[#EFEFEF]">
      {nodes}
    </pre>
  );
}
