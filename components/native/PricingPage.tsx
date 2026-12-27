import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineText, SectionBlock, type SectionData } from "@/components/site/RichSections";
import { uiStringsFor } from "@/lib/ui-strings";

type FaqEntry = { question: string; answer: string };
type PricingContent = {
  h1?: string;
  heroText?: string;
  sections?: SectionData[];
  faq?: FaqEntry[];
};

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language || "en");
  const page = content as unknown as PricingContent;
  const sections = page.sections ?? [];
  const faq = page.faq ?? [];
  // The FAQ renders once, under the id "faq": the content's own faq section
  // carries the heading and intro, the faq entries carry the questions.
  const faqSection = sections.find((section) => section.id === "faq");
  const bodySections = sections.filter((section) => section.id !== "faq");

  return (
    <>
      <a className="pbc-skip" href="#main">
        {t.skipToContent}
      </a>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="pbc-pagehead pbc-pricing-head">
          <div className="pbc-pagehead-inner">
            <h1 className="pbc-h1">{page.h1 ?? content.title}</h1>
            {page.heroText && (
              <p className="pbc-pagehead-lede">
                <InlineText text={page.heroText} />
              </p>
            )}
            <div className="pbc-pagehead-actions">
              <a className="pbc-cta" href="/#tool">
                {t.pricingFreeCta}
              </a>
            </div>
          </div>
        </div>

        {bodySections.map((section, i) => (
          <SectionBlock
            key={section.id ?? i}
            section={section}
            tone={i % 2 === 0 ? "surface" : "ground"}
          />
        ))}

        {(faq.length > 0 || faqSection) && (
          <section className="pbc-section pbc-tone-ground pbc-faq" id="faq">
            <div className="pbc-section-inner">
              <h2 className="pbc-h2">{faqSection?.title ?? t.faqTitle}</h2>
              {faqSection?.body && (
                <p className="pbc-prose">
                  <InlineText text={faqSection.body} />
                </p>
              )}
              <div className="pbc-faq-list">
                {faq.map((entry, i) => (
                  <details key={i} className="pbc-faq-item">
                    <summary>{entry.question}</summary>
                    <p>
                      <InlineText text={entry.answer} />
                    </p>
                  </details>
                ))}
              </div>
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
