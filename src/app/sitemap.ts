import type { MetadataRoute } from "next";
import { ENDERECO_DO_SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: ENDERECO_DO_SITE, changeFrequency: "monthly", priority: 1 },
    { url: `${ENDERECO_DO_SITE}/cadastrar`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${ENDERECO_DO_SITE}/termos`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${ENDERECO_DO_SITE}/privacidade`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
