"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export function CookieConsent() {
  const locale = useLocale();
  const t = useTranslations("CookieConsent");
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(
      !document.cookie
        .split("; ")
        .some((cookie) => cookie.startsWith("cookieConsent="))
    );
  }, []);

  const choose = (accepted: boolean) => {
    document.cookie = `cookieConsent=${accepted}; expires=Fri, 31 Dec 9999 23:59:59 GMT; path=/; SameSite=Lax`;
    setIsVisible(false);
  };

  if (!isVisible) return null;

  const privacyHref = `/pages/${locale === "vi" ? "chinh-sach-bao-mat" : "privacy-policy"}`;
  return (
    <aside
      data-cookie-consent
      aria-label={t("title")}
      className="bg-background border-border fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 rounded-xl border p-3 shadow-lg sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96 sm:p-4"
    >
      <p className="text-foreground text-sm font-semibold">{t("title")}</p>
      <p className="text-muted-foreground mt-1 text-sm leading-snug">
        {t("description")}{" "}
        {t.rich("agreement", {
          accept: (chunks) => (
            <span className="text-foreground font-medium">{chunks}</span>
          ),
        })}{" "}
        <Link
          href={privacyHref}
          className="text-foreground underline underline-offset-2"
        >
          {t("learnMore")}
        </Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button type="button" onClick={() => choose(true)} className="min-h-11">
          {t("accept")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => choose(false)}
          className="min-h-11"
        >
          {t("decline")}
        </Button>
      </div>
    </aside>
  );
}
