import type { MetadataRoute } from "next";

import { CALCULATOR_SLUGS } from "@/lib/calculator-pages";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-07-27T00:00:00+09:00");

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const calculatorPages: MetadataRoute.Sitemap = CALCULATOR_SLUGS.map(
    (slug) => ({
      url: `${SITE_URL}/calculators/${slug}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    }),
  );

  return [...staticPages, ...calculatorPages];
}
