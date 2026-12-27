"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  analyzeBatch,
  buildChecklistCsv,
  type BatchReport,
  type JobSpec,
  type PageReading,
  type RowReading,
  type Units,
} from "@/lib/pdf-check";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

const MAX_FILES = 50;
const MAX_BYTES = 50 * 1024 * 1024;

type State = "idle" | "working" | "result" | "error";

function uiText(t: UiStrings, text: string): string {
  if (!text.startsWith("@")) return text;
  const [keyPart, arg] = text.slice(1).split("|");
  const value = (t as Record<string, string>)[keyPart] ?? keyPart;
  if (!arg) return value;
  if (keyPart === "artworkShort") {
    const names = arg
      .split(",")
      .filter(Boolean)
      .map((k) => (t as Record<string, string>)[k] ?? k)
      .join(", ");
    return formatMessage(value, { edge: names });
  }
  const parts = arg.split(" × ");
  if (keyPart === "pageSizeOff") return formatMessage(value, { expected: arg });
  if (keyPart === "trimBoxOff" || keyPart === "bleedBoxOff") return `${value}: ${arg}`;
  if (parts.length === 2) {
    const [w, h] = parts;
    return formatMessage(value, { w, h });
  }
  return `${value}: ${arg}`;
}

function unitLabel(unit: string, t: UiStrings): string {
  return unit === "in" ? t.unitIn : unit === "pt" ? t.unitPt : t.unitMm;
}

function StatusChip({ status, t }: { status: "pass" | "fix" | "manual" | "working"; t: UiStrings }) {
  const label =
    status === "pass"
      ? t.statusPass
      : status === "fix"
        ? t.statusFix
        : status === "manual"
          ? t.statusManual
          : t.startWorking;
  return <span className={`pbc-chip pbc-chip-${status}`}>{label}</span>;
}

export function PdfBatchChecker({ t }: { t: UiStrings }) {
  const [units, setUnits] = useState<Units>("mm");
  const [trimWidth, setTrimWidth] = useState("210");
  const [trimHeight, setTrimHeight] = useState("297");
  const [bleed, setBleed] = useState("3");
  const [tolerance, setTolerance] = useState("0.5");
  const [files, setFiles] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<string | null>(null);
  const [progress, setProgress] = useState({ pct: 0, text: "" });
  const [report, setReport] = useState<BatchReport | null>(null);
  const [ranSpec, setRanSpec] = useState<{ w: string; h: string; b: string; unit: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const widthRef = useRef<HTMLInputElement>(null);
  const heightRef = useRef<HTMLInputElement>(null);
  const bleedRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const ready = files.length > 0;

  const primaryLabel = useMemo(() => {
    if (state === "working") return t.startWorking;
    if (!ready) return t.startIdle;
    return files.length === 1 ? t.startReadyOne : formatMessage(t.startReadyMany, { count: files.length });
  }, [ready, files.length, state, t]);

  const addFiles = useCallback(
    (incoming: FileList | File[] | null) => {
      if (!incoming) return;
      const list = Array.from(incoming);
      setError("");
      setErrorField(null);
      const accepted: File[] = [];
      let message = "";
      for (const f of list) {
        if (files.length + accepted.length >= MAX_FILES) {
          message = t.errorTooMany;
          break;
        }
        if (f.type && f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) {
          message = formatMessage(t.errorNotPdf, { name: f.name });
          continue;
        }
        if (f.size > MAX_BYTES) {
          message = formatMessage(t.errorTooBig, { name: f.name });
          continue;
        }
        if (!accepted.some((a) => a.name === f.name && a.size === f.size)) accepted.push(f);
      }
      if (message) {
        setError(message);
        setErrorField("files");
        setState("error");
      }
      if (accepted.length) {
        setFiles((prev) => [...prev, ...accepted].slice(0, MAX_FILES));
        setState((s) => (s === "error" && !message ? "idle" : s === "result" ? "result" : "idle"));
      }
    },
    [files.length, t],
  );

  const runCheck = useCallback(async () => {
    if (state === "working") return;
    let field: string | null = null;
    let message = "";
    const w = Number(trimWidth);
    const h = Number(trimHeight);
    const b = Number(bleed);
    const tol = tolerance.trim() === "" ? 0.5 : Number(tolerance);

    if (files.length === 0) {
      field = "files";
      message = t.errorNoFiles;
    } else if (trimWidth.trim() === "" || !Number.isFinite(w) || w <= 0) {
      field = "trimWidth";
      message = trimWidth.trim() === "" ? t.errorTrimWidth : t.errorNumber;
    } else if (trimHeight.trim() === "" || !Number.isFinite(h) || h <= 0) {
      field = "trimHeight";
      message = trimHeight.trim() === "" ? t.errorTrimHeight : t.errorNumber;
    } else if (bleed.trim() === "" || !Number.isFinite(b) || b < 0) {
      field = "bleed";
      message = bleed.trim() === "" ? t.errorBleed : t.errorNumber;
    } else if (!Number.isFinite(tol) || tol < 0) {
      field = "trimWidth";
      message = t.errorNumber;
    }

    if (field) {
      setError(message);
      setErrorField(field);
      setState("error");
      if (field === "files") inputRef.current?.focus();
      if (field === "trimWidth") widthRef.current?.focus();
      if (field === "trimHeight") heightRef.current?.focus();
      if (field === "bleed") bleedRef.current?.focus();
      return;
    }

    setError("");
    setErrorField(null);
    setRanSpec({ w: String(w), h: String(h), b: String(b), unit: units });
    setState("working");
    setProgress({ pct: 0, text: t.startWorking });

    const spec: JobSpec = {
      units,
      trimWidth: w,
      trimHeight: h,
      bleed: b,
      tolerance: tol,
    };

    try {
      const result = await analyzeBatch(files, spec, (info) => {
        const doneBefore = info.fileIndex - 1;
        const totalPagesGuess = Math.max(1, info.pages);
        const pct = Math.min(
          97,
          Math.round(((doneBefore / info.fileCount) + info.page / totalPagesGuess / info.fileCount) * 100),
        );
        setProgress({
          pct,
          text: formatMessage(t.workingStage, {
            file: info.fileName,
            page: info.page,
            pages: info.pages,
          }),
        });
      });
      setReport(result);
      setProgress({ pct: 100, text: t.resultTitle });
      setState("result");
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    } catch {
      setError(t.errorGeneric);
      setErrorField("files");
      setState("error");
    }
  }, [bleed, files, state, t, tolerance, trimHeight, trimWidth, units]);

  const downloadCsv = useCallback(() => {
    if (!report) return;
    const csv = buildChecklistCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "print-batch-check.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, [report]);

  const rowText = (row: RowReading) => uiText(t, row.text);

  return (
    <div
      className="pbc-tool"
      id="tool"
      data-capability="batch-pdf-check"
      data-operation="check"
      data-state={state}
    >
      <div className="pbc-tool-grid">
        <div className="pbc-input">
          <div
            className={`pbc-drop${over ? " is-over" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            <input
              ref={inputRef}
              id="pdf-files"
              data-tool-input="batch"
              className="pbc-file-input"
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={(e) => {
                addFiles(e.target.files);
                e.currentTarget.value = "";
              }}
            />
            <label htmlFor="pdf-files" className="pbc-choose">
              {t.chooseFiles}
            </label>
            <p className="pbc-drop-hint">{t.dropHint}</p>
            {files.length > 0 && (
              <ul className="pbc-file-list" data-files>
                {files.map((f) => (
                  <li key={`${f.name}-${f.size}`}>
                    <span className="pbc-file-name">{f.name}</span>
                    <button
                      type="button"
                      className="pbc-file-remove"
                      aria-label={formatMessage(t.removeFile, { name: f.name })}
                      onClick={() => setFiles((prev) => prev.filter((x) => x !== f))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {files.length > 0 && (
            <div className="pbc-file-row">
              <span className="pbc-files-ready">
                {files.length === 1 ? t.fileOneReady : formatMessage(t.filesReady, { count: files.length })}
              </span>
              <button type="button" className="pbc-link-btn" onClick={() => setFiles([])}>
                {t.clearFiles}
              </button>
            </div>
          )}

          <div className="pbc-fields">
            <div className="pbc-field">
              <label htmlFor="pdf-trim-w">{t.trimWidth}</label>
              <input
                ref={widthRef}
                id="pdf-trim-w"
              data-tool-input="trim-width"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={trimWidth}
                onChange={(e) => setTrimWidth(e.target.value)}
                aria-invalid={errorField === "trimWidth" ? true : undefined}
                aria-describedby="pdf-trim-w-hint"
              />
              <p className="pbc-hint" id="pdf-trim-w-hint">
                {t.trimWidthHint}
              </p>
            </div>
            <div className="pbc-field">
              <label htmlFor="pdf-trim-h">{t.trimHeight}</label>
              <input
                ref={heightRef}
                id="pdf-trim-h"
              data-tool-input="trim-height"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={trimHeight}
                onChange={(e) => setTrimHeight(e.target.value)}
                aria-invalid={errorField === "trimHeight" ? true : undefined}
                aria-describedby="pdf-trim-h-hint"
              />
              <p className="pbc-hint" id="pdf-trim-h-hint">
                {t.trimHeightHint}
              </p>
            </div>
            <div className="pbc-field">
              <label htmlFor="pdf-bleed">{t.bleedLabel}</label>
              <input
                ref={bleedRef}
                id="pdf-bleed"
              data-tool-input="bleed"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={bleed}
                onChange={(e) => setBleed(e.target.value)}
                aria-invalid={errorField === "bleed" ? true : undefined}
                aria-describedby="pdf-bleed-hint"
              />
              <p className="pbc-hint" id="pdf-bleed-hint">
                {t.bleedHint}
              </p>
            </div>
          </div>

          <details className="pbc-more">
            <summary>{t.moreOptions}</summary>
            <div className="pbc-field pbc-field-inline">
              <label htmlFor="pdf-units">{t.unitsLabel}</label>
              <select
                id="pdf-units"
                data-tool-input="unit"
                value={units}
                onChange={(e) => setUnits(e.target.value as Units)}
                aria-invalid={errorField === "units" ? true : undefined}
              >
                <option value="mm">{t.unitMm}</option>
                <option value="in">{t.unitIn}</option>
                <option value="pt">{t.unitPt}</option>
              </select>
            </div>
            <div className="pbc-field pbc-field-inline">
              <label htmlFor="pdf-tol">{t.toleranceLabel}</label>
              <input
                id="pdf-tol"
              data-tool-input="coverage-tolerance"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={tolerance}
                onChange={(e) => setTolerance(e.target.value)}
                aria-describedby="pdf-tol-hint"
              />
              <p className="pbc-hint" id="pdf-tol-hint">
                {t.toleranceHint}
              </p>
            </div>
          </details>

          <button
            type="button"
            className="pbc-primary"
            data-primary-action
            data-jtbd-action
            aria-disabled={ready && state !== "working" ? undefined : "true"}
            aria-busy={state === "working" ? true : undefined}
            onClick={runCheck}
          >
            {primaryLabel}
          </button>

          {error && (
            <p className="pbc-error" role="alert" data-error={errorField ?? "error"}>
              {error}
            </p>
          )}
        </div>

        <div className="pbc-result" data-tool-output data-state={state} ref={resultRef}>
          {state === "working" && (
            <div className="pbc-progress" data-progress>
              <p className="pbc-progress-text">{progress.text}</p>
              <div
                className="pbc-progress-bar"
                role="progressbar"
                aria-label={t.progressLabel}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.pct}
              >
                <span style={{ width: `${progress.pct}%` }} />
              </div>
            </div>
          )}

          {state !== "working" && !report && <p className="pbc-result-hint">{t.resultEmptyHint}</p>}

          {report && state !== "working" && (
            <div className="pbc-report" data-result="batch">
              <div className="pbc-report-head">
                <div>
                  <h2 className="pbc-report-title">{t.resultTitle}</h2>
                  <p className="pbc-report-summary">
                    {formatMessage(t.resultSummary, {
                      files: report.files.length,
                      pass: report.counts.pass,
                      fix: report.counts.fix,
                      manual: report.counts.manual,
                    })}
                  </p>
                </div>
                {ranSpec && (
                  <p className="pbc-report-target" data-report-target>
                    {t.targetPrefix} {ranSpec.w} × {ranSpec.h} {unitLabel(ranSpec.unit, t)}, {t.bleedLabel.toLowerCase()} {ranSpec.b} {unitLabel(ranSpec.unit, t)}
                  </p>
                )}
                <button type="button" className="pbc-secondary" data-download="csv" onClick={downloadCsv}>
                  {t.csvDownload}
                </button>
              </div>

              <p className="pbc-hint pbc-feedback" data-shipsite-review-prompt>
                {t.feedbackInvite}{" "}
                <a href="/contact/">{t.feedbackAction}</a>
              </p>

              <div className="pbc-report-files">
                {report.files.map((f) => (
                  <section key={f.name} className="pbc-report-file">
                    <header className="pbc-report-filehead">
                      <h3 className="pbc-report-filename">{f.name}</h3>
                      <StatusChip status={f.status} t={t} />
                    </header>
                    {f.note && <p className="pbc-report-note">{uiText(t, f.note)}</p>}
                    {f.pages.map((page: PageReading) => (
                      <article key={page.page} className={`pbc-page pbc-page-${page.status}`}>
                        <header className="pbc-page-head">
                          <h4>{formatMessage(t.pageLabel, { n: page.page })}</h4>
                          <StatusChip status={page.status} t={t} />
                        </header>
                        <div className="pbc-page-body">
                          {page.preview && (
                            <div className="pbc-page-preview">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={page.preview} alt="" width={220} height={220} />
                              {page.frame && (
                                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                                  <rect
                                    className="pbc-keyline-bleed"
                                    x={page.frame.bleed.x * 100}
                                    y={page.frame.bleed.y * 100}
                                    width={page.frame.bleed.w * 100}
                                    height={page.frame.bleed.h * 100}
                                    fill="none"
                                  />
                                  <rect
                                    className="pbc-keyline-trim"
                                    x={page.frame.trim.x * 100}
                                    y={page.frame.trim.y * 100}
                                    width={page.frame.trim.w * 100}
                                    height={page.frame.trim.h * 100}
                                    fill="none"
                                  />
                                </svg>
                              )}
                            </div>
                          )}
                          <dl className="pbc-readings">
                            {page.rows.map((row) => (
                              <div key={row.labelKey}>
                                <dt>{t[row.labelKey]}</dt>
                                <dd>{rowText(row)}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                        {page.issues.length > 0 && (
                          <ul className="pbc-issues">
                            {page.issues.map((issue, i) => (
                              <li key={i}>{uiText(t, issue)}</li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
