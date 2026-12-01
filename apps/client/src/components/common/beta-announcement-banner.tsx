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
        onClick={() => setDismissed(true)}
        aria-label={t("close")}
        className="text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 transition-colors sm:right-3"
      >
        <X className="size-3.5 sm:size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
