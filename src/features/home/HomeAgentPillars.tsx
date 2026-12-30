import { AGENT_TOOL_DEFINITIONS } from "../agent/agentTypes";

const FOUR_PILLARS = [
  {
    code: "01",
    badge: "MELAMPAUI TEKS",
    title: "Melampaui Generasi Teks (Beyond Text)",
    body: "Agen tidak berhenti pada obrolan paragraf. Satu instruksi diwujudkan menjadi kanvas Excalidraw interaktif, foto berpin presisi, persamaan KaTeX tajam, narasi suara Bahasa Indonesia, video MP4 9:16 & 16:9, serta lembar kerja cetak A4.",
    proof: "Output: Kanvas Excalidraw · Pin Foto · KaTeX · Audio ID · MP4 · PDF A4",
  },
  {
    code: "02",
    badge: "TOOL CALLING NYATA",
    title: "Eksekusi Aksi Nyata (8 Tool Terverifikasi)",
    body: "Setiap tindakan agen—merencanakan pelajaran, melukis ilustrasi, memetakan pin foto, menggambar kanvas, menyintesis suara, hingga publikasi QR/Smartboard—tercatat lengkap bersama argumen & durasi (ms) di Panel Inspektor Aktivitas Agen.",
    proof: "Terpantau langsung lewat pill Aktivitas Agen · N tool",
  },
  {
    code: "03",
    badge: "DEKOMPOSISI TUGAS",
    title: "Perencanaan & Dekomposisi Tugas Terstruktur",
    body: "Instruksi kompleks dipecah lebih dulu menjadi 3–5 sub-tugas berurutan lengkap dengan pemetaan tool yang akan dipanggil sebelum satu garis pun digambar ke papan tulis.",
    proof: "Alur: Analisis Instruksi → Sub-Tugas → Pemetaan Tool → Eksekusi Bertahap",
  },
  {
    code: "04",
    badge: "HUMAN-IN-THE-LOOP",
    title: "3 Gerbang Kendali Manusia (HITL)",
    body: "Manusia selalu menjadi pemegang keputusan akhir: Gerbang #1 Persetujuan Rencana sebelum eksekusi, Gerbang #2 Otorisasi Publikasi sebelum konten terbit ke QR/Kuis/Smartboard, dan Gerbang #3 Interupsi Tengah Proses.",
    proof: "Status: Disetujui Manusia · Dibatalkan Manusia · Interupsi Seketika",
  },
] as const;

export function HomeAgentPillars() {
  return (
    <section id="arsitektur-agen" className="bg-[#FAF9F6] border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
            ARSITEKTUR AGEN AI &amp; HUMAN-IN-THE-LOOP
          </p>
          <h2
            className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Empat pilar arsitektur agen yang dapat diverifikasi langsung oleh dewan juri.
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#4B5563]">
            Dirancang khusus untuk menjawab kriteria inti kolaborasi manusia dan agen AI:
            transparan, terukur, dapat diinterupsi, dan melampaui sekadar respons teks.
          </p>
        </div>

        {/* Grid 4 Kartu (Desktop 2x2 / 4-col, Mobile Carousel Geser Halus) */}
        <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-2 md:pb-0 skema-no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
          {FOUR_PILLARS.map((pillar) => (
            <article
              key={pillar.code}
              className="snap-start shrink-0 w-[84vw] sm:w-[68vw] md:w-auto bg-white border border-[#E5E7EB] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#2563EB]">
                    {pillar.code}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 bg-[#FAF9F6] border border-[#E5E7EB] text-[#4B5563]">
                    {pillar.badge}
                  </span>
                </div>
                <h3
                  className="text-base font-bold tracking-[-0.02em] text-[#111827]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {pillar.title}
                </h3>
                <p className="text-xs leading-[1.65] text-[#4B5563]">{pillar.body}</p>
              </div>
              <p className="pt-3 border-t border-[#E5E7EB] font-mono text-[10.5px] leading-4 text-[#111827]">
                {pillar.proof}
              </p>
            </article>
          ))}
        </div>

        {/* Matriks 8 Tool Nyata Agen Skema */}
        <div className="bg-white border border-[#E5E7EB]">
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#111827]">
              DAFTAR 8 TOOL AGEN TERVERIFIKASI DI INSPEKTOR AKTIVITAS
            </span>
            <span className="font-mono text-[10.5px] text-[#2563EB]">
              Semua pemanggilan tercatat real-time (durasi ms + status HITL)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-[#E5E7EB]">
            {AGENT_TOOL_DEFINITIONS.map((tool) => (
              <div key={tool.name} className="bg-white p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-[11.5px] font-semibold text-[#111827]">
                    {tool.name}
                  </code>
                  <span
                    className={`font-mono text-[9.5px] px-1.5 py-0.5 border shrink-0 ${
                      tool.gate === "gerbang_2"
                        ? "border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626]"
                        : "border-[#2563EB]/35 bg-[#EFF6FF] text-[#2563EB]"
                    }`}
                  >
                    {tool.gate === "gerbang_2" ? "Gerbang #2" : "Gerbang #1"}
                  </span>
                </div>
                <p className="text-[11.5px] leading-5 text-[#4B5563]">{tool.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
