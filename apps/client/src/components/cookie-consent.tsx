"use client";

import { CookieIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function CookieConsent({
  variant = "default",
  mode = false,
  onAcceptCallback = () => {},
  onDeclineCallback = () => {},
}) {
  const locale = useLocale();
  const t = useTranslations("CookieConsent");
  const privacyHref = `/pages/${locale === "vi" ? "chinh-sach-bao-mat" : "privacy-policy"}`;
  const [isOpen, setIsOpen] = useState(false);
  const [hide, setHide] = useState(false);

  const accept = () => {
    setIsOpen(false);
    document.cookie =
      "cookieConsent=true; expires=Fri, 31 Dec 9999 23:59:59 GMT; path=/; SameSite=Lax";
    setTimeout(() => {
      setHide(true);
    }, 700);
    onAcceptCallback();
  };

  const decline = () => {
    setIsOpen(false);
    document.cookie =
      "cookieConsent=false; expires=Fri, 31 Dec 9999 23:59:59 GMT; path=/; SameSite=Lax";
    setTimeout(() => {
      setHide(true);
    }, 700);
    onDeclineCallback();
  };

  useEffect(() => {
    try {
      if (document.cookie.includes("cookieConsent=") && !mode) {
        setHide(true);
        return;
      }
      setIsOpen(true);
    } catch (error) {
      console.error("Error checking cookie consent:", error);
    }
  }, [mode]);

  return variant === "default" ? (
    <div
      className={cn(
        "fixed right-0 bottom-0 left-0 z-200 w-full p-4 duration-700 sm:right-4 sm:bottom-4 sm:left-auto sm:max-w-md sm:p-0",
        !isOpen
          ? "translate-y-8 opacity-0 transition-[opacity,transform]"
          : "translate-y-0 opacity-100 transition-[opacity,transform]",
        hide && "hidden"
      )}
    >
      <div className="dark:bg-card bg-background border-border rounded-lg border shadow-lg sm:rounded-md">
        <div className="grid gap-2">
          <div className="border-border flex h-12 items-center justify-between border-b p-3 sm:h-14 sm:p-4">
            <h1 className="text-base font-medium sm:text-lg">{t("title")}</h1>
            <CookieIcon className="h-4 w-4 sm:h-[1.2rem] sm:w-[1.2rem]" />
          </div>
          <div className="p-3 sm:p-4">
            <p className="text-muted-foreground text-start text-xs font-normal sm:text-sm">
              {t("description")}
              <br />
              <br />
              <span className="text-xs">
                {t.rich("agreement", {
                  accept: (chunks) => (
                    <span className="text-foreground font-medium">
                      {chunks}
                    </span>
                  ),
                })}
              </span>
              <br />
              <Link href={privacyHref} className="text-xs underline">
                {t("learnMore")}
              </Link>
            </p>
          </div>
          <div className="border-border dark:bg-background/20 grid grid-cols-2 items-center gap-2 border-t p-3 sm:p-4 sm:py-5">
            <Button onClick={accept} variant="default" className="w-full">
              {t("accept")}
            </Button>
            <Button onClick={decline} variant="outline" className="w-full">
              {t("decline")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  ) : variant === "small" ? (
    <div
      className={cn(
        "fixed right-0 bottom-0 left-0 z-200 w-full p-4 duration-700 sm:right-4 sm:bottom-4 sm:left-auto sm:max-w-md sm:p-0",
        !isOpen
          ? "translate-y-8 opacity-0 transition-[opacity,transform]"
          : "translate-y-0 opacity-100 transition-[opacity,transform]",
        hide && "hidden"
      )}
    >
      <div className="dark:bg-card bg-background border-border m-0 rounded-lg border shadow-lg sm:m-3">
        <div className="flex items-center justify-between p-3">
          <h1 className="text-base font-medium sm:text-lg">{t("title")}</h1>
          <CookieIcon className="h-4 w-4 sm:h-[1.2rem] sm:w-[1.2rem]" />
        </div>
        <div className="-mt-2 p-3">
          <p className="text-muted-foreground text-left text-xs sm:text-sm">
            {t("description")}
          </p>
        </div>
        <div className="mt-2 grid grid-cols-2 items-center gap-2 border-t p-3">
          <Button onClick={accept} className="w-full">
            {t("accept")}
          </Button>
          <Button onClick={decline} className="w-full" variant="outline">
            {t("decline")}
          </Button>
        </div>
      </div>
    </div>
  ) : (
    variant === "minimal" && (
      <div
        className={cn(
          "fixed right-0 bottom-0 left-0 z-200 w-full p-4 duration-700 sm:right-4 sm:bottom-4 sm:left-auto sm:max-w-[300px] sm:p-0",
          !isOpen
            ? "translate-y-8 opacity-0 transition-[opacity,transform]"
            : "translate-y-0 opacity-100 transition-[opacity,transform]",
          hide && "hidden"
        )}
      >
        <div className="dark:bg-card bg-background border-border m-0 rounded-lg border shadow-lg sm:m-3">
          <div className="border-border flex items-center justify-between border-b p-3">
            <div className="flex items-center gap-2">
              <CookieIcon className="h-3 w-3 sm:h-4 sm:w-4" />
              <span className="text-xs font-medium sm:text-sm">
                {t("notice")}
              </span>
            </div>
          </div>
          <div className="p-3">
            <p className="text-muted-foreground text-[11px] sm:text-xs">
              {t("shortDescription")}
            </p>
            <div className="mt-3 grid grid-cols-2 items-center gap-2">
              <Button onClick={accept} variant="default" className="w-full">
                {t("accept")}
              </Button>
              <Button onClick={decline} variant="ghost" className="w-full">
                {t("decline")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  );
}
