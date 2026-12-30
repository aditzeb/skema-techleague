import { useMemo, useState } from "react";
import type { SemanticGraphState } from "../../lib/dsl/schema";
import { exportGraphToMarkdown, exportGraphToMermaid } from "../../lib/dsl/exporters";

export type ExportTabId = "mermaid" | "markdown" | "svg" | "png";

interface ExportModalProps {
  readonly open: boolean;
  readonly initialTab?: ExportTabId;
  readonly graph: SemanticGraphState;
  readonly direction: "LR" | "TD";
  readonly modeLabel: string;
  readonly templateLabel: string;
  readonly onClose: () => void;
  readonly onDownloadPng: () => Promise<void>;
  readonly onDownloadSvg: () => Promise<void>;
  readonly onDownloadMermaid: () => void;
  readonly onDownloadMarkdown: () => void;
}

export function ExportModal({
  open,
  initialTab = "mermaid",
  graph,
  direction,
  modeLabel,
  templateLabel,
  onClose,
  onDownloadPng,
  onDownloadSvg,
  onDownloadMermaid,
  onDownloadMarkdown,
}: ExportModalProps) {
  const [activeTab, setActiveTab] = useState<ExportTabId>(initialTab);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mermaidCode = useMemo(
    () => exportGraphToMermaid(graph, direction),
    [graph, direction]
  );

  const markdownNotes = useMemo(
    () =>
      exportGraphToMarkdown(graph, {
        direction,
        modeLabel,
        templateLabel,
      }),
    [graph, direction, modeLabel, templateLabel]
  );

  if (!open) {
    return null;
  }

  const nodeCount = Object.keys(graph.nodes).length;
  const visualCount = Object.values(graph.visuals ?? {}).filter(
    (v) => v.status === "ready"
  ).length;
  const edgeCount = Object.keys(graph.edges).length;
  const groupCount = Object.keys(graph.groups).length;
  const mathCount = Object.values(graph.nodes).filter((n) => n.kind === "math").length;
  const hasExportableContent = nodeCount > 0 || visualCount > 0;

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(`${label} tersalin ke papan klip.`);
    } catch {
      flash("Akses papan klip tidak tersedia pada peramban ini.");
    }
  };

  const handleImageExport = async (kind: "svg" | "png") => {
    setBusy(true);
    try {
      if (kind === "svg") {
        await onDownloadSvg();
        flash("Berkas SVG resolusi tinggi terunduh.");
      } else {
        await onDownloadPng();
        flash("Berkas PNG 2x resolusi tinggi terunduh.");
      }
    } catch {
      flash(`Gagal mengekspor ${kind.toUpperCase()} saat ini.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor papan Skema"
      className="fixed inset-0 z-50 bg-[#111827]/35 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-white border border-[#E5E7EB] flex flex-col max-h-[86vh]">
        <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-[#111827]">
              Pusat Ekspor Papan
            </span>
            <p className="mt-0.5 font-mono text-[10.5px] text-[#6B7280]">
              {graph.title} · {nodeCount} simpul · {edgeCount} panah · {groupCount} kelompok
              {visualCount > 0 ? ` · ${visualCount} visual` : ""}
              {mathCount > 0 ? ` · ${mathCount} rumus` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog ekspor"
            className="font-mono text-xs text-[#4B5563] hover:text-[#111827] px-2 py-1 border border-[#E5E7EB] bg-white cursor-pointer"
          >
            TUTUP
          </button>
        </div>

        <div className="px-5 pt-4 bg-white border-b border-[#E5E7EB]">
          <div role="tablist" aria-label="Format ekspor" className="grid grid-cols-4 border border-[#E5E7EB] bg-[#F8F9FA]">
            {(
              [
                { id: "mermaid", label: "Mermaid" },
                { id: "markdown", label: "Catatan Markdown" },
                { id: "svg", label: "SVG Vektor" },
                { id: "png", label: "PNG 2x" },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 font-mono text-xs transition-colors cursor-pointer ${
                    active
                      ? "bg-[#111827] text-white"
                      : "text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="h-3" />
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === "mermaid" ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#4B5563]">
                  Terjemahan deterministik graf semantik papan ke sintaks Mermaid yang valid.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy(mermaidCode, "Kode Mermaid");
                    }}
                    className="px-3 py-1.5 border border-[#E5E7EB] hover:border-[#111827] font-mono text-xs text-[#111827] bg-white cursor-pointer"
                  >
                    Salin Mermaid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDownloadMermaid();
                      flash("Berkas .mmd terunduh.");
                    }}
                    className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] font-mono text-xs text-white cursor-pointer"
                  >
                    Unduh .mmd
                  </button>
                </div>
              </div>
              <pre className="p-4 border border-[#E5E7EB] bg-[#F8F9FA] font-mono text-xs leading-5 text-[#111827] overflow-x-auto whitespace-pre">
                {mermaidCode}
              </pre>
            </>
          ) : activeTab === "markdown" ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#4B5563]">
                  Ringkasan belajar atau spesifikasi lengkap mencakup rencana, narasi, rumus KaTeX,
                  jejak kode, dan blok Mermaid tertanam.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy(markdownNotes, "Catatan Markdown");
                    }}
                    className="px-3 py-1.5 border border-[#E5E7EB] hover:border-[#111827] font-mono text-xs text-[#111827] bg-white cursor-pointer"
                  >
                    Salin .md
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDownloadMarkdown();
                      flash("Catatan Markdown terunduh.");
                    }}
                    className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] font-mono text-xs text-white cursor-pointer"
                  >
                    Unduh .md
                  </button>
                </div>
              </div>
              <pre className="p-4 border border-[#E5E7EB] bg-[#F8F9FA] font-mono text-xs leading-5 text-[#111827] overflow-x-auto whitespace-pre-wrap">
                {markdownNotes}
              </pre>
            </>
          ) : activeTab === "svg" ? (
            <div className="border border-[#E5E7EB] bg-[#F8F9FA] p-6 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[#2563EB]">
                Keluaran Vektor Bebas Resolusi
              </p>
              <p className="text-sm text-[#4B5563] leading-6">
                Mengekspor seluruh kanvas—termasuk coretan pena manual, batas kelompok arsitektur,
                dan kartu rumus KaTeX—sebagai berkas `.svg` tajam siap cetak di atas latar putih bersih `#FFFFFF`.
              </p>
              <button
                type="button"
                disabled={busy || !hasExportableContent}
                onClick={() => {
                  void handleImageExport("svg");
                }}
                className="px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                {busy ? "Menyusun SVG..." : "Unduh SVG Resolusi Tinggi"}
              </button>
            </div>
          ) : (
            <div className="border border-[#E5E7EB] bg-[#F8F9FA] p-6 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[#2563EB]">
                Cuplikan Gambar Retina 2x
              </p>
              <p className="text-sm text-[#4B5563] leading-6">
                Merender papan aktif pada kerapatan piksel 2x dengan margin 24px di atas kertas putih `#FFFFFF`
                untuk langsung ditempel ke salindia presentasi, laporan, maupun dokumentasi.
              </p>
              <button
                type="button"
                disabled={busy || !hasExportableContent}
                onClick={() => {
                  void handleImageExport("png");
                }}
                className="px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                {busy ? "Merender PNG 2x..." : "Unduh PNG Resolusi Tinggi"}
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#F8F9FA] border-t border-[#E5E7EB] flex items-center justify-between">
          <span className="font-mono text-[11px] text-[#2563EB]">
            {feedback ?? `${templateLabel} · ${modeLabel}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-xs text-[#4B5563] hover:text-[#111827] cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
