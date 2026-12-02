"use client";

import * as React from "react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Award,
  Check,
  ChevronDown,
  Crown,
  Loader2,
  Lock,
  RefreshCw,
  X,
} from "lucide-react";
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

const MY_COSPLAYER_LEVEL_QUERY_KEY = ["my-cosplayer-level"] as const;

export function AvatarFrameDialog({
  open,
  onOpenChange,
  avatarUrl,
  displayName,
  onFrameUpdated,
}: AvatarFrameDialogProps) {
  const t = useTranslations("CosplayerLevel");
  const queryClient = useQueryClient();
  const [showDetails, setShowDetails] = useState(false);

  const {
    data: summary,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: MY_COSPLAYER_LEVEL_QUERY_KEY,
    queryFn: getMyCosplayerLevel,
    enabled: open,
  });

  const equipMutation = useMutation({
    mutationFn: (frameId: string | null) => equipMyAvatarFrame(frameId),
    onSuccess: (updated, frameId) => {
      queryClient.setQueryData(MY_COSPLAYER_LEVEL_QUERY_KEY, updated);
      onFrameUpdated?.(updated);
      toast.success(frameId ? t("equipSuccess") : t("unequipSuccess"));
    },
    onError: () => {
      toast.error(t("equipError"));
    },
  });

  const equippedFrame = summary?.frames.find(
    (f) => f.id === summary.equippedFrameId
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crown className="text-primary size-5" aria-hidden="true" />
            {t("dialogTitle")}
          </DialogTitle>
          <DialogDescription>{t("dialogDescription")}</DialogDescription>
        </DialogHeader>

        {isLoading && !summary ? (
          <div className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>{t("loading")}</span>
          </div>
        ) : isError && !summary ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="text-muted-foreground text-sm">{t("loadError")}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
            >
              <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
              {t("retry")}
            </Button>
          </div>
        ) : summary ? (
          <div className="space-y-5">
            {/* Level & EXP Progress Card */}
            <div className="bg-primary/5 border-primary/20 rounded-xl border p-4">
              <div className="flex items-center gap-4">
                <div className="shrink-0 p-2">
                  <CosplayerAvatar
                    src={avatarUrl}
                    alt={displayName}
                    frameImageUrl={equippedFrame?.imageUrl}
                    frameScaleRatio={equippedFrame?.scaleRatio}
                    level={summary.level}
                    size="lg"
                    showLevelPill
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold tabular-nums">
                        {t("levelLabel", { level: String(summary.level) })}
                      </span>
                      <span className="bg-primary/15 text-primary rounded-full px-2.5 py-0.5 text-xs font-medium">
                        {summary.title || `Lv.${summary.level}`}
                      </span>
                    </div>
                    <span className="text-muted-foreground text-xs font-medium tabular-nums">
                      {summary.nextLevelExp !== null
                        ? `${summary.exp.toLocaleString()} / ${summary.nextLevelExp.toLocaleString()} EXP`
                        : `${summary.exp.toLocaleString()} EXP (${t("maxLevel")})`}
                    </span>
                  </div>
                  <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full w-full origin-left rounded-full transition-transform duration-300"
                      style={{
                        transform: `scaleX(${Math.min(1, Math.max(0, summary.progressPercent / 100))})`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Frame Selection Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Award className="text-primary size-4" aria-hidden="true" />
                  {t("framesTitle")}
                </h4>
                {summary.equippedFrameId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={equipMutation.isPending}
                    onClick={() => equipMutation.mutate(null)}
                    className="text-muted-foreground h-7 px-2 text-xs"
                  >
                    <X className="mr-1 size-3.5" aria-hidden="true" />
                    {t("removeFrame")}
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {summary.frames.map((frame) => {
                  const isEquipped = frame.equipped;
                  const isUnlocked = frame.unlocked;
                  const isSaving =
                    equipMutation.isPending &&
                    equipMutation.variables === frame.id;

                  return (
                    <button
                      key={frame.id}
                      type="button"
                      disabled={!isUnlocked || equipMutation.isPending}
                      onClick={() =>
                        equipMutation.mutate(isEquipped ? null : frame.id)
                      }
                      className={cn(
                        "group relative flex flex-col items-center gap-2.5 rounded-xl border p-3.5 text-center transition-colors",
                        isEquipped
                          ? "border-primary bg-primary/10 ring-primary/30 ring-1"
                          : isUnlocked
                            ? "border-border hover:bg-muted/50 hover:border-primary/50 cursor-pointer"
                            : "border-border/60 bg-muted/30 cursor-not-allowed opacity-65"
                      )}
                    >
                      <div className="py-2.5">
                        <CosplayerAvatar
                          src={avatarUrl}
                          alt={displayName}
                          frameImageUrl={frame.imageUrl}
                          frameScaleRatio={frame.scaleRatio}
                          size="lg"
                        />
                      </div>

                      <div className="space-y-0.5">
                        <div className="text-xs leading-tight font-semibold">
                          {frame.name}
                        </div>
                        <div className="text-muted-foreground text-[11px] tabular-nums">
                          {frame.granted && frame.minLevel === null
                            ? t("specialUnlock")
                            : t("unlockAtLevel", {
                                level: String(frame.minLevel ?? 1),
                              })}
                        </div>
                      </div>

                      <div className="mt-auto pt-1">
                        {isEquipped ? (
                          <span className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                            <Check className="size-3" aria-hidden="true" />
                            {t("equipped")}
                          </span>
                        ) : !isUnlocked ? (
                          <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium">
                            <Lock className="size-2.5" aria-hidden="true" />
                            {t("locked")}
                          </span>
                        ) : (
                          <span className="text-foreground group-hover:border-primary/60 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium">
                            {isSaving ? t("saving") : t("equip")}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Level EXP Milestones & How to Earn */}
            <div className="border-t pt-3">
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className="text-muted-foreground hover:text-foreground flex w-full items-center justify-between py-1 text-xs font-semibold transition-colors"
              >
                <span>
                  {t("milestonesTitle")} • {t("howToEarnTitle")}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 transition-transform duration-200",
                    showDetails && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              {showDetails && (
                <div className="mt-3 space-y-4">
                  {summary.tiers && summary.tiers.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {summary.tiers.map((tier) => {
                        const isCurrent = summary.level === tier.level;
                        const isReached = summary.level >= tier.level;
                        return (
                          <div
                            key={tier.level}
                            className={cn(
                              "rounded-lg border px-2.5 py-2 text-center tabular-nums transition-colors",
                              isCurrent
                                ? "border-primary bg-primary/10 ring-primary/30 ring-1"
                                : isReached
                                  ? "border-border bg-muted/40"
                                  : "border-border/50 bg-background opacity-65"
                            )}
                          >
                            <div className="flex items-center justify-center gap-1 text-xs font-bold">
                              <span>Lv.{tier.level}</span>
                              {isReached && (
                                <Check
                                  className="text-primary size-3"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <div className="text-muted-foreground truncate text-[10px]">
                              {tier.title || `Level ${tier.level}`}
                            </div>
                            <div className="text-primary mt-0.5 text-[11px] font-semibold">
                              {tier.minExp.toLocaleString()} EXP
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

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
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
