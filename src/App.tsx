import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileInput,
  FileText,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { CapabilitiesGrid } from './components/CapabilitiesGrid';
import { CursorEffect } from './components/CursorEffect';
import { EntityCountsBar } from './components/EntityCountsBar';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { HighlightedPreview } from './components/HighlightedPreview';
import { PolicyAndRulesSection } from './components/PolicyAndRulesSection';
import { PromptLogPanel } from './components/PromptLogPanel';
import { loadBackendMetadata } from './lib/api';
import {
  buildSanitizedDownloadName,
  downloadSanitizedDocument,
  readLocalDocumentFile,
} from './lib/files';
import {
  DEFAULT_API_CONFIG,
  DEFAULT_API_POLICY,
  ENTITY_DEFINITIONS,
} from './lib/pii/defaults';
import { PseudonymSession, sanitizeDocument } from './lib/pii/masking';
import { SAMPLE_DOCUMENT_TEXT } from './lib/pii/sample';
import type {
  ApiConfig,
  ApiPolicy,
  DetectionMatch,
  DocumentFormat,
  EntityType,
  PromptLogEntry,
  RedactionMode,
} from './lib/pii/types';

function formatLogTime(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

const MODE_LABELS: Record<RedactionMode, string> = {
  full: 'Full mask',
  partial: 'Partial mask',
  pseudonym: 'Pseudonymize',
};

export default function App() {
  const [rawText, setRawText] = useState<string>('');
  const [format, setFormat] = useState<DocumentFormat>('txt');
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);
  const [mode, setMode] = useState<RedactionMode>('partial');
  const [activeFilter, setActiveFilter] = useState<EntityType | 'all'>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [config, setConfig] = useState<ApiConfig>(DEFAULT_API_CONFIG);
  const [policy, setPolicy] = useState<ApiPolicy>(DEFAULT_API_POLICY);
  const [backendAvailable, setBackendAvailable] = useState<boolean>(true);
  const [promptLog, setPromptLog] = useState<PromptLogEntry[]>([]);

  // In-memory only pseudonym store. Never written to localStorage, cookies, or backend.
  const pseudonymSessionRef = useRef<PseudonymSession>(new PseudonymSession());
  const [sessionGeneration, setSessionGeneration] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const logCounterRef = useRef<number>(0);
  const typingLogTimerRef = useRef<number | null>(null);

  const appendLog = useCallback(
    (category: PromptLogEntry['category'], message: string) => {
      logCounterRef.current += 1;
      const entry: PromptLogEntry = {
        id: `log-${Date.now()}-${logCounterRef.current}`,
        timestamp: formatLogTime(),
        category,
        message,
      };
      setPromptLog((prev) => [entry, ...prev].slice(0, 60));
    },
    []
  );

  // Fetch non-sensitive metadata from /api/health, /api/config, /api/policy on mount.
  // Never sends any user content. Falls back gracefully if backend is unreachable.
  useEffect(() => {
    let active = true;
    loadBackendMetadata().then((meta) => {
      if (!active) return;
      setConfig(meta.config);
      setPolicy(meta.policy);
      setBackendAvailable(meta.backendAvailable);

      if (meta.backendAvailable) {
        appendLog(
          'system',
          `Loaded non-sensitive policy and rule metadata (v${meta.config.version}). All sanitization runs locally in your browser.`
        );
      } else {
        appendLog(
          'system',
          'Backend metadata endpoints unavailable. Continuing in offline-ready local mode with built-in rules.'
        );
      }
    });

    return () => {
      active = false;
    };
  }, [appendLog]);

  const sanitization = useMemo(() => {
    void sessionGeneration;
    return sanitizeDocument(rawText, mode, pseudonymSessionRef.current);
  }, [rawText, mode, sessionGeneration]);

  const selectedMatch: DetectionMatch | null = useMemo(() => {
    if (!selectedMatchId) return null;
    return sanitization.matches.find((m) => m.id === selectedMatchId) ?? null;
  }, [sanitization.matches, selectedMatchId]);

  const logScanSummary = useCallback(
    (textToInspect: string, activeMode: RedactionMode, activeFormat: DocumentFormat) => {
      if (!textToInspect) return;
      const lines = textToInspect.split(/\r?\n/).length;
      const previewSession = new PseudonymSession();
      const summary = sanitizeDocument(textToInspect, activeMode, previewSession);
      const rejectionNotes: string[] = [];
      if (summary.rejections.invalidCreditCards > 0) {
        rejectionNotes.push(
          `${summary.rejections.invalidCreditCards} invalid card candidate(s) rejected via Luhn`
        );
      }
      if (summary.rejections.invalidIpv4s > 0) {
        rejectionNotes.push(
          `${summary.rejections.invalidIpv4s} invalid IPv4 candidate(s) rejected`
        );
      }
      if (summary.rejections.overlappingDiscarded > 0) {
        rejectionNotes.push(
          `${summary.rejections.overlappingDiscarded} overlapping span(s) resolved`
        );
      }

      const detail = rejectionNotes.length > 0 ? ` (${rejectionNotes.join('; ')})` : '';
      appendLog(
        'scan',
        `Scanned ${lines} ${lines === 1 ? 'line' : 'lines'} (${textToInspect.length} chars, .${activeFormat}) using ${MODE_LABELS[activeMode]}: ${summary.totalMatches} match(es) detected${detail}.`
      );
    },
    [appendLog]
  );

  const resetPseudonyms = useCallback(() => {
    pseudonymSessionRef.current.reset();
    setSessionGeneration((g) => g + 1);
  }, []);

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const nextText = e.target.value;
    setRawText(nextText);
    setErrorMessage(null);
    setSelectedMatchId(null);

    if (nextText.length === 0) {
      resetPseudonyms();
      appendLog('input', 'Document cleared manually. In-memory pseudonym mappings reset.');
      if (typingLogTimerRef.current) {
        window.clearTimeout(typingLogTimerRef.current);
      }
      return;
    }

    if (typingLogTimerRef.current) {
      window.clearTimeout(typingLogTimerRef.current);
    }
    typingLogTimerRef.current = window.setTimeout(() => {
      logScanSummary(nextText, mode, format);
    }, 650);
  };

  useEffect(() => {
    return () => {
      if (typingLogTimerRef.current) {
        window.clearTimeout(typingLogTimerRef.current);
      }
    };
  }, []);

  const handleLoadSample = () => {
    resetPseudonyms();
    setErrorMessage(null);
    setActiveFilter('all');
    setSelectedMatchId(null);
    setSourceFilename('sample-incident-handoff.txt');
    setFormat('txt');
    setRawText(SAMPLE_DOCUMENT_TEXT);
    appendLog(
      'input',
      'Loaded built-in sample document (.txt). Reset in-memory pseudonym mappings.'
    );
    logScanSummary(SAMPLE_DOCUMENT_TEXT, mode, 'txt');
  };

  const handleLoadSampleAndScroll = () => {
    handleLoadSample();
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleClearAll = () => {
    if (typingLogTimerRef.current) {
      window.clearTimeout(typingLogTimerRef.current);
    }
    resetPseudonyms();
    setRawText('');
    setSourceFilename(null);
    setFormat('txt');
    setActiveFilter('all');
    setSelectedMatchId(null);
    setErrorMessage(null);
    setCopied(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    appendLog(
      'input',
      'Cleared editor, preview panes, and in-memory pseudonym mappings.'
    );
  };

  const handleProcessFile = async (file: File) => {
    setErrorMessage(null);
    try {
      const parsed = await readLocalDocumentFile(file, config.maxFileSizeBytes);
      resetPseudonyms();
      setActiveFilter('all');
      setSelectedMatchId(null);
      setSourceFilename(parsed.displayLabel);
      setFormat(parsed.format);
      setRawText(parsed.content);
      appendLog(
        'input',
        `Loaded local .${parsed.format} file (${parsed.sizeBytes.toLocaleString()} bytes) in browser memory. Reset in-memory pseudonym mappings.`
      );
      logScanSummary(parsed.content, mode, parsed.format);
      workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read the selected file locally.';
      setErrorMessage(message);
      appendLog('input', 'Rejected local file input due to validation or read error.');
    }
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessFile(file);
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await handleProcessFile(file);
  };

  const handleModeChange = (nextMode: RedactionMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setSelectedMatchId(null);
    appendLog(
      'mode',
      `Switched redaction mode to ${MODE_LABELS[nextMode]}. Recomputed sanitized preview locally.`
    );
  };

  const handleModeKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const order: RedactionMode[] = ['full', 'partial', 'pseudonym'];
    const currentIndex = order.indexOf(mode);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      handleModeChange(order[(currentIndex + 1) % order.length]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      handleModeChange(order[(currentIndex - 1 + order.length) % order.length]);
    }
  };

  const handleDownload = () => {
    if (!rawText) return;
    downloadSanitizedDocument(sanitization.sanitizedText, format, sourceFilename);
    appendLog(
      'export',
      `Exported sanitized document locally as .${format} (${sanitization.sanitizedText.length} chars, ${MODE_LABELS[mode]}).`
    );
  };

  const handleCopySanitized = async () => {
    if (!sanitization.sanitizedText) return;
    try {
      await navigator.clipboard.writeText(sanitization.sanitizedText);
      setCopied(true);
      appendLog('export', 'Copied sanitized output to local clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMessage(
        'Clipboard access was blocked by the browser. Use Download or copy directly from the sanitized preview.'
      );
    }
  };

  const lineCount = rawText ? rawText.split(/\r?\n/).length : 0;
  const downloadPreviewName = buildSanitizedDownloadName(sourceFilename, format);

  return (
    <div className="min-h-screen bg-[#010101] text-white">
      <CursorEffect />
      <a
        href="#workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#0AFF1F] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#010101]"
      >
        Skip to sanitizer workspace
      </a>

      <Header
        format={format}
        canDownload={rawText.length > 0}
        onDownload={handleDownload}
      />

      <main className="mx-auto max-w-[1400px] space-y-12 px-4 py-8 sm:px-6 lg:px-8">
        {/* Cybersecurity Biometric Fingerprint Hero + 4-Column Metrics Strip */}
        <HeroSection
          totalMatches={sanitization.totalMatches}
          onLoadSampleAndScroll={handleLoadSampleAndScroll}
          onTriggerUpload={() => fileInputRef.current?.click()}
        />

        {/* Interactive Sanitizer Workspace */}
        <section
          id="workspace"
          ref={workspaceRef}
          aria-labelledby="workspace-heading"
          className="scroll-mt-20 space-y-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#0AFF1F]">Interactive sanitizer</p>
              <h2
                id="workspace-heading"
                className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl [text-wrap:balance]"
              >
                Inspect, redact, and export sensitive text locally
              </h2>
            </div>

            {/* Redaction Mode Segmented Control */}
            <div className="flex flex-col gap-1.5 shrink-0">
              <span
                id="redaction-mode-label"
                className="text-xs font-medium text-[#8A8F8C]"
              >
                Redaction mode
              </span>
              <div
                role="radiogroup"
                aria-labelledby="redaction-mode-label"
                onKeyDown={handleModeKeyDown}
                className="inline-flex border border-white/15 bg-[#0A0B0A] p-1"
              >
                {(['full', 'partial', 'pseudonym'] as RedactionMode[]).map((option) => {
                  const selected = mode === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => handleModeChange(option)}
                      className={`min-h-[36px] rounded-sm px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B0A] ${
                        selected
                          ? 'bg-[#0AFF1F] text-[#010101]'
                          : 'text-[#CECECE] hover:text-white'
                      }`}
                    >
                      {MODE_LABELS[option]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {!backendAvailable && (
            <div
              role="status"
              className="border border-[#0AFF1F]/30 bg-[#071108] px-4 py-2.5 text-xs text-[#CECECE]"
            >
              Backend metadata service is currently unavailable. Cleartext is running fully locally using built-in detection rules and privacy defaults.
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-sm text-white"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-white">Error: </strong>
                  {errorMessage}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-xs font-semibold text-rose-200 underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] rounded"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Source Input Panel with File Upload & Drag-Drop */}
          <div
            aria-label="Document input"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border bg-[#0A0B0A] transition-colors ${
              isDragging ? 'border-[#0AFF1F] bg-[#071408]' : 'border-white/12'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.csv,text/plain,text/csv"
                  onChange={handleFileInputChange}
                  className="sr-only"
                  id="file-upload-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-white/20 bg-[#040504] px-3.5 text-xs font-semibold text-white transition-colors hover:border-[#0AFF1F] hover:text-[#0AFF1F] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0A]"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0 text-[#0AFF1F]" aria-hidden="true" />
                  <span>Upload .txt / .csv</span>
                </button>

                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-white/20 bg-[#040504] px-3.5 text-xs font-semibold text-white transition-colors hover:border-[#0AFF1F] hover:text-[#0AFF1F] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0A]"
                >
                  <FileInput className="h-3.5 w-3.5 shrink-0 text-[#0AFF1F]" aria-hidden="true" />
                  <span>Load sample</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={rawText.length === 0 && !sourceFilename}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-white/12 bg-transparent px-3.5 text-xs font-medium text-[#CECECE] transition-colors hover:border-white/30 hover:bg-white/[0.04] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0A]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#8A8F8C]">
                <div className="flex items-center gap-1.5">
                  <span>Format:</span>
                  <div
                    role="group"
                    aria-label="Output file format"
                    className="inline-flex border border-white/15 bg-[#040504] p-0.5"
                  >
                    {(['txt', 'csv'] as DocumentFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormat(fmt)}
                        aria-pressed={format === fmt}
                        className={`rounded-xs px-2.5 py-1 font-mono text-[11px] font-medium uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] ${
                          format === fmt
                            ? 'bg-[#0AFF1F] text-[#010101]'
                            : 'text-[#CECECE] hover:text-white'
                        }`}
                      >
                        .{fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <span aria-hidden="true" className="text-[#5A5C5B]">
                  ·
                </span>

                <span className="font-mono tabular-nums text-[#CECECE]">
                  {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {rawText.length.toLocaleString()} chars
                </span>

                {sourceFilename && (
                  <>
                    <span aria-hidden="true" className="text-[#5A5C5B]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1.5 max-w-[200px] truncate text-white">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#0AFF1F]" aria-hidden="true" />
                      <span className="truncate">{sourceFilename}</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="p-4">
              <label htmlFor="source-editor" className="sr-only">
                Source text to sanitize
              </label>
              <textarea
                id="source-editor"
                value={rawText}
                onChange={handleTextChange}
                spellCheck={false}
                rows={6}
                placeholder="Paste sensitive logs, support notes, or CSV rows here — or drag and drop a .txt or .csv file into this panel. Everything stays in your browser."
                className="block w-full resize-y border border-white/12 bg-[#040504] p-3.5 font-mono text-[13px] leading-6 text-white placeholder:font-sans placeholder:text-[#5A5C5B] focus:border-[#0AFF1F] focus:bg-[#010101] focus:outline-none focus:ring-1 focus:ring-[#0AFF1F]/40"
              />
            </div>
          </div>

          {/* Live Entity Counts & Filter Strip */}
          <EntityCountsBar
            counts={sanitization.counts}
            totalMatches={sanitization.totalMatches}
            uniquePseudonyms={sanitization.uniquePseudonyms}
            mode={mode}
            rejections={sanitization.rejections}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
          />

          {/* Side-by-Side Original (Highlighted) & Sanitized Output Preview */}
          <div
            aria-label="Side-by-side comparison"
            className="grid grid-cols-1 items-stretch gap-px border border-white/12 bg-white/10 lg:grid-cols-2"
          >
            {/* Left Pane: Original with Highlights */}
            <div className="flex flex-col bg-[#0A0B0A]">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Original text (highlighted)
                  </h3>
                  <p className="text-xs text-[#8A8F8C]">
                    {activeFilter === 'all'
                      ? 'Showing all detected spans; click any highlight to inspect rule details'
                      : `Focusing ${ENTITY_DEFINITIONS[activeFilter].label} matches`}
                  </p>
                </div>
                {activeFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter('all')}
                    className="text-xs font-medium text-[#0AFF1F] hover:underline underline-offset-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] rounded"
                  >
                    Show all
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-auto bg-[#040504] p-4 max-h-[460px]">
                <HighlightedPreview
                  text={rawText}
                  matches={sanitization.matches}
                  activeFilter={activeFilter}
                  selectedMatchId={selectedMatchId}
                  onSelectMatch={(match) => setSelectedMatchId(match ? match.id : null)}
                />
              </div>

              <div className="border-t border-white/10 bg-[#070807] px-4 py-2.5 text-xs text-[#8A8F8C] min-h-[40px] flex items-center justify-between gap-3">
                {selectedMatch ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-semibold text-white">
                      {ENTITY_DEFINITIONS[selectedMatch.type].label}
                    </span>
                    <span aria-hidden="true" className="text-[#5A5C5B]">
                      ·
                    </span>
                    <span className="text-[#CECECE]">{selectedMatch.validationNote}</span>
                    <span aria-hidden="true" className="text-[#5A5C5B]">
                      ·
                    </span>
                    <span className="font-mono text-[#0AFF1F]">
                      Output: {selectedMatch.replacement}
                    </span>
                  </div>
                ) : (
                  <span>
                    {sanitization.totalMatches > 0
                      ? 'Select any highlighted span above to inspect its classification and output token.'
                      : 'Format-based detection — always review output before sharing.'}
                  </span>
                )}
              </div>
            </div>

            {/* Right Pane: Sanitized Preview */}
            <div className="flex flex-col bg-[#0A0B0A]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Sanitized output
                  </h3>
                  <p className="text-xs text-[#8A8F8C]">
                    Mode: {MODE_LABELS[mode]} · Export file: {downloadPreviewName}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopySanitized}
                    disabled={!rawText}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/20 bg-[#040504] px-3 text-xs font-semibold text-white transition-colors hover:border-[#0AFF1F] hover:text-[#0AFF1F] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0A]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0AFF1F]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#0AFF1F]" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={!rawText}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0AFF1F] px-3 text-xs font-semibold text-[#010101] transition-colors hover:bg-[#38FF49] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0AFF1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0A]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download .{format}</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto bg-[#040504] p-4 max-h-[460px]">
                {rawText ? (
                  <pre
                    aria-label="Sanitized text output"
                    className="whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-[#EFEFEF]"
                  >
                    {sanitization.sanitizedText}
                  </pre>
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 py-12 text-center text-sm text-[#8A8F8C]">
                    <p className="font-medium text-white">Sanitized output will appear here</p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#8A8F8C]">
                      Switch between Full mask, Partial mask, and Consistent pseudonymization at any time to compare redaction styles before downloading.
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 bg-[#070807] px-4 py-2.5 text-xs text-[#8A8F8C] min-h-[40px] flex items-center justify-between gap-3">
                <span>
                  {mode === 'pseudonym'
                    ? 'Pseudonym mappings live in browser memory for this document only.'
                    : mode === 'partial'
                      ? 'Partial mask retains limited context for review and support triage.'
                      : 'Full mask replaces every detected match with [REDACTED].'}
                </span>
                <span className="font-mono tabular-nums shrink-0 text-[#0AFF1F]">
                  {sanitization.sanitizedText.length.toLocaleString()} chars
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Enterprise Protection Capabilities Bento Grid */}
        <CapabilitiesGrid />

        {/* Privacy-Safe Prompt Log */}
        <PromptLogPanel
          entries={promptLog}
          onClearLog={() => setPromptLog([])}
        />

        {/* Detection Rules, Overlap Policy, Accuracy Disclaimers & Privacy Policy */}
        <PolicyAndRulesSection
          config={config}
          policy={policy}
          backendAvailable={backendAvailable}
        />
      </main>

      <footer className="mt-12 border-t border-white/10 bg-[#010101]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-[#8A8F8C] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            Cleartext v{config.version} · Browser-based PII sanitizer · No user content is ever sent to a server.
          </p>
          <p>
            Format detection does not verify authenticity of PAN or Aadhaar-like values. Review output before sharing.
          </p>
        </div>
      </footer>
    </div>
  );
}
