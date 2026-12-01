import type { MetadataRoute } from "next";
import { ENDERECO_DO_SITE } from "@/lib/site";

// Os buscadores só precisam da página de apresentação; a área logada não interessa a eles.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/auth/", "/diagnostico"] },
    sitemap: `${ENDERECO_DO_SITE}/sitemap.xml`,
  };
}
