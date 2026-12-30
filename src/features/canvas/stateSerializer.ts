import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { SemanticGraphState } from "../../lib/dsl/schema";

function isSkemaManagedElement(el: ExcalidrawElement): boolean {
  const custom = el.customData as { skemaManaged?: boolean } | undefined;
  if (custom?.skemaManaged) {
    return true;
  }
  if (typeof el.id === "string" && el.id.startsWith("skema-")) {
    return true;
  }
  if (
    el.type === "text" &&
    typeof el.containerId === "string" &&
    el.containerId.startsWith("skema-")
  ) {
    return true;
  }
  return false;
}

function getSemanticIdFromElement(el: ExcalidrawElement): string | null {
  const custom = el.customData as { semanticId?: unknown } | undefined;
  return typeof custom?.semanticId === "string" && custom.semanticId.length > 0
    ? custom.semanticId
    : null;
}

export interface VisibleBoardStateDiff {
  readonly title: string;
  readonly visibleNodeIds: readonly string[];
  readonly nodes: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly kind: string;
    readonly groupId?: string;
    readonly pinned?: boolean;
    readonly userEdited?: boolean;
  }>;
  readonly groups: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
  }>;
  readonly visuals: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly status: string;
    readonly pins: ReadonlyArray<{
      readonly id: string;
      readonly label: string;
      readonly note?: string;
    }>;
  }>;
  readonly callouts: ReadonlyArray<{
    readonly id: string;
    readonly visualId: string;
    readonly title: string;
  }>;
  readonly edges: ReadonlyArray<{
    readonly from: string;
    readonly to: string;
    readonly label?: string;
    readonly style: string;
  }>;
  readonly selectedNodeIds: readonly string[];
  readonly userManualNotes: readonly string[];
  readonly freehandStrokeCount: number;
}

/**
 * Serializes ONLY what is currently rendered and non-deleted on the Excalidraw canvas
 * so every follow-up turn sees accurate visible state without stale unrendered queue items.
 */
export function serializeVisibleBoardDiff(
  graph: SemanticGraphState,
  canvasElements: readonly ExcalidrawElement[],
  selectedElementIds: Record<string, boolean> = {},
  circledNodeIds: readonly string[] = []
): VisibleBoardStateDiff {
  const visibleElements = canvasElements.filter((el) => !el.isDeleted);
  const renderedSemanticIds = new Set<string>();
  const selectedNodeIdSet = new Set<string>(circledNodeIds);
  const userManualNotes: string[] = [];
  let freehandStrokeCount = 0;

  const pinIdSet = new Set<string>();
  for (const vis of Object.values(graph.visuals ?? {})) {
    for (const pin of vis.pins) {
      if (pin.revealed !== false) {
        pinIdSet.add(pin.id);
      }
    }
  }

  for (const el of visibleElements) {
    if (el.type === "freedraw") {
      freehandStrokeCount += 1;
    }

    const semanticId = getSemanticIdFromElement(el);
    if (semanticId) {
      renderedSemanticIds.add(semanticId);
      if (
        selectedElementIds[el.id] &&
        (graph.nodes[semanticId] ||
          pinIdSet.has(semanticId) ||
          graph.visuals?.[semanticId] ||
          graph.callouts?.[semanticId])
      ) {
        selectedNodeIdSet.add(semanticId);
      }
    } else if (!isSkemaManagedElement(el) && el.type === "text" && el.text.trim()) {
      userManualNotes.push(el.text.trim().slice(0, 140));
    }
  }

  // If canvas is headless/unmounted (e.g., automated state tests), fall back to graph keys.
  const effectiveVisibleIds =
    visibleElements.length > 0
      ? renderedSemanticIds
      : new Set<string>([
          ...Object.keys(graph.nodes),
          ...Object.keys(graph.groups),
          ...Object.keys(graph.visuals ?? {}),
          ...Object.keys(graph.callouts ?? {}),
          ...Array.from(pinIdSet),
        ]);

  const nodes = Object.values(graph.nodes)
    .filter((node) => effectiveVisibleIds.has(node.id))
    .map((node) => ({
      id: node.id,
      label: node.label,
      kind: node.kind,
      ...(node.groupId ? { groupId: node.groupId } : {}),
      ...(node.pinned ? { pinned: true } : {}),
      ...(node.userEdited ? { userEdited: true } : {}),
    }));

  const visuals = Object.values(graph.visuals ?? {})
    .filter((vis) => effectiveVisibleIds.has(vis.id))
    .map((vis) => ({
      id: vis.id,
      title: vis.title,
      status: vis.status,
      pins: vis.pins
        .filter((pin) => pin.revealed !== false && effectiveVisibleIds.has(pin.id))
        .map((pin) => ({
          id: pin.id,
          label: pin.label,
          ...(pin.note ? { note: pin.note } : {}),
        })),
    }));

  const callouts = Object.values(graph.callouts ?? {})
    .filter((card) => effectiveVisibleIds.has(card.id))
    .map((card) => ({
      id: card.id,
      visualId: card.visualId,
      title: card.title,
    }));

  const visibleEndpointIdSet = new Set<string>(nodes.map((n) => n.id));
  for (const vis of visuals) {
    visibleEndpointIdSet.add(vis.id);
    for (const pin of vis.pins) {
      visibleEndpointIdSet.add(pin.id);
    }
  }
  for (const card of callouts) {
    visibleEndpointIdSet.add(card.id);
  }

  const groups = Object.values(graph.groups)
    .filter((group) => effectiveVisibleIds.has(group.id))
    .map((group) => ({ id: group.id, title: group.title }));

  const edges = Object.values(graph.edges)
    .filter(
      (edge) =>
        visibleEndpointIdSet.has(edge.from) && visibleEndpointIdSet.has(edge.to)
    )
    .map((edge) => ({
      from: edge.from,
      to: edge.to,
      ...(edge.label ? { label: edge.label } : {}),
      style: edge.style,
    }));

  return {
    title: graph.title,
    visibleNodeIds: Array.from(visibleEndpointIdSet),
    nodes,
    groups,
    visuals,
    callouts,
    edges,
    selectedNodeIds: Array.from(selectedNodeIdSet),
    userManualNotes: userManualNotes.slice(0, 10),
    freehandStrokeCount,
  };
}
