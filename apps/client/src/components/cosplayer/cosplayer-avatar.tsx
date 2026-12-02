"use client";

import * as React from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";

export type AvatarFrameCode =
  | "lv1_spark"
  | "lv2_rose"
  | "lv3_violet"
  | "lv4_crystal"
  | "lv5_prism"
  | "lv6_chrysalis"
  | "lv7_papillon"
  | "lv8_celestial"
  | "lv9_seraph"
  | "lv10_sovereign"
  | (string & {});

export interface CosplayerAvatarProps {
  src?: string | null;
  alt: string;
  fallbackText?: string;
  frameCode?: AvatarFrameCode | null;
  frameImageUrl?: string | null;
  frameSvgCode?: string | null;
  level?: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
  imageClassName?: string;
  showLevelPill?: boolean;
}

const SIZE_MAP: Record<
  NonNullable<CosplayerAvatarProps["size"]>,
  { px: number; text: string; pill: string; ringInset: string }
> = {
  xs: {
    px: 24,
    text: "text-[10px]",
    pill: "text-[8px] px-1 py-0 -bottom-1",
    ringInset: "-inset-[3px]",
  },
  sm: {
    px: 32,
    text: "text-xs",
    pill: "text-[9px] px-1.5 py-0 -bottom-1",
    ringInset: "-inset-[4px]",
  },
  md: {
    px: 40,
    text: "text-sm",
    pill: "text-[10px] px-1.5 py-0.5 -bottom-1.5",
    ringInset: "-inset-[5px]",
  },
  lg: {
    px: 56,
    text: "text-base",
    pill: "text-[10px] px-2 py-0.5 -bottom-1.5",
    ringInset: "-inset-[7px]",
  },
  xl: {
    px: 96,
    text: "text-xl",
    pill: "text-xs px-2.5 py-0.5 -bottom-2",
    ringInset: "-inset-[12px]",
  },
  "2xl": {
    px: 128,
    text: "text-2xl",
    pill: "text-xs px-3 py-0.5 -bottom-2.5",
    ringInset: "-inset-[16px]",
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

function FrameOverlay({ frameCode, uid }: { frameCode: string; uid: string }) {
  if (frameCode === "lv1_spark") {
    return (
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g1`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="50%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="53"
          fill="none"
          stroke={`url(#${uid}-g1)`}
          strokeWidth="2.5"
        />
        <circle
          cx="60"
          cy="60"
          r="49.5"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="0.75"
          strokeDasharray="3 4"
          opacity="0.75"
        />
        {/* Small 4-point star at top */}
        <path
          d="M60 2 L62.5 7 L67.5 9.5 L62.5 12 L60 17 L57.5 12 L52.5 9.5 L57.5 7 Z"
          fill="#E2E8F0"
          stroke="#64748B"
          strokeWidth="0.8"
        />
      </svg>
    );
  }

  if (frameCode === "lv2_rose") {
    return (
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g2`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F472B6" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#BE185D" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="53"
          fill="none"
          stroke={`url(#${uid}-g2)`}
          strokeWidth="3"
        />
        <circle
          cx="60"
          cy="60"
          r="49"
          fill="none"
          stroke="#FBCFE8"
          strokeWidth="1"
          opacity="0.8"
        />
        {/* Ribbon bow accent at bottom */}
        <path
          d="M60 109 L48 103 C45 101 44 107 48 110 L56 112 Z"
          fill="#EC4899"
          stroke="#FDF2F8"
          strokeWidth="0.9"
        />
        <path
          d="M60 109 L72 103 C75 101 76 107 72 110 L64 112 Z"
          fill="#EC4899"
          stroke="#FDF2F8"
          strokeWidth="0.9"
        />
        <circle
          cx="60"
          cy="110"
          r="3"
          fill="#FDF2F8"
          stroke="#EC4899"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (frameCode === "lv3_violet") {
    return (
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g3`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="50%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#5B21B6" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="53.5"
          fill="none"
          stroke={`url(#${uid}-g3)`}
          strokeWidth="3.5"
        />
        <circle
          cx="60"
          cy="60"
          r="49"
          fill="none"
          stroke="#DDD6FE"
          strokeWidth="1"
          strokeDasharray="6 3"
        />
        {/* Twin amethyst gems */}
        <polygon
          points="60,3 64,9 60,15 56,9"
          fill="#A78BFA"
          stroke="#F5F3FF"
          strokeWidth="1"
        />
        <polygon
          points="60,105 64,111 60,117 56,111"
          fill="#EC4899"
          stroke="#FDF2F8"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (frameCode === "lv4_crystal") {
    return (
      <svg
        viewBox="0 0 124 124"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g4`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <circle
          cx="62"
          cy="62"
          r="54"
          fill="none"
          stroke={`url(#${uid}-g4)`}
          strokeWidth="3.5"
        />
        <circle
          cx="62"
          cy="62"
          r="49.5"
          fill="none"
          stroke="#A5F3FC"
          strokeWidth="1"
          strokeDasharray="5 3"
          opacity="0.8"
        />
        <polygon
          points="22,18 28,22 24,28 18,24"
          fill="#22D3EE"
          stroke="#ECFEFF"
          strokeWidth="0.9"
        />
        <polygon
          points="102,18 106,24 100,28 96,22"
          fill="#EC4899"
          stroke="#FDF2F8"
          strokeWidth="0.9"
        />
        <polygon
          points="22,106 18,100 24,96 28,102"
          fill="#A78BFA"
          stroke="#F5F3FF"
          strokeWidth="0.9"
        />
        <polygon
          points="102,106 96,102 100,96 106,100"
          fill="#22D3EE"
          stroke="#ECFEFF"
          strokeWidth="0.9"
        />
      </svg>
    );
  }

  if (frameCode === "lv5_prism") {
    return (
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g5`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="53.5"
          fill="none"
          stroke={`url(#${uid}-g5)`}
          strokeWidth="4"
        />
        <circle
          cx="60"
          cy="60"
          r="49"
          fill="none"
          stroke="#A5F3FC"
          strokeWidth="1"
          opacity="0.85"
        />
        {/* Four cyan-violet prism diamonds */}
        <polygon
          points="60,2 64,8 60,14 56,8"
          fill="#22D3EE"
          stroke="#ECFEFF"
          strokeWidth="1"
        />
        <polygon
          points="60,106 64,112 60,118 56,112"
          fill="#EC4899"
          stroke="#FDF2F8"
          strokeWidth="1"
        />
        <polygon
          points="2,60 8,56 14,60 8,64"
          fill="#A78BFA"
          stroke="#F5F3FF"
          strokeWidth="1"
        />
        <polygon
          points="106,60 112,56 118,60 112,64"
          fill="#22D3EE"
          stroke="#ECFEFF"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (frameCode === "lv6_chrysalis") {
    return (
      <svg
        viewBox="0 0 132 132"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g6`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        <circle
          cx="66"
          cy="66"
          r="57"
          fill="none"
          stroke={`url(#${uid}-g6)`}
          strokeWidth="4"
        />
        <circle
          cx="66"
          cy="66"
          r="52"
          fill="none"
          stroke="#FDE047"
          strokeWidth="1.2"
          strokeDasharray="7 4"
          opacity="0.85"
        />
        <path
          d="M15 62 C5 50, 9 36, 20 42 C25 45, 22 55, 17 61 Z"
          fill="#7C3AED"
          stroke="#FDE047"
          strokeWidth="1.1"
        />
        <path
          d="M117 62 C127 50, 123 36, 112 42 C107 45, 110 55, 115 61 Z"
          fill="#7C3AED"
          stroke="#FDE047"
          strokeWidth="1.1"
        />
        <polygon
          points="66,4 70,10 66,16 62,10"
          fill="#FDE047"
          stroke="#FEF9C3"
          strokeWidth="0.9"
        />
        <polygon
          points="66,116 70,122 66,128 62,122"
          fill="#EC4899"
          stroke="#FDE047"
          strokeWidth="0.9"
        />
      </svg>
    );
  }

  if (frameCode === "lv7_papillon") {
    return (
      <svg
        viewBox="0 0 140 140"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g7`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="50%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
          <linearGradient
            id={`${uid}-wing7`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#F472B6" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.92" />
          </linearGradient>
        </defs>
        {/* Outer aura */}
        <circle
          cx="70"
          cy="70"
          r="60"
          fill="none"
          stroke={`url(#${uid}-g7)`}
          strokeWidth="4.5"
        />
        <circle
          cx="70"
          cy="70"
          r="55"
          fill="none"
          stroke="#FDE047"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.8"
        />
        {/* Left & Right Papillon Wings */}
        <path
          d="M16 58 C4 44, 6 24, 22 30 C30 34, 26 48, 20 56 Z"
          fill={`url(#${uid}-wing7)`}
          stroke="#FBCFE8"
          strokeWidth="1.2"
        />
        <path
          d="M124 58 C136 44, 134 24, 118 30 C110 34, 114 48, 120 56 Z"
          fill={`url(#${uid}-wing7)`}
          stroke="#FBCFE8"
          strokeWidth="1.2"
        />
        {/* Bottom gem crest */}
        <polygon
          points="70,121 76,129 70,137 64,129"
          fill="#22D3EE"
          stroke="#FDE047"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (frameCode === "lv8_celestial") {
    return (
      <svg
        viewBox="0 0 148 148"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_0_6px_rgba(34,211,238,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g8`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
          <linearGradient
            id={`${uid}-wing8`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#5B21B6" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <circle
          cx="74"
          cy="74"
          r="62"
          fill="none"
          stroke={`url(#${uid}-g8)`}
          strokeWidth="4.5"
        />
        <circle
          cx="74"
          cy="74"
          r="57"
          fill="none"
          stroke="#A5F3FC"
          strokeWidth="1.2"
          strokeDasharray="6 4"
        />
        <path
          d="M17 62 C3 44, 8 20, 27 28 C37 32, 31 49, 22 59 Z"
          fill={`url(#${uid}-wing8)`}
          stroke="#A5F3FC"
          strokeWidth="1.3"
        />
        <path
          d="M19 76 C7 86, 11 106, 26 100 C33 97, 29 84, 22 77 Z"
          fill={`url(#${uid}-wing8)`}
          stroke="#F472B6"
          strokeWidth="1.1"
        />
        <path
          d="M131 62 C145 44, 140 20, 121 28 C111 32, 117 49, 126 59 Z"
          fill={`url(#${uid}-wing8)`}
          stroke="#A5F3FC"
          strokeWidth="1.3"
        />
        <path
          d="M129 76 C141 86, 137 106, 122 100 C115 97, 119 84, 126 77 Z"
          fill={`url(#${uid}-wing8)`}
          stroke="#F472B6"
          strokeWidth="1.1"
        />
        <polygon
          points="74,5 77,11 83,12 77,14 74,20 71,14 65,12 71,11"
          fill="#A5F3FC"
          stroke="#22D3EE"
          strokeWidth="0.9"
        />
        <polygon
          points="74,129 80,137 74,145 68,137"
          fill="#EC4899"
          stroke="#A5F3FC"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (frameCode === "lv9_seraph") {
    return (
      <svg
        viewBox="0 0 154 154"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_0_7px_rgba(236,72,153,0.4)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-g9`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient
            id={`${uid}-wing9`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#5B21B6" />
          </linearGradient>
        </defs>
        <circle
          cx="77"
          cy="77"
          r="64"
          fill="none"
          stroke={`url(#${uid}-g9)`}
          strokeWidth="5"
        />
        <circle
          cx="77"
          cy="77"
          r="59"
          fill="none"
          stroke="#FDE047"
          strokeWidth="1.6"
        />
        <path
          d="M18 65 C4 45, 8 19, 28 28 C39 33, 33 51, 23 62 Z"
          fill={`url(#${uid}-wing9)`}
          stroke="#FDE047"
          strokeWidth="1.4"
        />
        <path
          d="M20 79 C7 89, 11 110, 27 104 C35 101, 31 87, 23 80 Z"
          fill={`url(#${uid}-wing9)`}
          stroke="#FBCFE8"
          strokeWidth="1.2"
        />
        <path
          d="M136 65 C150 45, 146 19, 126 28 C115 33, 121 51, 131 62 Z"
          fill={`url(#${uid}-wing9)`}
          stroke="#FDE047"
          strokeWidth="1.4"
        />
        <path
          d="M134 79 C147 89, 143 110, 127 104 C119 101, 123 87, 131 80 Z"
          fill={`url(#${uid}-wing9)`}
          stroke="#FBCFE8"
          strokeWidth="1.2"
        />
        <path
          d="M66 14 L71 6 L77 11 L83 6 L88 14 Z"
          fill="#FDE047"
          stroke="#FEF9C3"
          strokeWidth="1"
        />
        <path
          d="M75 139 L60 133 C56 131, 55 139, 60 143 L72 145 Z"
          fill="#EC4899"
          stroke="#FDE047"
          strokeWidth="1"
        />
        <path
          d="M79 139 L94 133 C98 131, 99 139, 94 143 L82 145 Z"
          fill="#EC4899"
          stroke="#FDE047"
          strokeWidth="1"
        />
        <circle
          cx="77"
          cy="141"
          r="3.5"
          fill="#FDE047"
          stroke="#EC4899"
          strokeWidth="1"
        />
      </svg>
    );
  }

  // lv10_sovereign (Kosume Butterfly Mascot Sovereign)
  return (
    <svg
      viewBox="0 0 160 160"
      className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_0_8px_rgba(124,58,237,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${uid}-gold10`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient
          id={`${uid}-prism10`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="45%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient
          id={`${uid}-wing10`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#5B21B6" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      {/* Sovereign Outer & Inner Rings */}
      <circle
        cx="80"
        cy="80"
        r="65"
        fill="none"
        stroke={`url(#${uid}-prism10)`}
        strokeWidth="5"
      />
      <circle
        cx="80"
        cy="80"
        r="60"
        fill="none"
        stroke={`url(#${uid}-gold10)`}
        strokeWidth="2.2"
      />
      <circle
        cx="80"
        cy="80"
        r="69"
        fill="none"
        stroke="#22D3EE"
        strokeWidth="0.9"
        strokeDasharray="6 5"
        opacity="0.75"
      />

      {/* Left Butterfly Wing */}
      <path
        d="M19 68 C4 48, 8 20, 29 29 C40 34, 34 52, 24 64 Z"
        fill={`url(#${uid}-wing10)`}
        stroke={`url(#${uid}-gold10)`}
        strokeWidth="1.6"
      />
      <path
        d="M21 82 C7 92, 12 114, 28 108 C36 105, 32 90, 24 83 Z"
        fill={`url(#${uid}-wing10)`}
        stroke="#22D3EE"
        strokeWidth="1.2"
      />

      {/* Right Butterfly Wing */}
      <path
        d="M141 68 C156 48, 152 20, 131 29 C120 34, 126 52, 136 64 Z"
        fill={`url(#${uid}-wing10)`}
        stroke={`url(#${uid}-gold10)`}
        strokeWidth="1.6"
      />
      <path
        d="M139 82 C153 92, 148 114, 132 108 C124 105, 128 90, 136 83 Z"
        fill={`url(#${uid}-wing10)`}
        stroke="#22D3EE"
        strokeWidth="1.2"
      />

      {/* Top Sovereign Crown */}
      <path
        d="M66 15 L71 5 L80 12 L89 5 L94 15 Z"
        fill={`url(#${uid}-gold10)`}
        stroke="#FEF08A"
        strokeWidth="1"
      />
      <circle cx="80" cy="12" r="2.2" fill="#22D3EE" />

      {/* Bottom Pink Ribbon + Cyan Diamond Bow Gem */}
      <path
        d="M78 144 L61 137 C56 135, 55 144, 61 148 L74 150 Z"
        fill="#EC4899"
        stroke="#FDE047"
        strokeWidth="1.1"
      />
      <path
        d="M82 144 L99 137 C104 135, 105 144, 99 148 L86 150 Z"
        fill="#EC4899"
        stroke="#FDE047"
        strokeWidth="1.1"
      />
      <polygon
        points="80,138 86,146 80,154 74,146"
        fill="#22D3EE"
        stroke="#FEF08A"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function scopeSvgIds(rawSvg: string, uid: string): string {
  const ids = new Set<string>();
  const idRegex = /\bid=["']([^"']+)["']/g;
  let match: RegExpExecArray | null;
  while ((match = idRegex.exec(rawSvg)) !== null) {
    if (match[1]) ids.add(match[1]);
  }
  let scoped = rawSvg;
  for (const id of ids) {
    const safeId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const nextId = `${uid}-${id}`;
    scoped = scoped
      .replace(new RegExp(`\\bid=["']${safeId}["']`, "g"), `id="${nextId}"`)
      .replace(new RegExp(`url\\(#${safeId}\\)`, "g"), `url(#${nextId})`)
      .replace(
        new RegExp(`(xlink:)?href=["']#${safeId}["']`, "g"),
        (_, xlink) => `${xlink || ""}href="#${nextId}"`
      );
  }
  return scoped;
}

export function CosplayerAvatar({
  src,
  alt,
  fallbackText,
  frameCode,
  frameImageUrl,
  frameSvgCode,
  level,
  size = "md",
  className,
  imageClassName,
  showLevelPill = false,
}: CosplayerAvatarProps) {
  const uid = useId().replace(/:/g, "");
  const cfg = SIZE_MAP[size];
  const resolvedSrc = src || null;
  const initials = getInitials(fallbackText || alt || "?");
  const scopedSvg = React.useMemo(() => {
    if (!frameSvgCode) return null;
    return scopeSvgIds(frameSvgCode, uid);
  }, [frameSvgCode, uid]);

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
          !frameCode && !frameImageUrl && !scopedSvg && "ring-border ring-1",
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

      {/* Layer 2: Frame overlay */}
      {frameImageUrl ? (
        <img
          src={frameImageUrl}
          alt=""
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute object-contain",
            cfg.ringInset
          )}
        />
      ) : scopedSvg ? (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute [&>svg]:h-full [&>svg]:w-full",
            cfg.ringInset
          )}
          dangerouslySetInnerHTML={{ __html: scopedSvg }}
        />
      ) : frameCode ? (
        <div className={cn("pointer-events-none absolute", cfg.ringInset)}>
          <FrameOverlay frameCode={frameCode} uid={uid} />
        </div>
      ) : null}

      {/* Optional Level Pill */}
      {showLevelPill && typeof level === "number" && level > 0 && (
        <span
          className={cn(
            "border-background absolute left-1/2 z-10 -translate-x-1/2 rounded-full border leading-none font-bold tracking-tight shadow-sm",
            level >= 10
              ? "bg-gradient-to-r from-violet-600 via-pink-500 to-amber-500 text-white"
              : level >= 7
                ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white"
                : level >= 5
                  ? "bg-gradient-to-r from-cyan-500 to-violet-600 text-white"
                  : level >= 3
                    ? "bg-violet-600 text-white"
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
    level >= 10
      ? "bg-gradient-to-r from-violet-600 via-pink-500 to-amber-500 text-white border-amber-300/60"
      : level >= 7
        ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white border-pink-300/50"
        : level >= 5
          ? "bg-gradient-to-r from-cyan-600 to-violet-600 text-white border-cyan-300/50"
          : level >= 3
            ? "bg-violet-600/15 text-violet-700 dark:text-violet-300 border-violet-500/30"
            : "bg-muted text-muted-foreground border-border";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-tight",
        tierStyle,
        className
      )}
    >
      Lv.{level}
    </span>
  );
}
