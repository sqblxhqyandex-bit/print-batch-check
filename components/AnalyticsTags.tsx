"use client";

// The owner's measurement tags, loaded once per page in the production build.
//
// lib/site-config.json carries the ids under `analyticsTags` (Shipsite keeps
// that field current); this component reads them at run time and appends the
// vendor's loader to the document head. It renders nothing: the visitor sees
// no markup, and a preview or development build loads no tag at all.
//
// Every URL named in this file is one of the vendors' own loader addresses
// (gtag/js, clarity.ms/tag, gtm.js, the Cloudflare beacon). Plausible's src
// comes from the config, never from here.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

const IS_PRODUCTION_BUILD = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

type AnalyticsTagsConfig = {
  ga4?: string | null;
  clarity?: string | null;
  gtm?: string | null;
  cloudflare?: string | null;
  plausible?: { domain?: string | null; src?: string | null } | null;
};

type WindowWithVendors = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

function loadTag(id: string, src: string, attributes: Record<string, string> = {}) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  document.head.appendChild(script);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (!IS_PRODUCTION_BUILD) return;
    const tags: AnalyticsTagsConfig =
      ((siteConfig as unknown as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags ?? {}) as AnalyticsTagsConfig;
    const win = window as WindowWithVendors;

    // Google Analytics 4.
    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4) {
      win.dataLayer = win.dataLayer || [];
      win.gtag = function gtag(...args: unknown[]) {
        win.dataLayer?.push(args);
      };
      win.gtag("js", new Date());
      win.gtag("config", ga4);
      loadTag("shipsite-ga4", `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    // Microsoft Clarity.
    const clarity = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarity) {
      if (!win.clarity) {
        const stub = (...args: unknown[]) => {
          const current = (window as WindowWithVendors).clarity as
            | (((...a: unknown[]) => void) & { q?: unknown[] })
            | undefined;
          if (!current) return;
          current.q = current.q || [];
          current.q.push(args);
        };
        win.clarity = stub;
      }
      loadTag("shipsite-clarity", `https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    // Google Tag Manager.
    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm) {
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      loadTag("shipsite-gtm", `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    // Cloudflare Web Analytics.
    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cloudflare) {
      loadTag("shipsite-cloudflare", "https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }

    // Plausible: the script address is the configured one, checked before use.
    const plausibleSrc = typeof tags.plausible?.src === "string" ? tags.plausible.src.trim() : "";
    const plausibleDomain = typeof tags.plausible?.domain === "string" ? tags.plausible.domain.trim() : "";
    if (plausibleSrc && plausibleDomain) {
      let secure = false;
      try {
        secure = new URL(plausibleSrc).protocol === "https:";
      } catch {
        secure = false;
      }
      if (secure) {
        loadTag("shipsite-plausible", plausibleSrc, { "data-domain": plausibleDomain });
      }
    }
  }, []);

  return null;
}
