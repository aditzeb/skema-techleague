import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrCodeSvgProps {
  readonly value: string;
  readonly size?: number;
  readonly className?: string;
  readonly label?: string;
}

/**
 * Generates a razor-sharp inline ISO/IEC 18004 SVG QR code client-side with zero
 * network calls so classroom smartboards (up to 86" 4K) stay crisp from the back row.
 */
export function QrCodeSvg({
  value,
  size = 220,
  className = "",
  label = "Scannable QR code",
}: QrCodeSvgProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    if (!value.trim()) {
      setSvgMarkup("");
      return;
    }

    void QRCode.toString(value, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      color: {
        dark: "#111827",
        light: "#FFFFFF",
      },
    })
      .then((markup) => {
        if (!cancelled) {
          setSvgMarkup(markup);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSvgMarkup("");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className={`bg-white border border-[#E5E7EB] p-2 flex items-center justify-center overflow-hidden [&_svg]:w-full [&_svg]:h-full [&_svg]:block ${className}`}
      dangerouslySetInnerHTML={svgMarkup ? { __html: svgMarkup } : undefined}
    />
  );
}
