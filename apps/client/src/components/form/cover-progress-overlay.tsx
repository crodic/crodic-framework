import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

export function CoverProgressOverlay({ isCropping }: { isCropping: boolean }) {
  const t = useTranslations("Common");
  if (!isCropping) return null;
  return (
    <div
      className="absolute inset-0 flex items-center justify-center bg-black/40"
      role="status"
    >
      <Loader2
        className="size-8 text-white motion-safe:animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
