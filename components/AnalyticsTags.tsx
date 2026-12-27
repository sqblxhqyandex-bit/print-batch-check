"use client";

// Renders the owner's analytics tags from lib/site-config.json (analyticsTags)
// in the production build only. Nothing is drawn: the effect bootstraps each
// configured vendor in ordinary code and appends its script to document.head.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { domain?: string; src?: string };
};

type ScriptAttrs = Record<string, string>;

type WindowWithTags = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: unknown;
};

function appendScript(src: string, attrs?: ScriptAttrs): void {
  if (document.head.querySelector(`script[src="${src.replace(/"/g, '\\"')}"]`)) return;
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export default function AnalyticsTags(): null {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const tags = (siteConfig as unknown as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags;
    if (!tags) return;
    const w = window as WindowWithTags;

    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4) {
      w.dataLayer = w.dataLayer || [];
      // eslint-disable-next-line prefer-rest-params
      w.gtag = function gtag() {
        (w.dataLayer as unknown[]).push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    const clarity = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarity) {
      if (!w.clarity) {
        // eslint-disable-next-line prefer-rest-params
        const queued = function clarity() {
          const holder = w as WindowWithTags & { clarity?: { q?: unknown[] } };
          const fn = holder.clarity as { q?: unknown[] } & ((...args: unknown[]) => void);
          fn.q = fn.q || [];
          fn.q.push(arguments);
        };
        w.clarity = queued;
      }
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }

    const plausibleSrc = typeof tags.plausible?.src === "string" ? tags.plausible.src.trim() : "";
    const plausibleDomain = typeof tags.plausible?.domain === "string" ? tags.plausible.domain.trim() : "";
    if (plausibleSrc && plausibleDomain) {
      try {
        if (new URL(plausibleSrc).protocol === "https:") {
          appendScript(plausibleSrc, { "data-domain": plausibleDomain });
        }
      } catch {
        // Invalid URL: skip this tag.
      }
    }
  }, []);

  return null;
}
