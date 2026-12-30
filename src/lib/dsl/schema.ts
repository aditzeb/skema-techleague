import {
  recoverBrokenLatexEscapes,
  sanitizePlainTitle,
} from "../latexSanitizer";

export type SemanticNodeKind =
  | "box"
  | "pill"
  | "diamond"
  | "database"
  | "note"
  | "takeaway"
  | "math"
  | "code";

export type SemanticEmphasis = "default" | "primary" | "accent" | "muted";
export type SemanticEdgeStyle = "solid" | "dashed" | "highlight";
export type SemanticGroupTint = "neutral" | "cobalt" | "slate" | "warm";
export type VisualAspectRatio = "4:3" | "16:9" | "1:1";
export type VisualStatus = "painting" | "anchoring" | "ready" | "error";
export type CalloutCardSide = "left" | "right" | "bottom";
export type EmphasizeKind = "circle" | "underline" | "arrow" | "bracket";
export type EmphasizeColor = "vermilion" | "cobalt" | "amber";
export type SectionPillTone = "vermilion" | "cobalt";
export type TakeawayTone = "amber" | "cobalt";

export interface EmphasizeAnchor {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

export interface PlanStepItem {
  readonly id: string;
  readonly title: string;
  readonly status: "pending" | "active" | "done";
}

export interface PlanOp {
  readonly op: "plan";
  readonly steps: readonly PlanStepItem[];
}

export interface TitleOp {
  readonly op: "title";
  readonly title: string;
}

export interface NarrateOp {
  readonly op: "narrate";
  readonly text: string;
  readonly spokenText?: string;
  readonly targetId?: string;
  readonly stepIndex?: number;
  readonly lang?: string;
  readonly introducedElementIds?: readonly string[];
  readonly focusTargetIds?: readonly string[];
}

export interface GroupOp {
  readonly op: "group";
  readonly id: string;
  readonly title: string;
  readonly tint?: SemanticGroupTint;
  readonly parentId?: string;
}

export interface NodeOp {
  readonly op: "node";
  readonly id: string;
  readonly label: string;
  readonly subtitle?: string;
  readonly kind: SemanticNodeKind;
  readonly groupId?: string;
  readonly emphasis?: SemanticEmphasis;
  readonly latex?: string;
  readonly code?: string;
  readonly language?: string;
}

export interface EdgeOp {
  readonly op: "edge";
  readonly id?: string;
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  readonly style?: SemanticEdgeStyle;
}

export interface HighlightOp {
  readonly op: "highlight";
  readonly targetId: string;
  readonly callout?: string;
  readonly emphasis?: "accent" | "primary";
}

export interface CameraOp {
  readonly op: "camera";
  readonly targetId?: string;
  readonly zoom?: number;
  readonly padding?: number;
}

export interface VisualOp {
  readonly op: "visual";
  readonly id: string;
  readonly title: string;
  readonly visualPrompt: string;
  readonly aspectRatio: VisualAspectRatio;
  readonly groupId?: string;
  readonly targetLabels: readonly string[];
}

export interface CalloutOp {
  readonly op: "callout" | "scale_note";
  readonly id: string;
  readonly visualId: string;
  readonly title: string;
  readonly lines: readonly string[];
  readonly side?: CalloutCardSide;
  readonly emphasis?: "default" | "accent";
}

export interface PinOp {
  readonly op: "pin" | "highlight_region";
  readonly id: string;
  readonly visualId: string;
  readonly label: string;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly side: "left" | "right";
  readonly note?: string;
}

export interface EmphasizeOp {
  readonly op: "emphasize";
  readonly id: string;
  readonly targetId: string;
  readonly kind: EmphasizeKind;
  readonly targetText?: string;
  readonly anchor?: EmphasizeAnchor;
  readonly color: EmphasizeColor;
  readonly beatIndex?: number;
}

export interface SectionPillOp {
  readonly op: "section_pill";
  readonly id: string;
  readonly title: string;
  readonly targetId: string;
  readonly tone: SectionPillTone;
}

export interface TakeawayOp {
  readonly op: "takeaway";
  readonly id: string;
  readonly heading: string;
  readonly body: string;
  readonly pillTitle?: string;
  readonly tone: TakeawayTone;
  readonly groupId?: string;
}

export type CanvasOp =
  | PlanOp
  | TitleOp
  | NarrateOp
  | GroupOp
  | NodeOp
  | EdgeOp
  | HighlightOp
  | CameraOp
  | VisualOp
  | CalloutOp
  | PinOp
  | EmphasizeOp
  | SectionPillOp
  | TakeawayOp;

export interface SemanticGroup {
  readonly id: string;
  readonly title: string;
  readonly tint: SemanticGroupTint;
  readonly parentId?: string;
  readonly turnId?: string;
}

export interface SemanticNode {
  readonly id: string;
  readonly label: string;
  readonly subtitle?: string;
  readonly kind: SemanticNodeKind;
  readonly groupId?: string;
  readonly emphasis: SemanticEmphasis;
  readonly takeawayTone?: TakeawayTone;
  readonly latex?: string;
  readonly code?: string;
  readonly language?: string;
  readonly turnId?: string;
  readonly pinned?: boolean;
  readonly pinnedPosition?: { readonly x: number; readonly y: number };
  readonly userEdited?: boolean;
}

export interface SemanticEmphasisStroke {
  readonly id: string;
  readonly targetId: string;
  readonly kind: EmphasizeKind;
  readonly targetText?: string;
  readonly anchor?: EmphasizeAnchor;
  readonly color: EmphasizeColor;
  readonly beatIndex?: number;
  readonly turnId?: string;
  /** Preserves user dragging, recoloring, or erasing committed freedraw strokes. */
  readonly customOffset?: { readonly dx: number; readonly dy: number };
  readonly customStrokeColor?: string;
  readonly userDeleted?: boolean;
}

export interface SemanticSectionPill {
  readonly id: string;
  readonly title: string;
  readonly targetId: string;
  readonly tone: SectionPillTone;
  readonly turnId?: string;
}

export interface SemanticEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  readonly style: SemanticEdgeStyle;
  readonly turnId?: string;
}

export interface SemanticHighlight {
  readonly targetId: string;
  readonly callout?: string;
  readonly emphasis: "accent" | "primary";
  readonly timestamp: number;
}

export interface NarrationEntry {
  readonly id: string;
  readonly text: string;
  readonly spokenText?: string;
  readonly targetId?: string;
  readonly stepIndex?: number;
  readonly lang?: string;
  readonly turnId?: string;
  readonly introducedElementIds?: readonly string[];
  readonly focusTargetIds?: readonly string[];
  readonly createdAt: string;
}

export interface BoardTurnThread {
  readonly id: string;
  readonly prompt: string;
  readonly mode: "fast_draw" | "deep_plan";
  readonly inputSource?: "text" | "voice";
  readonly selectedLabel?: string;
  readonly selectedPinId?: string;
  readonly planSteps: readonly PlanStepItem[];
  readonly narrations: readonly NarrationEntry[];
  readonly createdAt: string;
  readonly completedAt?: string;
}

export interface LocalizedVisualPin {
  readonly id: string;
  readonly label: string;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly side: "left" | "right";
  readonly note?: string;
  readonly turnId?: string;
  /** False while queued for paced reveal; true once rendered on canvas. */
  readonly revealed?: boolean;
  readonly pinned?: boolean;
  readonly pinnedPosition?: { readonly x: number; readonly y: number };
  readonly userEdited?: boolean;
}

/**
 * Lightweight painted visual metadata stored inside SemanticGraphState / Firestore.
 * NEVER stores base64 image blobs — binary bytes live exclusively in Firebase Storage
 * and are lazily hydrated into Excalidraw's in-memory file map on load.
 */
export interface SemanticVisual {
  readonly id: string;
  readonly title: string;
  readonly source?: "generated" | "uploaded";
  readonly visualPrompt: string;
  readonly aspectRatio: VisualAspectRatio;
  readonly groupId?: string;
  readonly targetLabels: readonly string[];
  readonly status: VisualStatus;
  readonly errorMessage?: string;
  readonly imageId?: string;
  readonly fileId?: string;
  readonly storagePath?: string;
  readonly downloadUrl?: string;
  readonly mimeType?: string;
  readonly naturalWidth?: number;
  readonly naturalHeight?: number;
  readonly turnId?: string;
  readonly pins: readonly LocalizedVisualPin[];
  readonly pinned?: boolean;
  readonly pinnedPosition?: { readonly x: number; readonly y: number };
}

export interface SemanticCalloutCard {
  readonly id: string;
  readonly visualId: string;
  readonly title: string;
  readonly lines: readonly string[];
  readonly side: CalloutCardSide;
  readonly emphasis: "default" | "accent";
  readonly turnId?: string;
  readonly pinned?: boolean;
  readonly pinnedPosition?: { readonly x: number; readonly y: number };
}

export interface SemanticGraphState {
  readonly title: string;
  readonly planSteps: readonly PlanStepItem[];
  readonly groups: Record<string, SemanticGroup>;
  readonly nodes: Record<string, SemanticNode>;
  readonly edges: Record<string, SemanticEdge>;
  readonly visuals: Record<string, SemanticVisual>;
  readonly callouts: Record<string, SemanticCalloutCard>;
  readonly highlights: Record<string, SemanticHighlight>;
  readonly emphases?: Record<string, SemanticEmphasisStroke>;
  readonly sectionPills?: Record<string, SemanticSectionPill>;
  readonly narrations: readonly NarrationEntry[];
  readonly turns?: readonly BoardTurnThread[];
  readonly lastCameraTarget?: string;
}

export function createEmptySemanticGraph(title = "Papan Tanpa Judul"): SemanticGraphState {
  return {
    title,
    planSteps: [],
    groups: {},
    nodes: {},
    edges: {},
    visuals: {},
    callouts: {},
    highlights: {},
    emphases: {},
    sectionPills: {},
    narrations: [],
    turns: [],
  };
}

/**
 * Resolves any semantic targetId (group, node, visual, callout card, or visual pin)
 * to a clean, human-readable label. Never returns raw snake_case DSL IDs.
 */
export function resolveHumanAnchorLabel(
  graph: SemanticGraphState,
  targetId?: string
): string | null {
  if (!targetId || targetId === "all") {
    return null;
  }

  const group = graph.groups[targetId];
  if (group) {
    return sanitizePlainTitle(group.title);
  }

  const node = graph.nodes[targetId];
  if (node) {
    const cleanNodeLabel = sanitizePlainTitle(node.label);
    if (node.groupId && graph.groups[node.groupId]) {
      const groupTitle = sanitizePlainTitle(graph.groups[node.groupId].title);
      if (groupTitle.toLowerCase() !== cleanNodeLabel.toLowerCase()) {
        return `${groupTitle} · ${cleanNodeLabel}`;
      }
    }
    return cleanNodeLabel;
  }

  const visual = graph.visuals?.[targetId];
  if (visual) {
    return sanitizePlainTitle(visual.title);
  }

  const callout = graph.callouts?.[targetId];
  if (callout) {
    return sanitizePlainTitle(callout.title);
  }

  const sectionPill = graph.sectionPills?.[targetId];
  if (sectionPill) {
    return sanitizePlainTitle(sectionPill.title);
  }

  const emphasis = graph.emphases?.[targetId];
  if (emphasis) {
    return emphasis.targetText
      ? sanitizePlainTitle(emphasis.targetText)
      : resolveHumanAnchorLabel(graph, emphasis.targetId);
  }

  for (const vis of Object.values(graph.visuals ?? {})) {
    const pin = vis.pins.find((item) => item.id === targetId);
    if (pin) {
      return `${sanitizePlainTitle(vis.title)} · ${sanitizePlainTitle(pin.label)}`;
    }
  }

  // Fallback for transient references before an element lands: humanize cleanly, never expose raw prefixes.
  const stripped = targetId
    .replace(/^(grp|group|vis|visual|cal|callout|node|pin|step)[_-]+/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!stripped) return "Canvas element";
  return stripped.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Starts a new conversational turn inside SemanticGraphState so each user prompt
 * owns its own accurate Plan accordion and narration beats.
 */
export function startBoardTurn(
  state: SemanticGraphState,
  params: {
    readonly id?: string;
    readonly prompt: string;
    readonly mode: "fast_draw" | "deep_plan";
    readonly inputSource?: "text" | "voice";
    readonly selectedLabel?: string;
    readonly selectedPinId?: string;
  }
): SemanticGraphState {
  const existingTurns = getBoardTurns(state);
  const now = new Date().toISOString();
  const nextTurn: BoardTurnThread = {
    id: params.id ?? `turn-${Date.now()}-${existingTurns.length + 1}`,
    prompt: params.prompt,
    mode: params.mode,
    ...(params.inputSource ? { inputSource: params.inputSource } : {}),
    ...(params.selectedLabel ? { selectedLabel: params.selectedLabel } : {}),
    ...(params.selectedPinId ? { selectedPinId: params.selectedPinId } : {}),
    planSteps: [],
    narrations: [],
    createdAt: now,
  };

  return {
    ...state,
    turns: [...existingTurns, nextTurn],
  };
}

/**
 * Stamps causal beat ownership (`introducedElementIds` & `focusTargetIds`) onto a specific
 * narration entry so video export and step replay reveal ONLY elements introduced by that beat.
 */
export function attachBeatOwnership(
  state: SemanticGraphState,
  narrationId: string,
  introducedElementIds: readonly string[],
  focusTargetIds?: readonly string[],
  options?: { readonly replaceFocus?: boolean; readonly targetId?: string }
): SemanticGraphState {
  const mergeUnique = (
    existing: readonly string[] | undefined,
    incoming: readonly string[] | undefined
  ): readonly string[] | undefined => {
    const combined = [...(existing ?? []), ...(incoming ?? [])];
    if (combined.length === 0) return existing;
    return Array.from(new Set(combined));
  };

  const updateEntry = (entry: NarrationEntry): NarrationEntry => {
    if (entry.id !== narrationId) return entry;
    const nextIntro = mergeUnique(entry.introducedElementIds, introducedElementIds);
    const nextFocus =
      options?.replaceFocus && focusTargetIds && focusTargetIds.length > 0
        ? Array.from(new Set(focusTargetIds))
        : mergeUnique(entry.focusTargetIds, focusTargetIds);
    return {
      ...entry,
      ...(options?.targetId ? { targetId: options.targetId } : {}),
      ...(nextIntro ? { introducedElementIds: nextIntro } : {}),
      ...(nextFocus ? { focusTargetIds: nextFocus } : {}),
    };
  };

  return {
    ...state,
    narrations: state.narrations.map(updateEntry),
    turns: Array.isArray(state.turns)
      ? state.turns.map((turn) => ({
          ...turn,
          narrations: turn.narrations.map(updateEntry),
        }))
      : state.turns,
  };
}

/**
 * Ensures that when a user selects a callout pin on a painted visual/photo and runs a
 * follow-up branch turn, a clean dashed cobalt bridge edge visually anchors the new sub-tree
 * back to that exact selected pin.
 */
export function ensureFollowUpPinBridgeEdge(
  state: SemanticGraphState,
  selectedPinId: string,
  newNodeId: string
): SemanticGraphState {
  if (!selectedPinId || !newNodeId || !state.nodes[newNodeId]) {
    return state;
  }
  const alreadyLinked = Object.values(state.edges).some(
    (edge) =>
      edge.from === selectedPinId ||
      (edge.to === newNodeId &&
        Object.values(state.visuals ?? {}).some((v) =>
          v.pins.some((p) => p.id === edge.from)
        ))
  );
  if (alreadyLinked) {
    return state;
  }

  const activeTurnId = Array.isArray(state.turns) ? state.turns.at(-1)?.id : undefined;
  const edgeId = `edge:pin-bridge:${selectedPinId}->${newNodeId}`;
  return {
    ...state,
    edges: {
      ...state.edges,
      [edgeId]: {
        id: edgeId,
        from: selectedPinId,
        to: newNodeId,
        style: "dashed",
        ...(activeTurnId ? { turnId: activeTurnId } : {}),
      },
    },
  };
}

/**
 * Returns per-turn conversational thread history, cleanly synthesizing a read-only
 * turn for legacy saved boards that predate `turns[]`.
 */
export function getBoardTurns(state: SemanticGraphState): readonly BoardTurnThread[] {
  if (Array.isArray(state.turns) && state.turns.length > 0) {
    return state.turns;
  }
  if (state.narrations.length === 0 && state.planSteps.length === 0) {
    return [];
  }
  const firstTime = state.narrations[0]?.createdAt ?? new Date().toISOString();
  return [
    {
      id: "turn-legacy-1",
      prompt: state.title && state.title !== "Untitled Board" ? state.title : "Board walkthrough",
      mode: "fast_draw",
      planSteps: state.planSteps.map((s) => ({ ...s, status: "done" as const })),
      narrations: state.narrations,
      createdAt: firstTime,
      completedAt: state.narrations[state.narrations.length - 1]?.createdAt ?? firstTime,
    },
  ];
}

/**
 * Normalizes loaded Firestore/localStorage graphs so older saved boards without
 * visuals/callouts work seamlessly, and clears any interrupted in-flight placeholders.
 */
export function normalizeSemanticGraph(
  raw: Partial<SemanticGraphState> | null | undefined,
  fallbackTitle = "Papan Tanpa Judul"
): SemanticGraphState {
  const base = createEmptySemanticGraph(raw?.title ?? fallbackTitle);
  if (!raw) return base;

  const normalizedVisuals: Record<string, SemanticVisual> = {};
  if (raw.visuals && typeof raw.visuals === "object") {
    for (const [id, vis] of Object.entries(raw.visuals)) {
      if (!vis || typeof vis !== "object") continue;
      // Drop transient placeholders that were never finalized before reload.
      if (vis.status !== "ready" || !vis.storagePath) continue;
      normalizedVisuals[id] = {
        ...vis,
        pins: Array.isArray(vis.pins)
          ? vis.pins.map((pin) => ({ ...pin, revealed: true }))
          : [],
      };
    }
  }

  const normalizedGroups: Record<string, SemanticGroup> = {};
  if (raw.groups && typeof raw.groups === "object") {
    for (const [id, grp] of Object.entries(raw.groups)) {
      if (!grp || typeof grp !== "object") continue;
      normalizedGroups[id] = {
        ...grp,
        title: sanitizePlainTitle(grp.title) || grp.title,
      };
    }
  }

  const normalizedNodes: Record<string, SemanticNode> = {};
  if (raw.nodes && typeof raw.nodes === "object") {
    for (const [id, node] of Object.entries(raw.nodes)) {
      if (!node || typeof node !== "object") continue;
      normalizedNodes[id] = {
        ...node,
        label: sanitizePlainTitle(node.label) || node.label,
        ...(node.subtitle
          ? { subtitle: sanitizePlainTitle(node.subtitle) || node.subtitle }
          : {}),
      };
    }
  }

  return {
    title:
      typeof raw.title === "string" && raw.title.trim()
        ? sanitizePlainTitle(raw.title) || raw.title
        : fallbackTitle,
    planSteps: Array.isArray(raw.planSteps) ? raw.planSteps : [],
    groups: normalizedGroups,
    nodes: normalizedNodes,
    edges: raw.edges && typeof raw.edges === "object" ? raw.edges : {},
    visuals: normalizedVisuals,
    callouts: raw.callouts && typeof raw.callouts === "object" ? raw.callouts : {},
    highlights: raw.highlights && typeof raw.highlights === "object" ? raw.highlights : {},
    emphases: raw.emphases && typeof raw.emphases === "object" ? raw.emphases : {},
    sectionPills:
      raw.sectionPills && typeof raw.sectionPills === "object" ? raw.sectionPills : {},
    narrations: Array.isArray(raw.narrations) ? raw.narrations : [],
    turns: Array.isArray(raw.turns) ? raw.turns : [],
    ...(raw.lastCameraTarget ? { lastCameraTarget: raw.lastCameraTarget } : {}),
  };
}

export function markAllPlanStepsDone(graph: SemanticGraphState): SemanticGraphState {
  const now = new Date().toISOString();
  const nextPlanSteps = graph.planSteps.map((step) => ({
    ...step,
    status: "done" as const,
  }));

  const existingTurns = Array.isArray(graph.turns) ? graph.turns : [];
  const nextTurns = existingTurns.map((turn: BoardTurnThread, idx: number) => {
    const isLatest = idx === existingTurns.length - 1;
    return {
      ...turn,
      planSteps: turn.planSteps.map((step: PlanStepItem) => ({
        ...step,
        status: "done" as const,
      })),
      ...(isLatest && !turn.completedAt ? { completedAt: now } : {}),
    };
  });

  return {
    ...graph,
    planSteps: nextPlanSteps,
    turns: nextTurns,
  };
}

const VALID_NODE_KINDS = new Set<SemanticNodeKind>([
  "box",
  "pill",
  "diamond",
  "database",
  "note",
  "takeaway",
  "math",
  "code",
]);

const VALID_EMPHASIZE_KINDS = new Set<EmphasizeKind>([
  "circle",
  "underline",
  "arrow",
  "bracket",
]);
const VALID_EMPHASIZE_COLORS = new Set<EmphasizeColor>([
  "vermilion",
  "cobalt",
  "amber",
]);

const VALID_EMPHASIS = new Set<SemanticEmphasis>(["default", "primary", "accent", "muted"]);
const VALID_EDGE_STYLES = new Set<SemanticEdgeStyle>(["solid", "dashed", "highlight"]);
const VALID_TINTS = new Set<SemanticGroupTint>(["neutral", "cobalt", "slate", "warm"]);
const VALID_ASPECT_RATIOS = new Set<VisualAspectRatio>(["4:3", "16:9", "1:1"]);
const VALID_CALLOUT_SIDES = new Set<CalloutCardSide>(["left", "right", "bottom"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recoverJsonLatexControlChars(value: string): string {
  return recoverBrokenLatexEscapes(value);
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = recoverJsonLatexControlChars(value).trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return undefined;
}

function asCleanPlainTitle(value: unknown): string | undefined {
  const raw = asNonEmptyString(value);
  if (!raw) return undefined;
  const cleaned = sanitizePlainTitle(raw);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function validateCanvasOp(raw: unknown): CanvasOp | null {
  if (!isRecord(raw)) {
    return null;
  }

  const op = asNonEmptyString(raw.op);
  if (!op) {
    return null;
  }

  switch (op) {
    case "title": {
      const title = asCleanPlainTitle(raw.title);
      return title ? { op: "title", title } : null;
    }

    case "plan": {
      if (!Array.isArray(raw.steps) || raw.steps.length === 0) {
        return null;
      }
      const steps: PlanStepItem[] = [];
      for (let i = 0; i < raw.steps.length; i += 1) {
        const item = raw.steps[i];
        if (typeof item === "string" && item.trim()) {
          const cleanStep = sanitizePlainTitle(item);
          if (!cleanStep) continue;
          steps.push({
            id: `step-${i + 1}`,
            title: cleanStep,
            status: i === 0 ? "active" : "pending",
          });
        } else if (isRecord(item)) {
          const title = asCleanPlainTitle(item.title) ?? asCleanPlainTitle(item.text);
          if (!title) continue;
          const status =
            item.status === "done" || item.status === "active" || item.status === "pending"
              ? item.status
              : i === 0
                ? "active"
                : "pending";
          steps.push({
            id: asNonEmptyString(item.id) ?? `step-${i + 1}`,
            title,
            status,
          });
        }
      }
      return steps.length > 0 ? { op: "plan", steps } : null;
    }

    case "narrate": {
      const text = asNonEmptyString(raw.text);
      if (!text) return null;
      const spokenText = asNonEmptyString(raw.spokenText);
      const targetId = asNonEmptyString(raw.targetId);
      const lang = asNonEmptyString(raw.lang);
      const stepIndex =
        typeof raw.stepIndex === "number" && Number.isFinite(raw.stepIndex)
          ? raw.stepIndex
          : undefined;
      return {
        op: "narrate",
        text,
        ...(spokenText ? { spokenText } : {}),
        ...(targetId ? { targetId } : {}),
        ...(stepIndex !== undefined ? { stepIndex } : {}),
        ...(lang ? { lang } : {}),
      };
    }

    case "group": {
      const id = asNonEmptyString(raw.id);
      const title = asCleanPlainTitle(raw.title) ?? asCleanPlainTitle(raw.label);
      if (!id || !title) return null;
      const rawTint = asNonEmptyString(raw.tint) as SemanticGroupTint | undefined;
      const tint = rawTint && VALID_TINTS.has(rawTint) ? rawTint : "neutral";
      const parentId = asNonEmptyString(raw.parentId);
      return {
        op: "group",
        id,
        title,
        tint,
        ...(parentId ? { parentId } : {}),
      };
    }

    case "node": {
      const id = asNonEmptyString(raw.id);
      const label = asCleanPlainTitle(raw.label) ?? asCleanPlainTitle(raw.text);
      if (!id || !label) return null;
      const rawKind = asNonEmptyString(raw.kind) as SemanticNodeKind | undefined;
      const kind: SemanticNodeKind = rawKind && VALID_NODE_KINDS.has(rawKind) ? rawKind : "box";
      const rawEmphasis = asNonEmptyString(raw.emphasis) as SemanticEmphasis | undefined;
      const emphasis: SemanticEmphasis =
        rawEmphasis && VALID_EMPHASIS.has(rawEmphasis) ? rawEmphasis : "default";
      const groupId = asNonEmptyString(raw.groupId) ?? asNonEmptyString(raw.group);
      const subtitle = asCleanPlainTitle(raw.subtitle);
      const latex = asNonEmptyString(raw.latex);
      const code = typeof raw.code === "string" && raw.code.trim().length > 0 ? raw.code : undefined;
      const language = asNonEmptyString(raw.language);

      return {
        op: "node",
        id,
        label,
        kind,
        emphasis,
        ...(subtitle ? { subtitle } : {}),
        ...(groupId ? { groupId } : {}),
        ...(latex ? { latex } : {}),
        ...(code ? { code } : {}),
        ...(language ? { language } : {}),
      };
    }

    case "edge": {
      const from = asNonEmptyString(raw.from) ?? asNonEmptyString(raw.source);
      const to = asNonEmptyString(raw.to) ?? asNonEmptyString(raw.target);
      if (!from || !to) return null;
      const id = asNonEmptyString(raw.id);
      const label = asNonEmptyString(raw.label);
      const rawStyle = asNonEmptyString(raw.style) as SemanticEdgeStyle | undefined;
      const style: SemanticEdgeStyle =
        rawStyle && VALID_EDGE_STYLES.has(rawStyle) ? rawStyle : "solid";
      return {
        op: "edge",
        ...(id ? { id } : {}),
        from,
        to,
        ...(label ? { label } : {}),
        style,
      };
    }

    case "highlight": {
      const targetId = asNonEmptyString(raw.targetId) ?? asNonEmptyString(raw.id);
      if (!targetId) return null;
      const callout = asNonEmptyString(raw.callout) ?? asNonEmptyString(raw.note);
      const emphasis = raw.emphasis === "primary" ? "primary" : "accent";
      return {
        op: "highlight",
        targetId,
        ...(callout ? { callout } : {}),
        emphasis,
      };
    }

    case "camera": {
      const targetId = asNonEmptyString(raw.targetId);
      const zoom = typeof raw.zoom === "number" && Number.isFinite(raw.zoom) ? raw.zoom : undefined;
      const padding =
        typeof raw.padding === "number" && Number.isFinite(raw.padding) ? raw.padding : undefined;
      return {
        op: "camera",
        ...(targetId ? { targetId } : {}),
        ...(zoom !== undefined ? { zoom } : {}),
        ...(padding !== undefined ? { padding } : {}),
      };
    }

    case "visual": {
      const id = asNonEmptyString(raw.id);
      const title = asNonEmptyString(raw.title) ?? asNonEmptyString(raw.label);
      const visualPrompt =
        asNonEmptyString(raw.visualPrompt) ?? asNonEmptyString(raw.prompt);
      if (!id || !title || !visualPrompt) return null;
      const rawRatio = asNonEmptyString(raw.aspectRatio) as VisualAspectRatio | undefined;
      const aspectRatio: VisualAspectRatio =
        rawRatio && VALID_ASPECT_RATIOS.has(rawRatio) ? rawRatio : "4:3";
      const groupId = asNonEmptyString(raw.groupId) ?? asNonEmptyString(raw.group);
      const targetLabels = Array.isArray(raw.targetLabels)
        ? raw.targetLabels
            .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
            .map((item) => item.trim().slice(0, 48))
            .slice(0, 6)
        : [];
      return {
        op: "visual",
        id,
        title,
        visualPrompt,
        aspectRatio,
        ...(groupId ? { groupId } : {}),
        targetLabels,
      };
    }

    case "callout":
    case "scale_note": {
      const visualId =
        asNonEmptyString(raw.visualId) ?? asNonEmptyString(raw.targetId);
      const title = asNonEmptyString(raw.title) ?? asNonEmptyString(raw.label);
      if (!visualId || !title) return null;

      let lines: string[] = [];
      if (Array.isArray(raw.lines)) {
        lines = raw.lines
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim())
          .slice(0, 6);
      } else {
        const singleText = asNonEmptyString(raw.text) ?? asNonEmptyString(raw.body) ?? asNonEmptyString(raw.note);
        if (singleText) {
          lines = singleText
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 6);
        }
      }
      if (lines.length === 0) return null;

      const id =
        asNonEmptyString(raw.id) ??
        `cal_${visualId}_${title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .slice(0, 20)}`;
      const rawSide = asNonEmptyString(raw.side) as CalloutCardSide | undefined;
      const side: CalloutCardSide =
        rawSide && VALID_CALLOUT_SIDES.has(rawSide) ? rawSide : "right";
      const emphasis = raw.emphasis === "accent" ? "accent" : "default";

      return {
        op,
        id,
        visualId,
        title,
        lines,
        side,
        emphasis,
      };
    }

    case "pin":
    case "highlight_region": {
      const visualId =
        asNonEmptyString(raw.visualId) ?? asNonEmptyString(raw.targetVisualId) ?? "";
      const label = asNonEmptyString(raw.label) ?? asNonEmptyString(raw.title);
      if (!label) return null;

      const rawX = typeof raw.anchorX === "number" && Number.isFinite(raw.anchorX) ? raw.anchorX : 0.5;
      const rawY = typeof raw.anchorY === "number" && Number.isFinite(raw.anchorY) ? raw.anchorY : 0.5;
      const anchorX = Math.round(Math.min(0.94, Math.max(0.06, rawX)) * 1000) / 1000;
      const anchorY = Math.round(Math.min(0.94, Math.max(0.06, rawY)) * 1000) / 1000;
      const side: "left" | "right" =
        raw.side === "left" || raw.side === "right"
          ? raw.side
          : anchorX < 0.5
            ? "left"
            : "right";
      const note = asNonEmptyString(raw.note) ?? asNonEmptyString(raw.description);
      const id =
        asNonEmptyString(raw.id) ??
        `pin_${label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "")
          .slice(0, 24)}`;

      return {
        op,
        id,
        visualId,
        label: label.slice(0, 56),
        anchorX,
        anchorY,
        side,
        ...(note ? { note: note.slice(0, 110) } : {}),
      };
    }

    case "emphasize": {
      const targetId =
        asNonEmptyString(raw.targetId) ?? asNonEmptyString(raw.target);
      if (!targetId) return null;
      const rawKind = asNonEmptyString(raw.kind) as EmphasizeKind | undefined;
      const kind: EmphasizeKind =
        rawKind && VALID_EMPHASIZE_KINDS.has(rawKind) ? rawKind : "circle";
      const rawColor = asNonEmptyString(raw.color) as EmphasizeColor | undefined;
      const color: EmphasizeColor =
        rawColor && VALID_EMPHASIZE_COLORS.has(rawColor) ? rawColor : "vermilion";
      const targetText = asNonEmptyString(raw.targetText)?.slice(0, 80);
      const beatIndex =
        typeof raw.beatIndex === "number" && Number.isFinite(raw.beatIndex)
          ? Math.max(0, Math.floor(raw.beatIndex))
          : undefined;

      let anchor: EmphasizeAnchor | undefined;
      if (isRecord(raw.anchor)) {
        const ax = typeof raw.anchor.x === "number" && Number.isFinite(raw.anchor.x) ? raw.anchor.x : null;
        const ay = typeof raw.anchor.y === "number" && Number.isFinite(raw.anchor.y) ? raw.anchor.y : null;
        if (ax !== null && ay !== null) {
          const rx = typeof raw.anchor.rx === "number" && Number.isFinite(raw.anchor.rx) ? raw.anchor.rx : 0.14;
          const ry = typeof raw.anchor.ry === "number" && Number.isFinite(raw.anchor.ry) ? raw.anchor.ry : 0.09;
          anchor = {
            x: Math.round(Math.min(0.94, Math.max(0.06, ax)) * 1000) / 1000,
            y: Math.round(Math.min(0.94, Math.max(0.06, ay)) * 1000) / 1000,
            rx: Math.round(Math.min(0.45, Math.max(0.04, rx)) * 1000) / 1000,
            ry: Math.round(Math.min(0.45, Math.max(0.04, ry)) * 1000) / 1000,
          };
        }
      }

      const slug = (targetText ?? kind)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 20);
      const id =
        asNonEmptyString(raw.id) ??
        `emp_${targetId.slice(0, 24)}_${kind}_${slug || "mark"}`;

      return {
        op: "emphasize",
        id,
        targetId,
        kind,
        color,
        ...(targetText ? { targetText } : {}),
        ...(anchor ? { anchor } : {}),
        ...(beatIndex !== undefined ? { beatIndex } : {}),
      };
    }

    case "section_pill": {
      const title =
        asCleanPlainTitle(raw.title) ?? asCleanPlainTitle(raw.label) ?? asCleanPlainTitle(raw.text);
      const targetId =
        asNonEmptyString(raw.targetId) ??
        asNonEmptyString(raw.groupId) ??
        asNonEmptyString(raw.target);
      if (!title || !targetId) return null;
      const tone: SectionPillTone = raw.tone === "cobalt" ? "cobalt" : "vermilion";
      const id =
        asNonEmptyString(raw.id) ??
        `pill_${targetId.slice(0, 24)}_${title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .slice(0, 16)}`;
      return {
        op: "section_pill",
        id,
        title: title.slice(0, 48),
        targetId,
        tone,
      };
    }

    case "takeaway": {
      const heading =
        asCleanPlainTitle(raw.heading) ??
        asCleanPlainTitle(raw.title) ??
        asCleanPlainTitle(raw.label);
      const body =
        asCleanPlainTitle(raw.body) ??
        asCleanPlainTitle(raw.subtitle) ??
        asCleanPlainTitle(raw.text);
      if (!heading && !body) return null;
      const resolvedHeading = (heading ?? "Key Takeaway").slice(0, 64);
      const resolvedBody = (body ?? heading ?? "").slice(0, 220);
      const id =
        asNonEmptyString(raw.id) ??
        `take_${resolvedHeading
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "")
          .slice(0, 22)}`;
      const tone: TakeawayTone = raw.tone === "cobalt" ? "cobalt" : "amber";
      const pillTitle = asCleanPlainTitle(raw.pillTitle)?.slice(0, 48);
      const groupId = asNonEmptyString(raw.groupId) ?? asNonEmptyString(raw.group);
      return {
        op: "takeaway",
        id,
        heading: resolvedHeading,
        body: resolvedBody,
        tone,
        ...(pillTitle ? { pillTitle } : {}),
        ...(groupId ? { groupId } : {}),
      };
    }

    default:
      return null;
  }
}

export function applyCanvasOp(
  state: SemanticGraphState,
  op: CanvasOp,
  overrideTurnId?: string
): SemanticGraphState {
  const activeTurnId =
    overrideTurnId ??
    (Array.isArray(state.turns) && state.turns.length > 0
      ? state.turns[state.turns.length - 1].id
      : undefined);

  switch (op.op) {
    case "title": {
      const existingClean =
        Boolean(state.title?.trim()) &&
        state.title.trim().toLowerCase() !== "untitled board";
      const hasExistingContent =
        Object.keys(state.nodes).length > 0 ||
        Object.keys(state.visuals ?? {}).length > 0;
      const isFollowUpTurn =
        (Array.isArray(state.turns) && state.turns.length > 1) ||
        (existingClean && hasExistingContent);
      if (existingClean && isFollowUpTurn) {
        // Never overwrite a clean existing board title during follow-up turns.
        return state;
      }
      return {
        ...state,
        title: sanitizePlainTitle(op.title),
      };
    }

    case "plan": {
      const existingTurns = Array.isArray(state.turns) ? state.turns : [];
      const nextTurns =
        existingTurns.length > 0
          ? existingTurns.map((turn, idx) =>
              idx === existingTurns.length - 1
                ? { ...turn, planSteps: op.steps }
                : turn
            )
          : existingTurns;
      return {
        ...state,
        planSteps: op.steps,
        turns: nextTurns,
      };
    }

    case "narrate": {
      const nextStepIndex = op.stepIndex;
      const updateSteps = (steps: readonly PlanStepItem[]): readonly PlanStepItem[] =>
        nextStepIndex !== undefined && steps.length > 0
          ? steps.map((step, idx) => ({
              ...step,
              status:
                idx < nextStepIndex
                  ? ("done" as const)
                  : idx === nextStepIndex
                    ? ("active" as const)
                    : ("pending" as const),
            }))
          : steps;

      const updatedPlan = updateSteps(state.planSteps);
      const entry: NarrationEntry = {
        id: `nar-${Date.now()}-${state.narrations.length + 1}`,
        text: op.text,
        ...(op.spokenText ? { spokenText: op.spokenText } : {}),
        targetId: op.targetId,
        stepIndex: op.stepIndex,
        ...(op.lang ? { lang: op.lang } : {}),
        ...(activeTurnId ? { turnId: activeTurnId } : {}),
        ...(op.introducedElementIds && op.introducedElementIds.length > 0
          ? { introducedElementIds: op.introducedElementIds }
          : {}),
        ...(op.focusTargetIds && op.focusTargetIds.length > 0
          ? { focusTargetIds: op.focusTargetIds }
          : {}),
        createdAt: new Date().toISOString(),
      };

      const existingTurns = Array.isArray(state.turns) ? state.turns : [];
      const nextTurns =
        existingTurns.length > 0
          ? existingTurns.map((turn, idx) =>
              idx === existingTurns.length - 1
                ? {
                    ...turn,
                    planSteps: updateSteps(turn.planSteps),
                    narrations: [...turn.narrations, entry],
                  }
                : turn
            )
          : existingTurns;

      return {
        ...state,
        planSteps: updatedPlan,
        narrations: [...state.narrations, entry],
        turns: nextTurns,
      };
    }

    case "group": {
      const existing = state.groups[op.id];
      return {
        ...state,
        groups: {
          ...state.groups,
          [op.id]: {
            id: op.id,
            title: sanitizePlainTitle(op.title),
            tint: op.tint ?? "neutral",
            parentId: op.parentId,
            ...(existing?.turnId
              ? { turnId: existing.turnId }
              : activeTurnId
                ? { turnId: activeTurnId }
                : {}),
          },
        },
      };
    }

    case "node": {
      const existing = state.nodes[op.id];
      return {
        ...state,
        nodes: {
          ...state.nodes,
          [op.id]: {
            id: op.id,
            label: existing?.userEdited ? existing.label : sanitizePlainTitle(op.label),
            subtitle: op.subtitle ? sanitizePlainTitle(op.subtitle) : existing?.subtitle,
            kind: op.kind,
            groupId: op.groupId ?? existing?.groupId,
            emphasis: op.emphasis ?? existing?.emphasis ?? "default",
            latex: op.latex ?? existing?.latex,
            code: op.code ?? existing?.code,
            language: op.language ?? existing?.language,
            ...(existing?.turnId
              ? { turnId: existing.turnId }
              : activeTurnId
                ? { turnId: activeTurnId }
                : {}),
            pinned: existing?.pinned,
            pinnedPosition: existing?.pinnedPosition,
            userEdited: existing?.userEdited,
          },
        },
      };
    }

    case "edge": {
      const edgeId = op.id ?? `edge:${op.from}->${op.to}:${op.label ?? ""}`;
      const existing = state.edges[edgeId];
      return {
        ...state,
        edges: {
          ...state.edges,
          [edgeId]: {
            id: edgeId,
            from: op.from,
            to: op.to,
            label: op.label,
            style: op.style ?? "solid",
            ...(existing?.turnId
              ? { turnId: existing.turnId }
              : activeTurnId
                ? { turnId: activeTurnId }
                : {}),
          },
        },
      };
    }

    case "highlight":
      return {
        ...state,
        highlights: {
          ...state.highlights,
          [op.targetId]: {
            targetId: op.targetId,
            callout: op.callout,
            emphasis: op.emphasis ?? "accent",
            timestamp: Date.now(),
          },
        },
      };

    case "camera":
      return {
        ...state,
        lastCameraTarget: op.targetId ?? "all",
      };

    case "visual": {
      const existing = state.visuals?.[op.id];
      if (existing && existing.status === "ready") {
        // Never overwrite an already-painted visual during follow-up turns.
        return state;
      }
      // Deduplicate targetLabels case-insensitively on client too
      const seenLabels = new Set<string>();
      const uniqueLabels: string[] = [];
      for (const lbl of op.targetLabels) {
        const key = lbl.trim().toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ");
        if (!key || seenLabels.has(key)) continue;
        seenLabels.add(key);
        uniqueLabels.push(lbl.trim());
      }
      return {
        ...state,
        visuals: {
          ...(state.visuals ?? {}),
          [op.id]: {
            id: op.id,
            title: op.title,
            visualPrompt: op.visualPrompt,
            aspectRatio: op.aspectRatio,
            ...(op.groupId ? { groupId: op.groupId } : {}),
            targetLabels: uniqueLabels,
            status: "painting",
            ...(activeTurnId ? { turnId: activeTurnId } : {}),
            pins: [],
          },
        },
      };
    }

    case "callout":
    case "scale_note": {
      const existing = state.callouts?.[op.id];
      return {
        ...state,
        callouts: {
          ...(state.callouts ?? {}),
          [op.id]: {
            id: op.id,
            visualId: op.visualId,
            title: op.title,
            lines: op.lines,
            side: op.side ?? existing?.side ?? "right",
            emphasis: op.emphasis ?? existing?.emphasis ?? "default",
            ...(existing?.turnId
              ? { turnId: existing.turnId }
              : activeTurnId
                ? { turnId: activeTurnId }
                : {}),
            pinned: existing?.pinned,
            pinnedPosition: existing?.pinnedPosition,
          },
        },
      };
    }

    case "pin":
    case "highlight_region": {
      const visuals = state.visuals ?? {};
      // Resolve explicit visualId, or fall back to the most recently added ready visual on the board.
      const targetVisual =
        (op.visualId && visuals[op.visualId]) ||
        Object.values(visuals)
          .reverse()
          .find((v) => v.status === "ready");
      if (!targetVisual) {
        return state;
      }

      const normLabel = (s: string) =>
        s.trim().toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ");
      const incomingNorm = normLabel(op.label);

      // Deduplicate by ID OR by normalized label (prevents duplicate callout boxes like two "Head and skull" pins).
      let existingIdx = targetVisual.pins.findIndex((p) => p.id === op.id);
      if (existingIdx === -1 && incomingNorm) {
        existingIdx = targetVisual.pins.findIndex((p) => normLabel(p.label) === incomingNorm);
      }

      const existingPin = existingIdx >= 0 ? targetVisual.pins[existingIdx] : undefined;
      const nextPin: LocalizedVisualPin = {
        id: existingPin?.id ?? op.id,
        label: existingPin?.userEdited ? existingPin.label : op.label,
        anchorX: op.anchorX,
        anchorY: op.anchorY,
        side: op.side,
        ...(op.note ? { note: op.note } : existingPin?.note ? { note: existingPin.note } : {}),
        ...(existingPin?.turnId
          ? { turnId: existingPin.turnId }
          : activeTurnId
            ? { turnId: activeTurnId }
            : {}),
        revealed: true,
        ...(existingPin?.pinned ? { pinned: true } : {}),
        ...(existingPin?.pinnedPosition ? { pinnedPosition: existingPin.pinnedPosition } : {}),
        ...(existingPin?.userEdited ? { userEdited: true } : {}),
      };

      const nextPins =
        existingIdx >= 0
          ? targetVisual.pins.map((p, idx) => (idx === existingIdx ? nextPin : p))
          : [...targetVisual.pins, nextPin];

      return {
        ...state,
        visuals: {
          ...visuals,
          [targetVisual.id]: {
            ...targetVisual,
            pins: nextPins,
          },
        },
      };
    }

    case "emphasize": {
      const existing = state.emphases?.[op.id];
      return {
        ...state,
        emphases: {
          ...(state.emphases ?? {}),
          [op.id]: {
            id: op.id,
            targetId: op.targetId,
            kind: op.kind,
            color: op.color,
            ...(op.targetText ? { targetText: op.targetText } : {}),
            ...(op.anchor ? { anchor: op.anchor } : {}),
            ...(op.beatIndex !== undefined ? { beatIndex: op.beatIndex } : {}),
            ...(existing?.turnId
              ? { turnId: existing.turnId }
              : activeTurnId
                ? { turnId: activeTurnId }
                : {}),
            ...(existing?.customOffset ? { customOffset: existing.customOffset } : {}),
            ...(existing?.customStrokeColor
              ? { customStrokeColor: existing.customStrokeColor }
              : {}),
            ...(existing?.userDeleted ? { userDeleted: existing.userDeleted } : {}),
          },
        },
      };
    }

    case "section_pill": {
      const existing = state.sectionPills?.[op.id];
      return {
        ...state,
        sectionPills: {
          ...(state.sectionPills ?? {}),
          [op.id]: {
            id: op.id,
            title: sanitizePlainTitle(op.title),
            targetId: op.targetId,
            tone: op.tone,
            ...(existing?.turnId
              ? { turnId: existing.turnId }
              : activeTurnId
                ? { turnId: activeTurnId }
                : {}),
          },
        },
      };
    }

    case "takeaway": {
      const existing = state.nodes[op.id];
      const nextNodes: SemanticGraphState["nodes"] = {
        ...state.nodes,
        [op.id]: {
          id: op.id,
          label: existing?.userEdited ? existing.label : sanitizePlainTitle(op.heading),
          subtitle: sanitizePlainTitle(op.body),
          kind: "takeaway",
          groupId: op.groupId ?? existing?.groupId,
          emphasis: op.tone === "cobalt" ? "accent" : "primary",
          takeawayTone: op.tone,
          ...(existing?.turnId
            ? { turnId: existing.turnId }
            : activeTurnId
              ? { turnId: activeTurnId }
              : {}),
          pinned: existing?.pinned,
          pinnedPosition: existing?.pinnedPosition,
          userEdited: existing?.userEdited,
        },
      };
      const nextSectionPills = op.pillTitle
        ? {
            ...(state.sectionPills ?? {}),
            [`pill_${op.id}`]: {
              id: `pill_${op.id}`,
              title: sanitizePlainTitle(op.pillTitle),
              targetId: op.id,
              tone: op.tone === "cobalt" ? ("cobalt" as const) : ("vermilion" as const),
              ...(activeTurnId ? { turnId: activeTurnId } : {}),
            },
          }
        : state.sectionPills;

      return {
        ...state,
        nodes: nextNodes,
        ...(nextSectionPills ? { sectionPills: nextSectionPills } : {}),
      };
    }
  }
}
