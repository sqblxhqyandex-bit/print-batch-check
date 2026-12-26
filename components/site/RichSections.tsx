import type { ReactNode } from "react";

export type SectionItem = string | { title?: string; body?: string; label?: string; text?: string; href?: string; url?: string };
export type SectionTableRow = string[] | { cells?: string[]; status?: string };
export type SectionTable = {
  columns?: string[];
  head?: string[];
  rows?: SectionTableRow[];
  caption?: string;
};

function rowCells(row: SectionTableRow): string[] {
  if (Array.isArray(row)) return row;
  return Array.isArray(row?.cells) ? row.cells : [];
}
export type SectionImage = { src: string; alt?: string; caption?: string };
export type SectionData = {
  id?: string;
  title?: string;
  body?: string;
  items?: SectionItem[];
  steps?: SectionItem[];
  table?: SectionTable;
  image?: SectionImage;
  note?: string;
  lastCheckedAt?: string;
  sources?: Array<{ label?: string; url: string }>;
  links?: Array<{ label?: string; href?: string; url?: string }>;
  [key: string]: unknown;
};

/** Render inline markdown from the approved copy: links [text](href) and **bold**. */
export function InlineText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1] !== undefined && match[2] !== undefined) {
      const href = match[2];
      const external = /^https?:\/\//i.test(href);
      parts.push(
        <a
          key={key++}
          href={href}
          {...(external ? { target: "_blank", rel: "noopener" } : {})}
        >
          {match[1]}
        </a>,
      );
    } else if (match[3] !== undefined) {
      parts.push(<strong key={key++}>{match[3]}</strong>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function Paragraphs({ body }: { body?: string }) {
  if (!body) return null;
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((block, i) => {
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        const isList = lines.length > 1 && lines.every((l) => /^[-•*]\s+/.test(l));
        if (isList) {
          return (
            <ul key={i} className="pbc-list">
              {lines.map((l, j) => (
                <li key={j}>
                  <InlineText text={l.replace(/^[-•*]\s+/, "")} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="pbc-prose">
            <InlineText text={block} />
          </p>
        );
      })}
    </>
  );
}

function ItemList({ items, ordered }: { items?: SectionItem[]; ordered?: boolean }) {
  if (!items || items.length === 0) return null;
  const List = ordered ? "ol" : "ul";
  return (
    <List className={ordered ? "pbc-steps" : "pbc-list"}>
      {items.map((item, i) => {
        if (typeof item === "string") {
          return (
            <li key={i}>
              <InlineText text={item} />
            </li>
          );
        }
        const title = item.title ?? item.label ?? "";
        const body = item.body ?? item.text ?? "";
        const href = item.href ?? item.url;
        return (
          <li key={i} className={title ? "pbc-item-card" : undefined}>
            {title && (
              <span className="pbc-item-title">
                {href ? <a href={href}>{title}</a> : <InlineText text={title} />}
              </span>
            )}
            {body && (
              <span className="pbc-item-body">
                <InlineText text={body} />
              </span>
            )}
          </li>
        );
      })}
    </List>
  );
}

function DataTable({ table, lastCheckedAt }: { table?: SectionTable; lastCheckedAt?: string }) {
  if (!table || !table.rows || table.rows.length === 0) return null;
  const head = table.columns ?? table.head ?? [];
  return (
    <div className="pbc-table-wrap">
      <div className="ss-scroll">
        <table className="pbc-table">
          {table.caption && <caption>{table.caption}</caption>}
          {head.length > 0 && (
            <thead>
              <tr>
                {head.map((c, i) => (
                  <th scope="col" key={i}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={ri}>
                {rowCells(row).map((cell, ci) => {
                  const Tag = ci === 0 ? "th" : "td";
                  return (
                    <Tag key={ci} scope={ci === 0 ? "row" : undefined}>
                      <InlineText text={cell} />
                    </Tag>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {lastCheckedAt && (
        <p className="pbc-table-date">
          <time dateTime={lastCheckedAt}>{lastCheckedAt}</time>
        </p>
      )}
    </div>
  );
}

export function SectionBlock({
  section,
  tone = "ground",
}: {
  section: SectionData;
  tone?: "ground" | "surface";
}) {
  const hasTable = !!section.table && (section.table.rows?.length ?? 0) > 0;
  const hasItems = (section.items?.length ?? 0) > 0;
  const hasSteps = (section.steps?.length ?? 0) > 0;
  const hasImage = !!section.image?.src;
  return (
    <section
      id={section.id}
      className={`pbc-section pbc-tone-${tone} pbc-section-${section.id ?? "x"}`}
    >
      <div className="pbc-section-inner">
        {section.title && <h2 className="pbc-h2">{section.title}</h2>}
        <div className={`pbc-section-grid${hasImage ? " pbc-has-aside" : ""}`}>
          <div className="pbc-section-main">
            <Paragraphs body={section.body} />
            {hasSteps && <ItemList items={section.steps} ordered />}
            {hasItems && <ItemList items={section.items} />}
            {section.note && (
              <p className="pbc-note">
                <InlineText text={section.note} />
              </p>
            )}
            {hasTable && <DataTable table={section.table} lastCheckedAt={section.lastCheckedAt} />}
            {section.sources && section.sources.length > 0 && (
              <p className="pbc-sources">
                {section.sources.map((s, i) => (
                  <a key={i} href={s.url} rel="noopener" target="_blank">
                    {s.label ?? s.url}
                  </a>
                ))}
              </p>
            )}
            {section.links && section.links.length > 0 && (
              <p className="pbc-sources">
                {section.links.map((l, i) => (
                  <a key={i} href={l.href ?? l.url ?? "#"}>
                    {l.label ?? l.href ?? l.url}
                  </a>
                ))}
              </p>
            )}
          </div>
          {hasImage && (
            <figure className="pbc-figure pbc-section-aside">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={section.image!.src} alt={section.image!.alt ?? ""} loading="lazy" />
              {section.image!.caption && <figcaption>{section.image!.caption}</figcaption>}
            </figure>
          )}
        </div>
      </div>
    </section>
  );
}
