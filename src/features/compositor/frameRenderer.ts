import type { LayoutBox } from "../../lib/layout/elkLayout";
import type {
  CaptionWordTiming,
  DirectorCameraState,
} from "./cameraDirector";

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Smooth 120ms caption word highlight transition from cool slate (#64748B) to pure white (#FFFFFF).
 */
export function lerpCaptionWordColor(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const r = Math.round(100 + (255 - 100) * c);
  const g = Math.round(116 + (255 - 116) * c);
  const b = Math.round(139 + (255 - 139) * c);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Draws a crisp progressive vector polyline with optional dashed style, arrowhead,
 * and centered monospace label in scene coordinates.
 */
export function drawProgressivePolyline(
  ctx: CanvasRenderingContext2D,
  points: readonly { readonly x: number; readonly y: number }[],
  progress: number,
  options: {
    readonly strokeColor: string;
    readonly strokeWidth: number;
    readonly dashed: boolean;
    readonly hasArrowhead: boolean;
    readonly label?: string;
    readonly cam: DirectorCameraState;
    readonly stageW: number;
    readonly stageTop: number;
    readonly stageH: number;
  }
): void {
  if (points.length < 2 || progress <= 0.005) return;
  const toScreen = (pt: { readonly x: number; readonly y: number }) => ({
    x: options.stageW / 2 + (pt.x - options.cam.centerX) * options.cam.scale,
    y: options.stageTop + options.stageH / 2 + (pt.y - options.cam.centerY) * options.cam.scale,
  });

  const screenPts = points.map(toScreen);
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < screenPts.length - 1; i += 1) {
    const len = Math.hypot(
      screenPts[i + 1].x - screenPts[i].x,
      screenPts[i + 1].y - screenPts[i].y
    );
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen <= 0.5) return;

  const targetLen = totalLen * Math.max(0, Math.min(1, progress));
  let walked = 0;
  let tipX = screenPts[0].x;
  let tipY = screenPts[0].y;
  let tipAngle = 0;

  ctx.save();
  ctx.strokeStyle = options.strokeColor;
  ctx.lineWidth = Math.max(1.4, options.strokeWidth * options.cam.scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (options.dashed) {
    const dash = Math.max(4, 7 * options.cam.scale);
    ctx.setLineDash([dash, dash * 0.72]);
  }

  ctx.beginPath();
  ctx.moveTo(screenPts[0].x, screenPts[0].y);
  for (let i = 0; i < segLens.length; i += 1) {
    const segLen = segLens[i];
    const p0 = screenPts[i];
    const p1 = screenPts[i + 1];
    if (walked + segLen <= targetLen) {
      ctx.lineTo(p1.x, p1.y);
      tipX = p1.x;
      tipY = p1.y;
      tipAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      walked += segLen;
    } else {
      const rem = Math.max(0, targetLen - walked);
      const frac = segLen > 0 ? rem / segLen : 0;
      tipX = p0.x + (p1.x - p0.x) * frac;
      tipY = p0.y + (p1.y - p0.y) * frac;
      tipAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      ctx.lineTo(tipX, tipY);
      break;
    }
  }
  ctx.stroke();

  if (options.hasArrowhead && progress > 0.78) {
    const headAlpha = easeOutCubic((progress - 0.78) / 0.22);
    const headSize = Math.max(6, 9 * options.cam.scale);
    ctx.setLineDash([]);
    ctx.globalAlpha = headAlpha;
    ctx.beginPath();
    ctx.moveTo(
      tipX - headSize * Math.cos(tipAngle - Math.PI / 6),
      tipY - headSize * Math.sin(tipAngle - Math.PI / 6)
    );
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(
      tipX - headSize * Math.cos(tipAngle + Math.PI / 6),
      tipY - headSize * Math.sin(tipAngle + Math.PI / 6)
    );
    ctx.stroke();
  }

  if (options.label && progress > 0.8) {
    const lblAlpha = easeOutCubic((progress - 0.8) / 0.2);
    const midIdx = Math.floor(screenPts.length / 2);
    const midPt = screenPts[midIdx];
    const fontSize = Math.max(10, Math.round(11.5 * options.cam.scale));
    ctx.setLineDash([]);
    ctx.globalAlpha = lblAlpha;
    ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textBaseline = "middle";
    const textW = ctx.measureText(options.label).width;
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    ctx.fillRect(midPt.x - textW / 2 - 4, midPt.y - fontSize / 2 - 2, textW + 8, fontSize + 4);
    ctx.fillStyle = options.strokeColor;
    ctx.fillText(options.label, midPt.x - textW / 2, midPt.y);
  }

  ctx.restore();
}

/**
 * Draws the Swiss minimalist directional Skema teacher cursor badge (zero cartoon mascots).
 */
export function drawSkemaCursorBadge(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  alpha: number,
  isVertical: boolean
): void {
  if (alpha <= 0.02) return;
  const s = isVertical ? 1.35 : 1.05;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(screenX, screenY);

  ctx.save();
  ctx.shadowColor = "rgba(17, 24, 39, 0.22)";
  ctx.shadowBlur = 4 * s;
  ctx.shadowOffsetY = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(15.2 * s, 8.8 * s);
  ctx.lineTo(8.1 * s, 10.3 * s);
  ctx.lineTo(5.1 * s, 17.4 * s);
  ctx.closePath();
  ctx.fillStyle = "#2563EB";
  ctx.fill();
  ctx.lineWidth = 1.7 * s;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();

  const pillX = 11 * s;
  const pillY = 13 * s;
  const fontSize = Math.round(11 * s);
  ctx.font = `600 ${fontSize}px "Inter", system-ui, sans-serif`;
  const textW = ctx.measureText("Skema").width;
  const pillW = textW + 14 * s;
  const pillH = 20 * s;
  const r = pillH / 2;

  ctx.save();
  ctx.shadowColor = "rgba(37, 99, 235, 0.28)";
  ctx.shadowBlur = 8 * s;
  ctx.shadowOffsetY = 2 * s;
  ctx.fillStyle = "#2563EB";
  ctx.beginPath();
  ctx.moveTo(pillX + r, pillY);
  ctx.lineTo(pillX + pillW - r, pillY);
  ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + r, r);
  ctx.arcTo(pillX + pillW, pillY + pillH, pillX + pillW - r, pillY + pillH, r);
  ctx.lineTo(pillX + r, pillY + pillH);
  ctx.arcTo(pillX, pillY + pillH, pillX, pillY + r, r);
  ctx.arcTo(pillX, pillY, pillX + r, pillY, r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.fillText("Skema", pillX + 7 * s, pillY + pillH / 2 + 0.5);
  ctx.restore();
}

/**
 * Draws a crisp surgical rounded cobalt outline ring tightly around ONLY the active box
 * (2.5px stroke, matching corner radius, 4px outer offset), leaving interior text untouched.
 */
export function drawSurgicalRoundedOutline(
  ctx: CanvasRenderingContext2D,
  box: LayoutBox,
  cam: DirectorCameraState,
  stageW: number,
  stageTop: number,
  stageH: number,
  options: {
    readonly alpha: number;
    readonly cornerRadius: number;
    readonly strokeColor?: string;
    readonly strokeWidthScene?: number;
    readonly outerOffsetScene?: number;
  }
): void {
  if (options.alpha <= 0.01) return;
  const offset = (options.outerOffsetScene ?? 4) * cam.scale;
  const rx = stageW / 2 + (box.x - cam.centerX) * cam.scale - offset;
  const ry = stageTop + stageH / 2 + (box.y - cam.centerY) * cam.scale - offset;
  const rw = box.width * cam.scale + offset * 2;
  const rh = box.height * cam.scale + offset * 2;
  const radius = Math.min(
    rw / 2,
    rh / 2,
    Math.max(4, options.cornerRadius * cam.scale + offset * 0.45)
  );
  const lw = Math.max(2.2, Math.min(4.5, (options.strokeWidthScene ?? 2.5) * cam.scale));

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, options.alpha));
  ctx.strokeStyle = options.strokeColor ?? "#2563EB";
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(rx, ry, rw, rh, radius);
  } else {
    ctx.moveTo(rx + radius, ry);
    ctx.lineTo(rx + rw - radius, ry);
    ctx.arcTo(rx + rw, ry, rx + rw, ry + radius, radius);
    ctx.lineTo(rx + rw, ry + rh - radius);
    ctx.arcTo(rx + rw, ry + rh, rx + rw - radius, ry + rh, radius);
    ctx.lineTo(rx + radius, ry + rh);
    ctx.arcTo(rx, ry + rh, rx, ry + rh - radius, radius);
    ctx.lineTo(rx, ry + radius);
    ctx.arcTo(rx, ry, rx + radius, ry, radius);
    ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a crisp architectural cobalt concentric ring directly around a pin's anchor dot
 * on the artwork (zero glow or neon blur).
 */
export function drawSurgicalAnchorRing(
  ctx: CanvasRenderingContext2D,
  anchorPoint: { readonly x: number; readonly y: number },
  cam: DirectorCameraState,
  stageW: number,
  stageTop: number,
  stageH: number,
  beatElapsedMs: number,
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  const cx = stageW / 2 + (anchorPoint.x - cam.centerX) * cam.scale;
  const cy = stageTop + stageH / 2 + (anchorPoint.y - cam.centerY) * cam.scale;

  const dotR = Math.max(4.5, 5.5 * cam.scale);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.beginPath();
  ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
  ctx.fillStyle = "#2563EB";
  ctx.fill();
  ctx.lineWidth = Math.max(1.6, 2 * cam.scale);
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  const cycle = (Math.max(0, beatElapsedMs) % 1350) / 1350;
  const pulseT = easeOutCubic(cycle);
  const ringR = Math.max(9, (8.5 + 8.5 * pulseT) * cam.scale);
  const ringAlpha = (1 - pulseT) * 0.82 * alpha;
  if (ringAlpha > 0.02) {
    ctx.globalAlpha = ringAlpha;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1.5, 1.9 * cam.scale);
    ctx.strokeStyle = "#2563EB";
    ctx.stroke();
  }
  ctx.restore();
}

export function layoutCaptionLines(
  ctx: CanvasRenderingContext2D,
  words: readonly CaptionWordTiming[],
  maxWidth: number,
  maxLines: number
): Array<readonly CaptionWordTiming[]> {
  if (words.length === 0) return [];
  const spaceW = ctx.measureText(" ").width;
  const lines: Array<CaptionWordTiming[]> = [[]];
  let currW = 0;

  for (const item of words) {
    const wordW = ctx.measureText(item.word).width;
    const currLine = lines[lines.length - 1];
    if (currLine.length === 0) {
      currLine.push(item);
      currW = wordW;
    } else if (currW + spaceW + wordW <= maxWidth) {
      currLine.push(item);
      currW += spaceW + wordW;
    } else if (lines.length < maxLines) {
      lines.push([item]);
      currW = wordW;
    } else {
      currLine.push(item);
      currW += spaceW + wordW;
    }
  }
  return lines;
}
