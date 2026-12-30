import { useEffect, useRef } from "react";

export const LASER_FADE_MS = 1800;

interface LaserPoint {
  readonly x: number;
  readonly y: number;
  readonly ts: number;
  readonly strokeId: number;
}

interface LaserOverlayCanvasProps {
  readonly active: boolean;
  readonly color?: "vermilion" | "cobalt";
}

/**
 * 100% client-side vanishing laser pointer overlay (zero Firestore writes).
 * Smoothly fades pointing trails over ~1.8 seconds and idles at 0% CPU when empty.
 */
export function LaserOverlayCanvas({
  active,
  color = "vermilion",
}: LaserOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<LaserPoint[]>([]);
  const drawingRef = useRef<boolean>(false);
  const strokeIdRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const strokeRgb = color === "cobalt" ? "37, 99, 235" : "220, 38, 38";

  const ensureLoop = () => {
    if (rafRef.current !== null) return;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const now = performance.now();
      const alive = pointsRef.current.filter((pt) => now - pt.ts < LASER_FADE_MS);
      pointsRef.current = alive;

      for (let i = 1; i < alive.length; i += 1) {
        const prev = alive[i - 1];
        const curr = alive[i];
        if (prev.strokeId !== curr.strokeId) continue;

        const age = now - curr.ts;
        const alpha = Math.max(0, 1 - age / LASER_FADE_MS);
        const width = 2 + alpha * 4.5;

        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.strokeStyle = `rgba(${strokeRgb}, ${(alpha * 0.92).toFixed(3)})`;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }

      // Crisp mechanical pointer dot at newest live tip (zero neon glow slop)
      const newest = alive.at(-1);
      if (newest) {
        const tipAlpha = Math.max(0, 1 - (now - newest.ts) / 450);
        if (tipAlpha > 0.05) {
          ctx.beginPath();
          ctx.arc(newest.x, newest.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${strokeRgb}, ${tipAlpha.toFixed(3)})`;
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = `rgba(255, 255, 255, ${tipAlpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      if (alive.length > 0 || drawingRef.current) {
        rafRef.current = window.requestAnimationFrame(render);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(render);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const recordPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    pointsRef.current.push({
      x: clientX - rect.left,
      y: clientY - rect.top,
      ts: performance.now(),
      strokeId: strokeIdRef.current,
    });
    if (pointsRef.current.length > 420) {
      pointsRef.current = pointsRef.current.slice(-420);
    }
    ensureLoop();
  };

  return (
    <canvas
      ref={canvasRef}
      data-laser-overlay="true"
      aria-hidden="true"
      onPointerDown={(e) => {
        if (!active) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drawingRef.current = true;
        strokeIdRef.current += 1;
        recordPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!active || !drawingRef.current) return;
        recordPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (!active) return;
        drawingRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release errors
        }
      }}
      onPointerCancel={() => {
        drawingRef.current = false;
      }}
      className={`absolute inset-0 w-full h-full z-30 touch-none ${
        active ? "pointer-events-auto cursor-crosshair" : "pointer-events-none"
      }`}
    />
  );
}
