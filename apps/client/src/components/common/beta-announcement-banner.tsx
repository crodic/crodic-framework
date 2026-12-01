"use client";

import { useEffect, useState } from "react";
import { Rocket, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { getCookieDomain } from "@/lib/cookies";

const BETA_BANNER_COOKIE = "beta_banner_dismissed";

function hasDismissCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${BETA_BANNER_COOKIE}=`));
}

function setDismissCookieUntilNextMidnight() {
  const nextMidnight = new Date();
  nextMidnight.setHours(24, 0, 0, 0);

  const domain = getCookieDomain();
  const parts = [
    `${BETA_BANNER_COOKIE}=1`,
    `expires=${nextMidnight.toUTCString()}`,
    "path=/",
    "SameSite=Lax",
    ...(domain ? [`domain=${domain}`] : []),
  ];

  document.cookie = parts.join("; ");
}

export function BetaAnnouncementBanner() {
  const t = useTranslations("BetaBanner");
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!hasDismissCookie()) {
      setIsVisible(true);
    }
  }, []);

  if (!isVisible) return null;

  const email = t("email");

  const handleDismiss = () => {
    setDismissCookieUntilNextMidnight();
    setIsVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Beta announcement"
      className="bg-primary text-primary-foreground relative z-40 w-full px-8 py-2 text-center text-xs font-medium shadow-xs sm:px-10 sm:text-sm"
    >
      <div className="mx-auto flex max-w-screen-xl items-center justify-center gap-1.5 leading-snug">
        <Rocket
          className="hidden size-4 shrink-0 sm:inline-block"
          aria-hidden="true"
        />
        <p>
          <span className="mr-1 inline sm:hidden" aria-hidden="true">
            🚀
          </span>
          {t("prefix")}{" "}
          <a
            href={`mailto:${email}`}
            className="decoration-primary-foreground/80 font-semibold underline underline-offset-2 transition-opacity hover:opacity-85"
          >
            {email}
          </a>{" "}
          {t("suffix")}
        </p>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label={t("close")}
        className="text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 transition-colors sm:right-3"
      >
        <X className="size-3.5 sm:size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
