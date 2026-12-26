import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { PdfBatchChecker } from "@/components/native/PdfBatchChecker";
import { InlineText, SectionBlock, type SectionData } from "@/components/site/RichSections";
import { uiStringsFor } from "@/lib/ui-strings";

type FaqEntry = { question: string; answer: string };
type HomeContent = {
  h1?: string;
  heroText?: string;
  sections?: SectionData[];
  faq?: FaqEntry[];
};

export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language || "en");
  const page = content as unknown as HomeContent;
  const sections = page.sections ?? [];
  const faq = page.faq ?? [];

  return (
    <>
      <a className="pbc-skip" href="#main">
        {t.skipToContent}
      </a>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="pbc-field">
          <section className="pbc-hero">
            <div className="pbc-hero-inner">
              <h1 className="pbc-h1">{page.h1 ?? content.title}</h1>
            </div>
          </section>

          <section id="tool" className="pbc-stage" aria-label={t.toolTitle}>
            <div className="pbc-stage-inner">
              <PdfBatchChecker t={t} />
            </div>
          </section>
        </div>

        {page.heroText && (
          <section className="pbc-intro">
            <div className="pbc-intro-inner">
              <p className="pbc-lede">
                <InlineText text={page.heroText} />
              </p>
            </div>
          </section>
        )}

        {sections.map((section, i) => (
          <SectionBlock
            key={section.id ?? i}
            section={section}
            tone={section.id === "specification" ? "surface" : i % 2 === 0 ? "ground" : "surface"}
          />
        ))}

        {faq.length > 0 && (
          <section className="pbc-section pbc-tone-ground pbc-faq" id="faq">
            <div className="pbc-section-inner">
              <h2 className="pbc-h2">{t.faqTitle}</h2>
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
            <a className="pbc-cta" href="#tool">
              {t.closingAction}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
