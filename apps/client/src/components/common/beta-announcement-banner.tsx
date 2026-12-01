"use client";

import { useState } from "react";
import { Rocket, X } from "lucide-react";
import { useTranslations } from "next-intl";

export function BetaAnnouncementBanner() {
  const t = useTranslations("BetaBanner");
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const email = t("email");

  return (
    <div
      role="region"
      aria-label="Beta announcement"
      className="relative z-40 w-full bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 px-8 py-2 text-center text-xs font-medium text-white shadow-sm sm:px-10 sm:text-sm"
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
            className="font-semibold underline decoration-white/80 underline-offset-2 transition-opacity hover:opacity-85"
          >
            {email}
          </a>{" "}
          {t("suffix")}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t("close")}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-white/85 transition-colors hover:bg-white/15 hover:text-white sm:right-3"
      >
        <X className="size-3.5 sm:size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
