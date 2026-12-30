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

export interface CompetitionExampleMeta {
  readonly id: string;
  readonly badge: string;
  readonly shortTitle: string;
  readonly rubricHighlight: string;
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
 * 1. Foto Biologi Berpin + Kuis (uji Lab Foto, pin penanda, A4 Kuis Isian Kosong, MP4 9:16)
 * 2. Penurunan Rumus Matematika KaTeX + Lingkaran Sorotan (uji KaTeX, TTS Indonesia, akurasi lingkaran rumus)
 * 3. Arsitektur Ekonomi Digital: Pembayaran QRIS UMKM Idempoten (uji Deep Plan, desain sistem & jejak SQL)
 */
export function createCompetitionExampleBoards(ownerId = "judge_demo_local"): readonly CompetitionExampleMeta[] {
  const now = "2026-12-30T10:00:00.000Z";

  // 1. Papan Contoh 1: Foto Penampang Daun Berpin Asli (/demos/leaf-photo.jpg)
  const leafBase = buildGraphFromLines(
    "Anatomi Daun & Fotosintesis (Foto Berpin)",
    "Jelaskan bagaimana daun hijau ini menangkap cahaya, mengalirkan air, dan menukar gas secara bertahap.",
    "fast_draw",
    [
      JSON.stringify({ op: "title", title: "Anatomi Daun & Fotosintesis (Foto Berpin)" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Tampilkan Foto Spesimen Daun",
          "Tambatkan Pin 1: Permukaan Helai Daun",
          "Tambatkan Pin 2: Tulang Daun Utama (Xilem & Floem)",
          "Tambatkan Pin 3: Stomata & Kesimpulan Kelas",
        ],
      }),
      JSON.stringify({
        op: "callout",
        id: "cal_reaksi_daun",
        visualId: "vis_leaf_demo",
        title: "Persamaan Inti Fotosintesis",
        lines: [
          "6 CO2 + 6 H2O + Cahaya -> Glukosa (C6H12O6) + 6 O2",
          "Air datang dari akar melalui xilem; CO2 masuk lewat stomata.",
        ],
        side: "right",
        emphasis: "accent",
      }),
      JSON.stringify({
        op: "takeaway",
        id: "tk_leaf_quiz",
        heading: "Cek Pemahaman: Apa Peran Tulang Daun?",
        body: "Tulang daun bekerja seperti jaringan pipa ganda: xilem membawa air dari akar ke daun, sedangkan floem menyebarkan hasil fotosintesis ke seluruh tumbuhan.",
        pillTitle: "Kuis Kelas",
        tone: "cobalt",
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Kita mulai dari foto makro daun hijau asli. Bagian helai atas yang lebar berfungsi menangkap cahaya matahari semaksimal mungkin di lapisan kloroplas.",
        targetId: "pin_leaf_surface",
        stepIndex: 1,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Sekarang perhatikan tulang daun utama di tengah. Berkas xilem membawa air naik dari akar, sedangkan floem menyalurkan glukosa ke seluruh bagian tanaman.",
        targetId: "pin_leaf_veins",
        stepIndex: 2,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Di sisi bawah permukaan terdapat pori mikroskopis bernama stomata yang membuka dan menutup untuk memasukkan karbon dioksida serta melepaskan oksigen segar.",
        targetId: "pin_leaf_stomata",
        stepIndex: 3,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Sebagai rangkuman, gunakan tombol Ekspor A4 Mode Kuis Isian Kosong untuk mengubah ketiga pin foto ini menjadi soal latihan kelas secara otomatis.",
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
        title: "Foto Spesimen Daun Hijau",
        source: "uploaded",
        visualPrompt: "Foto makro daun hijau segar untuk anotasi biologi",
        aspectRatio: "4:3",
        targetLabels: ["Permukaan Helai Daun", "Tulang Daun Utama", "Stomata Bawah Daun"],
        status: "ready",
        imageId: "img_leaf_demo",
        fileId: "file_leaf_demo_id",
        downloadUrl: "/demos/leaf-photo.jpg",
        mimeType: "image/jpeg",
        naturalWidth: 1200,
        naturalHeight: 900,
        pins: [
          {
            id: "pin_leaf_surface",
            label: "Permukaan Helai Daun",
            anchorX: 0.42,
            anchorY: 0.34,
            side: "left",
            note: "Menyerap energi cahaya matahari di sel palisade",
            revealed: true,
          },
          {
            id: "pin_leaf_veins",
            label: "Tulang Daun (Xilem & Floem)",
            anchorX: 0.54,
            anchorY: 0.53,
            side: "right",
            note: "Mengalirkan air dari akar dan gula hasil fotosintesis",
            revealed: true,
          },
          {
            id: "pin_leaf_stomata",
            label: "Stomata Pertukaran Gas",
            anchorX: 0.62,
            anchorY: 0.72,
            side: "right",
            note: "Menyerap CO2 dan melepaskan oksigen segar",
            revealed: true,
          },
        ],
      },
    },
  };

  // 2. Papan Contoh 2: Matematika KaTeX + Lingkaran Sorotan Rumus + TTS Indonesia
  const mathGraph = buildGraphFromLines(
    "Penurunan Turunan Fungsi & Perkalian KaTeX",
    "Jelaskan konsep perkalian 3 × 4 dan penurunan gradien kurva f(x) = x^2 dengan rumus KaTeX serta suara Bahasa Indonesia.",
    "fast_draw",
    WORKSPACE_MODE_SPECS.study_math.starterNdjsonLines
  );

  // 3. Papan Contoh 3: Arsitektur Ekonomi Digital — Pembayaran QRIS UMKM Idempoten
  const sysGraph = buildGraphFromLines(
    "Arsitektur Pembayaran QRIS UMKM Idempoten",
    "Rancang sistem pembayaran QRIS UMKM idempoten yang tahan gangguan sinyal, mencegah tagihan ganda, dan mencatat buku besar ACID.",
    "deep_plan",
    WORKSPACE_MODE_SPECS.system_design.starterNdjsonLines
  );

  return [
    {
      id: "demo_juri_foto_daun",
      badge: "01 · FOTO BERPIN & KUIS A4",
      shortTitle: "Anatomi Daun (Foto Berpin)",
      rubricHighlight: "Uji pin foto presisi, ekspor PDF Kuis Isian Kosong & video MP4 9:16",
      board: {
        id: "demo_juri_foto_daun",
        ownerId,
        title: "Anatomi Daun & Fotosintesis (Foto Berpin)",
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
      rubricHighlight: "Uji persamaan KaTeX, lingkaran merah tepat di rumus, & TTS Indonesia",
      board: {
        id: "demo_juri_matematika_katex",
        ownerId,
        title: "Penurunan Turunan Fungsi & Perkalian KaTeX",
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
      badge: "03 · EKONOMI DIGITAL & SISTEM",
      shortTitle: "Arsitektur QRIS UMKM Idempoten",
      rubricHighlight: "Uji dekomposisi sistem terdistribusi, jejak SQL, & ekspor Mermaid/Markdown",
      board: {
        id: "demo_juri_qris_umkm",
        ownerId,
        title: "Arsitektur Pembayaran QRIS UMKM Idempoten",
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
