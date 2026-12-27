"use client";

// Loads the owner's analytics tags (lib/site-config.json, analyticsTags) once
// per page, in the production build only. Preview and local builds return
// nothing so test traffic never reaches the owner's reporting.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTagsConfig = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { domain?: string; src?: string };
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

function addScript(
  src: string,
  key: string,
  attrs: Record<string, string> = {},
  defer = false,
): void {
  if (typeof document === "undefined") return;
  if (document.head.querySelector(`script[data-shipsite-analytics="${key}"]`)) return;
  const script = document.createElement("script");
  if (defer) script.defer = true;
  else script.async = true;
  script.src = src;
  script.setAttribute("data-shipsite-analytics", key);
  for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  document.head.appendChild(script);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as unknown as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags;
    if (!tags) return;

    if (tags.ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer!.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      addScript(
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`,
        "ga4",
      );
    }

    if (tags.clarity) {
      window.clarity =
        window.clarity ||
        function clarity() {
          (window.clarity!.q = window.clarity!.q || []).push(arguments);
        };
      addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`, "clarity");
    }

    if (tags.gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`, "gtm");
    }

    if (tags.cloudflare) {
      addScript(
        "https://static.cloudflareinsights.com/beacon.min.js",
        "cloudflare",
        { "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) },
        true,
      );
    }

    const plausible = tags.plausible;
    if (plausible && plausible.domain && plausible.src) {
      try {
        if (new URL(plausible.src).protocol === "https:") {
          addScript(plausible.src, "plausible", { "data-domain": plausible.domain }, true);
        }
      } catch {
        /* an invalid plausible src is skipped */
      }
    }
  }, []);

  return null;
}
