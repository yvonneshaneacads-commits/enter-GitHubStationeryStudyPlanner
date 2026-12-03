import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { I18nProvider } from "@/i18n/provider";
import { getDictionary, getT } from "@/i18n/server";

export async function SiteLayout({ lang, children }: { lang: string; children: ReactNode }) {
  const dictionary = await getDictionary(lang);
  const t = await getT(lang);
  return (
    <I18nProvider lang={lang} dictionary={dictionary}>
      <Providers>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:text-ink focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {t("nav.skip")}
        </a>
        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
      </Providers>
    </I18nProvider>
  );
}
