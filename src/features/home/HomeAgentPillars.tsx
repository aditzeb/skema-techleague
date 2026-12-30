import { AGENT_TOOL_DEFINITIONS } from "../agent/agentTypes";

const FOUR_PILLARS = [
  {
    code: "01",
    badge: "BEYOND TEXT",
    title: "Bukan Sekadar Chat Teks",
    body: "AI langsung menggambar papan interaktif, menaruh pin di foto, menulis rumus matematika, berbicara dalam Bahasa Indonesia, sampai membuat video MP4 dan PDF A4.",
    proof: "Hasil: Papan Interaktif · Pin Foto · Rumus · Suara ID · MP4 · PDF A4",
  },
  {
    code: "02",
    badge: "TOOL CALLING",
    title: "AI Langsung Bekerja dengan 8 Fitur Nyata",
    body: "AI menjalankan 8 fitur nyata—dari pasang pin foto sampai buat kode QR kelas. Semua langkah dan waktunya bisa Anda pantau di panel Aktivitas Agen.",
    proof: "Terlihat jelas di tombol Aktivitas Agen · 8 fitur tercatat",
  },
  {
    code: "03",
    badge: "PERENCANAAN",
    title: "Buat Rencana Langkah demi Langkah",
    body: "Sebelum menggambar satu garis pun, AI memecah permintaan Anda menjadi 3–5 langkah singkat agar penjelasan tersusun rapi.",
    proof: "Alur: Terima Permintaan → Buat Rencana → Minta Izin → Gambar Bertahap",
  },
  {
    code: "04",
    badge: "HUMAN-IN-THE-LOOP",
    title: "Kendali Penuh Tetap di Tangan Anda",
    body: "Anda memegang 3 kendali penting: setujui rencana dulu, beri izin sebelum membagikan ke publik, dan hentikan AI kapan saja di tengah jalan.",
    proof: "Kendali: Izin Rencana · Izin Bagikan · Tombol Hentikan Seketika",
  },
] as const;

export function HomeAgentPillars() {
  return (
    <section id="arsitektur-agen" className="bg-[#FAF9F6] border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
            CARA KERJA AI &amp; KENDALI MANUSIA
          </p>
          <h2
            className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            4 Cara Kerja AI di Skema (Bisa Langsung Dicoba)
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#4B5563]">
            Semua fitur dirancang sederhana, transparan, dan selalu menunggu persetujuan Anda.
          </p>
        </div>

        {/* Grid 4 Kartu (Carousel Geser Halus di Mobile) */}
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

        {/* Daftar 8 Fitur AI dengan Nama Awam + Nama Teknis Kecil */}
        <div className="bg-white border border-[#E5E7EB]">
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#111827]">
              8 FITUR NYATA YANG BISA DIJALANKAN AI (TOOL CALLING)
            </span>
            <span className="font-mono text-[10.5px] text-[#2563EB]">
              Semua tercatat langsung lengkap dengan waktunya (ms)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-[#E5E7EB]">
            {AGENT_TOOL_DEFINITIONS.map((tool) => (
              <div key={tool.name} className="bg-white p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111827] leading-snug">
                      {tool.label}
                    </p>
                    <code className="block mt-0.5 font-mono text-[10px] text-[#6B7280] truncate">
                      {tool.name}
                    </code>
                  </div>
                  <span
                    className={`font-mono text-[9.5px] px-1.5 py-0.5 border shrink-0 ${
                      tool.gate === "gerbang_2"
                        ? "border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626]"
                        : "border-[#2563EB]/35 bg-[#EFF6FF] text-[#2563EB]"
                    }`}
                  >
                    {tool.gate === "gerbang_2" ? "Izin Bagikan" : "Izin Rencana"}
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
