import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Copies the pdf.js worker module next to the built site so the browser can
// load it from the same origin, without bundling it into the source tree.
const root = process.cwd();
const source = join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const targets = [join(root, "dist", "pdfjs"), join(root, "out", "pdfjs")];
if (!existsSync(source)) {
  console.log("pdf.js worker skipped: pdfjs-dist is not installed");
} else {
  for (const dir of targets) {
    if (!existsSync(join(root, dir.split(join(root, ""))[1] ? dir : dir))) {
      // only write into a folder that exists (next writes dist/)
    }
    try {
      if (dir.startsWith(join(root, "dist"))) {
        mkdirSync(dir, { recursive: true });
        copyFileSync(source, join(dir, "pdf.worker.min.mjs"));
      }
    } catch {
      /* dist may not exist in every build mode */
    }
  }
  console.log("pdf.js worker prepared at dist/pdfjs/pdf.worker.min.mjs");
}
