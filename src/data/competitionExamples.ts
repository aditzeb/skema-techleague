import type { StoredBoardRecord } from "../lib/boards/boardStore";
import {
  applyCanvasOp,
  createEmptySemanticGraph,
  markAllPlanStepsDone,
  startBoardTurn,
  type SemanticGraphState,
} from "../lib/dsl/schema";
import { NdjsonStreamBuffer } from "../lib/dsl/ndjsonBuffer";
import { WORKSPACE_MODE_SPECS } from "../lib/modes/modePresets";
import type { AgentToolTraceEntry } from "../features/agent/agentTypes";

export interface CompetitionExampleMeta {
  readonly id: string;
  readonly badge: string;
  readonly shortTitle: string;
  readonly rubricHighlight: string;
  readonly initialTraces: readonly AgentToolTraceEntry[];
  readonly board: StoredBoardRecord;
}

function buildGraphFromLines(
  title: string,
  prompt: string,
  mode: "fast_draw" | "deep_plan",
  lines: readonly string[]
): SemanticGraphState {
  let graph = createEmptySemanticGraph(title);
  graph = startBoardTurn(graph, { prompt, mode, inputSource: "text" });
  const buf = new NdjsonStreamBuffer();
  const ops = [...buf.push(lines.join("\n")), ...buf.flush()];
  for (const op of ops) {
    graph = applyCanvasOp(graph, op);
  }
  return markAllPlanStepsDone(graph);
}

/**
 * 3 Papan Contoh Siap Uji Khusus Dewan Juri Tech League GDGoC IPB:
 * 1. Anatomi Daun & Fotosintesis (Foto Berpin + Kuis A4 + Video MP4 9:16)
 * 2. Turunan & Perkalian KaTeX (Rumus rapi + Lingkaran merah tepat di rumus + Suara Indonesia)
 * 3. Alur Pembayaran QRIS UMKM (Alur transaksi anti-dobel + Contoh SQL + Mermaid)
 */
export function createCompetitionExampleBoards(
  ownerId = "judge_demo_local"
): readonly CompetitionExampleMeta[] {
  const now = "2026-12-30T10:00:00.000Z";

  // 1. Papan Contoh 1: Foto Daun Berpin Asli (/demos/leaf-photo.jpg)
  const leafBase = buildGraphFromLines(
    "Anatomi Daun & Fotosintesis",
    "Jelaskan bagaimana daun hijau ini menangkap cahaya, mengalirkan air, dan menukar gas secara bertahap.",
    "fast_draw",
    [
      JSON.stringify({ op: "title", title: "Anatomi Daun & Fotosintesis" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Tampilkan Foto Daun Hijau",
          "Pasang Pin 1: Permukaan Daun",
          "Pasang Pin 2: Tulang Daun (Xilem & Floem)",
          "Pasang Pin 3: Stomata & Kuis Kelas",
        ],
      }),
      JSON.stringify({
        op: "callout",
        id: "cal_reaksi_daun",
        visualId: "vis_leaf_demo",
        title: "Persamaan Inti Fotosintesis",
        lines: [
          "6 CO₂ + 6 H₂O + Cahaya → Glukosa (C₆H₁₂O₆) + 6 O₂",
          "Air naik dari akar lewat xilem; CO₂ masuk lewat stomata.",
        ],
        side: "right",
        emphasis: "accent",
      }),
      JSON.stringify({
        op: "takeaway",
        id: "tk_leaf_quiz",
        heading: "Cek Pemahaman: Apa Peran Tulang Daun?",
        body: "Tulang daun bekerja seperti pipa ganda: xilem membawa air dari akar ke daun, sedangkan floem menyebarkan hasil fotosintesis ke seluruh tumbuhan.",
        pillTitle: "Kuis Kelas",
        tone: "cobalt",
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Kita mulai dari foto daun hijau asli. Bagian atas daun yang lebar bertugas menangkap sinar matahari semaksimal mungkin di sel kloroplas.",
        targetId: "pin_leaf_surface",
        stepIndex: 1,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Sekarang lihat tulang daun di tengah. Saluran xilem membawa air naik dari akar, sedangkan floem menyebarkan glukosa ke seluruh bagian tanaman.",
        targetId: "pin_leaf_veins",
        stepIndex: 2,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Di sisi bawah daun ada pori kecil bernama stomata. Stomata membuka dan menutup untuk memasukkan karbon dioksida (CO₂) serta melepaskan oksigen (O₂).",
        targetId: "pin_leaf_stomata",
        stepIndex: 3,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Sebagai penutup, klik Ekspor PDF A4 Mode Kuis Kosong untuk mengubah ketiga pin foto ini menjadi lembar soal cetak lengkap dengan Kunci Jawaban.",
        targetId: "tk_leaf_quiz",
        stepIndex: 3,
      }),
    ]
  );

  const leafGraph: SemanticGraphState = {
    ...leafBase,
    visuals: {
      vis_leaf_demo: {
        id: "vis_leaf_demo",
        title: "Daun Hijau",
        source: "uploaded",
        visualPrompt: "Foto makro daun hijau segar untuk anotasi biologi",
        aspectRatio: "4:3",
        targetLabels: ["Permukaan Daun", "Tulang Daun", "Stomata Bawah Daun"],
        status: "ready",
        imageId: "img_leaf_demo",
        fileId: "file_leaf_demo_id",
        downloadUrl: "/demos/leaf-photo.jpg",
        mimeType: "image/jpeg",
        naturalWidth: 1152,
        naturalHeight: 864,
        pins: [
          {
            id: "pin_leaf_surface",
            label: "Permukaan Daun",
            anchorX: 0.42,
            anchorY: 0.34,
            side: "left",
            note: "Menyerap cahaya matahari di sel palisade",
            revealed: true,
          },
          {
            id: "pin_leaf_veins",
            label: "Tulang Daun (Xilem & Floem)",
            anchorX: 0.54,
            anchorY: 0.53,
            side: "right",
            note: "Mengalirkan air dari akar & gula hasil fotosintesis",
            revealed: true,
          },
          {
            id: "pin_leaf_stomata",
            label: "Stomata Pertukaran Gas",
            anchorX: 0.62,
            anchorY: 0.72,
            side: "right",
            note: "Menyerap CO₂ dan melepaskan oksigen (O₂)",
            revealed: true,
          },
        ],
      },
    },
  };

  // 2. Papan Contoh 2: Matematika KaTeX + Lingkaran Sorotan Rumus + TTS Indonesia
  const mathGraph = buildGraphFromLines(
    "Turunan Fungsi & Perkalian KaTeX",
    "Jelaskan konsep perkalian 3 × 4 dan penurunan gradien kurva f(x) = x^2 dengan rumus KaTeX serta suara Bahasa Indonesia.",
    "fast_draw",
    WORKSPACE_MODE_SPECS.study_math.starterNdjsonLines
  );

  // 3. Papan Contoh 3: Alur Pembayaran QRIS UMKM
  const sysGraph = buildGraphFromLines(
    "Alur Pembayaran QRIS UMKM",
    "Rancang alur pembayaran QRIS UMKM yang aman dari gangguan sinyal, mencegah tagihan ganda, dan mencatat transaksi dengan rapi.",
    "deep_plan",
    WORKSPACE_MODE_SPECS.system_design.starterNdjsonLines
  );

  return [
    {
      id: "demo_juri_foto_daun",
      badge: "01 · FOTO BERPIN & KUIS A4",
      shortTitle: "Anatomi Daun (Foto Berpin)",
      rubricHighlight: "Coba pin foto akurat, PDF Kuis Kosong, dan video MP4 9:16",
      initialTraces: [
        {
          id: "seed_leaf_1",
          toolName: "rencanakan_pelajaran",
          argsSummary: "Susun 4 langkah penjelasan Anatomi Daun & Fotosintesis",
          status: "Selesai",
          startedAtMs: 100,
          durationMs: 280,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "4 langkah disetujui pengguna",
        },
        {
          id: "seed_leaf_2",
          toolName: "petakan_pin_foto",
          argsSummary: 'Pasang 3 pin penunjuk pada foto "Daun Hijau"',
          status: "Selesai",
          startedAtMs: 380,
          durationMs: 640,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "3 pin terpasang (Permukaan, Tulang Daun, Stomata)",
        },
        {
          id: "seed_leaf_3",
          toolName: "gambar_kanvas",
          argsSummary: "Gambar kartu reaksi fotosintesis & kartu Kuis Kelas",
          status: "Selesai",
          startedAtMs: 1020,
          durationMs: 410,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "Papan siap diputar dan diekspor ke MP4 / A4",
        },
        {
          id: "seed_leaf_4",
          toolName: "sintesis_suara_id",
          argsSummary: "Siapkan 4 potongan narasi suara Bahasa Indonesia",
          status: "Selesai",
          startedAtMs: 1430,
          durationMs: 890,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "Audio id-ID siap diputar per langkah",
        },
      ],
      board: {
        id: "demo_juri_foto_daun",
        ownerId,
        title: "Anatomi Daun & Fotosintesis",
        mode: "fast_draw",
        templateId: "photo_visual_lab",
        graph: leafGraph,
        sources: [],
        pinned: true,
        isDraft: false,
        createdAt: now,
        updatedAt: "2026-12-30T10:03:00.000Z",
      },
    },
    {
      id: "demo_juri_matematika_katex",
      badge: "02 · RUMUS KATEX & SUARA ID",
      shortTitle: "Turunan & Perkalian KaTeX",
      rubricHighlight: "Coba rumus matematika rapi, lingkaran merah di rumus, & suara Indonesia",
      initialTraces: [
        {
          id: "seed_math_1",
          toolName: "rencanakan_pelajaran",
          argsSummary: "Susun 3 langkah penurunan gradien kurva f(x) = x²",
          status: "Selesai",
          startedAtMs: 100,
          durationMs: 240,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "3 langkah disetujui pengguna",
        },
        {
          id: "seed_math_2",
          toolName: "gambar_kanvas",
          argsSummary: "Gambar kartu rumus KaTeX & lingkaran merah penekanan",
          status: "Selesai",
          startedAtMs: 340,
          durationMs: 520,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "4 kartu rumus & panah turunan tergambar",
        },
        {
          id: "seed_math_3",
          toolName: "sintesis_suara_id",
          argsSummary: "Normalisasi rumus matematika ke ucapan Bahasa Indonesia",
          status: "Selesai",
          startedAtMs: 860,
          durationMs: 760,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "Siap dibacakan (dikali, per, kuadrat, sama dengan)",
        },
      ],
      board: {
        id: "demo_juri_matematika_katex",
        ownerId,
        title: "Turunan Fungsi & Perkalian KaTeX",
        mode: "fast_draw",
        templateId: "study_math",
        graph: mathGraph,
        sources: [],
        pinned: true,
        isDraft: false,
        createdAt: now,
        updatedAt: "2026-12-30T10:02:00.000Z",
      },
    },
    {
      id: "demo_juri_qris_umkm",
      badge: "03 · EKONOMI DIGITAL UMKM",
      shortTitle: "Alur Pembayaran QRIS UMKM",
      rubricHighlight: "Coba alur transaksi anti-dobel, contoh SQL, & ekspor Mermaid",
      initialTraces: [
        {
          id: "seed_qris_1",
          toolName: "rencanakan_pelajaran",
          argsSummary: "Susun 3 tahap alur transaksi QRIS UMKM anti tagihan ganda",
          status: "Selesai",
          startedAtMs: 100,
          durationMs: 310,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "3 tahap sistem disetujui pengguna",
        },
        {
          id: "seed_qris_2",
          toolName: "gambar_kanvas",
          argsSummary: "Gambar 3 kelompok layanan, alur cek timeout, & blok SQL",
          status: "Selesai",
          startedAtMs: 410,
          durationMs: 590,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "6 simpul, 5 panah, & transaksi SQL tergambar",
        },
        {
          id: "seed_qris_3",
          toolName: "sintesis_suara_id",
          argsSummary: "Siapkan narasi langkah alur pembayaran QRIS UMKM",
          status: "Selesai",
          startedAtMs: 1000,
          durationMs: 820,
          approvedByHuman: true,
          gate: "gerbang_1",
          resultSummary: "Audio id-ID siap diputar per langkah",
        },
      ],
      board: {
        id: "demo_juri_qris_umkm",
        ownerId,
        title: "Alur Pembayaran QRIS UMKM",
        mode: "deep_plan",
        templateId: "system_design",
        graph: sysGraph,
        sources: [],
        pinned: true,
        isDraft: false,
        createdAt: now,
        updatedAt: "2026-12-30T10:01:00.000Z",
      },
    },
  ];
}
