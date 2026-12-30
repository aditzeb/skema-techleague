import { validateCanvasOp, type CanvasOp } from "./schema";

/**
 * Strict incremental NDJSON parser that splits exclusively on newline boundaries
 * and validates each line safely without throwing on malformed input.
 */
export class NdjsonStreamBuffer {
  private remainder = "";
  private invalidLines = 0;

  push(chunk: string): CanvasOp[] {
    if (!chunk) {
      return [];
    }

    this.remainder += chunk.replace(/\r\n/g, "\n");
    const ops: CanvasOp[] = [];

    let newlineIdx = this.remainder.indexOf("\n");
    while (newlineIdx !== -1) {
      const line = this.remainder.slice(0, newlineIdx);
      this.remainder = this.remainder.slice(newlineIdx + 1);
      const parsed = this.parseLine(line);
      if (parsed) {
        ops.push(parsed);
      }
      newlineIdx = this.remainder.indexOf("\n");
    }

    return ops;
  }

  flush(): CanvasOp[] {
    if (!this.remainder.trim()) {
      this.remainder = "";
      return [];
    }
    const line = this.remainder;
    this.remainder = "";
    const parsed = this.parseLine(line);
    return parsed ? [parsed] : [];
  }

  reset(): void {
    this.remainder = "";
    this.invalidLines = 0;
  }

  getInvalidLineCount(): number {
    return this.invalidLines;
  }

  private parseLine(rawLine: string): CanvasOp | null {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      return null;
    }

    // Ignore accidental markdown fence markers emitted around NDJSON streams.
    if (trimmed.startsWith("```")) {
      return null;
    }

    // Only attempt JSON parse on lines starting with '{'.
    const startIdx = trimmed.indexOf("{");
    if (startIdx === -1) {
      this.invalidLines += 1;
      return null;
    }

    const candidate = startIdx === 0 ? trimmed : trimmed.slice(startIdx);
    // Defensively protect single-escaped LaTeX sequences (\frac, \times, \beta, \rightarrow,
    // \theta, \tau, \text, \to, \rho) inside raw JSON strings BEFORE JSON.parse turns them
    // into ASCII control characters (\f, \t, \b, \r).
    const latexSafeCandidate = candidate.replace(
      /(^|[^\\])\\(frac\b|forall\b|times\b|theta\b|tau\b|text\b|tilde\b|tan\b|to\b|beta\b|bar\b|binom\b|rightarrow\b|rightleftharpoons\b|rho\b|xrightarrow\b|xleftarrow\b|approx\b|alpha\b|delta\b|Delta\b|omega\b|Omega\b|sigma\b|Sigma\b|pi\b|eta\b|mu\b|lambda\b|partial\b|nabla\b|cdot\b|pm\b|leq\b|geq\b|neq\b|sqrt\b)/g,
      "$1\\\\$2"
    );
    try {
      const parsed: unknown = JSON.parse(latexSafeCandidate);
      const validated = validateCanvasOp(parsed);
      if (!validated) {
        this.invalidLines += 1;
      }
      return validated;
    } catch {
      // Fall back to original raw line if pre-escape changed valid JSON syntax unexpectedly
      try {
        const parsedFallback: unknown = JSON.parse(candidate);
        const validatedFallback = validateCanvasOp(parsedFallback);
        if (!validatedFallback) {
          this.invalidLines += 1;
        }
        return validatedFallback;
      } catch {
        this.invalidLines += 1;
        return null;
      }
    }
  }
}
