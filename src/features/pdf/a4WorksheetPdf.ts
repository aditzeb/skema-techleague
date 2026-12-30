import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  normalizeSemanticGraph,
  type SemanticGraphState,
} from "../../lib/dsl/schema";
import { computeDeterministicLayout } from "../../lib/layout/elkLayout";
import type { ReplayQuizQuestion } from "../../lib/skemaApi";

export type WorksheetMode = "study_handout" | "blank_label_quiz";

export interface BlankLabelAnswerItem {
  readonly number: number;
  readonly pinId: string;
  readonly visualTitle: string;
  readonly label: string;
  readonly description?: string;
}

export interface A4WorksheetExportOptions {
  readonly title: string;
  readonly modeLabel: string;
  readonly graph: SemanticGraphState;
  readonly preferredDirection: "RIGHT" | "DOWN";
  readonly userElements?: readonly ExcalidrawElement[];
  readonly hydratedFiles?: BinaryFiles;
  readonly worksheetMode: WorksheetMode;
  readonly includeHeaderFields: boolean;
  readonly includeQrReplay: boolean;
  readonly includeAnswerKey: boolean;
  readonly includeSelfCheck: boolean;
  readonly shareUrl?: string | null;
  readonly quizQuestions?: readonly ReplayQuizQuestion[];
  readonly brandLogoUrl?: string | null;
  readonly brandName?: string | null;
  readonly lang: "en" | "id" | "de";
  /** Optional pre-rendered PNG bytes for headless / Node unit test verification. */
  readonly preRenderedCanvasPngBytes?: Uint8Array | null;
}

export interface A4WorksheetExportResult {
  readonly pdfBytes: Uint8Array;
  readonly pageCount: number;
  readonly blankLabelCount: number;
  readonly answerKey: readonly BlankLabelAnswerItem[];
  readonly hasEmbeddedQr: boolean;
}

// ISO A4 in PDF points (210mm x 297mm @ 72pt/in)
const A4_W = 595.28;
const A4_H = 841.89;
const MM = 2.83464567;
const MARGIN_X = 15 * MM;
const MARGIN_TOP = 14 * MM;
const MARGIN_BOTTOM = 13 * MM;
const CONTENT_W = A4_W - MARGIN_X * 2;

const COLOR_INK = rgb(17 / 255, 24 / 255, 39 / 255); // #111827
const COLOR_SLATE = rgb(75 / 255, 85 / 255, 99 / 255); // #4B5563
const COLOR_MUTED = rgb(107 / 255, 114 / 255, 128 / 255); // #6B7280
const COLOR_BORDER = rgb(209 / 255, 213 / 255, 219 / 255); // #D1D5DB
const COLOR_TINT = rgb(248 / 255, 249 / 255, 250 / 255); // #F8F9FA
const COLOR_COBALT = rgb(37 / 255, 99 / 255, 235 / 255); // #2563EB
const COLOR_WHITE = rgb(1, 1, 1);

const PDF_LABELS: Record<
  "en" | "id" | "de",
  {
    readonly studyBadge: string;
    readonly quizBadge: string;
    readonly nameField: string;
    readonly classField: string;
    readonly dateField: string;
    readonly takeawaysTitle: string;
    readonly stepsTitle: string;
    readonly quizFillPrompt: string;
    readonly qrCaption: string;
    readonly page2Title: string;
    readonly selfCheckHeading: string;
    readonly answerKeyHeading: string;
    readonly quizAnswersPrefix: string;
    readonly cutLineLabel: string;
    readonly pageLabel: string;
  }
> = {
  en: {
    studyBadge: "STUDY HANDOUT",
    quizBadge: "BLANK-LABEL QUIZ",
    nameField: "Name: _______________________",
    classField: "Class: ______________",
    dateField: "Date: ______________",
    takeawaysTitle: "KEY TAKEAWAYS & FORMULAS",
    stepsTitle: "STEP-BY-STEP SUMMARY",
    quizFillPrompt: "Write the matching name for each numbered callout on the diagram above:",
    qrCaption: "Scan to watch the voice-guided explanation",
    page2Title: "SELF-CHECK & ANSWER KEY",
    selfCheckHeading: "3-QUESTION COMPREHENSION CHECK",
    answerKeyHeading: "TEACHER ANSWER KEY (DIAGRAM LABELS)",
    quizAnswersPrefix: "Self-Check Key:",
    cutLineLabel: "TEACHER COPY - FOLD OR DETACH HERE",
    pageLabel: "Page",
  },
  id: {
    studyBadge: "LEMBAR BELAJAR",
    quizBadge: "KUIS LABEL KOSONG",
    nameField: "Nama: _______________________",
    classField: "Kelas: ______________",
    dateField: "Tanggal: ______________",
    takeawaysTitle: "POIN PENTING & RUMUS",
    stepsTitle: "RINGKASAN LANGKAH",
    quizFillPrompt: "Tuliskan nama bagian yang tepat untuk setiap nomor penunjuk pada diagram di atas:",
    qrCaption: "Pindai untuk menonton penjelasan bersuara",
    page2Title: "UJI PEMAHAMAN & KUNCI JAWABAN",
    selfCheckHeading: "CEK PEMAHAMAN (3 SOAL)",
    answerKeyHeading: "KUNCI JAWABAN GURU (LABEL DIAGRAM)",
    quizAnswersPrefix: "Kunci Uji Pemahaman:",
    cutLineLabel: "SALINAN GURU - LIPAT ATAU PISAHKAN DI SINI",
    pageLabel: "Halaman",
  },
  de: {
    studyBadge: "LERNBLATT",
    quizBadge: "LUECKEN-QUIZ",
    nameField: "Name: _______________________",
    classField: "Klasse: ______________",
    dateField: "Datum: ______________",
    takeawaysTitle: "KERNPUNKTE & FORMELN",
    stepsTitle: "SCHRITT-FUER-SCHRITT-ZUSAMMENFASSUNG",
    quizFillPrompt: "Notiere den passenden Begriff fuer jede nummerierte Markierung oben:",
    qrCaption: "Scannen fuer die gesprochene Erklaerung",
    page2Title: "SELBSTCHECK & LOESUNGSSCHLUESSEL",
    selfCheckHeading: "VERSTAENDNIS-CHECK (3 FRAGEN)",
    answerKeyHeading: "LOESUNGSSCHLUESSEL (BESCHRIFTUNGEN)",
    quizAnswersPrefix: "Selbstcheck-Loesung:",
    cutLineLabel: "LEHRKRAFT-KOPIE - HIER FALTEN ODER ABTRENNEN",
    pageLabel: "Seite",
  },
};

/**
 * Converts rich Unicode / Markdown / inline LaTeX prose cleanly into WinAnsi-safe
 * text for pdf-lib StandardFonts without ever throwing character encoding errors.
 */
export function toPdfSafeText(raw: string): string {
  const cleaned = raw
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\$\\frac\{([^}]+)\}\{([^}]+)\}\$/g, "($1)/($2)")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)")
    .replace(/\\rightarrow|\\to|\\xrightarrow\{[^}]*\}/g, " -> ")
    .replace(/\\times/g, " x ")
    .replace(/\\pm/g, "+/-")
    .replace(/\\approx/g, "~")
    .replace(/\\leq/g, "<=")
    .replace(/\\geq/g, ">=")
    .replace(/\\neq/g, "!=")
    .replace(/\$/g, "")
    .replace(/\\[A-Za-z]+/g, "")
    .replace(/[{}]/g, "")
    .replace(/[→➔➜]/g, "->")
    .replace(/[←]/g, "<-")
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...")
    .replace(/•/g, "*")
    .replace(/·/g, " | ")
    .replace(/≈/g, "~")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/≠/g, "!=")
    .replace(/\s+/g, " ")
    .trim();

  // Keep printable ASCII + standard WinAnsi Latin-1 characters (includes äöüßÄÖÜéèêáàíóú±×÷²³€)
  let out = "";
  for (let i = 0; i < cleaned.length; i += 1) {
    const code = cleaned.charCodeAt(i);
    if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      out += cleaned[i];
    } else if (code === 0x20ac) {
      out += "EUR ";
    }
  }
  return out.trim();
}

/**
 * Pure deterministic Blank-Label Quiz transformer (exported for automated tests):
 * Strips pin label text inside every photo callout box and replaces each with
 * numbered write-in lines (`1. ________________`) while keeping anchor dots & arrows intact.
 */
export function buildBlankLabelQuizGraph(graph: SemanticGraphState): {
  readonly quizGraph: SemanticGraphState;
  readonly answerKey: readonly BlankLabelAnswerItem[];
} {
  const answerKey: BlankLabelAnswerItem[] = [];
  const nextVisuals: Record<string, SemanticGraphState["visuals"][string]> = {};
  let counter = 1;

  for (const [visId, visual] of Object.entries(graph.visuals ?? {})) {
    if (!visual) continue;
    const blankPins = (visual.pins ?? []).map((pin) => {
      const num = counter;
      counter += 1;
      answerKey.push({
        number: num,
        pinId: pin.id,
        visualTitle: visual.title,
        label: pin.label,
        description: pin.note,
      });
      return {
        ...pin,
        label: `${num}. ______________`,
        note: undefined,
      };
    });
    nextVisuals[visId] = {
      ...visual,
      pins: blankPins,
    };
  }

  return {
    quizGraph: {
      ...graph,
      visuals: nextVisuals,
    },
    answerKey,
  };
}

function wrapLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  maxLines: number
): string[] {
  const safe = toPdfSafeText(text);
  if (!safe) return [];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) break;
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length + 3) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length > 4 ? `${last.slice(0, last.length - 3)}...` : last;
  }
  return lines;
}

/**
 * Draws a razor-sharp vector QR matrix directly onto a PDF page (zero blurry raster pixels).
 */
function drawVectorQrOnPdfPage(
  page: PDFPage,
  url: string,
  x: number,
  yBottom: number,
  sizePt: number
): boolean {
  try {
    const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
    const count = qr.modules.size;
    if (!count) return false;
    const quiet = 2;
    const totalCells = count + quiet * 2;
    const cell = sizePt / totalCells;

    // Pure white border frame
    page.drawRectangle({
      x,
      y: yBottom,
      width: sizePt,
      height: sizePt,
      color: COLOR_WHITE,
      borderColor: COLOR_BORDER,
      borderWidth: 0.75,
    });

    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.modules.get(row, col)) {
          page.drawRectangle({
            x: x + (col + quiet) * cell,
            y: yBottom + sizePt - (row + quiet + 1) * cell,
            width: cell + 0.08,
            height: cell + 0.08,
            color: COLOR_INK,
          });
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function renderGraphSnapshotPngBytes(params: {
  readonly graph: SemanticGraphState;
  readonly preferredDirection: "RIGHT" | "DOWN";
  readonly userElements?: readonly ExcalidrawElement[];
  readonly hydratedFiles?: BinaryFiles;
}): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;
  const [{ buildExcalidrawScene }, { exportToCanvas }] = await Promise.all([
    import("../canvas/excalidrawAdapter"),
    import("@excalidraw/excalidraw"),
  ]);
  const layout = await computeDeterministicLayout(params.graph, params.preferredDirection);
  const built = buildExcalidrawScene(
    params.graph,
    layout,
    params.userElements ?? [],
    params.hydratedFiles ?? {},
    null
  );
  const liveElements = built.elements.filter((el) => !el.isDeleted);
  if (liveElements.length === 0) return null;

  const canvas = await exportToCanvas({
    elements: liveElements,
    appState: {
      exportBackground: true,
      viewBackgroundColor: "#FFFFFF",
      exportWithDarkMode: false,
    },
    files: { ...(params.hydratedFiles ?? {}), ...built.files },
    exportPadding: 24,
    getDimensions: (w: number, h: number) => {
      const safeW = Math.max(1, w);
      const safeH = Math.max(1, h);
      const maxDim = 2200;
      const scale = Math.min(2.2, maxDim / Math.max(safeW, safeH));
      return {
        width: Math.max(64, Math.round(safeW * scale)),
        height: Math.max(64, Math.round(safeH * scale)),
        scale,
      };
    },
  });

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b: Blob | null) => resolve(b), "image/png")
  );
  if (!blob) return null;
  return new Uint8Array(await blob.arrayBuffer());
}

async function fetchLogoPngBytes(url: string): Promise<Uint8Array | null> {
  if (typeof fetch === "undefined") return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("png")) {
      return new Uint8Array(await res.arrayBuffer());
    }
    // Convert WebP or SVG cleanly to PNG via offscreen canvas in browser
    if (typeof document !== "undefined") {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Logo load failed"));
          el.src = objUrl;
        });
        const w = Math.max(32, Math.min(360, img.naturalWidth || 160));
        const h = Math.max(16, Math.min(120, img.naturalHeight || 48));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0, w, h);
        const pngBlob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
        return pngBlob ? new Uint8Array(await pngBlob.arrayBuffer()) : null;
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Generates a print-safe, ink-friendly ISO A4 (210mm x 297mm) PDF worksheet 100% client-side.
 * Zero server compute, zero AI calls, crisp vector typography and vector QR replay matrix.
 */
export async function generateA4WorksheetPdf(
  options: A4WorksheetExportOptions
): Promise<A4WorksheetExportResult> {
  const labels = PDF_LABELS[options.lang] ?? PDF_LABELS.en;
  // Preserve public-replay & guest visuals that use downloadUrl/fileId without private storagePath
  const normalizedGraph: SemanticGraphState = {
    ...normalizeSemanticGraph(options.graph, options.title),
    visuals:
      Object.keys(options.graph.visuals ?? {}).length > 0
        ? options.graph.visuals
        : normalizeSemanticGraph(options.graph, options.title).visuals,
  };
  const { quizGraph, answerKey } = buildBlankLabelQuizGraph(normalizedGraph);

  const isBlankQuiz = options.worksheetMode === "blank_label_quiz";
  const renderGraph = isBlankQuiz ? quizGraph : normalizedGraph;

  const canvasPngBytes =
    options.preRenderedCanvasPngBytes !== undefined
      ? options.preRenderedCanvasPngBytes
      : await renderGraphSnapshotPngBytes({
          graph: renderGraph,
          preferredDirection: options.preferredDirection,
          userElements: options.userElements,
          hydratedFiles: options.hydratedFiles,
        });

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(toPdfSafeText(options.title || "Skema Worksheet"));
  pdfDoc.setAuthor(
    toPdfSafeText(options.brandName || "Skema - Skema - Tech League GDGoC IPB")
  );
  pdfDoc.setCreator("Skema Printable A4 Engine");

  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  let embeddedLogo = null;
  if (options.brandLogoUrl) {
    const logoBytes = await fetchLogoPngBytes(options.brandLogoUrl);
    if (logoBytes) {
      try {
        embeddedLogo = await pdfDoc.embedPng(logoBytes);
      } catch {
        embeddedLogo = null;
      }
    }
  }

  /* ========================== PAGE 1 ========================== */
  const page1 = pdfDoc.addPage([A4_W, A4_H]);
  let cursorY = A4_H - MARGIN_TOP;

  // 1. Header Band
  const brandHeaderText = toPdfSafeText(options.brandName || "SKEMA");
  if (embeddedLogo) {
    const logoH = 18;
    const ratio = embeddedLogo.width / Math.max(1, embeddedLogo.height);
    const logoW = Math.min(110, logoH * ratio);
    page1.drawImage(embeddedLogo, {
      x: MARGIN_X,
      y: cursorY - logoH + 3,
      width: logoW,
      height: logoH,
    });
  } else {
    page1.drawText(brandHeaderText.toUpperCase(), {
      x: MARGIN_X,
      y: cursorY - 10,
      size: 10,
      font: fontBold,
      color: COLOR_INK,
    });
  }

  const badgeText = isBlankQuiz ? labels.quizBadge : labels.studyBadge;
  const badgeW = fontMono.widthOfTextAtSize(badgeText, 7.5) + 12;
  page1.drawRectangle({
    x: A4_W - MARGIN_X - badgeW,
    y: cursorY - 14,
    width: badgeW,
    height: 15,
    color: COLOR_TINT,
    borderColor: COLOR_COBALT,
    borderWidth: 0.75,
  });
  page1.drawText(badgeText, {
    x: A4_W - MARGIN_X - badgeW + 6,
    y: cursorY - 9.5,
    size: 7.5,
    font: fontMono,
    color: COLOR_COBALT,
  });

  cursorY -= 24;

  // Board Title + Mode Tag
  const titleLines = wrapLines(options.title || "Untitled Board", fontBold, 16, CONTENT_W - 80, 2);
  for (const line of titleLines) {
    page1.drawText(line, {
      x: MARGIN_X,
      y: cursorY - 12,
      size: 16,
      font: fontBold,
      color: COLOR_INK,
    });
    cursorY -= 19;
  }

  const modeTagText = toPdfSafeText(options.modeLabel);
  if (modeTagText) {
    page1.drawText(modeTagText.toUpperCase(), {
      x: MARGIN_X,
      y: cursorY - 5,
      size: 7.5,
      font: fontMono,
      color: COLOR_MUTED,
    });
    cursorY -= 12;
  }

  // Optional Student Name / Class / Date fill-in header line
  if (options.includeHeaderFields) {
    cursorY -= 4;
    const fieldY = cursorY - 8;
    page1.drawText(labels.nameField, {
      x: MARGIN_X,
      y: fieldY,
      size: 8.5,
      font: fontSans,
      color: COLOR_SLATE,
    });
    page1.drawText(labels.classField, {
      x: MARGIN_X + CONTENT_W * 0.48,
      y: fieldY,
      size: 8.5,
      font: fontSans,
      color: COLOR_SLATE,
    });
    page1.drawText(labels.dateField, {
      x: MARGIN_X + CONTENT_W * 0.76,
      y: fieldY,
      size: 8.5,
      font: fontSans,
      color: COLOR_SLATE,
    });
    cursorY -= 16;
  }

  // Hairline rule under header
  page1.drawLine({
    start: { x: MARGIN_X, y: cursorY },
    end: { x: A4_W - MARGIN_X, y: cursorY },
    thickness: 0.75,
    color: COLOR_BORDER,
  });
  cursorY -= 10;

  // 2. Hero Visual Stage (~50% of page height)
  const footerBandH = options.includeQrReplay && options.shareUrl ? 76 : 26;
  const notesBandH = 215;
  const availableStageH = Math.max(
    220,
    Math.min(395, cursorY - (MARGIN_BOTTOM + footerBandH + notesBandH + 14))
  );
  const stageBottomY = cursorY - availableStageH;

  page1.drawRectangle({
    x: MARGIN_X,
    y: stageBottomY,
    width: CONTENT_W,
    height: availableStageH,
    color: COLOR_WHITE,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75,
  });

  if (canvasPngBytes) {
    try {
      const pngImage = await pdfDoc.embedPng(canvasPngBytes);
      const pad = 10;
      const maxImgW = CONTENT_W - pad * 2;
      const maxImgH = availableStageH - pad * 2;
      const scale = Math.min(maxImgW / pngImage.width, maxImgH / pngImage.height);
      const drawW = pngImage.width * scale;
      const drawH = pngImage.height * scale;
      page1.drawImage(pngImage, {
        x: MARGIN_X + (CONTENT_W - drawW) / 2,
        y: stageBottomY + (availableStageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } catch {
      // Leave clean bordered box if PNG decoding failed
    }
  }

  cursorY = stageBottomY - 12;

  // 3. Structured Notes / Key Takeaways / Write-in Area (2-Column Swiss Grid)
  const colGap = 14;
  const colW = (CONTENT_W - colGap) / 2;
  const leftX = MARGIN_X;
  const rightX = MARGIN_X + colW + colGap;
  const notesFloorY = MARGIN_BOTTOM + footerBandH + 8;

  if (isBlankQuiz && answerKey.length > 0) {
    // Blank-Label Quiz Mode: show crisp numbered write-in lines on Page 1 (no answer spoilers!)
    page1.drawText(labels.quizFillPrompt, {
      x: leftX,
      y: cursorY - 9,
      size: 8.5,
      font: fontBold,
      color: COLOR_INK,
    });
    let lineY = cursorY - 26;
    const perCol = Math.ceil(Math.min(12, answerKey.length) / 2);
    for (let i = 0; i < Math.min(12, answerKey.length); i += 1) {
      const col = i < perCol ? 0 : 1;
      const row = i < perCol ? i : i - perCol;
      const itemX = col === 0 ? leftX : rightX;
      const itemY = lineY - row * 24;
      if (itemY < notesFloorY + 8) break;
      const itemNum = `${String(answerKey[i].number).padStart(2, "0")}.`;
      page1.drawText(itemNum, {
        x: itemX,
        y: itemY,
        size: 9,
        font: fontMono,
        color: COLOR_COBALT,
      });
      page1.drawLine({
        start: { x: itemX + 22, y: itemY - 2 },
        end: { x: itemX + colW - 6, y: itemY - 2 },
        thickness: 0.75,
        color: COLOR_BORDER,
      });
    }
  } else {
    // Study Handout Mode: Left = Key Takeaways & Math Formulas, Right = Numbered Steps
    page1.drawText(labels.takeawaysTitle, {
      x: leftX,
      y: cursorY - 8,
      size: 7.5,
      font: fontMono,
      color: COLOR_COBALT,
    });
    page1.drawText(labels.stepsTitle, {
      x: rightX,
      y: cursorY - 8,
      size: 7.5,
      font: fontMono,
      color: COLOR_COBALT,
    });

    let leftY = cursorY - 22;
    const callouts = Object.values(normalizedGraph.callouts ?? {});
    const mathNodes = Object.values(normalizedGraph.nodes).filter((n) => n.kind === "math");
    const takeawayItems: string[] = [
      ...callouts.map((c) =>
        c.lines.length > 0 ? `${c.title}: ${c.lines.join(" ")}` : c.title
      ),
      ...mathNodes.map((m) => `Formula: ${m.label}`),
    ];
    if (takeawayItems.length === 0) {
      for (const vis of Object.values(normalizedGraph.visuals ?? {})) {
        for (const pin of vis.pins.slice(0, 6)) {
          takeawayItems.push(
            pin.note ? `${pin.label} - ${pin.note}` : pin.label
          );
        }
      }
    }

    for (const item of takeawayItems.slice(0, 6)) {
      const lines = wrapLines(item, fontSans, 8.2, colW - 10, 3);
      if (leftY - lines.length * 10.5 < notesFloorY) break;
      page1.drawRectangle({
        x: leftX,
        y: leftY - lines.length * 10.5 + 3,
        width: 2,
        height: lines.length * 10.5 - 2,
        color: COLOR_COBALT,
      });
      for (const l of lines) {
        page1.drawText(l, {
          x: leftX + 7,
          y: leftY - 7,
          size: 8.2,
          font: fontSans,
          color: COLOR_INK,
        });
        leftY -= 10.5;
      }
      leftY -= 5;
    }

    let rightY = cursorY - 22;
    const steps = normalizedGraph.narrations.slice(0, 6);
    for (let idx = 0; idx < steps.length; idx += 1) {
      const prefix = `${String(idx + 1).padStart(2, "0")}. `;
      const lines = wrapLines(`${prefix}${steps[idx].text}`, fontSans, 8.2, colW - 4, 3);
      if (rightY - lines.length * 10.5 < notesFloorY) break;
      for (const l of lines) {
        page1.drawText(l, {
          x: rightX,
          y: rightY - 7,
          size: 8.2,
          font: fontSans,
          color: COLOR_SLATE,
        });
        rightY -= 10.5;
      }
      rightY -= 5;
    }
  }

  // 4. Footer Band with Optional Crisp Vector QR (24mm x 24mm)
  const footerTopY = MARGIN_BOTTOM + footerBandH;
  page1.drawLine({
    start: { x: MARGIN_X, y: footerTopY },
    end: { x: A4_W - MARGIN_X, y: footerTopY },
    thickness: 0.75,
    color: COLOR_BORDER,
  });

  let hasEmbeddedQr = false;
  if (options.includeQrReplay && options.shareUrl) {
    const qrSizePt = 24 * MM; // Exact 24mm x 24mm
    const qrX = A4_W - MARGIN_X - qrSizePt;
    const qrY = MARGIN_BOTTOM;
    hasEmbeddedQr = drawVectorQrOnPdfPage(page1, options.shareUrl, qrX, qrY, qrSizePt);

    page1.drawText(labels.qrCaption, {
      x: MARGIN_X,
      y: qrY + qrSizePt - 14,
      size: 9,
      font: fontBold,
      color: COLOR_INK,
    });
    page1.drawText(toPdfSafeText(options.shareUrl.replace(/^https?:\/\//, "")), {
      x: MARGIN_X,
      y: qrY + qrSizePt - 28,
      size: 8,
      font: fontMono,
      color: COLOR_COBALT,
    });
    page1.drawText(
      toPdfSafeText(
        options.brandName
          ? `${options.brandName} | skema-techleague.web.app`
          : "Skema - Tech League GDGoC IPB | skema-techleague.web.app"
      ),
      {
        x: MARGIN_X,
        y: qrY + 4,
        size: 7.2,
        font: fontMono,
        color: COLOR_MUTED,
      }
    );
  } else {
    page1.drawText(
      toPdfSafeText(
        options.brandName
          ? `${options.brandName} | skema-techleague.web.app`
          : "Skema - Tech League GDGoC IPB | skema-techleague.web.app"
      ),
      {
        x: MARGIN_X,
        y: MARGIN_BOTTOM + 6,
        size: 7.5,
        font: fontMono,
        color: COLOR_MUTED,
      }
    );
  }

  /* ========================== OPTIONAL PAGE 2 ========================== */
  const hasQuizQuestions =
    options.includeSelfCheck && (options.quizQuestions?.length ?? 0) > 0;
  const hasAnswerKeySection = options.includeAnswerKey && answerKey.length > 0;

  if (hasQuizQuestions || hasAnswerKeySection) {
    const page2 = pdfDoc.addPage([A4_W, A4_H]);
    let p2Y = A4_H - MARGIN_TOP;

    page2.drawText(labels.page2Title, {
      x: MARGIN_X,
      y: p2Y - 10,
      size: 8.5,
      font: fontMono,
      color: COLOR_COBALT,
    });
    page2.drawText(toPdfSafeText(options.title || "Worksheet"), {
      x: MARGIN_X,
      y: p2Y - 28,
      size: 14,
      font: fontBold,
      color: COLOR_INK,
    });
    page2.drawLine({
      start: { x: MARGIN_X, y: p2Y - 36 },
      end: { x: A4_W - MARGIN_X, y: p2Y - 36 },
      thickness: 0.75,
      color: COLOR_BORDER,
    });
    p2Y -= 54;

    if (hasQuizQuestions && options.quizQuestions) {
      page2.drawText(labels.selfCheckHeading, {
        x: MARGIN_X,
        y: p2Y,
        size: 8,
        font: fontMono,
        color: COLOR_INK,
      });
      p2Y -= 16;

      const letters = ["A", "B", "C", "D"];
      for (let qIdx = 0; qIdx < options.quizQuestions.length; qIdx += 1) {
        const q = options.quizQuestions[qIdx];
        const qLines = wrapLines(`${qIdx + 1}. ${q.prompt}`, fontBold, 9.5, CONTENT_W, 3);
        for (const l of qLines) {
          page2.drawText(l, { x: MARGIN_X, y: p2Y, size: 9.5, font: fontBold, color: COLOR_INK });
          p2Y -= 13;
        }
        p2Y -= 2;

        for (let oIdx = 0; oIdx < q.options.length; oIdx += 1) {
          const optText = toPdfSafeText(q.options[oIdx]);
          page2.drawCircle({
            x: MARGIN_X + 7,
            y: p2Y + 3,
            size: 4,
            borderColor: COLOR_SLATE,
            borderWidth: 0.75,
            color: COLOR_WHITE,
          });
          const optLines = wrapLines(
            `${letters[oIdx] ?? oIdx + 1}) ${optText}`,
            fontSans,
            8.8,
            CONTENT_W - 22,
            2
          );
          for (const ol of optLines) {
            page2.drawText(ol, {
              x: MARGIN_X + 18,
              y: p2Y,
              size: 8.8,
              font: fontSans,
              color: COLOR_SLATE,
            });
            p2Y -= 12;
          }
        }
        p2Y -= 12;
      }
    }

    if (hasAnswerKeySection || hasQuizQuestions) {
      // Dashed fold/detach separator before teacher answer key
      const sepY = Math.min(p2Y - 6, MARGIN_BOTTOM + 225);
      for (let x = MARGIN_X; x < A4_W - MARGIN_X; x += 8) {
        page2.drawLine({
          start: { x, y: sepY },
          end: { x: Math.min(x + 4, A4_W - MARGIN_X), y: sepY },
          thickness: 0.6,
          color: COLOR_MUTED,
        });
      }
      page2.drawText(labels.cutLineLabel, {
        x: MARGIN_X,
        y: sepY - 12,
        size: 7,
        font: fontMono,
        color: COLOR_MUTED,
      });

      let keyY = sepY - 28;
      if (hasAnswerKeySection) {
        page2.drawText(labels.answerKeyHeading, {
          x: MARGIN_X,
          y: keyY,
          size: 8,
          font: fontMono,
          color: COLOR_COBALT,
        });
        keyY -= 15;

        for (const item of answerKey) {
          if (keyY < MARGIN_BOTTOM + 36) break;
          const descSuffix = item.description ? ` - ${item.description}` : "";
          const rowText = `${String(item.number).padStart(2, "0")}. ${item.label}${descSuffix}`;
          const rowLines = wrapLines(rowText, fontSans, 8.3, CONTENT_W, 2);
          for (const rl of rowLines) {
            page2.drawText(rl, {
              x: MARGIN_X,
              y: keyY,
              size: 8.3,
              font: fontSans,
              color: COLOR_INK,
            });
            keyY -= 11;
          }
          keyY -= 2;
        }
      }

      if (hasQuizQuestions && options.quizQuestions) {
        const letters = ["A", "B", "C", "D"];
        const compactKey = options.quizQuestions
          .map((q, idx) => `Q${idx + 1}: ${letters[q.correctIndex] ?? q.correctIndex + 1}`)
          .join("   |   ");
        page2.drawText(`${labels.quizAnswersPrefix}  ${compactKey}`, {
          x: MARGIN_X,
          y: Math.max(MARGIN_BOTTOM + 20, keyY - 6),
          size: 8.5,
          font: fontMono,
          color: COLOR_INK,
        });
      }
    }

    page2.drawText(`${labels.pageLabel} 2 / 2`, {
      x: A4_W - MARGIN_X - 52,
      y: MARGIN_BOTTOM + 4,
      size: 7.5,
      font: fontMono,
      color: COLOR_MUTED,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return {
    pdfBytes,
    pageCount: pdfDoc.getPageCount(),
    blankLabelCount: answerKey.length,
    answerKey,
    hasEmbeddedQr,
  };
}
