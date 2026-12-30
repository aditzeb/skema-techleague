import katex from "katex";

export type SpeechLangFamily = "id" | "de" | "en";

function resolveLangFamily(locale?: string): SpeechLangFamily {
  const lower = (locale || "en-US").toLowerCase();
  if (lower.startsWith("id") || lower.startsWith("ms")) return "id";
  if (lower.startsWith("de")) return "de";
  return "en";
}

/**
 * Extracts a `{...}` group starting at `openBraceIndex` while respecting nested
 * braces such as `{P_{oval}}` or `{a + a + \cdots + a}`.
 */
export function extractBalancedBraceGroup(
  input: string,
  openBraceIndex: number
): { readonly content: string; readonly endIndex: number } | null {
  if (input[openBraceIndex] !== "{") return null;
  let depth = 0;
  for (let i = openBraceIndex; i < input.length; i += 1) {
    if (input[i] === "{") {
      depth += 1;
    } else if (input[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return {
          content: input.slice(openBraceIndex + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

export function parseBalancedFraction(input: string): {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly numerator: string;
  readonly denominator: string;
} | null {
  const fracMatch = /\\frac\s*\{/.exec(input);
  if (!fracMatch) return null;
  const startIndex = fracMatch.index;
  const firstOpen = input.indexOf("{", startIndex + 5);
  if (firstOpen === -1) return null;
  const numGroup = extractBalancedBraceGroup(input, firstOpen);
  if (!numGroup) return null;

  let nextPos = numGroup.endIndex;
  while (nextPos < input.length && /\s/.test(input[nextPos])) {
    nextPos += 1;
  }
  const denGroup = extractBalancedBraceGroup(input, nextPos);
  if (!denGroup) return null;

  return {
    startIndex,
    endIndex: denGroup.endIndex,
    numerator: numGroup.content,
    denominator: denGroup.content,
  };
}

export function replaceAllBalancedFractions(
  input: string,
  replacer: (num: string, den: string) => string
): string {
  let current = input;
  let guard = 0;
  while (guard < 16) {
    const parsed = parseBalancedFraction(current);
    if (!parsed) break;
    current =
      current.slice(0, parsed.startIndex) +
      replacer(parsed.numerator, parsed.denominator) +
      current.slice(parsed.endIndex);
    guard += 1;
  }
  return current;
}

export function parseBalancedBraceAnnotation(
  input: string,
  command: "underbrace" | "overbrace" = "underbrace"
): {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly command: "underbrace" | "overbrace";
  readonly body: string;
  readonly note: string;
} | null {
  const scriptChar = command === "underbrace" ? "_" : "^";
  const regex = new RegExp(`\\\\${command}\\s*\\{`);
  const match = regex.exec(input);
  if (!match) return null;
  const openIdx = input.indexOf("{", match.index + command.length + 1);
  if (openIdx === -1) return null;
  const bodyGrp = extractBalancedBraceGroup(input, openIdx);
  if (!bodyGrp) return null;

  let pos = bodyGrp.endIndex;
  while (pos < input.length && /\s/.test(input[pos])) pos += 1;

  if (input[pos] === scriptChar) {
    pos += 1;
    while (pos < input.length && /\s/.test(input[pos])) pos += 1;
    if (input[pos] === "{") {
      const noteGrp = extractBalancedBraceGroup(input, pos);
      if (noteGrp) {
        return {
          startIndex: match.index,
          endIndex: noteGrp.endIndex,
          command,
          body: bodyGrp.content,
          note: noteGrp.content,
        };
      }
    } else if (pos < input.length) {
      return {
        startIndex: match.index,
        endIndex: pos + 1,
        command,
        body: bodyGrp.content,
        note: input[pos],
      };
    }
  }

  return {
    startIndex: match.index,
    endIndex: bodyGrp.endIndex,
    command,
    body: bodyGrp.content,
    note: "",
  };
}

export function replaceAllBalancedBraceAnnotations(
  input: string,
  command: "underbrace" | "overbrace",
  replacer: (body: string, note: string) => string
): string {
  let current = input;
  let guard = 0;
  while (guard < 12) {
    const parsed = parseBalancedBraceAnnotation(current, command);
    if (!parsed) break;
    current =
      current.slice(0, parsed.startIndex) +
      replacer(parsed.body, parsed.note) +
      current.slice(parsed.endIndex);
    guard += 1;
  }
  return current;
}

function replaceBalancedUnaryCommand(
  input: string,
  commandRegex: RegExp,
  replacer: (inner: string) => string
): string {
  let current = input;
  let guard = 0;
  while (guard < 24) {
    const match = commandRegex.exec(current);
    if (!match) break;
    const openIdx = match.index + match[0].length - 1;
    const grp = extractBalancedBraceGroup(current, openIdx);
    if (!grp) break;
    current =
      current.slice(0, match.index) +
      replacer(grp.content) +
      current.slice(grp.endIndex);
    guard += 1;
  }
  return current;
}

/**
 * Recovers LaTeX commands corrupted when JSON.parse interprets single-escaped
 * `\t`, `\f`, `\b`, or `\r` as ASCII control characters (`\u0009`, `\u000c`,
 * `\u0008`, `\u000d`), plus unambiguous bare unescaped macros (`underbrace{`,
 * `overbrace{`, `cdots`, `ldots`, `frac{`, `text{`, `xrightarrow{`).
 * Safe to run on both pure LaTeX expressions and mixed prose containing `$...$`.
 */
export function recoverBrokenLatexEscapes(raw: string): string {
  if (!raw) return raw;
  return raw
    // \f -> 0x0C (\frac, \forall, \flat)
    .replace(/\u000c(?=[A-Za-z])/g, "\\f")
    // \b -> 0x08 (\beta, \binom, \bar, \boldsymbol, \big)
    .replace(/\u0008(?=[A-Za-z])/g, "\\b")
    // \t -> 0x09 (\times, \text, \theta, \tau, \tilde, \tan, \top, \triangle, \to)
    .replace(
      /\u0009(?=(?:imes|ext\b|heta|au\b|ilde|an\b|op\b|riangle|o(?![a-z])))/g,
      "\\t"
    )
    // \r -> 0x0D (\rightarrow, \rightleftharpoons, \right, \rho, \rm, \real)
    .replace(
      /\u000d(?=(?:ightarrow|ightleftharpoons|ight\b|ho\b|m\b|eal\b))/g,
      "\\r"
    )
    // Bare unescaped unambiguous macro tokens with braces
    .replace(
      /(^|[^\\A-Za-z])(underbrace|overbrace|frac|xrightarrow|xleftarrow|sqrt|text)\s*\{/g,
      "$1\\$2{"
    )
    // Bare unescaped unambiguous symbols
    .replace(/(^|[^\\A-Za-z])(cdots|ldots|approx|neq|leq|geq)(?![A-Za-z])/g, "$1\\$2");
}

/**
 * Sanitizes incoming pure LaTeX math expressions:
 * - Recovers JSON control-character collisions (\t, \f, \b, \r)
 * - Restores bare unescaped command tokens (underbrace, overbrace, cdots, ldots,
 *   times, div, approx, neq, leq, geq, sqrt, sum, text{)
 * - Repairs missing argument braces (\frac a b, \xrightarrow mikroba, \underbrace a+a _ b)
 * - Expands \ce{...} chemistry shorthand and strips outer $ / $$ / \(...\) wrappers
 */
export function sanitizeLatex(raw: string): string {
  let out = recoverBrokenLatexEscapes(raw).trim();

  // Strip outer $$, $, \(...\), or \[...\] wrappers if included inside a math node's latex field
  if (out.startsWith("$$") && out.endsWith("$$") && out.length > 4) {
    out = out.slice(2, -2).trim();
  } else if (out.startsWith("$") && out.endsWith("$") && out.length > 2) {
    out = out.slice(1, -1).trim();
  } else if (out.startsWith("\\(") && out.endsWith("\\)") && out.length > 4) {
    out = out.slice(2, -2).trim();
  } else if (out.startsWith("\\[") && out.endsWith("\\]") && out.length > 4) {
    out = out.slice(2, -2).trim();
  }

  // Restore bare unescaped command tokens inside pure math expressions
  out = out
    .replace(
      /(^|[^\\A-Za-z])(underbrace|overbrace|cdots|ldots|times|div|approx|neq|leq|geq|sqrt|sum|cdot|pm|rightarrow|rightleftharpoons|beta|theta|Delta)(?![A-Za-z])/g,
      "$1\\$2"
    )
    .replace(/(^|[^\\A-Za-z])text\s*\{/g, "$1\\text{");

  // Repair unbraced commands that occasionally stream from LLMs
  out = out
    .replace(
      /(?:^|(?<=[^\\A-Za-z]))\\?frac\s+(?!\{)([A-Za-z0-9_^{}()+-]+)\s+(?!\{)([A-Za-z0-9_^{}()+-]+)/g,
      "\\frac{$1}{$2}"
    )
    .replace(/\\xrightarrow\s+(?!\{|\[)([A-Za-z0-9_+-]+)/g, "\\xrightarrow{$1}")
    .replace(/\\xleftarrow\s+(?!\{|\[)([A-Za-z0-9_+-]+)/g, "\\xleftarrow{$1}")
    .replace(/\\sqrt\s+(?!\{|\[)([A-Za-z0-9]+)/g, "\\sqrt{$1}")
    .replace(/\\text\s+(?!\{)([A-Za-z0-9_+-]+)/g, "\\text{$1}")
    // Repair unbraced \underbrace expr _ label -> \underbrace{expr}_{label}
    .replace(
      /\\underbrace\s+(?!\{)([^_=]+?)_\s*(?!\{)([A-Za-z0-9]+)/g,
      (_m, body: string, note: string) => `\\underbrace{${body.trim()}}_{${note.trim()}}`
    )
    .replace(
      /\\overbrace\s+(?!\{)([^_^=]+?)\^\s*(?!\{)([A-Za-z0-9]+)/g,
      (_m, body: string, note: string) => `\\overbrace{${body.trim()}}^{${note.trim()}}`
    )
    // Expand simple \ce{...} chemistry wrapper cleanly for stock KaTeX
    .replace(/\\ce\{([^}]+)\}/g, (_m, inner: string) =>
      inner
        .replace(/->/g, " \\rightarrow ")
        .replace(/<=>/g, " \\rightleftharpoons ")
        .replace(/([A-Za-z)])(\d+)/g, "$1_{$2}")
    );

  return out;
}

export interface KatexDryRunResult {
  readonly valid: boolean;
  readonly cleanedLatex: string;
  readonly html: string | null;
  readonly error?: string;
}

/**
 * Runs KaTeX dry-run validation with `throwOnError: true, strict: false` inside
 * a safe wrapper so malformed macros never leak raw tokens onto the whiteboard.
 */
export function validateKatexExpression(
  rawLatex: string,
  displayMode = true
): KatexDryRunResult {
  const cleanedLatex = sanitizeLatex(rawLatex);
  if (!cleanedLatex) {
    return { valid: false, cleanedLatex: "", html: null, error: "Empty expression" };
  }
  try {
    const html = katex.renderToString(cleanedLatex, {
      displayMode,
      throwOnError: true,
      strict: false,
      output: "html",
    });
    return { valid: true, cleanedLatex, html };
  } catch (err) {
    return {
      valid: false,
      cleanedLatex,
      html: null,
      error: err instanceof Error ? err.message : "KaTeX parse error",
    };
  }
}

/**
 * Strips raw LaTeX delimiters and converts LaTeX operators into crisp Unicode symbols
 * for plain-text titles, MATH · ... card headers, walkthrough chips, board titles,
 * and takeaway headings so raw `\times`, `\div`, or `$...$` never leak into UI chrome.
 */
export function sanitizePlainTitle(raw: string): string {
  if (!raw) return "";
  let out = recoverBrokenLatexEscapes(raw);

  // Unwrap structural macros cleanly so titles never show raw command names
  out = replaceAllBalancedBraceAnnotations(out, "underbrace", (body, note) =>
    note ? `${body} (${note})` : body
  );
  out = replaceAllBalancedBraceAnnotations(out, "overbrace", (body, note) =>
    note ? `${body} (${note})` : body
  );
  out = replaceAllBalancedFractions(out, (num, den) => `${num}/${den}`);
  out = replaceBalancedUnaryCommand(
    out,
    /\\(?:text|mathrm|mathbf|mathit|mathcal|operatorname|ce|hat|bar)\s*\{/,
    (inner) => inner
  );

  out = out
    .replace(/\\times\b/g, "×")
    .replace(/\\div\b/g, "÷")
    .replace(/\\cdot\b/g, "·")
    .replace(/\\pm\b/g, "±")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\neq\b|\\ne\b/g, "≠")
    .replace(/\\leq\b|\\le\b/g, "≤")
    .replace(/\\geq\b|\\ge\b/g, "≥")
    .replace(/\\longrightarrow\b|\\rightarrow\b|\\to\b/g, "→")
    .replace(/\\longleftarrow\b|\\leftarrow\b/g, "←")
    .replace(/\\Rightarrow\b/g, "⇒")
    .replace(/\\cdots\b|\\ldots\b|\\dots\b/g, "…")
    .replace(/\\alpha\b/g, "α")
    .replace(/\\beta\b/g, "β")
    .replace(/\\gamma\b/g, "γ")
    .replace(/\\delta\b/g, "δ")
    .replace(/\\Delta\b/g, "Δ")
    .replace(/\\theta\b/g, "θ")
    .replace(/\\pi\b/g, "π")
    .replace(/\\sigma\b/g, "σ")
    .replace(/\\Sigma\b/g, "Σ")
    .replace(/\\infty\b/g, "∞")
    .replace(/\\\(|\\\)|\\\[|\\\]/g, "")
    .replace(/\$/g, "")
    .replace(/\\([A-Za-z]+)/g, "$1")
    .replace(/[\\{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return out;
}

function convertMathSegmentToSpeech(segment: string, family: SpeechLangFamily): string {
  let s = recoverBrokenLatexEscapes(segment);
  s = s.replace(/(^|[^\\A-Za-z])(times|div|sum|cdot)(?![A-Za-z])/g, "$1\\$2");

  const words =
    family === "id"
      ? {
          times: "dikali",
          div: "dibagi",
          plus: "tambah",
          minus: "dikurangi",
          equals: "sama dengan",
          approx: "kira-kira sama dengan",
          neq: "tidak sama dengan",
          leq: "kurang dari atau sama dengan",
          geq: "lebih dari atau sama dengan",
          lt: "lebih kecil dari",
          gt: "lebih besar dari",
          over: "per",
          squared: "kuadrat",
          cubed: "pangkat tiga",
          powerOf: "pangkat",
          ellipsis: "dan seterusnya",
          sqrt: "akar",
          via: "melalui",
          yields: "menghasilkan",
          to: "menuju",
          andWord: "dan",
          eachPrefix: "sebanyak",
          about: "sekitar",
          plusMinus: "kurang lebih",
          percent: "persen",
          partial: "turunan parsial",
          gradient: "gradien",
        }
      : family === "de"
        ? {
            times: "mal",
            div: "geteilt durch",
            plus: "plus",
            minus: "minus",
            equals: "gleich",
            approx: "ungefähr",
            neq: "ungleich",
            leq: "kleiner oder gleich",
            geq: "größer oder gleich",
            lt: "kleiner als",
            gt: "größer als",
            over: "durch",
            squared: "zum Quadrat",
            cubed: "hoch drei",
            powerOf: "hoch",
            ellipsis: "und so weiter",
            sqrt: "Wurzel aus",
            via: "über",
            yields: "ergibt",
            to: "zu",
            andWord: "und",
            eachPrefix: "",
            about: "etwa",
            plusMinus: "plus minus",
            percent: "Prozent",
            partial: "partielle Ableitung",
            gradient: "Gradient",
          }
        : {
            times: "times",
            div: "divided by",
            plus: "plus",
            minus: "minus",
            equals: "equals",
            approx: "approximately",
            neq: "not equal to",
            leq: "less than or equal to",
            geq: "greater than or equal to",
            lt: "less than",
            gt: "greater than",
            over: "over",
            squared: "squared",
            cubed: "cubed",
            powerOf: "to the power of",
            ellipsis: "and so on",
            sqrt: "square root of",
            via: "via",
            yields: "yields",
            to: "to",
            andWord: "and",
            eachPrefix: "",
            about: "about",
            plusMinus: "plus or minus",
            percent: "percent",
            partial: "partial",
            gradient: "gradient",
          };

  s = replaceAllBalancedBraceAnnotations(s, "underbrace", (body, note) => {
    const cleanBody = convertMathSegmentToSpeech(body, family);
    const cleanNote = convertMathSegmentToSpeech(note, family);
    if (!cleanNote) return cleanBody;
    if (family === "id") {
      return /^\s*sebanyak\b/i.test(cleanNote)
        ? `${cleanBody}, ${cleanNote}`
        : `${cleanBody}, ${words.eachPrefix} ${cleanNote}`;
    }
    return `${cleanBody}, ${cleanNote}`;
  });

  s = replaceAllBalancedBraceAnnotations(s, "overbrace", (body, note) => {
    const cleanBody = convertMathSegmentToSpeech(body, family);
    const cleanNote = convertMathSegmentToSpeech(note, family);
    return cleanNote ? `${cleanBody}, ${cleanNote}` : cleanBody;
  });

  s = replaceAllBalancedFractions(s, (num, den) => {
    return ` ${convertMathSegmentToSpeech(num, family)} ${words.over} ${convertMathSegmentToSpeech(den, family)} `;
  });

  s = replaceBalancedUnaryCommand(
    s,
    /\\(?:text|mathrm|mathbf|mathit|mathcal|operatorname|ce|hat|bar|tilde|boldsymbol)\s*\{/,
    (inner) => ` ${inner} `
  );

  s = replaceBalancedUnaryCommand(
    s,
    /\\sqrt\s*\{/,
    (inner) => ` ${words.sqrt} ${convertMathSegmentToSpeech(inner, family)} `
  );

  s = s
    .replace(/\\xrightarrow(?:\[[^\]]*\])?\s*\{([^}]+)\}/g, ` ${words.via} $1 ${words.yields} `)
    .replace(/\\xrightarrow\s+([A-Za-z0-9]+)/g, ` ${words.via} $1 ${words.yields} `)
    .replace(/\\xleftarrow(?:\[[^\]]*\])?\s*\{([^}]+)\}/g, ` ${words.via} $1 `)
    .replace(/\\rightleftharpoons|\\leftrightarrow/g, ` ${words.to} `)
    .replace(/\\longrightarrow|\\rightarrow|\\to|\\Rightarrow/g, ` ${words.yields} `)
    .replace(/\\longleftarrow|\\leftarrow/g, ` ${words.to} `);

  s = s
    .replace(/\bCH_?4\b/g, family === "id" ? "metana" : family === "de" ? "Methan" : "methane")
    .replace(
      /\bCO_?2\b/g,
      family === "id" ? "karbon dioksida" : family === "de" ? "Kohlendioxid" : "carbon dioxide"
    )
    .replace(/\bH_?2O\b/g, family === "id" ? "air" : family === "de" ? "Wasser" : "water")
    .replace(/\bO_?2\b/g, family === "id" ? "oksigen" : family === "de" ? "Sauerstoff" : "oxygen");

  s = s
    .replace(/\\partial\b/g, ` ${words.partial} `)
    .replace(/\\nabla\b/g, ` ${words.gradient} `)
    .replace(/\\alpha\b/g, family === "de" ? "alpha" : "alfa")
    .replace(/\\beta\b/g, "beta")
    .replace(/\\gamma\b/g, "gamma")
    .replace(/\\delta\b|\\Delta\b/g, "delta")
    .replace(/\\theta\b/g, "theta")
    .replace(/\\lambda\b/g, "lambda")
    .replace(/\\mu\b/g, "mu")
    .replace(/\\rho\b/g, "rho")
    .replace(/\\tau\b/g, "tau")
    .replace(/\\sigma\b|\\Sigma\b|\\sum\b/g, "sigma")
    .replace(/\\pi\b/g, "pi")
    .replace(/\\omega\b|\\Omega\b/g, "omega")
    .replace(/\\eta\b/g, "eta")
    .replace(/\\infty\b/g, family === "id" ? "tak hingga" : family === "de" ? "unendlich" : "infinity");

  s = s
    .replace(/\^\{\s*2\s*\}|\^2(?![0-9])|²/g, ` ${words.squared} `)
    .replace(/\^\{\s*3\s*\}|\^3(?![0-9])|³/g, ` ${words.cubed} `)
    .replace(/\^\{([^}]+)\}/g, (_m, exp: string) => ` ${words.powerOf} ${exp} `)
    .replace(/\^([0-9A-Za-z]+)/g, (_m, exp: string) => ` ${words.powerOf} ${exp} `);

  s = s
    .replace(/([A-Za-z0-9])_\{([^}]+)\}/g, "$1 $2")
    .replace(/([A-Za-z0-9])_([0-9A-Za-z]+)/g, "$1 $2");

  s = s.replace(/\\cdots\b|\\ldots\b|\\dots\b|…|\.{3}/g, ` ${words.ellipsis} `);

  // Convert math minus BEFORE word expansions like "kira-kira"
  s = s
    .replace(/−/g, ` ${words.minus} `)
    .replace(/\s+-\s+/g, ` ${words.minus} `)
    .replace(/(\d|\b[A-Za-z]|\))\s*-\s*(\d|\b[A-Za-z]\b|\()/g, `$1 ${words.minus} $2`)
    .replace(/\\times\b|×|\\cdot\b/g, ` ${words.times} `)
    .replace(/\\div\b|÷/g, ` ${words.div} `)
    .replace(/\\approx\b|≈/g, ` ${words.approx} `)
    .replace(/\\neq\b|\\ne\b|≠|!=/g, ` ${words.neq} `)
    .replace(/\\leq\b|\\le\b|≤|<=/g, ` ${words.leq} `)
    .replace(/\\geq\b|\\ge\b|≥|>=/g, ` ${words.geq} `)
    .replace(/±\s*(\d+(?:[.,]\d+)?)\s*%/g, `${words.about} $1 ${words.percent}`)
    .replace(
      /±\s*(\d+(?:[.,]\d+)?)|\\pm\s*(\d+(?:[.,]\d+)?)/g,
      (_m, a?: string, b?: string) => `${words.plusMinus} ${a ?? b ?? ""}`
    )
    .replace(/\\pm\b|±/g, ` ${words.plusMinus} `)
    .replace(/=/g, ` ${words.equals} `)
    .replace(/\+/g, ` ${words.plus} `)
    .replace(/</g, ` ${words.lt} `)
    .replace(/>/g, ` ${words.gt} `)
    .replace(/&/g, ` ${words.andWord} `);

  s = s
    .replace(/\\(?:left|right|quad|qquad|displaystyle|scriptstyle|limits|nolimits)\b/g, " ")
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\\[A-Za-z]+/g, " ")
    .replace(/[\\{}]/g, " ");

  return s.replace(/\s+/g, " ").trim();
}

/**
 * Client-side mirror of server `normalizeForSpeech(text, lang)`:
 * converts every inline LaTeX expression, single-letter variable, and math operator
 * into natural spoken words strictly in EN, ID, or DE with ZERO dropped words.
 */
export function normalizeForSpeech(raw: string, locale?: string): string {
  const family = resolveLangFamily(locale);
  const words =
    family === "id"
      ? {
          times: "dikali",
          div: "dibagi",
          plus: "tambah",
          minus: "dikurangi",
          equals: "sama dengan",
          approx: "kira-kira sama dengan",
          neq: "tidak sama dengan",
          leq: "kurang dari atau sama dengan",
          geq: "lebih dari atau sama dengan",
          lt: "lebih kecil dari",
          gt: "lebih besar dari",
          squared: "kuadrat",
          cubed: "pangkat tiga",
          powerOf: "pangkat",
          ellipsis: "dan seterusnya",
          about: "sekitar",
          plusMinus: "kurang lebih",
          percent: "persen",
          to: "menuju",
          andWord: "dan",
        }
      : family === "de"
        ? {
            times: "mal",
            div: "geteilt durch",
            plus: "plus",
            minus: "minus",
            equals: "gleich",
            approx: "ungefähr",
            neq: "ungleich",
            leq: "kleiner oder gleich",
            geq: "größer oder gleich",
            lt: "kleiner als",
            gt: "größer als",
            squared: "zum Quadrat",
            cubed: "hoch drei",
            powerOf: "hoch",
            ellipsis: "und so weiter",
            about: "etwa",
            plusMinus: "plus minus",
            percent: "Prozent",
            to: "zu",
            andWord: "und",
          }
        : {
            times: "times",
            div: "divided by",
            plus: "plus",
            minus: "minus",
            equals: "equals",
            approx: "approximately",
            neq: "not equal to",
            leq: "less than or equal to",
            geq: "greater than or equal to",
            lt: "less than",
            gt: "greater than",
            squared: "squared",
            cubed: "cubed",
            powerOf: "to the power of",
            ellipsis: "and so on",
            about: "about",
            plusMinus: "plus or minus",
            percent: "percent",
            to: "to",
            andWord: "and",
          };

  let text = recoverBrokenLatexEscapes(raw)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#+\s+/gm, "");

  // 1. Convert display math $$...$$ and \[...\] without dropping any inner tokens
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) => {
    return ` ${convertMathSegmentToSpeech(inner, family)} `;
  });
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner: string) => {
    return ` ${convertMathSegmentToSpeech(inner, family)} `;
  });

  // 2. Convert inline math \(...\) and $...$ preserving single-letter variables cleanly
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (_m, inner: string) => {
    return ` ${convertMathSegmentToSpeech(inner, family)} `;
  });
  text = text.replace(/\$([^$]+)\$/g, (_m, inner: string) => {
    return ` ${convertMathSegmentToSpeech(inner, family)} `;
  });

  // 3. Convert any bare LaTeX commands outside explicit math delimiters
  if (
    /\\(?:underbrace|overbrace|frac|sqrt|xrightarrow|xleftarrow|text|mathrm|mathbf|times|div|approx|neq|leq|geq|cdots|ldots|dots|rightarrow|to|Rightarrow|rightleftharpoons|partial|nabla|alpha|beta|gamma|delta|Delta|theta|lambda|mu|rho|tau|sigma|Sigma|sum|pi|omega|eta|pm|cdot)/.test(
      text
    )
  ) {
    text = replaceAllBalancedBraceAnnotations(text, "underbrace", (body, note) => {
      const b = convertMathSegmentToSpeech(body, family);
      const n = convertMathSegmentToSpeech(note, family);
      if (!n) return b;
      return family === "id" && !/^\s*sebanyak\b/i.test(n)
        ? `${b}, sebanyak ${n}`
        : `${b}, ${n}`;
    });
    text = replaceAllBalancedBraceAnnotations(text, "overbrace", (body, note) => {
      const b = convertMathSegmentToSpeech(body, family);
      const n = convertMathSegmentToSpeech(note, family);
      return n ? `${b}, ${n}` : b;
    });
    text = replaceAllBalancedFractions(text, (num, den) => {
      const overWord = family === "id" ? "per" : family === "de" ? "durch" : "over";
      return ` ${convertMathSegmentToSpeech(num, family)} ${overWord} ${convertMathSegmentToSpeech(den, family)} `;
    });
    text = replaceBalancedUnaryCommand(
      text,
      /\\(?:text|mathrm|mathbf|mathit|mathcal|operatorname|ce|hat|bar|tilde|boldsymbol)\s*\{/,
      (inner) => ` ${inner} `
    );
    text = replaceBalancedUnaryCommand(
      text,
      /\\sqrt\s*\{/,
      (inner) =>
        ` ${family === "id" ? "akar" : family === "de" ? "Wurzel aus" : "square root of"} ${convertMathSegmentToSpeech(inner, family)} `
    );
    text = text
      .replace(
        /\\xrightarrow(?:\[[^\]]*\])?\s*\{([^}]+)\}/g,
        ` ${family === "id" ? "melalui" : family === "de" ? "über" : "via"} $1 ${family === "id" ? "menghasilkan" : family === "de" ? "ergibt" : "yields"} `
      )
      .replace(
        /\\xrightarrow\s+([A-Za-z0-9]+)/g,
        ` ${family === "id" ? "melalui" : family === "de" ? "über" : "via"} $1 ${family === "id" ? "menghasilkan" : family === "de" ? "ergibt" : "yields"} `
      )
      .replace(
        /\\xleftarrow(?:\[[^\]]*\])?\s*\{([^}]+)\}/g,
        ` ${family === "id" ? "melalui" : family === "de" ? "über" : "via"} $1 `
      )
      .replace(/\\rightleftharpoons|\\leftrightarrow/g, ` ${words.to} `)
      .replace(
        /\\longrightarrow|\\rightarrow|\\to|\\Rightarrow/g,
        ` ${family === "id" ? "menghasilkan" : family === "de" ? "ergibt" : "yields"} `
      )
      .replace(/\\times\b|\\cdot\b/g, ` ${words.times} `)
      .replace(/\\div\b/g, ` ${words.div} `)
      .replace(/\\approx\b/g, ` ${words.approx} `)
      .replace(/\\neq\b|\\ne\b/g, ` ${words.neq} `)
      .replace(/\\leq\b|\\le\b/g, ` ${words.leq} `)
      .replace(/\\geq\b|\\ge\b/g, ` ${words.geq} `)
      .replace(/\\cdots\b|\\ldots\b|\\dots\b/g, ` ${words.ellipsis} `)
      .replace(/\\pm\b/g, ` ${words.plusMinus} `)
      .replace(
        /\\partial\b/g,
        family === "id" ? "turunan parsial " : family === "de" ? "partielle Ableitung " : "partial "
      )
      .replace(/\\nabla\b/g, family === "id" ? "gradien " : family === "de" ? "Gradient " : "gradient ")
      .replace(/\\alpha\b/g, family === "de" ? "alpha" : "alfa")
      .replace(/\\beta\b/g, "beta")
      .replace(/\\Delta\b|\\delta\b/g, "delta")
      .replace(/\\eta\b/g, "eta")
      .replace(/\\Sigma\b|\\sum\b/g, "sigma")
      .replace(/\\pi\b/g, "pi");
  }

  // 4. Plain-text chemical formulas, percentages, powers & math operators
  return text
    .replace(/\bCH_?4\b/g, family === "id" ? "metana" : family === "de" ? "Methan" : "methane")
    .replace(
      /\bCO_?2\b/g,
      family === "id" ? "karbon dioksida" : family === "de" ? "Kohlendioxid" : "carbon dioxide"
    )
    .replace(/\bH_?2O\b/g, family === "id" ? "air" : family === "de" ? "Wasser" : "water")
    .replace(/\bO_?2\b/g, family === "id" ? "oksigen" : family === "de" ? "Sauerstoff" : "oxygen")
    .replace(/\b([A-Za-z])_\{([^}]+)\}/g, "$1 $2")
    .replace(/\b([A-Za-z])_([0-9A-Za-z]+)/g, "$1 $2")
    .replace(/±\s*(\d+(?:[.,]\d+)?)\s*%/g, `${words.about} $1 ${words.percent}`)
    .replace(/±\s*(\d+(?:[.,]\d+)?)/g, `${words.plusMinus} $1`)
    .replace(/~\s*(\d+(?:[.,]\d+)?)\s*%/g, `${words.about} $1 ${words.percent}`)
    .replace(/~\s*(\d+(?:[.,]\d+)?)/g, `${words.about} $1`)
    .replace(/(\d+(?:[.,]\d+)?)\s*%/g, `$1 ${words.percent}`)
    .replace(/\^\{\s*2\s*\}|\^2(?![0-9])|²/g, ` ${words.squared} `)
    .replace(/\^\{\s*3\s*\}|\^3(?![0-9])|³/g, ` ${words.cubed} `)
    .replace(/\^\{([^}]+)\}/g, ` ${words.powerOf} $1 `)
    .replace(/\^([0-9A-Za-z]+)/g, ` ${words.powerOf} $1 `)
    .replace(/×/g, ` ${words.times} `)
    .replace(/÷/g, ` ${words.div} `)
    .replace(/≈/g, ` ${words.approx} `)
    .replace(/≠/g, ` ${words.neq} `)
    .replace(/≤|<=/g, ` ${words.leq} `)
    .replace(/≥|>=/g, ` ${words.geq} `)
    .replace(/->|→|⇒/g, ` ${words.to} `)
    .replace(/…|\.{3}/g, ` ${words.ellipsis} `)
    .replace(/=/g, ` ${words.equals} `)
    .replace(/\+/g, ` ${words.plus} `)
    .replace(/−/g, ` ${words.minus} `)
    .replace(/(\d)\s*-\s*(\d)/g, `$1 ${words.minus} $2`)
    .replace(/\b([a-zA-Z])\s+-\s+([a-zA-Z0-9])\b/g, `$1 ${words.minus} $2`)
    .replace(/</g, ` ${words.lt} `)
    .replace(/>/g, ` ${words.gt} `)
    .replace(/&/g, ` ${words.andWord} `)
    .replace(/\\[A-Za-z]+/g, " ")
    .replace(/[\\${}[\]|_*~]/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/,\s*,+/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

export const mathToSpokenText = normalizeForSpeech;
