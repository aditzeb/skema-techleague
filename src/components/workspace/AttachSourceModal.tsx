import { useState, type ChangeEvent, type FormEvent } from "react";
import { ingestBoardSourceRemote } from "../../lib/skemaApi";
import type { AttachedSourceSummary } from "../../lib/boards/boardStore";

interface AttachSourceModalProps {
  readonly open: boolean;
  readonly boardId: string;
  readonly isAuthenticated: boolean;
  readonly onClose: () => void;
  readonly onAttached: (source: AttachedSourceSummary) => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Tidak dapat membaca isi berkas."));
        return;
      }
      const commaIdx = reader.result.indexOf(",");
      resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca berkas."));
    reader.readAsDataURL(file);
  });
}

export function AttachSourceModal({
  open,
  boardId,
  isAuthenticated,
  onClose,
  onAttached,
}: AttachSourceModalProps) {
  const [tab, setTab] = useState<"file" | "url">("file");
  const [urlInput, setUrlInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!isAuthenticated) {
      setError("Masuk dengan Google terlebih dahulu untuk melampirkan PDF atau dokumen.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError("Ukuran berkas melebihi batas maksimal 20 MB.");
      return;
    }

    setBusy(true);
    try {
      const contentBase64 = await readFileAsBase64(file);
      const isPdf =
        file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const result = await ingestBoardSourceRemote({
        boardId,
        kind: isPdf ? "pdf" : "document",
        name: file.name,
        mimeType: file.type || "text/plain",
        contentBase64,
      });
      onAttached(result.source);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dokumen tidak dapat diproses.");
    } finally {
      setBusy(false);
    }
  };

  const handleUrlSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!isAuthenticated) {
      setError("Masuk dengan Google terlebih dahulu untuk melampirkan tautan URL publik.");
      return;
    }

    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError("Masukkan tautan publik yang diawali https://.");
      return;
    }

    setBusy(true);
    try {
      const result = await ingestBoardSourceRemote({
        boardId,
        kind: "url",
        url: trimmed,
      });
      onAttached(result.source);
      setUrlInput("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tautan URL tidak dapat dibaca.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lampirkan sumber referensi"
      className="fixed inset-0 z-50 bg-[#111827]/35 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white border border-[#E5E7EB]">
        <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-[#111827]">
            Lampirkan Konteks Sumber
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog lampiran"
            className="font-mono text-xs text-[#4B5563] hover:text-[#111827] cursor-pointer"
          >
            TUTUP
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 border border-[#E5E7EB] bg-[#F8F9FA]">
            <button
              type="button"
              onClick={() => {
                setTab("file");
                setError(null);
              }}
              className={`py-2 text-xs font-medium cursor-pointer ${
                tab === "file" ? "bg-white text-[#111827]" : "text-[#4B5563]"
              }`}
            >
              PDF / Dokumen
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("url");
                setError(null);
              }}
              className={`py-2 text-xs font-medium cursor-pointer ${
                tab === "url" ? "bg-white text-[#111827]" : "text-[#4B5563]"
              }`}
            >
              Tautan Publik
            </button>
          </div>

          {tab === "file" ? (
            <div className="space-y-3">
              <p className="text-xs text-[#4B5563] leading-5">
                Unggah berkas PDF, Markdown, atau teks biasa. Skema mengekstrak ringkasan terstruktur
                sebagai bahan konteks untuk papan ini.
              </p>
              <label className="block border border-dashed border-[#D1D5DB] hover:border-[#2563EB] bg-[#F8F9FA] p-6 text-center cursor-pointer transition-colors">
                <span className="block text-xs font-medium text-[#111827]">
                  {busy ? "Mengekstrak konteks dokumen..." : "Pilih berkas PDF, MD, atau TXT"}
                </span>
                <span className="mt-1 block font-mono text-[10px] text-[#6B7280]">
                  PDF · TXT · MD · CSV (maks. 20 MB)
                </span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md,.markdown,.csv,.json,application/pdf,text/plain,text/markdown"
                  disabled={busy}
                  onChange={(event) => {
                    void handleFileChange(event);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <form onSubmit={handleUrlSubmit} className="space-y-3">
              <p className="text-xs text-[#4B5563] leading-5">
                Tempel tautan dokumentasi atau artikel publik untuk mendasarkan diagram papan pada fakta dokumen.
              </p>
              <input
                type="url"
                required
                value={urlInput}
                onChange={(event) => setUrlInput(event.target.value)}
                placeholder="https://contoh.id/materi-atau-arsitektur"
                disabled={busy}
                className="w-full border border-[#E5E7EB] focus:border-[#2563EB] px-3 py-2 text-xs text-[#111827] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium py-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Membaca halaman..." : "Lampirkan Konteks URL"}
              </button>
            </form>
          )}

          {error ? (
            <div role="alert" className="border border-[#111827] bg-[#F8F9FA] p-3 text-xs text-[#111827]">
              {error}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
