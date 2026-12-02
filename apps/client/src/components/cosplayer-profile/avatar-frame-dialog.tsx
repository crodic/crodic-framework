"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Award, Check, Crown, Lock, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CosplayerAvatar } from "@/components/cosplayer/cosplayer-avatar";
import {
  equipMyAvatarFrame,
  getMyCosplayerLevel,
  type CosplayerLevelSummaryResDto,
} from "@/services/cosplayer";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AvatarFrameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  avatarUrl?: string | null;
  displayName: string;
  onFrameUpdated?: (summary: CosplayerLevelSummaryResDto) => void;
}

export function AvatarFrameDialog({
  open,
  onOpenChange,
  avatarUrl,
  displayName,
  onFrameUpdated,
}: AvatarFrameDialogProps) {
  const t = useTranslations("CosplayerLevel");
  const [summary, setSummary] = useState<CosplayerLevelSummaryResDto | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [savingCode, setSavingCode] = useState<string | null | undefined>(
    undefined
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    getMyCosplayerLevel()
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch(() => {
        if (active) toast.error(t("loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, t]);

  const handleEquip = async (frameCode: string | null) => {
    setSavingCode(frameCode);
    try {
      const updated = await equipMyAvatarFrame(frameCode);
      setSummary(updated);
      onFrameUpdated?.(updated);
      toast.success(frameCode ? t("equipSuccess") : t("unequipSuccess"));
    } catch {
      toast.error(t("equipError"));
    } finally {
      setSavingCode(undefined);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-violet-500" />
            {t("dialogTitle")}
          </DialogTitle>
          <DialogDescription>{t("dialogDescription")}</DialogDescription>
        </DialogHeader>

        {loading && !summary ? (
          <div className="text-muted-foreground py-12 text-center text-sm">
            {t("loading")}
          </div>
        ) : summary ? (
          <div className="space-y-5">
            {/* Level & EXP Progress Card */}
            <div className="rounded-xl border bg-gradient-to-br from-violet-500/10 via-pink-500/5 to-cyan-500/10 p-4">
              <div className="flex items-center gap-4">
                <CosplayerAvatar
                  src={avatarUrl}
                  alt={displayName}
                  frameCode={summary.equippedFrameCode}
                  frameImageUrl={
                    summary.frames.find(
                      (f) => f.code === summary.equippedFrameCode
                    )?.imageUrl
                  }
                  frameSvgCode={
                    summary.frames.find(
                      (f) => f.code === summary.equippedFrameCode
                    )?.svgCode
                  }
                  level={summary.level}
                  size="lg"
                  showLevelPill
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold">
                        {t("levelLabel", { level: String(summary.level) })}
                      </span>
                      <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-700 dark:text-violet-300">
                        {summary.title ||
                          (summary.titleKey
                            ? t(`titles.${summary.titleKey}` as any)
                            : `Lv.${summary.level}`)}
                      </span>
                    </div>
                    <span className="text-muted-foreground text-xs font-medium">
                      {summary.nextLevelExp !== null
                        ? `${summary.exp.toLocaleString()} / ${summary.nextLevelExp.toLocaleString()} EXP`
                        : `${summary.exp.toLocaleString()} EXP (${t("maxLevel")})`}
                    </span>
                  </div>
                  <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 via-pink-500 to-cyan-400 transition-all duration-300"
                      style={{ width: `${summary.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Frame Selection Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Award className="h-4 w-4 text-pink-500" />
                  {t("framesTitle")}
                </h4>
                {summary.equippedFrameCode && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={savingCode !== undefined}
                    onClick={() => handleEquip(null)}
                    className="text-muted-foreground h-7 px-2 text-xs"
                  >
                    <X className="mr-1 h-3.5 w-3.5" />
                    {t("removeFrame")}
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {summary.frames.map((frame) => {
                  const isEquipped = frame.equipped;
                  const isUnlocked = frame.unlocked;
                  const isSaving = savingCode === frame.code;

                  return (
                    <button
                      key={frame.code}
                      type="button"
                      disabled={!isUnlocked || savingCode !== undefined}
                      onClick={() =>
                        handleEquip(isEquipped ? null : frame.code)
                      }
                      className={cn(
                        "group relative flex flex-col items-center gap-2.5 rounded-xl border p-3.5 text-center transition-all",
                        isEquipped
                          ? "border-violet-500 bg-violet-500/10 ring-1 ring-violet-500/40"
                          : isUnlocked
                            ? "border-border hover:bg-muted/50 cursor-pointer hover:border-violet-400/60"
                            : "border-border/60 bg-muted/30 cursor-not-allowed opacity-65"
                      )}
                    >
                      <div className="py-1">
                        <CosplayerAvatar
                          src={avatarUrl}
                          alt={displayName}
                          frameCode={frame.svgPreset || frame.code}
                          frameImageUrl={frame.imageUrl}
                          frameSvgCode={frame.svgCode}
                          size="lg"
                        />
                      </div>

                      <div className="space-y-0.5">
                        <div className="text-xs leading-tight font-semibold">
                          {frame.nameKey
                            ? t(`frames.${frame.nameKey}` as any)
                            : frame.name || frame.code}
                        </div>
                        <div className="text-muted-foreground text-[11px]">
                          {frame.granted && frame.minLevel === null
                            ? t("specialUnlock")
                            : t("unlockAtLevel", {
                                level: String(frame.minLevel ?? 1),
                              })}
                        </div>
                      </div>

                      <div className="mt-auto pt-1">
                        {isEquipped ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                            <Check className="h-3 w-3" />
                            {t("equipped")}
                          </span>
                        ) : !isUnlocked ? (
                          <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium">
                            <Lock className="h-2.5 w-2.5" />
                            {t("locked")}
                          </span>
                        ) : (
                          <span className="text-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium group-hover:border-violet-400">
                            {isSaving ? t("saving") : t("equip")}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Level EXP Milestones */}
            {summary.tiers && summary.tiers.length > 0 && (
              <div className="space-y-2.5 border-t pt-4">
                <h4 className="text-sm font-semibold">
                  {t("milestonesTitle")}
                </h4>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {summary.tiers.map((tier) => {
                    const isCurrent = summary.level === tier.level;
                    const isReached = summary.level >= tier.level;
                    return (
                      <div
                        key={tier.level}
                        className={cn(
                          "rounded-lg border px-2.5 py-2 text-center transition-colors",
                          isCurrent
                            ? "border-violet-500 bg-violet-500/15 ring-1 ring-violet-500/40"
                            : isReached
                              ? "border-border bg-muted/40"
                              : "border-border/50 bg-background opacity-65"
                        )}
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-bold">
                          <span>Lv.{tier.level}</span>
                          {isReached && (
                            <Check className="h-3 w-3 text-violet-500" />
                          )}
                        </div>
                        <div className="text-muted-foreground truncate text-[10px]">
                          {tier.titleKey
                            ? t(`titles.${tier.titleKey}` as any)
                            : tier.title || `Level ${tier.level}`}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-violet-600 dark:text-violet-300">
                          {tier.minExp.toLocaleString()} EXP
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* How to Earn EXP */}
            <div className="bg-muted/40 space-y-1.5 rounded-xl border p-3 text-xs">
              <div className="font-semibold">{t("howToEarnTitle")}</div>
              <ul className="text-muted-foreground grid grid-cols-1 gap-1 sm:grid-cols-2">
                <li>• {t("earnRules.postPublish")}</li>
                <li>• {t("earnRules.postLike")}</li>
                <li>• {t("earnRules.followerGain")}</li>
                <li>• {t("earnRules.verified")}</li>
                <li>• {t("earnRules.featured")}</li>
              </ul>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
