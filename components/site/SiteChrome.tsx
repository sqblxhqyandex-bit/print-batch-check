"use client";

import { usePathname } from "next/navigation";
import { SiteEvents } from "@/components/SiteEvents";
import { AnalyticsTags } from "@/components/site/AnalyticsTags";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

type NavLink = { label: string; href: string };
type FooterGroup = { title?: string; links?: NavLink[] };

function normalize(path: string | undefined): string {
  const p = (path || "/").split("#")[0].split("?")[0];
  const trimmed = p.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

function BrandMark() {
  return (
    <svg className="pbc-mark" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="30" height="30" rx="6" fill="var(--magenta)" />
      <rect x="7" y="7" width="18" height="18" fill="none" stroke="#fff" strokeWidth="1.6" />
      <rect x="3.5" y="3.5" width="25" height="25" fill="none" stroke="#7FD0DF" strokeWidth="1.2" strokeDasharray="3 2.4" />
      <path d="M11 20.5l4.2-8.5 3 5.2 2.3-3.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const t = uiStringsFor(config.language || "en");
  const nav = ((config.nav || []) as NavLink[]).filter((l) => l && l.href);
  const pathname = usePathname();
  const here = normalize(pathname || currentPath);
  const logo = config.brandLogo;
  return (
    <header className="pbc-header">
      <div className="pbc-header-inner">
        <a className="pbc-brand" href="/" aria-label={t.brandHome}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" width={30} height={30} className="brand-logo" />
          ) : (
            <BrandMark />
          )}
          <span className="pbc-brand-name">{config.brandName}</span>
        </a>
        <nav className="pbc-nav" aria-label={t.siteNav}>
          {nav.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={normalize(link.href) === here ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language || "en");
  const groups = ((config.footerGroups || []) as FooterGroup[]).filter((g) => g && (g.links || []).length);
  const note = (config as unknown as { footerNote?: string | null }).footerNote;
  const year = new Date().getFullYear();
  return (
    <>
      <SiteEvents />
      <AnalyticsTags />
      <footer className="pbc-footer">
      <div className="pbc-footer-inner">
        <div className="pbc-footer-brandcol">
          <a className="pbc-brand pbc-brand-footer" href="/">
            {config.brandLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.brandLogo} alt="" width={30} height={30} className="brand-logo" />
            ) : (
              <BrandMark />
            )}
            <span className="pbc-brand-name">{config.brandName}</span>
          </a>
          {note && <p className="pbc-footer-note">{note}</p>}
        </div>
        <nav className="pbc-footer-groups" aria-label={t.footerNav}>
          {groups.map((group, gi) => (
            <div key={group.title ?? gi} className="pbc-footer-group">
              {group.title && <h2 className="pbc-footer-grouptitle">{group.title}</h2>}
              <ul>
                {(group.links || []).map((link) => (
                  <li key={`${group.title}-${link.href}`}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="pbc-footer-small">
        <p>
          © {year} {config.brandName}
        </p>
        <p>
          <a href="https://shipsite.ai" rel="noopener nofollow">
            {t.poweredBy}
          </a>
        </p>
      </div>
      </footer>
    </>
  );
}
