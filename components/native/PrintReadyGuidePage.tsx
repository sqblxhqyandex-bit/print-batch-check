import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineText, SectionBlock, type SectionData } from "@/components/site/RichSections";
import { uiStringsFor } from "@/lib/ui-strings";

type Cta = { label?: string; href?: string; primary?: boolean; action?: string };
type GuideContent = {
  title?: string;
  description?: string;
  h1?: string;
  heroText?: string;
  ctas?: Cta[];
  sections?: SectionData[];
};

/** Only public, in-site links are rendered: no checkout, pay or auth routes. */
function isPublicHref(href: string): boolean {
  if (/^\/api\//.test(href)) return false;
  if (/sign-in|\/account\//.test(href)) return false;
  return href.startsWith("/") || href.startsWith("#");
}

export function PrintReadyGuidePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language || "en");
  const page = content as unknown as GuideContent;
  const sections = page.sections ?? [];
  const ctas = (page.ctas ?? []).filter(
    (cta): cta is Cta & { href: string } =>
      typeof cta.href === "string" && isPublicHref(cta.href) && !cta.action,
  );
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const relatedLinks = (config.nav ?? []).filter((link) => link.href !== route.path);
  const contactLink = (config.footerGroups ?? [])
    .flatMap((group) => group.links ?? [])
    .find((link) => link.href === "/contact/");
  if (contactLink && !relatedLinks.some((link) => link.href === contactLink.href)) {
    relatedLinks.push(contactLink);
  }

  return (
    <>
      <a className="pbc-skip" href="#main">
        {t.skipToContent}
      </a>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="pbc-pagehead">
          <div className="pbc-pagehead-inner">
            <h1 className="pbc-h1">{page.h1 ?? content.title}</h1>
            {page.heroText && (
              <p className="pbc-pagehead-lede">
                <InlineText text={page.heroText} />
              </p>
            )}
            {primaryCta && (
              <div className="pbc-pagehead-actions">
                <a className="pbc-cta" href={primaryCta.href}>
                  {primaryCta.label ?? t.closingAction}
                </a>
              </div>
            )}
          </div>
        </div>

        {sections.map((section, i) => (
          <SectionBlock
            key={section.id ?? i}
            section={section}
            tone={i % 2 === 0 ? "surface" : "ground"}
          />
        ))}

        {relatedLinks.length > 0 && (
          <section className="pbc-section pbc-tone-ground" id="related">
            <div className="pbc-section-inner">
              <h2 className="pbc-h2">{t.relatedPages}</h2>
              <ul className="pbc-list">
                {relatedLinks.map((link, i) => (
                  <li key={i}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className="pbc-closing">
          <div className="pbc-closing-inner">
            <h2 className="pbc-h2">{t.closingTitle}</h2>
            <p className="pbc-closing-line">{t.closingLine}</p>
            <a className="pbc-cta" href="/#tool">
              {t.closingAction}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
