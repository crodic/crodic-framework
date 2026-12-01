import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Layout from "@/components/layouts/layout";
import { CharactersDirectoryView } from "@/components/characters/characters-directory-view";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://kosume.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Characters" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      canonical: `${SITE_URL}/${locale}/characters`,
      languages: {
        en: `${SITE_URL}/en/characters`,
        vi: `${SITE_URL}/vi/characters`,
      },
    },
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      type: "website",
    },
  };
}

export default async function CharactersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <Layout>
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="bg-muted/40 h-24 w-full animate-pulse rounded-xl" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-muted/30 aspect-[3/4] animate-pulse rounded-xl"
                />
              ))}
            </div>
          </div>
        }
      >
        <CharactersDirectoryView />
      </Suspense>
    </Layout>
  );
}
