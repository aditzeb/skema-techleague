interface SkemaLogoProps {
  readonly variant?: "light" | "dark";
  readonly height?: number;
  readonly className?: string;
}

export function SkemaLogo({
  variant = "light",
  height = 28,
  className = "",
}: SkemaLogoProps) {
  const src = variant === "dark" ? "/skema-logo-dark.svg" : "/skema-logo.svg";
  const width = Math.round((height * 220) / 56);

  return (
    <img
      src={src}
      alt="Skema"
      width={width}
      height={height}
      decoding="async"
      className={`block select-none shrink-0 ${className}`}
    />
  );
}
