"use client";

import React from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  HIGHLIGHT_FEATURES,
  type HighlightFeatureItem,
} from "@/config/landing";

export function FeaturesHighlight() {
  const t = useTranslations("Landing.features");

  const featureKeys: Record<
    HighlightFeatureItem["id"],
    {
      title:
        | "items.portfolio.title"
        | "items.encyclopedia.title"
        | "items.events.title"
        | "items.ranking.title"
        | "items.community.title"
        | "items.protection.title";
      desc:
        | "items.portfolio.description"
        | "items.encyclopedia.description"
        | "items.events.description"
        | "items.ranking.description"
        | "items.community.description"
        | "items.protection.description";
    }
  > = {
    portfolio: {
      title: "items.portfolio.title",
      desc: "items.portfolio.description",
    },
    encyclopedia: {
      title: "items.encyclopedia.title",
      desc: "items.encyclopedia.description",
    },
    events: {
      title: "items.events.title",
      desc: "items.events.description",
    },
    ranking: {
      title: "items.ranking.title",
      desc: "items.ranking.description",
    },
    community: {
      title: "items.community.title",
      desc: "items.community.description",
    },
    protection: {
      title: "items.protection.title",
      desc: "items.protection.description",
    },
  };

  return (
    <section
      id="features"
      className="bg-muted/20 relative scroll-mt-16 overflow-hidden py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center sm:mb-16">
          <div className="mx-auto max-w-3xl space-y-3">
            <h2 className="text-foreground text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t("title")}
            </h2>
            <p className="text-muted-foreground mx-auto max-w-2xl text-base leading-relaxed text-pretty sm:text-lg">
              {t("subtitle")}
            </p>
          </div>
        </div>

        {/* Staggered Visual Showcase Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {HIGHLIGHT_FEATURES.map((feature) => {
            const keys = featureKeys[feature.id];

            return (
              <div key={feature.id}>
                <Link
                  href={feature.href}
                  className="group border-border bg-card hover:border-primary relative flex flex-col overflow-hidden rounded-xl border transition-colors"
                >
                  {/* Visual Image Header */}
                  <div className="bg-muted relative aspect-[16/10] w-full overflow-hidden">
                    <Image
                      src={feature.image}
                      alt={t(keys.title)}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover object-top"
                    />
                    <div
                      className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-transparent"
                      aria-hidden="true"
                    />

                    {/* Action Arrow Corner */}
                    <div className="group-hover:bg-primary group-hover:text-primary-foreground absolute top-3 right-3 z-10 flex size-8 items-center justify-center rounded-md border border-white/15 bg-black/50 text-white backdrop-blur-md transition-colors">
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </div>

                    {/* Title over bottom of visual */}
                    <div className="absolute inset-x-4 bottom-3 z-10">
                      <h3 className="text-lg font-bold tracking-tight text-white drop-shadow-xs">
                        {t(keys.title)}
                      </h3>
                    </div>
                  </div>

                  {/* Description Body */}
                  <div className="p-4 sm:p-5">
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {t(keys.desc)}
                    </p>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
