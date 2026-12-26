"use client";

import { useState } from "react";

type ContactStrings = {
  formName: string;
  formEmail: string;
  formMessage: string;
  formMessageHint: string;
  formSubmit: string;
  formSending: string;
  formSent: string;
  formError: string;
  formRequired: string;
};

export function ContactForm({ labels }: { labels: ContactStrings }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "required">("idle");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message) {
      setStatus("required");
      return;
    }
    setPending(true);
    setStatus("sending");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      if (!response.ok) throw new Error(`status_${response.status}`);
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("error");
    } finally {
      setPending(false);
    }
  }

  const statusText =
    status === "sending"
      ? labels.formSending
      : status === "sent"
        ? labels.formSent
        : status === "error"
          ? labels.formError
          : status === "required"
            ? labels.formRequired
            : "";

  return (
    <form className="pbc-contact-form" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <div className="pbc-field">
        <label htmlFor="pbc-contact-name">{labels.formName}</label>
        <input
          className="pbc-input"
          id="pbc-contact-name"
          name="name"
          type="text"
          autoComplete="name"
          required
        />
      </div>
      <div className="pbc-field">
        <label htmlFor="pbc-contact-email">{labels.formEmail}</label>
        <input
          className="pbc-input"
          id="pbc-contact-email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      </div>
      <div className="pbc-field">
        <label htmlFor="pbc-contact-message">{labels.formMessage}</label>
        <p className="pbc-hint">{labels.formMessageHint}</p>
        <textarea
          className="pbc-input pbc-textarea"
          id="pbc-contact-message"
          name="message"
          rows={6}
          required
        />
      </div>
      <button className="pbc-primary" type="submit" aria-busy={pending ? "true" : undefined}>
        {pending ? labels.formSending : labels.formSubmit}
      </button>
      <p className="pbc-contact-status" data-shipsite-status role="status" aria-live="polite">
        {statusText}
      </p>
    </form>
  );
}
