import type { SemanticGraphState, SemanticNode } from "./schema";
import { formatReadableMath } from "../../features/canvas/mathSvg";

function sanitizeMermaidId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, "_");
  return /^[a-zA-Z]/.test(cleaned) ? cleaned : `n_${cleaned}`;
}

function escapeMermaidLabel(label: string): string {
  return label
    .replace(/"/g, "'")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/\r?\n/g, "<br/>")
    .trim();
}

function formatMermaidNode(node: SemanticNode): string {
  const safeId = sanitizeMermaidId(node.id);
  let display = node.label;

  if (node.kind === "math" && node.latex) {
    display = `${node.label}: ${formatReadableMath(node.latex)}`;
  } else if (node.kind === "code" && node.language) {
    display = `${node.label} (${node.language})`;
  } else if (node.subtitle) {
    display = `${node.label} — ${node.subtitle}`;
  }

  const safeLabel = escapeMermaidLabel(display);

  switch (node.kind) {
    case "pill":
      return `${safeId}(["${safeLabel}"])`;
    case "diamond":
      return `${safeId}{"${safeLabel}"}`;
    case "database":
      return `${safeId}[("${safeLabel}")]`;
    case "note":
      return `${safeId}[/"${safeLabel}"/]`;
    default:
      return `${safeId}["${safeLabel}"]`;
  }
}

export function exportGraphToMermaid(
  graph: SemanticGraphState,
  direction: "LR" | "TD" = "LR"
): string {
  const lines: string[] = [`flowchart ${direction}`];
  const groupedNodeIds = new Set<string>();

  for (const group of Object.values(graph.groups)) {
    const children = Object.values(graph.nodes).filter((node) => node.groupId === group.id);
    if (children.length === 0) continue;

    lines.push(`  subgraph ${sanitizeMermaidId(group.id)}["${escapeMermaidLabel(group.title)}"]`);
    for (const node of children) {
      groupedNodeIds.add(node.id);
      lines.push(`    ${formatMermaidNode(node)}`);
    }
    lines.push("  end");
  }

  for (const node of Object.values(graph.nodes)) {
    if (groupedNodeIds.has(node.id)) continue;
    lines.push(`  ${formatMermaidNode(node)}`);
  }

  for (const visual of Object.values(graph.visuals ?? {})) {
    if (visual.status !== "ready") continue;
    const visId = sanitizeMermaidId(visual.id);
    lines.push(`  ${visId}["[Illustration] ${escapeMermaidLabel(visual.title)}"]`);
    for (const pin of visual.pins) {
      if (pin.revealed === false) continue;
      const pinId = sanitizeMermaidId(pin.id);
      lines.push(`  ${pinId}["${escapeMermaidLabel(pin.label)}"]`);
      lines.push(`  ${visId} -.-> ${pinId}`);
    }
  }

  const validEndpointIds = new Set<string>(Object.keys(graph.nodes));
  for (const visual of Object.values(graph.visuals ?? {})) {
    if (visual.status !== "ready") continue;
    validEndpointIds.add(visual.id);
    for (const pin of visual.pins) {
      if (pin.revealed !== false) validEndpointIds.add(pin.id);
    }
  }

  for (const edge of Object.values(graph.edges)) {
    if (!validEndpointIds.has(edge.from) || !validEndpointIds.has(edge.to)) continue;
    const fromId = sanitizeMermaidId(edge.from);
    const toId = sanitizeMermaidId(edge.to);
    const connector =
      edge.style === "dashed" ? "-.->" : edge.style === "highlight" ? "==>" : "-->";
    if (edge.label) {
      lines.push(`  ${fromId} ${connector}|"${escapeMermaidLabel(edge.label)}"| ${toId}`);
    } else {
      lines.push(`  ${fromId} ${connector} ${toId}`);
    }
  }

  return lines.join("\n");
}

export function exportGraphToMarkdown(
  graph: SemanticGraphState,
  options?: {
    readonly direction?: "LR" | "TD";
    readonly modeLabel?: string;
    readonly templateLabel?: string;
  }
): string {
  const parts: string[] = [`# ${graph.title}`, ""];

  if (options?.templateLabel || options?.modeLabel) {
    const meta = [options.templateLabel, options.modeLabel].filter(Boolean).join(" · ");
    parts.push(`> ${meta}`, "");
  }

  if (graph.planSteps.length > 0) {
    parts.push("## Board Plan", "");
    graph.planSteps.forEach((step, idx) => {
      parts.push(`${idx + 1}. ${step.title}`);
    });
    parts.push("");
  }

  if (graph.narrations.length > 0) {
    parts.push("## Walkthrough Notes", "");
    graph.narrations.forEach((entry, idx) => {
      const targetNote = entry.targetId ? ` \`[${entry.targetId}]\`` : "";
      parts.push(`${idx + 1}. ${entry.text}${targetNote}`);
    });
    parts.push("");
  }

  const takeawayNodes = Object.values(graph.nodes).filter(
    (node) => node.kind === "takeaway"
  );
  if (takeawayNodes.length > 0) {
    parts.push("## Key Takeaways", "");
    for (const node of takeawayNodes) {
      parts.push(`### ${node.label}`, "");
      if (node.subtitle) {
        parts.push(node.subtitle, "");
      }
    }
  }

  const mathNodes = Object.values(graph.nodes).filter(
    (node) => node.kind === "math" && Boolean(node.latex)
  );
  if (mathNodes.length > 0) {
    parts.push("## Equations", "");
    for (const node of mathNodes) {
      parts.push(`### ${node.label}`, "", "$$", node.latex ?? "", "$$", "");
    }
  }

  const codeNodes = Object.values(graph.nodes).filter(
    (node) => node.kind === "code" && Boolean(node.code)
  );
  if (codeNodes.length > 0) {
    parts.push("## Code Traces", "");
    for (const node of codeNodes) {
      parts.push(
        `### ${node.label}`,
        "",
        `\`\`\`${node.language ?? "text"}`,
        node.code ?? "",
        "```",
        ""
      );
    }
  }

  const visuals = Object.values(graph.visuals ?? {}).filter((v) => v.status === "ready");
  if (visuals.length > 0) {
    parts.push("## Painted Visuals & Callouts", "");
    for (const visual of visuals) {
      parts.push(`### ${visual.title}`, "");
      parts.push(
        `> *[Painted illustration: ${visual.title} (${visual.aspectRatio}) — export PNG or SVG for embedded artwork]*`
      );
      if (visual.pins.length > 0) {
        parts.push("", "**Labelled Parts:**");
        for (const pin of visual.pins) {
          if (pin.revealed === false) continue;
          const noteSuffix = pin.note ? ` — ${pin.note}` : "";
          parts.push(`- **${pin.label}**${noteSuffix}`);
        }
      }
      const relatedCallouts = Object.values(graph.callouts ?? {}).filter(
        (c) => c.visualId === visual.id
      );
      if (relatedCallouts.length > 0) {
        parts.push("", "**Side Notes & Key Numbers:**");
        for (const card of relatedCallouts) {
          parts.push(`- **${card.title}**: ${card.lines.join(" · ")}`);
        }
      }
      parts.push("");
    }
  }

  parts.push(
    "## Diagram (Mermaid)",
    "",
    "```mermaid",
    exportGraphToMermaid(graph, options?.direction ?? "LR"),
    "```",
    ""
  );

  return parts.join("\n");
}
