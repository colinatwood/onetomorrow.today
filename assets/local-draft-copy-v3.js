/* Optional static local email copy. No recipient, clipboard reads, network or storage. */
(() => {
  "use strict";
  if (!window.isSecureContext || !navigator.clipboard || typeof navigator.clipboard.writeText !== "function") return;
  let busy = false;
  for (const button of document.querySelectorAll("[data-copy-local-draft]")) {
    const source = document.getElementById(button.dataset.copyLocalDraft);
    const status = document.getElementById(button.getAttribute("aria-describedby"));
    const fallback = document.getElementById(button.dataset.copyLocalFallback || "");
    if (!source || !status) continue;
    const field = button.dataset.copyLocalField || "both";
    if (!["both", "subject", "body"].includes(field)) continue;
    let text;
    try {
      const draft = new URL(source.getAttribute("href"));
      // Never copy a recipient or user-generated fields; only the two static fields.
      if (draft.protocol !== "mailto:" || draft.pathname || draft.hash ||
          [...draft.searchParams.keys()].join(",") !== "subject,body") continue;
      const subject = draft.searchParams.get("subject");
      const body = draft.searchParams.get("body");
      if (!subject || !body) continue;
      text = field === "subject" ? subject : field === "body" ? body : "Subject: " + subject + "\n\n" + body;
    } catch { continue; }
    button.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      status.textContent = "";
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = field === "subject" ? "Subject copied. Paste into the official form’s subject field."
          : field === "body" ? "Message copied. Paste into the official form’s message field, then review and edit."
          : "Copied. Paste into your own email or contact form, then review and edit.";
      } catch {
        if (fallback instanceof HTMLDetailsElement) fallback.open = true;
        status.textContent = "Could not copy. Select the displayed subject and message to copy manually.";
      } finally { busy = false; }
    });
    button.disabled = false;
    button.hidden = false;
  }
})();
