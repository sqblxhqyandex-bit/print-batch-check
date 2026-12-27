// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.

/** Every string the site's code uses, in the primary language. */
const primary = {
  skipToContent: "Skip to content",
  siteNav: "Main navigation",
  footerNav: "Footer navigation",
  brandHome: "Print Batch Check home",
  openMenu: "Menu",
  poweredBy: "Powered by ShipSite",
  faqTitle: "Frequently asked questions",
  onThisPage: "On this page",
  relatedPages: "Related pages",
  legalUpdated: "Last updated",
  pricingFreeCta: "Check PDFs free",
  pricingPaidCta: "Not on sale yet",
  contactHeadline: "Send us a message",
  contactEmailNote: "Prefer email? Write to us directly.",
  closingTitle: "Check this batch, page by page",
  closingLine: "Drop the PDFs in, set the trim size once, and read every page against it.",
  closingAction: "Check PDFs now",

  // Tool labels
  toolTitle: "Batch print-ready PDF check",
  chooseFiles: "Choose PDF files",
  dropHint: "or drop a batch here — PDF only, up to 50 files, 50 MB each",
  filesReady: "{count} PDFs ready",
  fileOneReady: "1 PDF ready",
  clearFiles: "Clear",
  removeFile: "Remove {name}",
  unitsLabel: "Units",
  unitMm: "mm",
  unitIn: "in",
  unitPt: "pt",
  trimWidth: "Trim width",
  trimHeight: "Trim height",
  bleedLabel: "Bleed",
  trimWidthHint: "Finished width, without bleed",
  trimHeightHint: "Finished height, without bleed",
  bleedHint: "Each side",
  moreOptions: "More options",
  toleranceLabel: "Size tolerance",
  toleranceHint: "How far a page may drift from the spec before it is flagged.",
  startIdle: "Add PDF files to check",
  startReadyOne: "Check this PDF",
  startReadyMany: "Check {count} PDFs",
  startWorking: "Checking…",
  resultEmptyHint: "Page-by-page results and a correction checklist appear here after a check.",
  csvDownload: "Download correction checklist (CSV)",
  restart: "Check another batch",
  feedbackInvite: "Got your result? Tell us how this batch went — what read clearly and what did not.",
  feedbackAction: "Send feedback",

  // Errors
  errorNoFiles: "Add at least one PDF file first.",
  errorTrimWidth: "Enter a trim width.",
  errorTrimHeight: "Enter a trim height.",
  errorBleed: "Enter a bleed.",
  errorNumber: "Enter a number greater than zero.",
  errorTooMany: "That is more than 50 files. Check them in smaller batches.",
  errorTooBig: "“{name}” is over 50 MB. Split it or pick a smaller file.",
  errorNotPdf: "“{name}” is not a PDF. Only PDF files can be checked.",
  errorGeneric: "Something went wrong while reading this batch. Try again.",

  // Progress
  workingStage: "Checking {file} — page {page} of {pages}",
  workingFile: "Reading file {index} of {total}",
  progressLabel: "Batch check progress",

  // Results
  resultTitle: "Batch result",
  targetPrefix: "Checked against",
  resultSummary: "{files} checked · {pass} passed · {fix} need correction · {manual} for manual review",
  statusPass: "Pass",
  statusFix: "Needs correction",
  statusManual: "Manual review",
  resultsPerFile: "Per file",
  pageLabel: "Page {n}",
  rowPageSize: "Page size",
  rowTrimBox: "TrimBox",
  rowBleedBox: "BleedBox",
  rowArtwork: "Artwork at bleed",
  notDeclared: "not declared",
  notReadable: "could not be read",
  notReadableFile: "This file could not be opened, so its boxes could not be read. Open it in Acrobat to confirm it is a valid PDF.",
  pageSizeMatches: "matches the spec",
  pageSizeOff: "expected {expected}",
  artworkReaches: "reaches the bleed line on all four edges",
  artworkShort: "stops short of the bleed line on {edge}",
  artworkBlank: "no artwork found on this page",
  edgeLeft: "left",
  edgeRight: "right",
  edgeTop: "top",
  edgeBottom: "bottom",
  issuesHeading: "What to fix",
  declaredTrim: "{w} × {h}",
  declaredBleed: "{v} bleed all round",
  blankNote: "Blank page",

  // Pricing page
  periodLabel: "Billing period",
  periodMonth: "Monthly",
  periodYear: "Yearly",
  perMonth: "/mo",
  perYear: "/yr",
  billedYearly: "Billed {total} yearly",
  savePct: "Save {pct}%",
  freePrice: "$0",
  comingSoon: "Coming soon",
  freeNow: "Free today",
  recommended: "Recommended",
  planFreeName: "Free",
  planProName: "Pro",
  planStudioName: "Studio",
  planPassName: "Order Pass",
  planFreeFeatures: "Unlimited local checks, a correction checklist CSV, no account needed",
  planProFeatures: "Printable batch reports, saved order presets, 90-day history, one batch at a time with priority",
  planStudioFeatures: "Everything in Pro, 5 seats for the shop, shared preset library, 12-month history",
  planPassFeatures: "One 30-day pass for a single busy week: printable reports and history, no subscription",
  includesHeading: "What each plan includes",
  compareHeading: "Compare plans",
  colFeature: "Feature",
  ffChecksPerMonth: "Checks a month",
  ffBatchSize: "Files in one batch",
  ffPresets: "Saved order presets",
  ffReports: "Printable report",
  ffHistory: "Saved history",
  ffSeats: "Printers at the shop",
  ffSeatsSingle: "1",
  ffUnlimited: "Unlimited",
  ffDays90: "90 days",
  ffDays365: "12 months",
  ffDays30: "30 days",
  ffNone: "—",
  ffLocal: "In-browser only",
  ffPdf: "PDF",
  ffPriority: "Priority lane",
  ffYes: "Yes",
  pricingNote: "Prices are in US dollars. Pro and Studio are monthly or yearly subscriptions. Order Pass is a one-time 30-day pass.",
  pricingFreeNote: "Checking PDFs in the browser is free and stays free. Paid plans add reports and history — they are not on sale yet.",

  // Contact page
  contactEmail: "hello@printbatchcheck.com",
  contactEmailLabel: "Email",
  formName: "Your name",
  formEmail: "Your email",
  formMessage: "How can we help?",
  formSubmit: "Send message",
  formSending: "Sending…",
  formSent: "Thanks — your message was stored and will be read.",
  formError: "Your message could not be sent. Try again, or email us directly.",
  formRequired: "Fill in your email and a message first.",
  replyTime: "We answer every message within two working days.",
  formMessageHint: "Include the page, what you expected and what happened.",

  // Legal pages
  lastChecked: "Last checked",
  effectiveDate: "Effective date",
  backToTop: "Back to top",
};

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.errorTooBig, { name: "poster.pdf" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it. */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
