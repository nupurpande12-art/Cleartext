import { ENTITY_STYLE_CLASSES } from '../lib/pii/defaults';
import type { ApiConfig, ApiPolicy } from '../lib/pii/types';

interface PolicyAndRulesSectionProps {
  config: ApiConfig;
  policy: ApiPolicy;
  backendAvailable: boolean;
}

export function PolicyAndRulesSection({
  config,
  policy,
  backendAvailable,
}: PolicyAndRulesSectionProps) {
  return (
    <div className="grid grid-cols-1 gap-px border border-white/12 bg-white/10 lg:grid-cols-2">
      <section
        id="detection-rules"
        aria-labelledby="detection-rules-heading"
        className="bg-[#0A0B0A]"
      >
        <div className="border-b border-white/10 px-5 py-4">
          <h2 id="detection-rules-heading" className="text-base font-semibold text-white">
            Detection rules & overlap policy
          </h2>
          <p className="mt-0.5 text-xs text-[#8A8F8C]">
            Deterministic pattern matching and structural validation executed in browser memory.
          </p>
        </div>

        <div className="px-5 py-5 space-y-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8A8F8C]">
                  <th scope="col" className="pb-2.5 pr-3 font-medium">
                    Entity
                  </th>
                  <th scope="col" className="pb-2.5 pr-3 font-medium">
                    Rule & validation
                  </th>
                  <th scope="col" className="pb-2.5 font-medium">
                    Partial / Token
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {config.entities.map((entity) => {
                  const styles = ENTITY_STYLE_CLASSES[entity.type];
                  return (
                    <tr key={entity.type}>
                      <td className="py-2.5 pr-3 align-top font-medium text-white whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 shrink-0 rounded-xs ${styles.swatch}`}
                          />
                          <span>{entity.label}</span>
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 align-top text-[#CECECE] leading-relaxed">
                        {entity.patternSummary}
                      </td>
                      <td className="py-2.5 align-top font-mono text-[11px] text-white whitespace-nowrap">
                        <div>{entity.partialExample}</div>
                        <div className="text-[#0AFF1F]">{entity.pseudonymPrefix}_01</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="text-xs font-semibold text-white">Overlap resolution</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#CECECE]">
              {config.overlapResolutionPolicy}
            </p>
          </div>
        </div>
      </section>

      <section
        id="privacy-policy"
        aria-labelledby="privacy-policy-heading"
        className="bg-[#0A0B0A]"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 px-5 py-4">
          <div>
            <h2 id="privacy-policy-heading" className="text-base font-semibold text-white">
              Privacy & verification notice
            </h2>
            <p className="mt-0.5 text-xs text-[#8A8F8C]">
              Zero server retention · Browser-only text processing
            </p>
          </div>
          <span className="text-xs font-mono text-[#0AFF1F]">
            {backendAvailable
              ? `Metadata synced (v${policy.version})`
              : 'Local fallback mode (offline ready)'}
          </span>
        </div>

        <div className="px-5 py-5 space-y-5 text-xs leading-relaxed text-[#CECECE]">
          <div>
            <h3 className="font-semibold text-white">How your data is handled</h3>
            <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#CECECE]">
              {policy.guarantees.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="font-semibold text-white">Pseudonym memory boundary</h3>
            <p className="mt-1 text-[#CECECE]">{policy.pseudonymPersistence}</p>
          </div>

          <div className="border border-[#0AFF1F]/30 bg-[#040B05] p-4">
            <h3 className="font-semibold text-white">Important accuracy limitations</h3>
            <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#CECECE]">
              {policy.disclaimers.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
