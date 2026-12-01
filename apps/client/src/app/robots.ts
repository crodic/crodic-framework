import type { MetadataRoute } from "next";
import { getAppExternalUrl } from "@/lib/subdomain";

export default function robots(): MetadataRoute.Robots {
  const appBaseUrl = getAppExternalUrl().replace(/\/+$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/auth/login",
          "/auth/sign-up",
          "/*/auth/login",
          "/*/auth/sign-up",
        ],
        disallow: ["/api/", "/auth/", "/*/auth/", "/*/profile", "/profile"],
      },
    ],
    sitemap: `${appBaseUrl}/sitemap.xml`,
  };
}
