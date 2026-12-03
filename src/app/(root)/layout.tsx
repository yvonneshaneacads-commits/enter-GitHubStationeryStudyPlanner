import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { SiteLayout } from "@/components/site-layout";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { GoogleAnalytics } from "@/components/measurement/google-analytics";
import { GoogleAnalyticsHead } from "@/components/measurement/google-analytics-head";
import { EnterAnalytics } from "@/enter/analytics";
import { EnterPreviewInstrumentation } from "@/enter/preview-instrumentation";
import { fallbackLng, getLanguageDirection } from "@/i18n/util";
import { fontVariables } from "@/lib/fonts";
import { resolveContext } from "@/seo/config";
import { renderPolicyAllowsSeo } from "../../../enter/lib/render-policy-values.mjs";
import { defaultPageRobots } from "@/seo/site-indexable";

export const metadata: Metadata = {
  manifest: "manifest.webmanifest",
  applicationName: "Pudding Planner",
  appleWebApp: {
    capable: true,
    title: "Pudding Planner",
    statusBarStyle: "default",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "icon.svg?v=2", type: "image/svg+xml" },
      { url: "favicon.ico?v=2", sizes: "any" },
    ],
    apple: "apple-icon.png?v=2",
  },
  robots: defaultPageRobots(resolveContext()),
};

export const viewport = {
  themeColor: "#C69C72",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const lang = fallbackLng;
  const ctx = resolveContext();
  // The artifact checker must recognize a public homepage even if it is the
  // site's only page and its author omitted generateMetadata.
  const publicRoot = ctx.defaultLocaleAtRoot && ctx.config.indexing === "index" && renderPolicyAllowsSeo(ctx.renderPolicy, "/");
  return (
    <html lang={lang} dir={getLanguageDirection(lang)} data-enter-public-root={publicRoot ? "true" : undefined}>
      <head>
        <EnterPreviewInstrumentation lang={lang} />
        <GoogleAnalyticsHead />
      </head>
      <body className={`${fontVariables} flex min-h-screen flex-col`}>
        <SiteLayout lang={lang}>{children}</SiteLayout>
        <ServiceWorkerRegister />
        <EnterAnalytics />
        <GoogleAnalytics lang={lang} />
      </body>
    </html>
  );
}
