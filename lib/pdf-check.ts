// The batch print-ready PDF checker's engine.
//
// Runs entirely in the visitor's browser: pdf.js opens each local PDF, renders
// every page to a small canvas, and the canvas pixels tell us how far the
// artwork reaches toward the page edge. Nothing is uploaded.

export type Units = "mm" | "in" | "pt";

export interface JobSpec {
  units: Units;
  trimWidth: number;
  trimHeight: number;
  bleed: number;
  tolerance: number;
}

export interface RowReading {
  /** ui-strings key for the row's label. */
  labelKey: "rowPageSize" | "rowTrimBox" | "rowBleedBox" | "rowArtwork";
  /** A plain data string, or "@key" meaning "render ui-strings[key]". */
  text: string;
}

export interface PageReading {
  page: number;
  status: "pass" | "fix" | "manual";
  rows: RowReading[];
  issues: string[];
  preview?: string;
  frame?: {
    trim: { x: number; y: number; w: number; h: number };
    bleed: { x: number; y: number; w: number; h: number };
  };
}

export interface FileReading {
  name: string;
  size: number;
  status: "pass" | "fix" | "manual";
  note?: string;
  pages: PageReading[];
}

export interface BatchReport {
  files: FileReading[];
  counts: { pass: number; fix: number; manual: number };
}

export type ProgressFn = (info: {
  fileIndex: number;
  fileCount: number;
  fileName: string;
  page: number;
  pages: number;
}) => void;

const PT_PER_MM = 72 / 25.4;

export function toPoints(value: number, units: Units): number {
  if (units === "mm") return value * PT_PER_MM;
  if (units === "in") return value * 72;
  return value;
}

export function fromPoints(points: number, units: Units): number {
  if (units === "mm") return points / PT_PER_MM;
  if (units === "in") return points / 72;
  return points;
}

function round(value: number, digits = 1): number {
  const f = Math.pow(10, digits);
  return Math.round(value * f) / f;
}

export function formatLength(points: number, units: Units): string {
  const v = fromPoints(points, units);
  const digits = units === "pt" ? 0 : v >= 100 ? 0 : 1;
  return `${round(v, digits)} ${units}`;
}

// ---------------------------------------------------------------------------
// Declared boxes: scan the raw bytes and the inflated object streams for
// /TrimBox and /BleedBox arrays. Many PDFs declare them, some do not.

function parseBoxList(text: string, name: string): number[][] {
  const out: number[][] = [];
  const re = new RegExp("/" + name + "\\s*\\[\\s*([-0-9.\\s]+?)\\s*\\]", "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const nums = m[1].trim().split(/\s+/).map(Number).filter((n) => Number.isFinite(n));
    if (nums.length === 4) out.push(nums);
  }
  return out;
}

async function inflate(bytes: Uint8Array): Promise<string | null> {
  try {
    const DS = (globalThis as unknown as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream;
    if (!DS) return null;
    const ds = new DS("deflate");
    const writer = ds.writable.getWriter();
    const reader = ds.readable.getReader();
    void writer.write(bytes as unknown as BufferSource);
    void writer.close().catch(() => {});
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.length;
        if (total > 4_000_000) break;
      }
    }
    const joined = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      joined.set(c, offset);
      offset += c.length;
    }
    return new TextDecoder("latin1").decode(joined);
  } catch {
    return null;
  }
}

async function readDeclaredBoxes(bytes: Uint8Array): Promise<{ trim: number[][]; bleed: number[][] }> {
  const latin = new TextDecoder("latin1").decode(bytes);
  const trim = parseBoxList(latin, "TrimBox");
  const bleed = parseBoxList(latin, "BleedBox");
  if (trim.length && bleed.length) return { trim, bleed };

  // Inflate the streams that hold object dictionaries.
  const marker = "stream";
  let searchFrom = 0;
  let scanned = 0;
  const texts: string[] = [];
  while (scanned < 40) {
    const idx = latin.indexOf(marker, searchFrom);
    if (idx < 0) break;
    let start = idx + marker.length;
    if (latin[start] === "\r") start += 1;
    if (latin[start] === "\n") start += 1;
    searchFrom = start + 2;
    if (latin.slice(start - 12, start - 1).includes("endstream")) continue;
    const slice = bytes.subarray(start, Math.min(bytes.length, start + 3_000_000));
    const inflated = await inflate(slice);
    if (inflated && (inflated.includes("TrimBox") || inflated.includes("BleedBox"))) {
      texts.push(inflated);
      scanned += 1;
    } else {
      scanned += 1;
    }
    if (texts.length >= 26) break;
  }
  for (const text of texts) {
    trim.push(...parseBoxList(text, "TrimBox"));
    bleed.push(...parseBoxList(text, "BleedBox"));
  }
  return { trim, bleed };
}

function boxSize(box: number[]): { w: number; h: number } {
  return { w: Math.abs(box[2] - box[0]), h: Math.abs(box[3] - box[1]) };
}

// ---------------------------------------------------------------------------
// Artwork coverage from the rendered page's pixels.

function measureInk(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { x0: number; y0: number; x1: number; y1: number; ink: number } | null {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  let ink = 0;
  for (let y = 0; y < height; y += 1) {
    const row = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      const i = row + x * 4;
      const a = data[i + 3];
      if (a < 16) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r < 244 || g < 244 || b < 244) {
        ink += 1;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x0, y0, x1, y1, ink };
}

function labelEdge(edge: "edgeLeft" | "edgeRight" | "edgeTop" | "edgeBottom"): string {
  return "@" + edge;
}

// ---------------------------------------------------------------------------

export async function analyzeBatch(
  files: File[],
  spec: JobSpec,
  onProgress?: ProgressFn,
): Promise<BatchReport> {
  const pdfjs = (await import("pdfjs-dist")) as unknown as {
    GlobalWorkerOptions: { workerSrc: string };
    getDocument: (opts: Record<string, unknown>) => { promise: Promise<PdfDoc> };
  };
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";

  const trimWpt = toPoints(spec.trimWidth, spec.units);
  const trimHpt = toPoints(spec.trimHeight, spec.units);
  const bleedPt = toPoints(spec.bleed, spec.units);
  const tolPt = toPoints(spec.tolerance, spec.units);
  const expectedW = trimWpt + bleedPt * 2;
  const expectedH = trimHpt + bleedPt * 2;

  const result: FileReading[] = [];

  for (let fi = 0; fi < files.length; fi += 1) {
    const file = files[fi];
    const fileReading: FileReading = {
      name: file.name,
      size: file.size,
      status: "pass",
      pages: [],
    };
    result.push(fileReading);

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      fileReading.status = "manual";
      fileReading.note = "@notReadableFile";
      fileReading.pages.push({
        page: 1,
        status: "manual",
        rows: [
          { labelKey: "rowTrimBox", text: "@notReadable" },
          { labelKey: "rowBleedBox", text: "@notReadable" },
        ],
        issues: [],
      });
      continue;
    }

    let doc: PdfDoc | null = null;
    try {
      doc = await pdfjs.getDocument({
        data: bytes.slice(),
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        wasmUrl: "/pdfjs/wasm/",
        isEvalSupported: false,
      }).promise;
    } catch {
      doc = null;
    }

    if (!doc) {
      fileReading.status = "manual";
      fileReading.note = "@notReadableFile";
      fileReading.pages.push({
        page: 1,
        status: "manual",
        rows: [
          { labelKey: "rowTrimBox", text: "@notReadable" },
          { labelKey: "rowBleedBox", text: "@notReadable" },
        ],
        issues: [],
      });
      continue;
    }

    const declared = await readDeclaredBoxes(bytes);
    const declaredTrim = declared.trim[0] ? boxSize(declared.trim[0]) : null;
    const declaredBleedBox = declared.bleed[0] ? boxSize(declared.bleed[0]) : null;

    const pageCount = doc.numPages;
    for (let p = 1; p <= pageCount; p += 1) {
      onProgress?.({
        fileIndex: fi + 1,
        fileCount: files.length,
        fileName: file.name,
        page: p,
        pages: pageCount,
      });
      // Let the browser paint the progress line between pages.
      await new Promise((r) => setTimeout(r, 0));

      let page: PdfPage;
      try {
        page = await doc.getPage(p);
      } catch {
        fileReading.pages.push({
          page: p,
          status: "manual",
          rows: [
            { labelKey: "rowTrimBox", text: "@notReadable" },
            { labelKey: "rowBleedBox", text: "@notReadable" },
          ],
          issues: [],
        });
        continue;
      }

      const base = page.getViewport({ scale: 1 });
      const pageW = base.width;
      const pageH = base.height;

      const issues: string[] = [];
      const rows: RowReading[] = [];
      const sizeOk =
        Math.abs(pageW - expectedW) <= Math.max(tolPt, 0.75) &&
        Math.abs(pageH - expectedH) <= Math.max(tolPt, 0.75);
      rows.push({
        labelKey: "rowPageSize",
        text: `${formatLength(pageW, spec.units)} × ${formatLength(pageH, spec.units)} — ${
          sizeOk
            ? "@pageSizeMatches"
            : `@pageSizeOff|${formatLength(expectedW, spec.units)} × ${formatLength(expectedH, spec.units)}`
        }`,
      });
      if (!sizeOk) issues.push(`@pageSizeOff|${formatLength(expectedW, spec.units)} × ${formatLength(expectedH, spec.units)}`);

      if (declaredTrim) {
        rows.push({
          labelKey: "rowTrimBox",
          text: `${formatLength(declaredTrim.w, spec.units)} × ${formatLength(declaredTrim.h, spec.units)}`,
        });
        const trimOk =
          Math.abs(declaredTrim.w - trimWpt) <= Math.max(tolPt, 0.75) &&
          Math.abs(declaredTrim.h - trimHpt) <= Math.max(tolPt, 0.75);
        if (!trimOk) {
          issues.push(
            `@trimBoxOff|${formatLength(declaredTrim.w, spec.units)} × ${formatLength(declaredTrim.h, spec.units)}`,
          );
        }
      } else {
        rows.push({ labelKey: "rowTrimBox", text: "@notDeclared" });
      }

      if (declaredBleedBox) {
        const bBleed = { w: declaredBleedBox.w, h: declaredBleedBox.h };
        rows.push({
          labelKey: "rowBleedBox",
          text: `${formatLength(bBleed.w, spec.units)} × ${formatLength(bBleed.h, spec.units)}`,
        });
        const bleedOk =
          Math.abs(bBleed.w - (trimWpt + bleedPt * 2)) <= Math.max(tolPt, 0.75) &&
          Math.abs(bBleed.h - (trimHpt + bleedPt * 2)) <= Math.max(tolPt, 1);
        if (!bleedOk) {
          issues.push(
            `@bleedBoxOff|${formatLength(bBleed.w, spec.units)} × ${formatLength(bBleed.h, spec.units)}`,
          );
        }
      } else {
        rows.push({ labelKey: "rowBleedBox", text: "@notDeclared" });
      }

      // Render a small preview and measure how far the artwork reaches.
      const scale = Math.min(320 / pageW, 320 / pageH);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(8, Math.floor(vp.width));
      canvas.height = Math.max(8, Math.floor(vp.height));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      let preview: string | undefined;
      let shortEdges: string[] = [];
      let blank = false;
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        try {
          await page.render({ canvas, canvasContext: ctx, viewport: vp } as unknown as RenderParams).promise;
          preview = canvas.toDataURL("image/jpeg", 0.72);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const ink = measureInk(img.data, canvas.width, canvas.height);
          if (!ink) {
            blank = true;
            shortEdges = [];
          } else {
            const ptPerPx = pageW / canvas.width;
            const left = ink.x0 * ptPerPx;
            const right = (canvas.width - 1 - ink.x1) * ptPerPx;
            const top = ink.y0 * ptPerPx;
            const bottom = (canvas.height - 1 - ink.y1) * ptPerPx;
            const eps = Math.max(tolPt * 0.5, 0.4);
            if (left > bleedPt + eps) shortEdges.push(labelEdge("edgeLeft"));
            if (right > bleedPt + eps) shortEdges.push(labelEdge("edgeRight"));
            if (top > bleedPt + eps) shortEdges.push(labelEdge("edgeTop"));
            if (bottom > bleedPt + eps) shortEdges.push(labelEdge("edgeBottom"));
          }
        } catch {
          preview = undefined;
        }
      }

      if (blank) {
        rows.push({ labelKey: "rowArtwork", text: "@artworkBlank" });
        issues.push("@artworkBlank");
      } else if (shortEdges.length === 0) {
        rows.push({ labelKey: "rowArtwork", text: "@artworkReaches" });
      } else {
        rows.push({ labelKey: "rowArtwork", text: `@artworkShort|${shortEdges.join(",")}` });
        issues.push(`@artworkShort|${shortEdges.join(",")}`);
      }

      const pageStatus: PageReading["status"] = issues.length ? "fix" : "pass";
      fileReading.pages.push({
        page: p,
        status: pageStatus,
        rows,
        issues,
        preview,
        frame: {
          trim: {
            x: bleedPt / pageW,
            y: bleedPt / pageH,
            w: trimWpt / pageW,
            h: trimHpt / pageH,
          },
          bleed: {
            x: 0,
            y: 0,
            w: 1,
            h: 1,
          },
        },
      });
      void page.cleanup?.();
    }

    try {
      await doc.destroy();
    } catch {
      /* nothing to do */
    }

    if (fileReading.pages.some((pg) => pg.status === "fix")) fileReading.status = "fix";
    else if (fileReading.pages.every((pg) => pg.status === "manual") || fileReading.pages.length === 0) {
      fileReading.status = "manual";
    }
  }

  const counts = { pass: 0, fix: 0, manual: 0 };
  for (const f of result) counts[f.status] += 1;
  return { files: result, counts };
}

// Minimal structural types for the parts of pdf.js we touch.
interface PdfDoc {
  numPages: number;
  getPage: (n: number) => Promise<PdfPage>;
  destroy: () => Promise<void>;
}
interface PdfPage {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: RenderParams) => { promise: Promise<void> };
  cleanup?: () => void;
}
interface RenderParams {
  canvas?: HTMLCanvasElement;
  canvasContext: CanvasRenderingContext2D;
  viewport: unknown;
}

export function buildChecklistCsv(report: BatchReport): string {
  const header = ["file", "page", "status", "issues", "page size", "TrimBox", "BleedBox", "artwork at bleed"];
  const lines: string[][] = [header];
  for (const f of report.files) {
    if (f.pages.length === 0) {
      lines.push([f.name, "", f.status, f.note ?? "", "", "", "", ""]);
    }
    for (const pg of f.pages) {
      const row = (key: RowReading["labelKey"]) => pg.rows.find((r) => r.labelKey === key)?.text ?? "";
      lines.push([
        f.name,
        String(pg.page),
        pg.status,
        pg.issues.join("; "),
        row("rowPageSize"),
        row("rowTrimBox"),
        row("rowBleedBox"),
        row("rowArtwork"),
      ]);
    }
  }
  return lines
    .map((cols) =>
      cols
        .map((c) => {
          const clean = c.replace(/^@\w+\|?/, "").replace(/@(\w+)/g, "$1");
          return /[",\n]/.test(clean) ? `"${clean.replace(/"/g, '""')}"` : clean;
        })
        .join(","),
    )
    .join("\n");
}
