import React from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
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

export default function CharactersPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <CharactersDirectoryView />
    </div>
  );
}
