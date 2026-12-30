import {
  extractBalancedBraceGroup,
  parseBalancedBraceAnnotation,
  parseBalancedFraction,
  recoverBrokenLatexEscapes,
  replaceAllBalancedBraceAnnotations,
  replaceAllBalancedFractions,
  sanitizeLatex,
  sanitizePlainTitle,
  validateKatexExpression,
} from "../../lib/latexSanitizer";

export { recoverBrokenLatexEscapes, sanitizeLatex, sanitizePlainTitle };

export const MATH_CARD_HEADER_HEIGHT = 26;

const SYMBOL_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\\alpha\b/g, "α"],
  [/\\beta\b/g, "β"],
  [/\\gamma\b/g, "γ"],
  [/\\delta\b/g, "δ"],
  [/\\Delta\b/g, "Δ"],
  [/\\theta\b/g, "θ"],
  [/\\lambda\b/g, "λ"],
  [/\\mu\b/g, "μ"],
  [/\\rho\b/g, "ρ"],
  [/\\tau\b/g, "τ"],
  [/\\sigma\b/g, "σ"],
  [/\\Sigma\b/g, "Σ"],
  [/\\pi\b/g, "π"],
  [/\\omega\b/g, "ω"],
  [/\\Omega\b/g, "Ω"],
  [/\\eta\b/g, "η"],
  [/\\partial\b/g, "∂"],
  [/\\nabla\b/g, "∇"],
  [/\\sum\b/g, "∑"],
  [/\\prod\b/g, "∏"],
  [/\\int\b/g, "∫"],
  [/\\infty\b/g, "∞"],
  [/\\rightleftharpoons\b/g, "⇌"],
  [/\\leftrightarrow\b/g, "↔"],
  [/\\longrightarrow\b|\\rightarrow\b|\\to\b/g, "→"],
  [/\\longleftarrow\b|\\leftarrow\b/g, "←"],
  [/\\Rightarrow\b/g, "⇒"],
  [/\\leq\b|\\le\b/g, "≤"],
  [/\\geq\b|\\ge\b/g, "≥"],
  [/\\neq\b|\\ne\b/g, "≠"],
  [/\\approx\b/g, "≈"],
  [/\\cdot\b/g, "·"],
  [/\\times\b/g, "×"],
  [/\\div\b/g, "÷"],
  [/\\pm\b/g, "±"],
  [/\\cdots\b|\\ldots\b|\\dots\b/g, "…"],
  [/\\in\b/g, "∈"],
  [/\\forall\b/g, "∀"],
  [/\\exists\b/g, "∃"],
  [/\\quad\b|\\qquad\b|\\,|\\;|\\:/g, " "],
  [/\\_/g, "_"],
];

const SUBSCRIPT_MAP: Readonly<Record<string, string>> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  "=": "₌",
  "(": "₍",
  ")": "₎",
  a: "ₐ",
  e: "ₑ",
  i: "ᵢ",
  j: "ⱼ",
  k: "ₖ",
  m: "ₘ",
  n: "ₙ",
  o: "ₒ",
  p: "ₚ",
  r: "ᵣ",
  s: "ₛ",
  t: "ₜ",
  x: "ₓ",
};

const SUPERSCRIPT_MAP: Readonly<Record<string, string>> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "=": "⁼",
  "(": "⁽",
  ")": "⁾",
  n: "ⁿ",
  i: "ⁱ",
};

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toSubscriptUnicode(raw: string): string {
  return [...raw].map((ch) => SUBSCRIPT_MAP[ch] ?? ch).join("");
}

function toSuperscriptUnicode(raw: string): string {
  return [...raw].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join("");
}

function parseBalancedLabeledArrow(input: string): {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly command: "xrightarrow" | "xleftarrow";
  readonly bottomLabel: string;
  readonly topLabel: string;
} | null {
  const match = /\\(xrightarrow|xleftarrow)(?:\[([^\]]*)\])?\s*\{/.exec(input);
  if (!match) return null;
  const startIndex = match.index;
  const command = match[1] as "xrightarrow" | "xleftarrow";
  const bottomLabel = (match[2] ?? "").trim();
  const openIdx = input.indexOf("{", startIndex + match[0].length - 1);
  if (openIdx === -1) return null;
  const topGroup = extractBalancedBraceGroup(input, openIdx);
  if (!topGroup) return null;
  return {
    startIndex,
    endIndex: topGroup.endIndex,
    command,
    bottomLabel,
    topLabel: topGroup.content.trim(),
  };
}

/**
 * Converts LaTeX into clean human-readable Unicode mathematical/chemical notation
 * with ZERO raw backslashes, ZERO leaked braces, ZERO raw `underbrace`/`cdots`,
 * and true Unicode subscripts/superscripts.
 */
export function formatReadableMath(rawLatex: string): string {
  let out = sanitizeLatex(rawLatex);

  // Replace \underbrace{X}_{Y} and \overbrace{X}^{Y} cleanly before symbol conversion
  out = replaceAllBalancedBraceAnnotations(out, "underbrace", (body, note) => {
    const cleanBody = formatReadableMath(body);
    const cleanNote = note ? formatReadableMath(note) : "";
    return cleanNote ? `${cleanBody} (${cleanNote})` : cleanBody;
  });
  out = replaceAllBalancedBraceAnnotations(out, "overbrace", (body, note) => {
    const cleanBody = formatReadableMath(body);
    const cleanNote = note ? formatReadableMath(note) : "";
    return cleanNote ? `${cleanBody} (${cleanNote})` : cleanBody;
  });

  // Replace balanced labeled arrows cleanly
  let arrowGuard = 0;
  while (arrowGuard < 8) {
    const arrow = parseBalancedLabeledArrow(out);
    if (!arrow) break;
    const replacement =
      arrow.command === "xleftarrow"
        ? ` ←[${arrow.topLabel}]— `
        : ` —[${arrow.topLabel}]→ `;
    out = out.slice(0, arrow.startIndex) + replacement + out.slice(arrow.endIndex);
    arrowGuard += 1;
  }

  // Replace balanced nested fractions cleanly: \frac{P_{oval}}{P_{timpani}} -> (P_{oval}) / (P_{timpani})
  out = replaceAllBalancedFractions(out, (num, den) => `(${num}) / (${den})`);

  out = out
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\\(?:text|mathrm|mathbf|mathit|mathcal|operatorname)\{([^}]+)\}/g, "$1")
    .replace(/\\hat\{([^}]+)\}/g, "$1̂")
    .replace(/\\bar\{([^}]+)\}/g, "$1̄")
    .replace(/\\lim_\{([^}]+)\}/g, "lim[$1]");

  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }

  // Subscripts & superscripts -> true Unicode (CH_4 -> CH₄, CO_2 -> CO₂, x^2 -> x²)
  out = out
    .replace(/_\{([^}]+)\}/g, (_m, g1: string) => toSubscriptUnicode(g1))
    .replace(/_([0-9A-Za-z])/g, (_m, g1: string) => toSubscriptUnicode(g1))
    .replace(/\^\{([^}]+)\}/g, (_m, g1: string) => toSuperscriptUnicode(g1))
    .replace(/\^([0-9A-Za-z+-])/g, (_m, g1: string) => toSuperscriptUnicode(g1));

  // Remove any remaining unrecognized LaTeX command backslashes or stray braces
  out = out.replace(/\\([A-Za-z]+)/g, "$1").replace(/[{}]/g, "");
  return out.replace(/\s+/g, " ").trim();
}

export function renderKatexHtmlSafe(latex: string, displayMode = false): string {
  const dryRun = validateKatexExpression(latex, displayMode);
  if (dryRun.valid && dryRun.html) {
    return dryRun.html;
  }
  return escapeXml(formatReadableMath(latex));
}

/**
 * Renders inline chemical/math text into SVG <tspan> markup with true lowered
 * subscripts and raised superscripts (e.g., CH_4 -> CH<tspan dy="4">4</tspan>,
 * P_{oval} -> P<tspan dy="4">oval</tspan>) so equations render identically
 * across every browser and exported PNG/SVG.
 */
function renderRichSvgTextRuns(rawChunk: string, baseFontSize: number): {
  readonly markup: string;
  readonly visualChars: number;
} {
  let clean = replaceAllBalancedBraceAnnotations(
    sanitizeLatex(rawChunk),
    "underbrace",
    (body, note) => (note ? `${body} (${note})` : body)
  );
  clean = replaceAllBalancedBraceAnnotations(clean, "overbrace", (body, note) =>
    note ? `${body} (${note})` : body
  );
  clean = replaceAllBalancedFractions(clean, (n, d) => `(${n})/(${d})`)
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\\(?:text|mathrm|mathbf|mathit|mathcal|operatorname)\{([^}]+)\}/g, "$1")
    .replace(/\\hat\{([^}]+)\}/g, "$1̂")
    .replace(/\\lim_\{([^}]+)\}/g, "lim($1)");

  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    clean = clean.replace(pattern, replacement);
  }

  const subFont = Math.max(9.5, Math.round(baseFontSize * 0.72 * 10) / 10);
  const subDy = Math.round(baseFontSize * 0.24 * 10) / 10;
  const supDy = -Math.round(baseFontSize * 0.34 * 10) / 10;

  let markup = "";
  let visualChars = 0;
  let i = 0;

  // Strip stray unknown commands gracefully without losing their text
  clean = clean.replace(/\\([A-Za-z]+)/g, "$1");

  while (i < clean.length) {
    const ch = clean[i];
    if ((ch === "_" || ch === "^") && i + 1 < clean.length) {
      const isSub = ch === "_";
      let content = "";
      if (clean[i + 1] === "{") {
        const group = extractBalancedBraceGroup(clean, i + 1);
        if (group) {
          content = group.content.replace(/[{}]/g, "");
          i = group.endIndex;
        } else {
          content = clean.slice(i + 2).replace(/[{}]/g, "");
          i = clean.length;
        }
      } else {
        content = clean[i + 1];
        i += 2;
      }
      const dy = isSub ? subDy : supDy;
      const resetDy = isSub ? -subDy : -supDy;
      markup += `<tspan dy="${dy}" font-size="${subFont}">${escapeXml(content)}</tspan><tspan dy="${resetDy}" font-size="${baseFontSize}">&#8203;</tspan>`;
      visualChars += content.length * 0.72;
      continue;
    }

    if (ch === "{" || ch === "}") {
      i += 1;
      continue;
    }

    // Collect normal characters up to next script marker
    const start = i;
    while (
      i < clean.length &&
      clean[i] !== "_" &&
      clean[i] !== "^" &&
      clean[i] !== "{" &&
      clean[i] !== "}"
    ) {
      i += 1;
    }
    const seg = clean.slice(start, i);
    markup += escapeXml(seg);
    visualChars += seg.length;
  }

  return { markup, visualChars };
}

function toBase64Utf8(svg: string): string {
  if (typeof btoa === "function" && typeof TextEncoder !== "undefined") {
    const bytes = new TextEncoder().encode(svg);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
  const bufferCtor = (
    globalThis as unknown as {
      Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } };
    }
  ).Buffer;
  if (bufferCtor) {
    return bufferCtor.from(svg, "utf8").toString("base64");
  }
  return "";
}

export interface MathSvgArtifact {
  readonly dataURL: string;
  readonly svgMarkup: string;
  readonly katexHtml: string;
  readonly width: number;
  readonly height: number;
}

/**
 * Generates a crisp, self-contained high-DPI vector SVG card for mathematical &
 * chemical notation nodes validated via KaTeX so Excalidraw renders textbook-clean
 * equations (including nested fractions like \frac{P_{oval}}{P_{timpani}}, labeled
 * reaction arrows like \xrightarrow{mikroba}, and true chemical subscripts CH₄ + CO₂)
 * with ZERO raw LaTeX backslashes, ZERO broken `frac...` leaks, or canvas taint.
 */
export function buildMathNodeSvg(
  label: string,
  latex: string,
  width: number,
  height: number,
  emphasis: "default" | "primary" | "accent" | "muted" = "default"
): MathSvgArtifact {
  const cleanHeaderLabel = sanitizePlainTitle(label);
  const dryRun = validateKatexExpression(latex, true);
  const cleanedLatex = dryRun.cleanedLatex;
  const katexHtml = dryRun.valid && dryRun.html ? dryRun.html : escapeXml(formatReadableMath(cleanedLatex));

  const scale = 2;
  const svgW = Math.max(220, Math.round(width));
  const svgH = Math.max(92, Math.round(height));

  const borderStroke = emphasis === "accent" ? "#2563EB" : "#111827";
  const badgeColor = emphasis === "accent" ? "#2563EB" : "#4B5563";
  const bodyCenterY = Math.round(svgH * 0.65);

  const labeledArrow = parseBalancedLabeledArrow(cleanedLatex);
  const balancedUnderbrace = parseBalancedBraceAnnotation(cleanedLatex, "underbrace");
  const balancedOverbrace = parseBalancedBraceAnnotation(cleanedLatex, "overbrace");
  const balancedFrac = parseBalancedFraction(cleanedLatex);

  let mathBody = "";

  if (!dryRun.valid) {
    // Clean Unicode math fallback when a complex macro fails KaTeX dry-run validation
    const fallbackText = formatReadableMath(cleanedLatex);
    const fontSize = fallbackText.length > 36 ? 13 : fallbackText.length > 26 ? 14.5 : 16;
    mathBody = `<text x="${Math.round(svgW / 2)}" y="${bodyCenterY}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${fontSize}" fill="#111827">${escapeXml(fallbackText)}</text>`;
  } else if (balancedUnderbrace || balancedOverbrace) {
    // Crisp vector bracket annotation (never leaks `underbracea` or `cdots` onto the canvas)
    const brace = (balancedUnderbrace ?? balancedOverbrace)!;
    const isUnder = brace.command === "underbrace";
    const prefixRaw = cleanedLatex.slice(0, brace.startIndex).trim();
    const suffixRaw = cleanedLatex.slice(brace.endIndex).trim();
    const noteText = formatReadableMath(brace.note);

    const prefixPlain = formatReadableMath(prefixRaw);
    const bodyPlain = formatReadableMath(brace.body);
    const suffixPlain = formatReadableMath(suffixRaw);
    const totalChars = prefixPlain.length + bodyPlain.length + suffixPlain.length + 2;
    const fontSize = totalChars > 34 ? 13 : totalChars > 24 ? 14.5 : 16;
    const charW = fontSize * 0.56;

    const prefixRuns = renderRichSvgTextRuns(prefixRaw, fontSize);
    const bodyRuns = renderRichSvgTextRuns(brace.body, fontSize);
    const suffixRuns = renderRichSvgTextRuns(suffixRaw, fontSize);

    const prefixW = prefixRaw ? prefixRuns.visualChars * charW + 8 : 0;
    const bodyW = Math.max(46, bodyRuns.visualChars * charW);
    const suffixW = suffixRaw ? suffixRuns.visualChars * charW + 8 : 0;
    const fullW = prefixW + bodyW + suffixW;
    const availW = svgW - 28;
    const fitScale = fullW > availW ? availW / fullW : 1;

    const scaledPrefixW = prefixW * fitScale;
    const scaledBodyW = bodyW * fitScale;
    const scaledFullW = fullW * fitScale;
    const effectiveFont = Math.max(11.5, Math.round(fontSize * fitScale * 10) / 10);

    const startX = Math.round((svgW - scaledFullW) / 2);
    const bodyStartX = Math.round(startX + scaledPrefixW);
    const bodyEndX = Math.round(bodyStartX + scaledBodyW);
    const bodyMidX = Math.round((bodyStartX + bodyEndX) / 2);
    const eqY = isUnder ? Math.round(svgH * 0.54) : Math.round(svgH * 0.68);
    const bracketY = isUnder ? eqY + 7 : eqY - 16;
    const bracketPath = isUnder
      ? `M ${bodyStartX + 2} ${bracketY} L ${bodyStartX + 2} ${bracketY + 4} L ${bodyEndX - 2} ${bracketY + 4} L ${bodyEndX - 2} ${bracketY}`
      : `M ${bodyStartX + 2} ${bracketY + 4} L ${bodyStartX + 2} ${bracketY} L ${bodyEndX - 2} ${bracketY} L ${bodyEndX - 2} ${bracketY + 4}`;
    const noteY = isUnder ? bracketY + 17 : bracketY - 5;

    mathBody = `
      ${
        prefixRaw
          ? `<text x="${bodyStartX - 6}" y="${eqY}" text-anchor="end" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${effectiveFont}" fill="#111827">${prefixRuns.markup}</text>`
          : ""
      }
      <text x="${bodyMidX}" y="${eqY}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${effectiveFont}" fill="#111827">${bodyRuns.markup}</text>
      ${
        suffixRaw
          ? `<text x="${bodyEndX + 6}" y="${eqY}" text-anchor="start" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${effectiveFont}" fill="#111827">${suffixRuns.markup}</text>`
          : ""
      }
      <path d="${bracketPath}" fill="none" stroke="#2563EB" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" />
      ${
        noteText
          ? `<text x="${bodyMidX}" y="${noteY}" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="500" fill="#2563EB">${escapeXml(noteText)}</text>`
          : ""
      }
    `;
  } else if (labeledArrow) {
    // True vector labeled reaction arrow: leftTerm  --[topLabel]-->  rightTerm
    const isLeftArrow = labeledArrow.command === "xleftarrow";
    const bottomLabel = labeledArrow.bottomLabel;
    const topLabel = labeledArrow.topLabel;
    const leftRaw = cleanedLatex.slice(0, labeledArrow.startIndex).trim();
    const rightRaw = cleanedLatex.slice(labeledArrow.endIndex).trim();

    const estChars =
      formatReadableMath(leftRaw).length +
      formatReadableMath(rightRaw).length +
      Math.max(8, topLabel.length + 3);
    const fontSize = estChars > 34 ? 13 : estChars > 26 ? 14.5 : 16;
    const leftRuns = renderRichSvgTextRuns(leftRaw, fontSize);
    const rightRuns = renderRichSvgTextRuns(rightRaw, fontSize);

    const charW = fontSize * 0.57;
    const leftW = Math.max(24, leftRuns.visualChars * charW);
    const rightW = Math.max(24, rightRuns.visualChars * charW);
    const arrowW = Math.max(
      54,
      Math.min(120, Math.max(topLabel.length, bottomLabel.length) * 7.6 + 22)
    );
    const gap = 10;
    const totalW = leftW + gap + arrowW + gap + rightW;
    const availW = svgW - 28;
    const fitScale = totalW > availW ? availW / totalW : 1;

    const scaledLeftW = leftW * fitScale;
    const scaledArrowW = arrowW * fitScale;
    const scaledGap = gap * fitScale;
    const scaledTotalW = totalW * fitScale;
    const startX = Math.round((svgW - scaledTotalW) / 2);
    const arrowStartX = Math.round(startX + scaledLeftW + scaledGap);
    const arrowEndX = Math.round(arrowStartX + scaledArrowW);
    const arrowMidX = Math.round((arrowStartX + arrowEndX) / 2);
    const arrowY = bodyCenterY - 4;
    const effectiveFont = Math.max(11.5, Math.round(fontSize * fitScale * 10) / 10);
    const labelFont = Math.max(10, Math.round(effectiveFont * 0.74 * 10) / 10);

    const headMarkup = isLeftArrow
      ? `<path d="M ${arrowStartX + 6} ${arrowY - 3.5} L ${arrowStartX} ${arrowY} L ${arrowStartX + 6} ${arrowY + 3.5}" fill="none" stroke="#2563EB" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />`
      : `<path d="M ${arrowEndX - 6} ${arrowY - 3.5} L ${arrowEndX} ${arrowY} L ${arrowEndX - 6} ${arrowY + 3.5}" fill="none" stroke="#2563EB" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />`;

    mathBody = `
      <text x="${arrowStartX - scaledGap}" y="${bodyCenterY}" text-anchor="end" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${effectiveFont}" fill="#111827">${leftRuns.markup}</text>
      <line x1="${arrowStartX}" y1="${arrowY}" x2="${arrowEndX}" y2="${arrowY}" stroke="#2563EB" stroke-width="1.45" />
      ${headMarkup}
      ${
        topLabel
          ? `<text x="${arrowMidX}" y="${arrowY - 6}" text-anchor="middle" font-family="Inter, sans-serif" font-size="${labelFont}" font-style="italic" font-weight="500" fill="#2563EB">${escapeXml(formatReadableMath(topLabel))}</text>`
          : ""
      }
      ${
        bottomLabel
          ? `<text x="${arrowMidX}" y="${arrowY + 13}" text-anchor="middle" font-family="Inter, sans-serif" font-size="${labelFont}" fill="#4B5563">${escapeXml(formatReadableMath(bottomLabel))}</text>`
          : ""
      }
      <text x="${arrowEndX + scaledGap}" y="${bodyCenterY}" text-anchor="start" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${effectiveFont}" fill="#111827">${rightRuns.markup}</text>
    `;
  } else if (balancedFrac) {
    // Support equations with one or two side-by-side fractions (e.g. \frac{P_{oval}}{P_{timpani}} = \frac{A_{timpani}}{A_{oval}} \approx 17)
    const prefixRaw = cleanedLatex.slice(0, balancedFrac.startIndex).trim();
    const numRaw = balancedFrac.numerator;
    const denRaw = balancedFrac.denominator;
    const afterFirstRaw = cleanedLatex.slice(balancedFrac.endIndex).trim();
    const secondFrac = parseBalancedFraction(afterFirstRaw);

    const centerY = Math.round(svgH * 0.62);

    if (secondFrac) {
      const midOpRaw = afterFirstRaw.slice(0, secondFrac.startIndex).trim();
      const suffixRaw = afterFirstRaw.slice(secondFrac.endIndex).trim();

      const num1 = renderRichSvgTextRuns(numRaw, 13.5);
      const den1 = renderRichSvgTextRuns(denRaw, 13.5);
      const midOp = renderRichSvgTextRuns(midOpRaw, 14);
      const num2 = renderRichSvgTextRuns(secondFrac.numerator, 13.5);
      const den2 = renderRichSvgTextRuns(secondFrac.denominator, 13.5);
      const suffix = renderRichSvgTextRuns(suffixRaw, 14);

      const bar1W = Math.max(54, Math.max(num1.visualChars, den1.visualChars) * 8.2 + 12);
      const bar2W = Math.max(54, Math.max(num2.visualChars, den2.visualChars) * 8.2 + 12);
      const midW = Math.max(22, midOp.visualChars * 8.5 + 14);
      const sufW = suffixRaw ? Math.max(24, suffix.visualChars * 8.5 + 12) : 0;
      const totalW = bar1W + midW + bar2W + sufW;
      const startX = Math.max(18, Math.round((svgW - totalW) / 2));
      const f1Center = Math.round(startX + bar1W / 2);
      const midX = Math.round(startX + bar1W + midW / 2);
      const f2Center = Math.round(startX + bar1W + midW + bar2W / 2);
      const sufX = Math.round(startX + bar1W + midW + bar2W + 10);

      mathBody = `
        <text x="${f1Center}" y="${centerY - 8}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="13.5" fill="#111827">${num1.markup}</text>
        <line x1="${Math.round(f1Center - bar1W / 2)}" y1="${centerY}" x2="${Math.round(f1Center + bar1W / 2)}" y2="${centerY}" stroke="#111827" stroke-width="1.35" />
        <text x="${f1Center}" y="${centerY + 17}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="13.5" fill="#111827">${den1.markup}</text>
        <text x="${midX}" y="${centerY + 4}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="14" fill="#111827">${midOp.markup}</text>
        <text x="${f2Center}" y="${centerY - 8}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="13.5" fill="#111827">${num2.markup}</text>
        <line x1="${Math.round(f2Center - bar2W / 2)}" y1="${centerY}" x2="${Math.round(f2Center + bar2W / 2)}" y2="${centerY}" stroke="#111827" stroke-width="1.35" />
        <text x="${f2Center}" y="${centerY + 17}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="13.5" fill="#111827">${den2.markup}</text>
        ${
          suffixRaw
            ? `<text x="${sufX}" y="${centerY + 4}" text-anchor="start" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="14" fill="#111827">${suffix.markup}</text>`
            : ""
        }
      `;
    } else {
      const prefixRuns = renderRichSvgTextRuns(prefixRaw, 15);
      const numRuns = renderRichSvgTextRuns(numRaw, 14);
      const denRuns = renderRichSvgTextRuns(denRaw, 14);
      const suffixRuns = renderRichSvgTextRuns(afterFirstRaw, 15);

      const barW = Math.min(
        Math.round(svgW * 0.56),
        Math.max(82, Math.max(numRuns.visualChars, denRuns.visualChars) * 8.6 + 16)
      );
      const barHalf = Math.round(barW / 2);
      const prefixW = prefixRaw ? prefixRuns.visualChars * 8.5 + 12 : 0;
      const suffixW = afterFirstRaw ? suffixRuns.visualChars * 8.5 + 12 : 0;
      const totalW = prefixW + barW + suffixW;
      const startX = Math.max(18, Math.round((svgW - totalW) / 2));
      const fracCenterX = Math.round(startX + prefixW + barHalf);

      mathBody = `
        ${
          prefixRaw
            ? `<text x="${Math.max(16, fracCenterX - barHalf - 10)}" y="${centerY + 4}" text-anchor="end" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="15" font-style="italic" fill="#111827">${prefixRuns.markup}</text>`
            : ""
        }
        <text x="${fracCenterX}" y="${centerY - 9}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="14" fill="#111827">${numRuns.markup}</text>
        <line x1="${fracCenterX - barHalf}" y1="${centerY}" x2="${fracCenterX + barHalf}" y2="${centerY}" stroke="#111827" stroke-width="1.35" />
        <text x="${fracCenterX}" y="${centerY + 18}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="14" fill="#111827">${denRuns.markup}</text>
        ${
          afterFirstRaw
            ? `<text x="${fracCenterX + barHalf + 10}" y="${centerY + 4}" text-anchor="start" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="15" fill="#111827">${suffixRuns.markup}</text>`
            : ""
        }
      `;
    }
  } else {
    const plainLen = formatReadableMath(cleanedLatex).length;
    const fontSize = plainLen > 36 ? 13 : plainLen > 26 ? 14.5 : 16.5;
    const runs = renderRichSvgTextRuns(cleanedLatex, fontSize);
    mathBody = `<text x="${Math.round(svgW / 2)}" y="${bodyCenterY}" text-anchor="middle" font-family="Cambria Math, STIX Two Math, Georgia, serif" font-size="${fontSize}" fill="#111827">${runs.markup}</text>`;
  }

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW * scale}" height="${svgH * scale}" viewBox="0 0 ${svgW} ${svgH}">
  <rect x="1" y="1" width="${svgW - 2}" height="${svgH - 2}" rx="4" fill="#FFFFFF" stroke="${borderStroke}" stroke-width="1.6" />
  <rect x="1.8" y="1.8" width="${svgW - 3.6}" height="24" rx="2.5" fill="#F8F9FA" />
  <line x1="1" y1="${MATH_CARD_HEADER_HEIGHT}" x2="${svgW - 1}" y2="${MATH_CARD_HEADER_HEIGHT}" stroke="#E5E7EB" stroke-width="1" />
  <text x="12" y="17" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600" fill="${badgeColor}">MATH · ${escapeXml(cleanHeaderLabel)}</text>
  ${mathBody}
</svg>`;

  const dataURL = `data:image/svg+xml;base64,${toBase64Utf8(svgMarkup)}`;
  return {
    dataURL,
    svgMarkup,
    katexHtml,
    width: svgW,
    height: svgH,
  };
}
