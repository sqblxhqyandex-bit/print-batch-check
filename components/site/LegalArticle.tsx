import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineText, type SectionData } from "@/components/site/RichSections";
import { uiStringsFor } from "@/lib/ui-strings";

export type LegalContent = {
  title?: string;
  description?: string;
  h1?: string;
  heroText?: string;
  lastUpdated?: string;
  lastCheckedAt?: string;
  sections?: SectionData[];
};

export function LegalArticle({
  route,
  content,
  config,
  kind,
}: NativeRouteProps & { kind: string }) {
  const t = uiStringsFor(config.language || "en");
  const page = content as unknown as LegalContent;
  const sections = page.sections ?? [];
  const heading = page.h1 ?? content.title ?? "";
  const lede = page.heroText ?? page.description ?? "";
  const updated = page.lastUpdated ?? page.lastCheckedAt;

  return (
    <>
      <a className="pbc-skip" href="#main">
        {t.skipToContent}
      </a>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className={`pbc-pagehead pbc-${kind}-head`}>
          <div className="pbc-pagehead-inner">
            <h1 className="pbc-h1">{heading}</h1>
            {lede && (
              <p className="pbc-pagehead-lede">
                <InlineText text={lede} />
              </p>
            )}
          </div>
        </div>
        <div className="pbc-legal-body">
          <div className="pbc-legal-body-inner">
            <nav className="pbc-toc" aria-label={t.onThisPage}>
              <p className="pbc-toc-title">{t.onThisPage}</p>
              <ul>
                {sections.map((s, i) =>
                  s.id ? (
                    <li key={s.id ?? i}>
                      <a href={`#${s.id}`}>{s.title ?? s.id}</a>
                    </li>
                  ) : null,
                )}
              </ul>
            </nav>
            <article className="pbc-legal-article">
              {sections.map((section, i) => (
                <section key={section.id ?? i} id={section.id}>
                  {section.title && <h2 className="pbc-h2">{section.title}</h2>}
                  {section.body &&
                    section.body
                      .split(/\n{2,}/)
                      .map((b) => b.trim())
                      .filter(Boolean)
                      .map((block, j) => (
                        <p key={j} className="pbc-prose">
                          <InlineText text={block} />
                        </p>
                      ))}
                  {section.items && section.items.length > 0 && (
                    <ul className="pbc-list">
                      {section.items.map((item, j) => (
                        <li key={j}>
                          <InlineText
                            text={typeof item === "string" ? item : (item.body ?? item.text ?? item.title ?? "")}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
              {updated && (
                <p className="pbc-updated">
                  {t.legalUpdated}: <time dateTime={updated}>{updated}</time>
                </p>
              )}
            </article>
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
