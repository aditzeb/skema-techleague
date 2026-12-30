import ELK, { type ElkExtendedEdge, type ElkNode } from "elkjs/lib/elk.bundled.js";
import type {
  LocalizedVisualPin,
  SemanticGraphState,
  SemanticNode,
  SemanticVisual,
} from "../dsl/schema";
import {
  measureHighlightCallout,
  measureSemanticCallout,
  measureSemanticNode,
  measureSemanticVisual,
  measureVisualPin,
  type MeasuredBox,
  type MeasuredVisualBox,
} from "./measure";

export interface LayoutBox {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface VisualLayoutBox extends LayoutBox {
  readonly artworkBox: LayoutBox;
  readonly pinBoxes: Record<string, LayoutBox>;
}

export interface LayoutPoint {
  readonly x: number;
  readonly y: number;
}

export interface LayoutEdgeRoute {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly points: readonly LayoutPoint[];
}

export interface LayoutResult {
  readonly nodes: Record<string, LayoutBox>;
  readonly groups: Record<string, LayoutBox>;
  readonly visuals: Record<string, VisualLayoutBox>;
  readonly callouts: Record<string, LayoutBox>;
  readonly highlightCallouts?: Record<string, LayoutBox>;
  readonly edges: Record<string, LayoutEdgeRoute>;
  readonly measurements: Record<string, MeasuredBox>;
}

const elk = new ELK();

const MIN_CLEARANCE = 34;
const GROUP_PAD_TOP = 56;
const GROUP_PAD_SIDE = 34;
const GROUP_PAD_BOTTOM = 34;
const GROUP_HORIZONTAL_GAP = 132; // Generous horizontal breathing room between phase groups
const PIN_VERTICAL_GAP = 16;
const CALLOUT_CARD_GAP = 22;
const CALLOUT_VISUAL_MARGIN = 40;
const HIGHLIGHT_CALLOUT_GAP = 24;

function boxesOverlap(a: LayoutBox, b: LayoutBox, gap = MIN_CLEARANCE): boolean {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

/**
 * Computes non-overlapping, non-crossing gutter positions for revealed pins around a visual.
 * Sorting pins by anchorY on each margin guarantees leader lines never cross each other.
 */
function layoutVisualPins(
  visual: SemanticVisual,
  compositeBox: LayoutBox,
  measured: MeasuredVisualBox
): VisualLayoutBox {
  const artworkBox: LayoutBox = {
    id: visual.id,
    x: Math.round(compositeBox.x + measured.leftGutter),
    y: Math.round(compositeBox.y + measured.headerHeight),
    width: measured.artworkWidth,
    height: measured.artworkHeight,
  };

  const pinBoxes: Record<string, LayoutBox> = {};
  const revealedPins = visual.pins.filter((pin) => pin.revealed !== false);

  for (const side of ["left", "right"] as const) {
    const sidePins = revealedPins
      .filter((p) => p.side === side)
      .sort((a, b) => a.anchorY - b.anchorY);

    if (sidePins.length === 0) continue;

    const autoPins = sidePins.filter((p) => !(p.pinned && p.pinnedPosition));
    const pinnedPins = sidePins.filter((p) => Boolean(p.pinned && p.pinnedPosition));

    // Place user-dragged pins at their exact manual coordinates.
    for (const pin of pinnedPins) {
      const dim = measureVisualPin(pin);
      pinBoxes[pin.id] = {
        id: pin.id,
        x: Math.round(pin.pinnedPosition!.x),
        y: Math.round(pin.pinnedPosition!.y),
        width: dim.width,
        height: dim.height,
      };
    }

    if (autoPins.length === 0) continue;

    // Initial desired vertical center aligns directly with the pin's normalized anchorY on the artwork.
    const items = autoPins.map((pin) => {
      const dim = measureVisualPin(pin);
      const targetY = artworkBox.y + pin.anchorY * artworkBox.height - dim.height / 2;
      return {
        pin,
        width: dim.width,
        height: dim.height,
        y: Math.round(targetY),
      };
    });

    // Top-to-bottom sweep prevents any two pins on the same side from overlapping.
    const topLimit = compositeBox.y + measured.headerHeight - 8;
    if (items[0].y < topLimit) {
      items[0].y = topLimit;
    }
    for (let i = 1; i < items.length; i += 1) {
      const minY = items[i - 1].y + items[i - 1].height + PIN_VERTICAL_GAP;
      if (items[i].y < minY) {
        items[i].y = minY;
      }
    }

    // Gentle bottom-up rebalance if the stack drifted below the artwork bottom while room remains above.
    const bottomLimit = compositeBox.y + compositeBox.height - measured.bottomPad;
    const last = items[items.length - 1];
    const overflow = last.y + last.height - bottomLimit;
    if (overflow > 0) {
      const shiftUp = Math.min(overflow, Math.max(0, items[0].y - topLimit));
      if (shiftUp > 0) {
        for (const item of items) {
          item.y = Math.round(item.y - shiftUp);
        }
      }
    }

    for (const item of items) {
      const x =
        side === "left"
          ? Math.round(compositeBox.x)
          : Math.round(artworkBox.x + artworkBox.width + (measured.rightGutter - item.width));
      pinBoxes[item.pin.id] = {
        id: item.pin.id,
        x,
        y: Math.round(item.y),
        width: item.width,
        height: item.height,
      };
    }
  }

  return {
    ...compositeBox,
    artworkBox,
    pinBoxes,
  };
}

function resolveNonPinnedCollisions(
  nodeBoxes: Record<string, LayoutBox>,
  visualBoxes: Record<string, LayoutBox>,
  nodes: Record<string, SemanticNode>,
  visuals: Record<string, SemanticVisual>
): {
  readonly nodes: Record<string, LayoutBox>;
  readonly visuals: Record<string, LayoutBox>;
} {
  const combined: Record<string, LayoutBox> = {};
  const pinnedKeys: string[] = [];
  const movableKeys: string[] = [];

  for (const [id, box] of Object.entries(visualBoxes)) {
    const key = `visual::${id}`;
    const vis = visuals[id];
    if (vis?.pinned && vis.pinnedPosition) {
      combined[key] = {
        ...box,
        x: Math.round(vis.pinnedPosition.x),
        y: Math.round(vis.pinnedPosition.y),
      };
      pinnedKeys.push(key);
    } else {
      combined[key] = box;
      movableKeys.push(key);
    }
  }

  for (const [id, box] of Object.entries(nodeBoxes)) {
    const key = `node::${id}`;
    const node = nodes[id];
    if (node?.pinned && node.pinnedPosition) {
      combined[key] = {
        ...box,
        x: Math.round(node.pinnedPosition.x),
        y: Math.round(node.pinnedPosition.y),
      };
      pinnedKeys.push(key);
    } else {
      combined[key] = box;
      movableKeys.push(key);
    }
  }

  const fixedSoFar = [...pinnedKeys];
  for (const key of movableKeys) {
    let candidate = combined[key];
    let guard = 0;

    while (guard < 80) {
      const collidingKey = fixedSoFar.find((otherKey) =>
        boxesOverlap(candidate, combined[otherKey], MIN_CLEARANCE)
      );
      if (!collidingKey) {
        break;
      }
      const blocker = combined[collidingKey];
      const shiftDownY = blocker.y + blocker.height + MIN_CLEARANCE;
      const shiftRightX = blocker.x + blocker.width + MIN_CLEARANCE;
      const deltaDown = Math.abs(shiftDownY - candidate.y);
      const deltaRight = Math.abs(shiftRightX - candidate.x);

      if (deltaDown <= deltaRight) {
        candidate = { ...candidate, y: Math.round(shiftDownY) };
      } else {
        candidate = { ...candidate, x: Math.round(shiftRightX) };
      }
      guard += 1;
    }

    combined[key] = candidate;
    fixedSoFar.push(key);
  }

  const resolvedNodes: Record<string, LayoutBox> = {};
  const resolvedVisuals: Record<string, LayoutBox> = {};
  for (const [key, box] of Object.entries(combined)) {
    if (key.startsWith("visual::")) {
      resolvedVisuals[key.slice("visual::".length)] = box;
    } else if (key.startsWith("node::")) {
      resolvedNodes[key.slice("node::".length)] = box;
    }
  }

  return { nodes: resolvedNodes, visuals: resolvedVisuals };
}

function layoutCalloutCards(
  graph: SemanticGraphState,
  visualLayouts: Record<string, VisualLayoutBox>,
  nodeBoxes: Record<string, LayoutBox>
): Record<string, LayoutBox> {
  const calloutBoxes: Record<string, LayoutBox> = {};
  const occupied: LayoutBox[] = [
    ...Object.values(nodeBoxes),
    ...Object.values(visualLayouts),
  ];

  const byVisualAndSide = new Map<string, string[]>();
  for (const callout of Object.values(graph.callouts ?? {})) {
    const key = `${callout.visualId}::${callout.side}`;
    const list = byVisualAndSide.get(key) ?? [];
    list.push(callout.id);
    byVisualAndSide.set(key, list);
  }

  for (const [, calloutIds] of byVisualAndSide.entries()) {
    let cursorY = 0;
    let cursorX = 0;

    for (let idx = 0; idx < calloutIds.length; idx += 1) {
      const card = graph.callouts[calloutIds[idx]];
      if (!card) continue;
      const dim = measureSemanticCallout(card);

      if (card.pinned && card.pinnedPosition) {
        const pinnedBox: LayoutBox = {
          id: card.id,
          x: Math.round(card.pinnedPosition.x),
          y: Math.round(card.pinnedPosition.y),
          width: dim.width,
          height: dim.height,
        };
        calloutBoxes[card.id] = pinnedBox;
        occupied.push(pinnedBox);
        continue;
      }

      const parentVis = visualLayouts[card.visualId];
      let x = 60;
      let y = 120;

      if (parentVis) {
        if (card.side === "right") {
          x = Math.round(parentVis.x + parentVis.width + CALLOUT_VISUAL_MARGIN);
          y = idx === 0 ? Math.round(parentVis.y + 38) : cursorY;
        } else if (card.side === "left") {
          x = Math.round(parentVis.x - dim.width - CALLOUT_VISUAL_MARGIN);
          y = idx === 0 ? Math.round(parentVis.y + 38) : cursorY;
        } else {
          // bottom
          x = idx === 0 ? Math.round(parentVis.artworkBox.x) : cursorX;
          y = Math.round(parentVis.y + parentVis.height + CALLOUT_VISUAL_MARGIN);
        }
      }

      let candidate: LayoutBox = {
        id: card.id,
        x,
        y,
        width: dim.width,
        height: dim.height,
      };

      let guard = 0;
      while (guard < 40) {
        const blocker = occupied.find((other) => boxesOverlap(candidate, other, 18));
        if (!blocker) break;
        if (card.side === "bottom") {
          candidate = { ...candidate, x: Math.round(blocker.x + blocker.width + CALLOUT_CARD_GAP) };
        } else {
          candidate = { ...candidate, y: Math.round(blocker.y + blocker.height + CALLOUT_CARD_GAP) };
        }
        guard += 1;
      }

      calloutBoxes[card.id] = candidate;
      occupied.push(candidate);
      cursorY = candidate.y + candidate.height + CALLOUT_CARD_GAP;
      cursorX = candidate.x + candidate.width + CALLOUT_CARD_GAP;
    }
  }

  return calloutBoxes;
}

function recomputeGroupBounds(
  graph: SemanticGraphState,
  nodeBoxes: Record<string, LayoutBox>,
  visualBoxes: Record<string, VisualLayoutBox>,
  elkGroupBoxes: Record<string, LayoutBox>
): Record<string, LayoutBox> {
  const result: Record<string, LayoutBox> = {};

  for (const groupId of Object.keys(graph.groups)) {
    const childNodes = Object.values(graph.nodes).filter((node) => node.groupId === groupId);
    const childVisuals = Object.values(graph.visuals ?? {}).filter(
      (vis) => vis.groupId === groupId
    );

    if (childNodes.length === 0 && childVisuals.length === 0) {
      const fallback = elkGroupBoxes[groupId];
      result[groupId] = fallback ?? {
        id: groupId,
        x: 60,
        y: 120,
        width: 280,
        height: 180,
      };
      continue;
    }

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    for (const child of childNodes) {
      const box = nodeBoxes[child.id];
      if (!box) continue;
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.width);
      maxY = Math.max(maxY, box.y + box.height);
    }

    for (const vis of childVisuals) {
      const box = visualBoxes[vis.id];
      if (!box) continue;
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.width);
      maxY = Math.max(maxY, box.y + box.height);
    }

    if (Number.isFinite(minX)) {
      result[groupId] = {
        id: groupId,
        x: Math.round(minX - GROUP_PAD_SIDE),
        y: Math.round(minY - GROUP_PAD_TOP),
        width: Math.round(maxX - minX + GROUP_PAD_SIDE * 2),
        height: Math.round(maxY - minY + GROUP_PAD_TOP + GROUP_PAD_BOTTOM),
      };
    }
  }

  return result;
}

function buildEdgeRoute(fromBox: LayoutBox, toBox: LayoutBox): LayoutPoint[] {
  const fromCenterX = fromBox.x + fromBox.width / 2;
  const fromCenterY = fromBox.y + fromBox.height / 2;
  const toCenterX = toBox.x + toBox.width / 2;
  const toCenterY = toBox.y + toBox.height / 2;

  const dx = toCenterX - fromCenterX;
  const dy = toCenterY - fromCenterY;

  if (Math.abs(dx) >= Math.abs(dy)) {
    const startX = dx >= 0 ? fromBox.x + fromBox.width : fromBox.x;
    const endX = dx >= 0 ? toBox.x : toBox.x + toBox.width;
    const midX = Math.round((startX + endX) / 2);
    if (Math.abs(fromCenterY - toCenterY) < 12) {
      return [
        { x: startX, y: fromCenterY },
        { x: endX, y: toCenterY },
      ];
    }
    return [
      { x: startX, y: fromCenterY },
      { x: midX, y: fromCenterY },
      { x: midX, y: toCenterY },
      { x: endX, y: toCenterY },
    ];
  }

  const startY = dy >= 0 ? fromBox.y + fromBox.height : fromBox.y;
  const endY = dy >= 0 ? toBox.y : toBox.y + toBox.height;
  const midY = Math.round((startY + endY) / 2);
  if (Math.abs(fromCenterX - toCenterX) < 12) {
    return [
      { x: fromCenterX, y: startY },
      { x: toCenterX, y: endY },
    ];
  }
  return [
    { x: fromCenterX, y: startY },
    { x: fromCenterX, y: midY },
    { x: toCenterX, y: midY },
    { x: toCenterX, y: endY },
  ];
}

/**
 * Two-stage deterministic ELK.js layout supporting semantic nodes, groups,
 * painted visuals (with left/right callout gutters reserved in ELK bounds),
 * sorted non-crossing callout pins, and architectural side-note callout cards.
 */
export async function computeDeterministicLayout(
  graph: SemanticGraphState,
  preferredUngroupedDirection: "RIGHT" | "DOWN" = "RIGHT"
): Promise<LayoutResult> {
  const measurements: Record<string, MeasuredBox> = {};
  const visualMeasurements: Record<string, MeasuredVisualBox> = {};
  const nodeList = Object.values(graph.nodes);
  const groupList = Object.values(graph.groups);
  const visualList = Object.values(graph.visuals ?? {});

  for (const node of nodeList) {
    measurements[node.id] = measureSemanticNode(node);
  }
  for (const visual of visualList) {
    visualMeasurements[visual.id] = measureSemanticVisual(visual);
  }

  if (nodeList.length === 0 && groupList.length === 0 && visualList.length === 0) {
    return {
      nodes: {},
      groups: {},
      visuals: {},
      callouts: {},
      edges: {},
      measurements,
    };
  }

  // Map pin IDs back to their parent visual ELK ID so branches off a callout pin
  // automatically lay out cleanly adjacent to the visual without overlapping it.
  const pinToVisualId = new Map<string, string>();
  for (const visual of visualList) {
    for (const pin of visual.pins) {
      pinToVisualId.set(pin.id, visual.id);
    }
  }

  const resolveElkEntityId = (semanticId: string): string | null => {
    if (graph.nodes[semanticId]) return semanticId;
    if (graph.visuals?.[semanticId]) return `visual::${semanticId}`;
    const parentVis = pinToVisualId.get(semanticId);
    if (parentVis) return `visual::${parentVis}`;
    return null;
  };

  const rawNodeBoxes: Record<string, LayoutBox> = {};
  const rawVisualBoxes: Record<string, LayoutBox> = {};
  const rawGroupBoxes: Record<string, LayoutBox> = {};

  if (groupList.length > 0) {
    const internalLayouts = new Map<
      string,
      {
        readonly width: number;
        readonly height: number;
        readonly localNodes: Record<string, LayoutBox>;
        readonly localVisuals: Record<string, LayoutBox>;
      }
    >();

    const groupIdSet = new Set(groupList.map((g) => g.id));

    for (const group of groupList) {
      const childNodes = nodeList.filter((node) => node.groupId === group.id);
      const childVisuals = visualList.filter((vis) => vis.groupId === group.id);

      if (childNodes.length === 0 && childVisuals.length === 0) {
        internalLayouts.set(group.id, {
          width: 280,
          height: 160,
          localNodes: {},
          localVisuals: {},
        });
        continue;
      }

      const memberElkIds = new Set<string>([
        ...childNodes.map((n) => n.id),
        ...childVisuals.map((v) => `visual::${v.id}`),
      ]);

      const intraEdges: ElkExtendedEdge[] = [];
      for (const edge of Object.values(graph.edges)) {
        const src = resolveElkEntityId(edge.from);
        const dst = resolveElkEntityId(edge.to);
        if (src && dst && src !== dst && memberElkIds.has(src) && memberElkIds.has(dst)) {
          intraEdges.push({
            id: edge.id,
            sources: [src],
            targets: [dst],
          });
        }
      }

      const groupSubgraph: ElkNode = {
        id: `sub::${group.id}`,
        layoutOptions: {
          "elk.algorithm": "layered",
          "elk.direction": "DOWN",
          "elk.edgeRouting": "ORTHOGONAL",
          "elk.spacing.nodeNode": "52",
          "elk.layered.spacing.nodeNodeBetweenLayers": "68",
          "elk.layered.spacing.edgeNodeBetweenLayers": "42",
          "elk.spacing.edgeNode": "38",
          "elk.spacing.edgeEdge": "26",
          "elk.padding": `[top=${GROUP_PAD_TOP},left=${GROUP_PAD_SIDE},bottom=${GROUP_PAD_BOTTOM},right=${GROUP_PAD_SIDE}]`,
        },
        children: [
          ...childNodes.map((node) => ({
            id: node.id,
            width: measurements[node.id].width,
            height: measurements[node.id].height,
          })),
          ...childVisuals.map((vis) => ({
            id: `visual::${vis.id}`,
            width: visualMeasurements[vis.id].totalWidth,
            height: visualMeasurements[vis.id].totalHeight,
          })),
        ],
        edges: intraEdges,
      };

      const laidOutSub = await elk.layout(groupSubgraph);
      const localNodes: Record<string, LayoutBox> = {};
      const localVisuals: Record<string, LayoutBox> = {};

      for (const child of laidOutSub.children ?? []) {
        if (child.id.startsWith("visual::")) {
          const visId = child.id.slice("visual::".length);
          localVisuals[visId] = {
            id: visId,
            x: Math.round(child.x ?? GROUP_PAD_SIDE),
            y: Math.round(child.y ?? GROUP_PAD_TOP),
            width: Math.round(child.width ?? visualMeasurements[visId].totalWidth),
            height: Math.round(child.height ?? visualMeasurements[visId].totalHeight),
          };
        } else {
          localNodes[child.id] = {
            id: child.id,
            x: Math.round(child.x ?? GROUP_PAD_SIDE),
            y: Math.round(child.y ?? GROUP_PAD_TOP),
            width: Math.round(child.width ?? measurements[child.id].width),
            height: Math.round(child.height ?? measurements[child.id].height),
          };
        }
      }

      internalLayouts.set(group.id, {
        width: Math.round(Math.max(260, laidOutSub.width ?? 300)),
        height: Math.round(Math.max(160, laidOutSub.height ?? 200)),
        localNodes,
        localVisuals,
      });
    }

    const ungroupedNodes = nodeList.filter(
      (node) => !node.groupId || !groupIdSet.has(node.groupId)
    );
    const ungroupedVisuals = visualList.filter(
      (vis) => !vis.groupId || !groupIdSet.has(vis.groupId)
    );

    const topChildren: ElkNode[] = [
      ...groupList.map((group) => {
        const sub = internalLayouts.get(group.id);
        return {
          id: `group::${group.id}`,
          width: sub?.width ?? 280,
          height: sub?.height ?? 180,
        };
      }),
      ...ungroupedVisuals.map((vis) => ({
        id: `visual::${vis.id}`,
        width: visualMeasurements[vis.id].totalWidth,
        height: visualMeasurements[vis.id].totalHeight,
      })),
      ...ungroupedNodes.map((node) => ({
        id: node.id,
        width: measurements[node.id].width,
        height: measurements[node.id].height,
      })),
    ];

    const resolveTopOwner = (semanticId: string): string | null => {
      const node = graph.nodes[semanticId];
      if (node) {
        return node.groupId && groupIdSet.has(node.groupId)
          ? `group::${node.groupId}`
          : node.id;
      }
      const visId = graph.visuals?.[semanticId] ? semanticId : pinToVisualId.get(semanticId);
      if (visId) {
        const vis = graph.visuals[visId];
        return vis.groupId && groupIdSet.has(vis.groupId)
          ? `group::${vis.groupId}`
          : `visual::${vis.id}`;
      }
      return null;
    };

    const metaEdgeSet = new Set<string>();
    const topEdges: ElkExtendedEdge[] = [];
    for (const edge of Object.values(graph.edges)) {
      const srcTop = resolveTopOwner(edge.from);
      const dstTop = resolveTopOwner(edge.to);
      if (!srcTop || !dstTop || srcTop === dstTop) continue;
      const key = `${srcTop}->${dstTop}`;
      if (metaEdgeSet.has(key)) continue;
      metaEdgeSet.add(key);
      topEdges.push({
        id: `meta::${key}`,
        sources: [srcTop],
        targets: [dstTop],
      });
    }

    if (groupList.length > 1) {
      const connectedGroupIds = new Set<string>();
      for (const edge of topEdges) {
        connectedGroupIds.add(edge.sources[0]);
        connectedGroupIds.add(edge.targets[0]);
      }
      for (let i = 0; i < groupList.length - 1; i += 1) {
        const currTop = `group::${groupList[i].id}`;
        const nextTop = `group::${groupList[i + 1].id}`;
        if (!connectedGroupIds.has(nextTop)) {
          topEdges.push({
            id: `order::${currTop}->${nextTop}`,
            sources: [currTop],
            targets: [nextTop],
          });
        }
      }
    }

    const topRoot: ElkNode = {
      id: "skema-root-horizontal",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": "RIGHT",
        "elk.edgeRouting": "ORTHOGONAL",
        "elk.layered.spacing.nodeNodeBetweenLayers": String(GROUP_HORIZONTAL_GAP),
        "elk.spacing.nodeNode": "68",
        "elk.spacing.componentComponent": String(GROUP_HORIZONTAL_GAP),
        "elk.aspectRatio": "2.6",
        "elk.padding": "[top=60,left=60,bottom=60,right=60]",
      },
      children: topChildren,
      edges: topEdges,
    };

    const laidOutTop = await elk.layout(topRoot);

    for (const item of laidOutTop.children ?? []) {
      const absX = Math.round(item.x ?? 60);
      const absY = Math.round(item.y ?? 60);
      const width = Math.round(item.width ?? 240);
      const height = Math.round(item.height ?? 140);

      if (item.id.startsWith("group::")) {
        const groupId = item.id.slice("group::".length);
        rawGroupBoxes[groupId] = { id: groupId, x: absX, y: absY, width, height };
        const sub = internalLayouts.get(groupId);
        if (sub) {
          for (const [nodeId, localBox] of Object.entries(sub.localNodes)) {
            rawNodeBoxes[nodeId] = {
              id: nodeId,
              x: absX + localBox.x,
              y: absY + localBox.y,
              width: localBox.width,
              height: localBox.height,
            };
          }
          for (const [visId, localBox] of Object.entries(sub.localVisuals)) {
            rawVisualBoxes[visId] = {
              id: visId,
              x: absX + localBox.x,
              y: absY + localBox.y,
              width: localBox.width,
              height: localBox.height,
            };
          }
        }
      } else if (item.id.startsWith("visual::")) {
        const visId = item.id.slice("visual::".length);
        rawVisualBoxes[visId] = { id: visId, x: absX, y: absY, width, height };
      } else {
        rawNodeBoxes[item.id] = { id: item.id, x: absX, y: absY, width, height };
      }
    }
  } else {
    const effectiveDirection: "RIGHT" | "DOWN" =
      nodeList.length > 5 || visualList.length > 0 ? "RIGHT" : preferredUngroupedDirection;

    const elkEdges: ElkExtendedEdge[] = [];
    for (const edge of Object.values(graph.edges)) {
      const src = resolveElkEntityId(edge.from);
      const dst = resolveElkEntityId(edge.to);
      if (src && dst && src !== dst) {
        elkEdges.push({
          id: edge.id,
          sources: [src],
          targets: [dst],
        });
      }
    }

    const rootGraph: ElkNode = {
      id: "skema-root-flat",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": effectiveDirection,
        "elk.edgeRouting": "ORTHOGONAL",
        "elk.spacing.nodeNode": "58",
        "elk.layered.spacing.nodeNodeBetweenLayers": "108",
        "elk.layered.spacing.edgeNodeBetweenLayers": "44",
        "elk.spacing.edgeNode": "40",
        "elk.spacing.edgeEdge": "26",
        "elk.spacing.componentComponent": "88",
        "elk.padding": "[top=60,left=60,bottom=60,right=60]",
      },
      children: [
        ...visualList.map((vis) => ({
          id: `visual::${vis.id}`,
          width: visualMeasurements[vis.id].totalWidth,
          height: visualMeasurements[vis.id].totalHeight,
        })),
        ...nodeList.map((node) => ({
          id: node.id,
          width: measurements[node.id].width,
          height: measurements[node.id].height,
        })),
      ],
      edges: elkEdges,
    };

    const laidOut = await elk.layout(rootGraph);
    for (const child of laidOut.children ?? []) {
      if (child.id.startsWith("visual::")) {
        const visId = child.id.slice("visual::".length);
        rawVisualBoxes[visId] = {
          id: visId,
          x: Math.round(child.x ?? 60),
          y: Math.round(child.y ?? 60),
          width: Math.round(child.width ?? visualMeasurements[visId].totalWidth),
          height: Math.round(child.height ?? visualMeasurements[visId].totalHeight),
        };
      } else {
        rawNodeBoxes[child.id] = {
          id: child.id,
          x: Math.round(child.x ?? 60),
          y: Math.round(child.y ?? 60),
          width: Math.round(child.width ?? measurements[child.id].width),
          height: Math.round(child.height ?? measurements[child.id].height),
        };
      }
    }
  }

  // Reposition unpinned follow-up branches originating from a visual callout pin so the
  // branch sits cleanly adjacent to that pin's side (left or right) and Quick check docks at its tail.
  const pinMetaById = new Map<string, { readonly visualId: string; readonly side: "left" | "right" }>();
  for (const vis of visualList) {
    for (const pin of vis.pins) {
      pinMetaById.set(pin.id, { visualId: vis.id, side: pin.side });
    }
  }

  for (const edge of Object.values(graph.edges)) {
    const pinMeta = pinMetaById.get(edge.from);
    if (!pinMeta) continue;
    const parentVisBox = rawVisualBoxes[pinMeta.visualId];
    if (!parentVisBox || !rawNodeBoxes[edge.to]) continue;

    // Collect downstream unpinned nodes reachable from edge.to
    const branchIds: string[] = [];
    const visited = new Set<string>();
    const queue = [edge.to];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr) || !rawNodeBoxes[curr]) continue;
      visited.add(curr);
      if (graph.nodes[curr]?.pinned) continue;
      branchIds.push(curr);
      for (const outEdge of Object.values(graph.edges)) {
        if (outEdge.from === curr && rawNodeBoxes[outEdge.to] && !visited.has(outEdge.to)) {
          queue.push(outEdge.to);
        }
      }
    }
    if (branchIds.length === 0) continue;

    // Keep Quick check / quiz note cards docked neatly at the end of the branch
    const quizRegex = /quiz|quick check|cek pemahaman|selbstcheck|kuis/i;
    branchIds.sort((a, b) => {
      const aQuiz =
        graph.nodes[a]?.kind === "note" && quizRegex.test(graph.nodes[a]?.label ?? "") ? 1 : 0;
      const bQuiz =
        graph.nodes[b]?.kind === "note" && quizRegex.test(graph.nodes[b]?.label ?? "") ? 1 : 0;
      return aQuiz - bQuiz;
    });

    const maxBranchW = Math.max(...branchIds.map((id) => rawNodeBoxes[id].width));
    const branchX =
      pinMeta.side === "left"
        ? Math.round(parentVisBox.x - maxBranchW - 96)
        : Math.round(parentVisBox.x + parentVisBox.width + 96);

    let cursorY = Math.round(parentVisBox.y + 42);
    for (const nid of branchIds) {
      const box = rawNodeBoxes[nid];
      rawNodeBoxes[nid] = {
        ...box,
        x: branchX,
        y: cursorY,
      };
      cursorY += box.height + 36;
    }
  }

  // Preserve pinned user drags and guarantee zero collisions between nodes and visuals.
  const collisionFree = resolveNonPinnedCollisions(
    rawNodeBoxes,
    rawVisualBoxes,
    graph.nodes,
    graph.visuals ?? {}
  );

  // Lay out sorted non-crossing callout pins around every visual.
  const finalVisuals: Record<string, VisualLayoutBox> = {};
  const allPinBoxes: Record<string, LayoutBox> = {};
  for (const visual of visualList) {
    const compositeBox = collisionFree.visuals[visual.id];
    const measured = visualMeasurements[visual.id];
    if (!compositeBox || !measured) continue;
    const visLayout = layoutVisualPins(visual, compositeBox, measured);
    finalVisuals[visual.id] = visLayout;
    for (const [pinId, pBox] of Object.entries(visLayout.pinBoxes)) {
      allPinBoxes[pinId] = pBox;
    }
  }

  // Position side-note callout cards beside/below their parent visual with zero overlap.
  const finalCallouts = layoutCalloutCards(graph, finalVisuals, collisionFree.nodes);
  const finalGroups = recomputeGroupBounds(
    graph,
    collisionFree.nodes,
    finalVisuals,
    rawGroupBoxes
  );

  // Place inline highlight callouts cleanly TO THE SIDE of their target node
  // (strictly outside vertical incoming/outgoing arrow lanes) with zero sibling collisions.
  const finalHighlightCallouts: Record<string, LayoutBox> = {};
  const occupiedForHighlights: LayoutBox[] = [
    ...Object.values(collisionFree.nodes),
    ...Object.values(finalVisuals),
    ...Object.values(allPinBoxes),
    ...Object.values(finalCallouts),
  ];

  for (const hl of Object.values(graph.highlights ?? {})) {
    if (!hl.callout || !hl.callout.trim()) continue;
    const targetBox =
      collisionFree.nodes[hl.targetId] ??
      allPinBoxes[hl.targetId] ??
      finalVisuals[hl.targetId]?.artworkBox ??
      finalCallouts[hl.targetId] ??
      finalGroups[hl.targetId];
    if (!targetBox) continue;

    const dim = measureHighlightCallout(hl.callout);
    const parentGroupId = graph.nodes[hl.targetId]?.groupId;
    const parentGroupBox = parentGroupId ? finalGroups[parentGroupId] : undefined;
    const alignedY = Math.round(targetBox.y + (targetBox.height - dim.height) / 2);

    // Side-lane candidate order: outside containing group right/left if grouped, else adjacent right/left
    const candidates: LayoutBox[] = [];
    if (parentGroupBox) {
      candidates.push(
        {
          id: `hl_callout_${hl.targetId}`,
          x: Math.round(parentGroupBox.x + parentGroupBox.width + HIGHLIGHT_CALLOUT_GAP),
          y: alignedY,
          width: dim.width,
          height: dim.height,
        },
        {
          id: `hl_callout_${hl.targetId}`,
          x: Math.round(parentGroupBox.x - dim.width - HIGHLIGHT_CALLOUT_GAP),
          y: alignedY,
          width: dim.width,
          height: dim.height,
        }
      );
    }
    candidates.push(
      {
        id: `hl_callout_${hl.targetId}`,
        x: Math.round(targetBox.x + targetBox.width + HIGHLIGHT_CALLOUT_GAP),
        y: alignedY,
        width: dim.width,
        height: dim.height,
      },
      {
        id: `hl_callout_${hl.targetId}`,
        x: Math.round(targetBox.x - dim.width - HIGHLIGHT_CALLOUT_GAP),
        y: alignedY,
        width: dim.width,
        height: dim.height,
      }
    );

    let chosen: LayoutBox | null = null;
    for (const cand of candidates) {
      const collides = occupiedForHighlights.some((other) => boxesOverlap(cand, other, 16));
      if (!collides) {
        chosen = cand;
        break;
      }
    }

    if (!chosen) {
      // Shift cleanly downward along the right side lane until clear of all siblings
      let shifted = candidates[0];
      let guard = 0;
      while (guard < 30) {
        const blocker = occupiedForHighlights.find((other) => boxesOverlap(shifted, other, 16));
        if (!blocker) break;
        shifted = { ...shifted, y: Math.round(blocker.y + blocker.height + 18) };
        guard += 1;
      }
      chosen = shifted;
    }

    finalHighlightCallouts[hl.targetId] = chosen;
    occupiedForHighlights.push(chosen);
  }

  // Compute crisp edge routes across nodes, callout pins, visuals, and callout cards.
  const finalEdges: Record<string, LayoutEdgeRoute> = {};
  for (const edge of Object.values(graph.edges)) {
    const fromBox =
      collisionFree.nodes[edge.from] ??
      allPinBoxes[edge.from] ??
      finalVisuals[edge.from]?.artworkBox ??
      finalCallouts[edge.from];
    const toBox =
      collisionFree.nodes[edge.to] ??
      allPinBoxes[edge.to] ??
      finalVisuals[edge.to]?.artworkBox ??
      finalCallouts[edge.to];
    if (!fromBox || !toBox) continue;

    finalEdges[edge.id] = {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      points: buildEdgeRoute(fromBox, toBox),
    };
  }

  return {
    nodes: collisionFree.nodes,
    groups: finalGroups,
    visuals: finalVisuals,
    callouts: finalCallouts,
    highlightCallouts: finalHighlightCallouts,
    edges: finalEdges,
    measurements,
  };
}

export function findPinInGraph(
  graph: SemanticGraphState,
  pinId: string
): { readonly visual: SemanticVisual; readonly pin: LocalizedVisualPin } | null {
  for (const visual of Object.values(graph.visuals ?? {})) {
    const pin = visual.pins.find((p) => p.id === pinId);
    if (pin) {
      return { visual, pin };
    }
  }
  return null;
}
