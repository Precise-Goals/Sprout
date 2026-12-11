import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type TileTone =
  | "paper"
  | "cream"
  | "moss"
  | "ink"
  | "fern"
  | "sprout"
  | "pollen"
  | "clay"
  | "bloom";

type Props = {
  tone?: TileTone;
  leaf?: boolean;
  className?: string;
  /** index for the staggered reveal */
  i?: number;
  href?: string;
  children: React.ReactNode;
  as?: "div" | "section" | "article";
  "aria-label"?: string;
  "aria-busy"?: boolean;
};

export default function Tile({
  tone = "paper",
  leaf,
  className = "",
  i = 0,
  href,
  children,
  as: Tag = "div",
  ...aria
}: Props) {
  const cls = [
    "tile reveal",
    tone !== "paper" ? `tile--${tone}` : "",
    leaf ? "tile--leaf" : "",
    href ? "tile--interactive" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const style = { "--i": i } as React.CSSProperties;

  if (href) {
    return (
      <Link href={href} className={`${cls} block no-underline text-inherit`} style={style} {...aria}>
        {children}
        <ArrowUpRight
          aria-hidden
          className="tile__arrow absolute right-5 top-5"
          size={22}
          strokeWidth={1.75}
        />
      </Link>
    );
  }
  return (
    <Tag className={cls} style={style} {...aria}>
      {children}
    </Tag>
  );
}

export function TileLabel({
  icon: Icon,
  children,
}: {
  icon?: React.ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
  children: React.ReactNode;
}) {
  return (
    <div className="eyebrow flex items-center gap-2 opacity-80">
      {Icon && <Icon size={16} strokeWidth={1.75} aria-hidden />}
      <span>{children}</span>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skeleton block ${className}`} />;
}
