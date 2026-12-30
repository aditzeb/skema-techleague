import type { SkemaMode, SkemaTemplateId } from "../../types/skema";

export interface ModePromptPreset {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
  readonly recommendedMode: SkemaMode;
}

export interface WorkspaceModeSpec {
  readonly id: SkemaTemplateId;
  readonly label: string;
  readonly shortCode: string;
  readonly tagline: string;
  readonly defaultMode: SkemaMode;
  readonly layoutDirection: "RIGHT" | "DOWN";
  readonly promptPlaceholder: string;
  readonly presets: readonly ModePromptPreset[];
  readonly starterTitle: string;
  readonly starterNdjsonLines: readonly string[];
}

export const WORKSPACE_MODE_SPECS: Record<SkemaTemplateId, WorkspaceModeSpec> = {
  teaching_classroom: {
    id: "teaching_classroom",
    shortCode: "KLS",
    label: "Mengajar & Kelas",
    tagline: "Materi kelas terstruktur, analogi sehari-hari, ritme papan pintar, dan kuis pemahaman.",
    defaultMode: "fast_draw",
    layoutDirection: "RIGHT",
    promptPlaceholder: "Jelaskan materi kelas secara runtut dengan analogi mudah dan kartu kuis...",
    starterTitle: "Sistem Peredaran Darah Ganda Manusia",
    presets: [
      {
        id: "cls_circulation",
        label: "Peredaran Darah & Kuis",
        prompt:
          "Jelaskan bagaimana jantung manusia memompa darah kaya oksigen dan miskin oksigen bertahap untuk siswa SMA lengkap dengan analogi nyata dan kartu kuis kelas.",
        recommendedMode: "fast_draw",
      },
      {
        id: "cls_photosynthesis",
        label: "Alur Fotosintesis Kelas",
        prompt:
          "Pandu siswa memahami reaksi terang dan siklus Calvin fotosintesis langkah demi langkah dengan bahasa sederhana dan cek pemahaman.",
        recommendedMode: "fast_draw",
      },
      {
        id: "cls_ohm",
        label: "Hukum Ohm & Rangkaian",
        prompt:
          "Ajarkan Hukum Ohm memakai analogi pipa air, rumus KaTeX V = I \\times R, alur rangkaian listrik, dan pertanyaan uji ingatan.",
        recommendedMode: "fast_draw",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Sistem Peredaran Darah Ganda Manusia" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Peredaran Paru-Paru: Mengambil Oksigen",
          "Peredaran Sistemik: Mengantar Energi ke Tubuh",
          "Analogi Kelas & Cek Pemahaman",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_pulm", title: "01 · Peredaran Paru (Sisi Kanan)", tint: "neutral" }),
      JSON.stringify({ op: "group", id: "grp_sys", title: "02 · Peredaran Sistemik (Sisi Kiri)", tint: "cobalt" }),
      JSON.stringify({
        op: "node",
        id: "jantung_kanan",
        label: "Serambi & Bilik Kanan",
        subtitle: "Menerima darah miskin oksigen",
        kind: "pill",
        groupId: "grp_pulm",
        emphasis: "primary",
      }),
      JSON.stringify({
        op: "node",
        id: "paru_paru",
        label: "Kapiler Paru-Paru",
        subtitle: "Melepas CO2 · Menyerap O2",
        kind: "box",
        groupId: "grp_pulm",
      }),
      JSON.stringify({ op: "edge", from: "jantung_kanan", to: "paru_paru", label: "Pompa tekanan rendah" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Mulai dari sisi kanan jantung: bagian ini mendorong darah miskin oksigen menuju paru-paru di sebelahnya untuk menukar karbon dioksida dengan oksigen segar.",
        targetId: "paru_paru",
        stepIndex: 0,
      }),
      JSON.stringify({
        op: "node",
        id: "bilik_kiri",
        label: "Bilik Kiri Jantung",
        subtitle: "Dinding otot tebal · ~120 mmHg",
        kind: "box",
        groupId: "grp_sys",
        emphasis: "accent",
      }),
      JSON.stringify({ op: "edge", from: "paru_paru", to: "bilik_kiri", label: "Darah kaya oksigen", style: "highlight" }),
      JSON.stringify({
        op: "node",
        id: "aorta_tubuh",
        label: "Aorta & Jaringan Tubuh",
        subtitle: "Mengantar O2 dari otak hingga kaki",
        kind: "box",
        groupId: "grp_sys",
        emphasis: "primary",
      }),
      JSON.stringify({ op: "edge", from: "bilik_kiri", to: "aorta_tubuh", label: "Dorongan kuat", style: "highlight" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Karena bilik kiri harus memompa darah dari kepala hingga ujung kaki, dinding ototnya sekitar tiga kali lebih tebal dibanding sisi kanan.",
        targetId: "bilik_kiri",
        stepIndex: 1,
      }),
      JSON.stringify({
        op: "takeaway",
        id: "cls_quiz",
        heading: "Bilik Kiri Bekerja 5 Kali Lebih Kuat",
        body: "Peredaran sistemik butuh tekanan 120 mmHg untuk menjangkau seluruh tubuh, sedangkan jalur paru sangat dekat.",
        pillTitle: "Inti Materi",
        tone: "amber",
      }),
      JSON.stringify({ op: "edge", from: "aorta_tubuh", to: "cls_quiz", label: "Kesimpulan", style: "dashed" }),
      JSON.stringify({
        op: "emphasize",
        id: "emp_120mmhg",
        targetId: "cls_quiz",
        kind: "circle",
        targetText: "120 mmHg",
        color: "vermilion",
        beatIndex: 2,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Perhatikan angka tekanan sistolik 120 mmHg ini. Sisi kiri membangun tekanan lima kali lipat agar aliran oksigen menjangkau seluruh sel tubuh.",
        targetId: "cls_quiz",
        stepIndex: 2,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },

  photo_visual_lab: {
    id: "photo_visual_lab",
    shortCode: "LAB",
    label: "Lab Foto & Visual",
    tagline: "Foto anatomi, spesimen sains, gambar buku paket, dan ilustrasi berpin presisi.",
    defaultMode: "fast_draw",
    layoutDirection: "RIGHT",
    promptPlaceholder: "Unggah foto buku atau minta agen melukis penampang berlabel...",
    starterTitle: "Penampang Daun Dikotil & Pertukaran Gas",
    presets: [
      {
        id: "lab_leaf_cutaway",
        label: "Ilustrasi Penampang Daun",
        prompt:
          "Lukis penampang daun hijau bersih dengan pin penanda presisi untuk kutikula, jaringan palisade, xilem dan floem, serta stomata.",
        recommendedMode: "fast_draw",
      },
      {
        id: "lab_ear",
        label: "Anatomi Telinga Manusia",
        prompt:
          "Lukis penampang telinga manusia dengan pin pada gendang telinga, tulang pendengaran, dan koklea untuk menjelaskan rambatan gelombang bunyi.",
        recommendedMode: "fast_draw",
      },
      {
        id: "lab_volcano",
        label: "Penampang Gunung Berapi",
        prompt:
          "Lukis penampang gunung berapi strato dan tambatkan pin untuk dapur magma, pipa kepundan, kawah, serta lapisan abu vulkanik.",
        recommendedMode: "fast_draw",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Penampang Daun Dikotil & Pertukaran Gas" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Penangkapan Cahaya di Lapisan Palisade",
          "Transportasi Air & Gula lewat Tulang Daun",
          "Pertukaran Gas melalui Stomata",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_lapisan", title: "01 · Lapisan Jaringan Daun", tint: "neutral" }),
      JSON.stringify({ op: "group", id: "grp_transpor", title: "02 · Transportasi & Gas", tint: "cobalt" }),
      JSON.stringify({
        op: "node",
        id: "kutikula",
        label: "Lapisan Kutikula Lilin",
        subtitle: "Pelindung transparan pencegah penguapan berlebih",
        kind: "pill",
        groupId: "grp_lapisan",
      }),
      JSON.stringify({
        op: "node",
        id: "palisade",
        label: "Mesofil Palisade",
        subtitle: "Kaya kloroplas penangkap sinar matahari",
        kind: "box",
        groupId: "grp_lapisan",
        emphasis: "primary",
      }),
      JSON.stringify({ op: "edge", from: "kutikula", to: "palisade", label: "Cahaya masuk" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Sinar matahari menembus kutikula bening langsung menuju sel palisade tegak yang padat oleh kloroplas.",
        targetId: "palisade",
        stepIndex: 0,
      }),
      JSON.stringify({
        op: "node",
        id: "xilem_floem",
        label: "Berkas Xilem & Floem",
        subtitle: "Xilem mengantar air · Floem menyebar gula",
        kind: "box",
        groupId: "grp_transpor",
        emphasis: "accent",
      }),
      JSON.stringify({ op: "edge", from: "palisade", to: "xilem_floem", label: "Distribusi glukosa", style: "highlight" }),
      JSON.stringify({
        op: "node",
        id: "stomata",
        label: "Stomata & Sel Penjaga",
        subtitle: "Pori bawah daun menukar CO2 dengan O2",
        kind: "box",
        groupId: "grp_transpor",
      }),
      JSON.stringify({ op: "edge", from: "stomata", to: "palisade", label: "Difusi CO2", style: "dashed" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Anda juga dapat mengunggah foto buku paket atau spesimen langsung ke kanvas—agen akan menambatkan pin tepat di atas gambar asli.",
        targetId: "stomata",
        stepIndex: 2,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },

  study_math: {
    id: "study_math",
    shortCode: "MTK",
    label: "Belajar & Matematika",
    tagline: "Penurunan rumus bertahap, persamaan KaTeX tajam, dan uji ingatan aktif.",
    defaultMode: "fast_draw",
    layoutDirection: "DOWN",
    promptPlaceholder: "Turunkan rumus matematika bertahap atau uraikan bukti persamaan...",
    starterTitle: "Penurunan Turunan Fungsi & Konsep Perkalian",
    presets: [
      {
        id: "math_deriv",
        label: "Turunan f(x) = x²",
        prompt:
          "Turunkan gradien garis singgung kurva f(x) = x^2 menggunakan definisi limit h menuju 0 lengkap dengan rumus KaTeX dan lingkaran sorotan pada hasil akhir.",
        recommendedMode: "fast_draw",
      },
      {
        id: "math_mult",
        label: "Konsep Perkalian Berulang",
        prompt:
          "Jelaskan konsep dasar perkalian 3 \\times 4 = 12 sebagai penjumlahan berulang dengan rumus KaTeX dan contoh konkret sehari-hari.",
        recommendedMode: "fast_draw",
      },
      {
        id: "math_bayes",
        label: "Intuisi Teorema Bayes",
        prompt:
          "Uraikan Teorema Bayes dari probabilitas awal, likelihood, hingga rumus KaTeX lengkap dengan contoh uji diagnostik sederhana.",
        recommendedMode: "deep_plan",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Penurunan Turunan Fungsi & Konsep Perkalian" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Konsep Perkalian sebagai Penjumlahan Berulang",
          "Definisi Gradien Tali Busur (Sekan)",
          "Limit h Menuju Nol & Rumus Akhir",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_dasar", title: "01 · Persamaan Dasar", tint: "neutral" }),
      JSON.stringify({ op: "group", id: "grp_turunan", title: "02 · Penurunan Limit Turunan", tint: "cobalt" }),
      JSON.stringify({
        op: "node",
        id: "perkalian_eq",
        label: "Konsep Perkalian 3 × 4",
        kind: "math",
        groupId: "grp_dasar",
        emphasis: "accent",
        latex: "3 \\times 4 = \\underbrace{4 + 4 + 4}_{3\\text{ kali}} = 12",
      }),
      JSON.stringify({
        op: "emphasize",
        id: "emp_perkalian",
        targetId: "perkalian_eq",
        kind: "circle",
        color: "vermilion",
        beatIndex: 0,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Perhatikan bentuk $3 \\times 4 = 12$. Perkalian berarti menjumlahkan angka 4 sebanyak 3 kali sehingga menghasilkan 12.",
        targetId: "perkalian_eq",
        stepIndex: 0,
      }),
      JSON.stringify({
        op: "node",
        id: "sekan_eq",
        label: "Gradien Tali Busur",
        kind: "math",
        groupId: "grp_turunan",
        latex: "m_{\\text{sekan}} = \\frac{(x + h)^2 - x^2}{h} = \\frac{2xh + h^2}{h}",
      }),
      JSON.stringify({ op: "edge", from: "perkalian_eq", to: "sekan_eq", label: "Lanjut ke kalkulus" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Pada kalkulus, gradien tali busur kurva $x^2$ dihitung dari perubahan tinggi dibagi langkah $h$, yaitu $\\frac{2xh + h^2}{h}$.",
        targetId: "sekan_eq",
        stepIndex: 1,
      }),
      JSON.stringify({
        op: "node",
        id: "turunan_eq",
        label: "Turunan Sesaat f'(x)",
        kind: "math",
        groupId: "grp_turunan",
        emphasis: "accent",
        latex: "f'(x) = \\lim_{h \\to 0} (2x + h) = 2x",
      }),
      JSON.stringify({ op: "edge", from: "sekan_eq", to: "turunan_eq", label: "Coret faktor h", style: "highlight" }),
      JSON.stringify({
        op: "emphasize",
        id: "emp_turunan",
        targetId: "turunan_eq",
        kind: "circle",
        color: "vermilion",
        beatIndex: 2,
      }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Setelah faktor $h$ dicoret, saat $h$ mendekati nol kita memperoleh rumus turunan tepat $f'(x) = 2x$.",
        targetId: "turunan_eq",
        stepIndex: 2,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },

  system_design: {
    id: "system_design",
    shortCode: "SIS",
    label: "Desain Sistem",
    tagline: "Arsitektur terdistribusi, alur API, skema basis data, dan pemulihan kegagalan.",
    defaultMode: "deep_plan",
    layoutDirection: "RIGHT",
    promptPlaceholder: "Petakan topologi layanan, alur pembayaran QRIS, atau skema basis data...",
    starterTitle: "Arsitektur Pembayaran QRIS UMKM Idempoten",
    presets: [
      {
        id: "sys_qris",
        label: "Checkout QRIS Idempoten",
        prompt:
          "Rancang arsitektur pembayaran QRIS UMKM idempoten dengan API Gateway, kunci dedup Redis, transaksi buku besar SQL, dan antrean coba ulang.",
        recommendedMode: "deep_plan",
      },
      {
        id: "sys_ratelimit",
        label: "Pembatas Trafik Terdistribusi",
        prompt:
          "Gambar pembatas trafik token bucket dengan edge proxy, skrip Redis atomik, dan jalur cadangan saat lonjakan pengguna.",
        recommendedMode: "fast_draw",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Arsitektur Pembayaran QRIS UMKM Idempoten" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Gerbang Masuk & Kunci Idempoten",
          "Antrean Asinkron & Pemeriksaan Coba Ulang",
          "Pencatatan Buku Besar Transaksi ACID",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_masuk", title: "01 · Gerbang API", tint: "neutral" }),
      JSON.stringify({ op: "group", id: "grp_antre", title: "02 · Dedup & Antrean", tint: "cobalt" }),
      JSON.stringify({ op: "group", id: "grp_data", title: "03 · Buku Besar", tint: "slate" }),
      JSON.stringify({
        op: "node",
        id: "kasir_umkm",
        label: "Aplikasi Kasir UMKM",
        subtitle: "POST /v1/qris/bayar",
        kind: "pill",
        groupId: "grp_masuk",
        emphasis: "primary",
      }),
      JSON.stringify({
        op: "node",
        id: "api_gateway",
        label: "API Gateway",
        subtitle: "Verifikasi Token + Idempotency-Key",
        kind: "box",
        groupId: "grp_masuk",
      }),
      JSON.stringify({ op: "edge", from: "kasir_umkm", to: "api_gateway", label: "HTTPS + UUIDv7" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Setiap permintaan pembayaran dari kasir UMKM membawa kunci idempoten unik agar ketukan ganda saat sinyal lemah tidak memicu tagihan dua kali.",
        targetId: "api_gateway",
        stepIndex: 0,
      }),
      JSON.stringify({
        op: "node",
        id: "redis_dedup",
        label: "Penyimpanan Dedup Redis",
        subtitle: "SETNX TTL 24 jam · Cegah bayar ganda",
        kind: "box",
        groupId: "grp_antre",
        emphasis: "accent",
      }),
      JSON.stringify({ op: "edge", from: "api_gateway", to: "redis_dedup", label: "Cek kunci", style: "highlight" }),
      JSON.stringify({
        op: "node",
        id: "cek_timeout",
        label: "Gateway Timeout?",
        kind: "diamond",
        groupId: "grp_antre",
      }),
      JSON.stringify({ op: "edge", from: "redis_dedup", to: "cek_timeout" }),
      JSON.stringify({
        op: "node",
        id: "dlq_rekonsiliasi",
        label: "Worker Rekonsiliasi",
        subtitle: "Cek status berkala · Nol selisih kas",
        kind: "note",
        groupId: "grp_antre",
        emphasis: "muted",
      }),
      JSON.stringify({ op: "edge", from: "cek_timeout", to: "dlq_rekonsiliasi", label: "Ya · Tunda", style: "dashed" }),
      JSON.stringify({
        op: "node",
        id: "sql_trace",
        label: "Transaksi Buku Besar",
        kind: "code",
        language: "sql",
        groupId: "grp_data",
        code: "BEGIN;\nINSERT INTO buku_besar(id_order, rupiah) VALUES ($1, $2);\nUPDATE transaksi SET status='LUNAS' WHERE id=$1;\nCOMMIT;",
      }),
      JSON.stringify({ op: "edge", from: "cek_timeout", to: "sql_trace", label: "Sukses", style: "highlight" }),
      JSON.stringify({
        op: "node",
        id: "db_ledger",
        label: "Basis Data Buku Besar",
        subtitle: "PostgreSQL · Replikasi Baca",
        kind: "database",
        groupId: "grp_data",
        emphasis: "primary",
      }),
      JSON.stringify({ op: "edge", from: "sql_trace", to: "db_ledger", label: "Simpan ACID" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Saat pembayaran berhasil, transaksi SQL mencatat saldo dan status lunas secara atomik. Jika terjadi timeout, worker rekonsiliasi menjaga kas UMKM tetap akurat.",
        targetId: "db_ledger",
        stepIndex: 2,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },

  strategy_pitch: {
    id: "strategy_pitch",
    shortCode: "STR",
    label: "Strategi & Ekonomi Digital",
    tagline: "Model bisnis edukasi, produktivitas UMKM, dan dampak ekonomi digital Indonesia.",
    defaultMode: "fast_draw",
    layoutDirection: "RIGHT",
    promptPlaceholder: "Petakan strategi bisnis, alur layanan UMKM, atau dampak ekonomi digital...",
    starterTitle: "Transformasi Ekonomi Digital Bimbel & Kreator Edukasi",
    presets: [
      {
        id: "str_bimbel",
        label: "Ekonomi Digital Bimbel",
        prompt:
          "Petakan bagaimana guru dan pengelola bimbel lokal melipatgandakan produktivitas dari 1 papan menjadi video MP4, lembar kerja A4, dan kelas interaktif.",
        recommendedMode: "fast_draw",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Transformasi Ekonomi Digital Bimbel & Kreator Edukasi" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Input Materi Guru & Persetujuan HITL",
          "Distribusi Multi-Artefak Sekali Buat",
          "Peningkatan Efisiensi & Skala Ekonomi",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_input", title: "01 · Produksi Berbantuan Agen", tint: "neutral" }),
      JSON.stringify({ op: "group", id: "grp_output", title: "02 · Distribusi Ekonomi Digital", tint: "cobalt" }),
      JSON.stringify({
        op: "node",
        id: "materi_guru",
        label: "1 Instruksi / Foto Buku",
        subtitle: "Guru memegang kendali penuh (HITL)",
        kind: "pill",
        groupId: "grp_input",
        emphasis: "primary",
      }),
      JSON.stringify({
        op: "node",
        id: "papan_visual",
        label: "Papan Interaktif + Suara ID",
        subtitle: "Waktu persiapan turun dari 2 jam ke 5 menit",
        kind: "box",
        groupId: "grp_input",
        emphasis: "accent",
      }),
      JSON.stringify({ op: "edge", from: "materi_guru", to: "papan_visual", label: "Disetujui manusia", style: "highlight" }),
      JSON.stringify({
        op: "node",
        id: "artefak_mp4",
        label: "Video MP4 9:16 + PDF A4 + QR",
        subtitle: "Siap untuk kelas, bimbel, dan konten edukasi",
        kind: "box",
        groupId: "grp_output",
        emphasis: "primary",
      }),
      JSON.stringify({ op: "edge", from: "papan_visual", to: "artefak_mp4", label: "Ekspor 1-klik", style: "highlight" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Dengan sekali menyusun papan visual di bawah persetujuan guru, satu materi langsung menjadi video MP4 9:16, lembar kerja cetak A4, dan tautan QR kuis kelas.",
        targetId: "artefak_mp4",
        stepIndex: 1,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },

  doc_briefing: {
    id: "doc_briefing",
    shortCode: "DOK",
    label: "Ringkasan Dokumen & Riset",
    tagline: "Merangkum PDF, makalah riset, dan panduan menjadi peta visual terstruktur.",
    defaultMode: "deep_plan",
    layoutDirection: "RIGHT",
    promptPlaceholder: "Lampirkan PDF/URL atau tempel kutipan dokumen untuk dipetakan...",
    starterTitle: "Tata Kelola Kolaborasi Manusia & Agen AI (HITL)",
    presets: [
      {
        id: "doc_hitl",
        label: "Peta 3 Gerbang HITL",
        prompt:
          "Ringkas arsitektur 3 gerbang kendali manusia (Persetujuan Rencana, Otorisasi Publikasi, Interupsi Tengah Proses) menjadi peta keputusan terstruktur.",
        recommendedMode: "deep_plan",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Tata Kelola Kolaborasi Manusia & Agen AI (HITL)" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "Dekomposisi Rencana Sebelum Eksekusi",
          "Otorisasi Aksi Eksternal & Publik",
          "Interupsi Langsung Tengah Proses",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_hitl", title: "01 · 3 Gerbang Kendali Manusia", tint: "cobalt" }),
      JSON.stringify({
        op: "node",
        id: "gerbang_1",
        label: "Gerbang #1: Persetujuan Rencana",
        subtitle: "Manusia memilih langkah & tool sebelum menggambar",
        kind: "box",
        groupId: "grp_hitl",
        emphasis: "primary",
      }),
      JSON.stringify({
        op: "node",
        id: "gerbang_2",
        label: "Gerbang #2: Otorisasi Publikasi",
        subtitle: "Konfirmasi eksplisit sebelum terbit QR / Kuis / Smartboard",
        kind: "box",
        groupId: "grp_hitl",
        emphasis: "accent",
      }),
      JSON.stringify({
        op: "node",
        id: "gerbang_3",
        label: "Gerbang #3: Interupsi Tengah Proses",
        subtitle: "Tombol Hentikan, sela teks, atau coretan Tulis langsung",
        kind: "box",
        groupId: "grp_hitl",
      }),
      JSON.stringify({ op: "edge", from: "gerbang_1", to: "gerbang_2", label: "Eksekusi terpantau" }),
      JSON.stringify({ op: "edge", from: "gerbang_2", to: "gerbang_3", label: "Kontrol berkelanjutan", style: "dashed" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Tiga gerbang kendali manusia memastikan agen bertindak cepat namun tidak pernah mengambil keputusan kritis atau publikasi tanpa izin eksplisit pengguna.",
        targetId: "gerbang_2",
        stepIndex: 1,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },

  video_storyboard: {
    id: "video_storyboard",
    shortCode: "VID",
    label: "Video & Storyboard",
    tagline: "Pelajaran mikro 30–60 detik siap ekspor video MP4 9:16 dan 16:9 dengan suara Indonesia.",
    defaultMode: "fast_draw",
    layoutDirection: "RIGHT",
    promptPlaceholder: "Susun storyboard video mikro 45 detik untuk ekspor MP4 9:16...",
    starterTitle: "Video Mikro 45 Detik: Cara Kerja Fotosintesis",
    presets: [
      {
        id: "vid_foto",
        label: "Video 9:16 Fotosintesis",
        prompt:
          "Susun storyboard pelajaran mikro 45 detik tentang bagaimana daun mengubah cahaya matahari menjadi glukosa, siap ekspor MP4 vertikal 9:16.",
        recommendedMode: "fast_draw",
      },
    ],
    starterNdjsonLines: [
      JSON.stringify({ op: "title", title: "Video Mikro 45 Detik: Cara Kerja Fotosintesis" }),
      JSON.stringify({
        op: "plan",
        steps: [
          "0:00 Pembuka — Pabrik Energi di Dalam Daun",
          "0:15 Bahan Baku: Cahaya, Air & CO2",
          "0:32 Hasil Akhir: Glukosa & Oksigen Segar",
        ],
      }),
      JSON.stringify({ op: "group", id: "grp_vid", title: "Alur Video MP4 9:16", tint: "cobalt" }),
      JSON.stringify({
        op: "node",
        id: "vid_hook",
        label: "Pembuka: Pabrik Energi Hijau",
        subtitle: "Setiap daun bekerja seperti panel surya biologis",
        kind: "pill",
        groupId: "grp_vid",
        emphasis: "primary",
      }),
      JSON.stringify({
        op: "node",
        id: "vid_reaksi",
        label: "Reaksi Fotosintesis",
        kind: "math",
        groupId: "grp_vid",
        emphasis: "accent",
        latex: "6\\text{CO}_2 + 6\\text{H}_2\\text{O} \\xrightarrow{\\text{cahaya}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2",
      }),
      JSON.stringify({ op: "edge", from: "vid_hook", to: "vid_reaksi", label: "Mekanisme inti", style: "highlight" }),
      JSON.stringify({
        op: "narrate",
        lang: "id-ID",
        text: "Setiap helai daun adalah panel surya biologis yang mengubah karbon dioksida dan air dengan bantuan cahaya menjadi glukosa serta oksigen segar.",
        targetId: "vid_reaksi",
        stepIndex: 1,
      }),
      JSON.stringify({ op: "camera", targetId: "all" }),
    ],
  },
};

export function getLocalizedModeSpec(
  templateId: SkemaTemplateId,
  _lang?: string
): WorkspaceModeSpec {
  return WORKSPACE_MODE_SPECS[templateId] ?? WORKSPACE_MODE_SPECS.teaching_classroom;
}

export function getLocalizedModeList(_lang?: string): readonly WorkspaceModeSpec[] {
  return Object.values(WORKSPACE_MODE_SPECS);
}

export function getLocalizedModeStarterNdjson(
  templateId: SkemaTemplateId,
  _lang?: string
): string {
  return getLocalizedModeSpec(templateId).starterNdjsonLines.join("\n");
}
