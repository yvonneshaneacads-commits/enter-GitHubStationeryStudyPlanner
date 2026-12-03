import { PlannerApp } from "@/components/planner/planner-app";
import { JsonLd } from "@/components/seo/json-ld";
import { getT } from "@/i18n/server";
import { organizationJsonLd, websiteJsonLd } from "@/seo/jsonld";
import { buildPageMetadata } from "@/seo/metadata";

export async function homeMetadata(lang: string, file: string) {
  const t = await getT(lang);
  return buildPageMetadata({
    routeId: "home",
    lang,
    defaults: { title: t("seo.home.title"), description: t("seo.home.description") },
    file,
  });
}

export async function HomeContent({ lang }: { lang: string }) {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd data={[websiteJsonLd(lang), organizationJsonLd(lang)]} />
      <PlannerApp />
    </div>
  );
}
