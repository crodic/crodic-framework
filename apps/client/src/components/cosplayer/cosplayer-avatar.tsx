"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface CosplayerAvatarProps {
  src?: string | null;
  alt: string;
  fallbackText?: string;
  frameImageUrl?: string | null;
  frameScaleRatio?: number | null;
  level?: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
  imageClassName?: string;
  showLevelPill?: boolean;
}

const SIZE_MAP: Record<
  NonNullable<CosplayerAvatarProps["size"]>,
  { px: number; text: string; pill: string }
> = {
  xs: {
    px: 24,
    text: "text-[10px]",
    pill: "text-[8px] px-1 py-0 -bottom-1",
  },
  sm: {
    px: 32,
    text: "text-xs",
    pill: "text-[9px] px-1.5 py-0 -bottom-1",
  },
  md: {
    px: 40,
    text: "text-sm",
    pill: "text-[10px] px-1.5 py-0.5 -bottom-1.5",
  },
  lg: {
    px: 56,
    text: "text-base",
    pill: "text-[10px] px-2 py-0.5 -bottom-1.5",
  },
  xl: {
    px: 96,
    text: "text-xl",
    pill: "text-xs px-2.5 py-0.5 -bottom-2",
  },
  "2xl": {
    px: 128,
    text: "text-2xl",
    pill: "text-xs px-3 py-0.5 -bottom-2.5",
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

export function CosplayerAvatar({
  src,
  alt,
  fallbackText,
  frameImageUrl,
  frameScaleRatio,
  level,
  size = "md",
  className,
  imageClassName,
  showLevelPill = false,
}: CosplayerAvatarProps) {
  const cfg = SIZE_MAP[size];
  const resolvedSrc = src || null;
  const initials = getInitials(fallbackText || alt || "?");

  const safeRatio =
    typeof frameScaleRatio === "number" && Number.isFinite(frameScaleRatio)
      ? Math.min(2.5, Math.max(1, frameScaleRatio))
      : 1.45;
  const framePx = Math.round(cfg.px * safeRatio);

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center select-none",
        className
      )}
      style={{ width: cfg.px, height: cfg.px }}
    >
      {/* Layer 1: Clean circular avatar */}
      <div
        className={cn(
          "bg-muted relative flex h-full w-full items-center justify-center overflow-hidden rounded-full",
          !frameImageUrl && "ring-border ring-1",
          imageClassName
        )}
      >
        {resolvedSrc ? (
          <img
            src={resolvedSrc}
            alt={alt}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className={cn("text-muted-foreground font-semibold", cfg.text)}>
            {initials}
          </span>
        )}
      </div>

      {/* Layer 2: Centered SVG Frame Overlay scaled to exact scaleRatio */}
      {frameImageUrl ? (
        <img
          src={frameImageUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-[2] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain select-none"
          style={{ width: framePx, height: framePx }}
        />
      ) : null}

      {/* Optional Level Pill */}
      {showLevelPill && typeof level === "number" && level > 0 && (
        <span
          className={cn(
            "border-background absolute left-1/2 z-10 -translate-x-1/2 rounded-full border leading-none font-bold tracking-tight tabular-nums shadow-xs",
            level >= 5
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-secondary-foreground",
            cfg.pill
          )}
        >
          Lv.{level}
        </span>
      )}
    </div>
  );
}

export function CosplayerLevelBadge({
  level,
  className,
}: {
  level?: number;
  className?: string;
}) {
  if (!level || level < 1) return null;
  const tierStyle =
    level >= 8
      ? "bg-primary text-primary-foreground border-primary/40"
      : level >= 4
        ? "bg-primary/15 text-primary border-primary/30"
        : "bg-muted text-muted-foreground border-border";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-tight tabular-nums",
        tierStyle,
        className
      )}
    >
      Lv.{level}
    </span>
  );
}
