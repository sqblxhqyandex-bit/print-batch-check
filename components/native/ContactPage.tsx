import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContactForm } from "@/components/site/ContactForm";
import { InlineText, SectionBlock, type SectionData } from "@/components/site/RichSections";
import { uiStringsFor } from "@/lib/ui-strings";

type ContactContent = {
  h1?: string;
  heroText?: string;
  sections?: SectionData[];
};

export function ContactPage({ route, content, config }: NativeRouteProps) {
  const page = content as unknown as ContactContent;
  const t = uiStringsFor(config.language || "en");
  const sections = page.sections ?? [];
  const labels = {
    formName: t.formName,
    formEmail: t.formEmail,
    formMessage: t.formMessage,
    formMessageHint: t.formMessageHint,
    formSubmit: t.formSubmit,
    formSending: t.formSending,
    formSent: t.formSent,
    formError: t.formError,
    formRequired: t.formRequired,
  };

  return (
    <>
      <a className="pbc-skip" href="#main">
        {t.skipToContent}
      </a>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="pbc-pagehead">
          <div className="pbc-pagehead-inner">
            <h1 className="pbc-h1">{page.h1 ?? t.contactHeadline}</h1>
            {page.heroText && (
              <p className="pbc-pagehead-lede">
                <InlineText text={page.heroText} />
              </p>
            )}
          </div>
        </div>

        <section className="pbc-section pbc-tone-surface" id="contact">
          <div className="pbc-section-inner pbc-contact-wrap">
            <div className="pbc-section-main">
              <h2 className="pbc-h2">{t.contactHeadline}</h2>
              <ContactForm labels={labels} />
            </div>
            <aside className="pbc-contact-aside">
              <h2 className="pbc-h2">{t.contactEmailLabel}</h2>
              <p className="pbc-contact-email">
                <a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a>
              </p>
              <p className="pbc-note">{t.contactEmailNote}</p>
              <p className="pbc-note">{t.replyTime}</p>
            </aside>
          </div>
        </section>

        {sections.map((section, i) => (
          <SectionBlock
            key={section.id ?? i}
            section={section}
            tone={i % 2 === 0 ? "ground" : "surface"}
          />
        ))}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
