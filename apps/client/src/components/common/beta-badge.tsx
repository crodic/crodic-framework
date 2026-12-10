import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function BetaBadge({ className }: { className?: string }) {
  const t = useTranslations("BetaBanner");

  return (
    <span
      className={cn(
        "border-border text-muted-foreground shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] leading-none font-medium tracking-normal",
        className
      )}
    >
      {t("badge")}
    </span>
  );
}
