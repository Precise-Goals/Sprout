// Decorative botanical line-art. Purely ornamental: aria-hidden, static, no motion.

type Variant = "monstera" | "fern" | "sprout" | "wheat" | "leaf";

type Props = {
  variant?: Variant;
  className?: string;
  size?: number;
  style?: React.CSSProperties;
};

const PATHS: Record<Variant, React.ReactNode> = {
  monstera: (
    <>
      <path d="M100 190C100 140 98 96 100 20" />
      <path d="M100 30C60 34 26 66 22 110c-3 36 20 64 54 72 10 2 18 4 24 8" />
      <path d="M100 30c40 4 74 36 78 80 3 36-20 64-54 72-10 2-18 4-24 8" />
      <path d="M99 64 52 78M99 64l47 14M99 100 40 116M99 100l59 16M99 136l-46 18M99 136l46 18" />
      <path d="M58 92c6 6 14 8 22 6M142 92c-6 6-14 8-22 6M56 132c8 4 16 4 24 0M144 132c-8 4-16 4-24 0" />
    </>
  ),
  fern: (
    <>
      <path d="M30 190C70 150 120 90 170 12" />
      {Array.from({ length: 9 }).map((_, i) => {
        const t = 0.12 + i * 0.095;
        const x = 30 + 140 * t;
        const y = 190 - 178 * t;
        const len = 34 - i * 2.6;
        return (
          <g key={i}>
            <path d={`M${x} ${y}c-${len * 0.4} -${len * 0.2} -${len * 0.8} -${len * 0.1} -${len} ${len * 0.25}`} />
            <path d={`M${x} ${y}c${len * 0.2} -${len * 0.5} ${len * 0.5} -${len * 0.8} ${len * 0.9} -${len * 0.85}`} />
          </g>
        );
      })}
    </>
  ),
  sprout: (
    <>
      <path d="M100 196c0-40-2-74 2-104" />
      <path d="M102 112c-6-34-34-56-74-54 4 38 32 58 74 54Z" />
      <path d="M102 92c10-36 40-58 78-56-4 40-36 62-78 56Z" />
      <path d="M58 70c14 10 28 22 42 38M146 54c-14 10-28 22-42 36" />
      <path d="M60 196h80" />
    </>
  ),
  wheat: (
    <>
      <path d="M100 196V30" />
      {Array.from({ length: 7 }).map((_, i) => {
        const y = 40 + i * 20;
        return (
          <g key={i}>
            <path d={`M100 ${y + 14}c-16-2-26-12-28-26 16 2 26 12 28 26Z`} />
            <path d={`M100 ${y + 14}c16-2 26-12 28-26-16 2-26 12-28 26Z`} />
          </g>
        );
      })}
      <path d="M100 30c-4-8-4-16 0-22 4 6 4 14 0 22Z" />
    </>
  ),
  leaf: (
    <>
      <path d="M24 176C24 90 86 24 176 24c0 92-62 152-152 152Z" />
      <path d="M24 176 150 50" />
      <path d="M60 140h44M84 116h44M108 92l30-2M60 140v-40M84 116V76M108 92V58" />
    </>
  ),
};

export default function Botanical({
  variant = "monstera",
  className = "",
  size = 220,
  style,
}: Props) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`botanical ${className}`}
      style={style}
    >
      {PATHS[variant]}
    </svg>
  );
}
