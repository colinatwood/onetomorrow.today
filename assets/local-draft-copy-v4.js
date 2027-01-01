/* Copy readable static text, never a URL. No clipboard reads, network or storage. */
(() => {
  "use strict";
  const appleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const modern = window.isSecureContext && typeof navigator.clipboard?.writeText === "function";
  const nativeCopy = appleTouch && typeof document.execCommand === "function";
  if (!modern && !nativeCopy) return;
  let busy = false;

  // iOS in-app browsers can transfer URI-encoded clipboard strings. Use the
  // platform's native text selection/copy path instead of a URL or bridge call.
  function copySelection(text, button) {
    const input = document.createElement("textarea");
    input.value = text;
    input.readOnly = true;
    input.setAttribute("aria-label", "Plain text copy");
    Object.assign(input.style, {position:"fixed",left:"0",top:"0",width:"1px",height:"1px",opacity:"0",fontSize:"16px"});
    document.body.append(input);
    try {
      input.focus({preventScroll:true});
      input.select();
      input.setSelectionRange(0, input.value.length);
      return document.execCommand("copy");
    } finally {
      input.remove();
      button.focus({preventScroll:true});
    }
  }

  for (const button of document.querySelectorAll("[data-copy-local-draft]")) {
    const status = document.getElementById(button.getAttribute("aria-describedby"));
    const fallback = document.getElementById(button.dataset.copyLocalFallback || "");
    if (!status || !(fallback instanceof HTMLDetailsElement)) continue;
    const field = button.dataset.copyLocalField || "both";
    if (!["both","subject","body"].includes(field)) continue;
    const paragraphs = [...fallback.querySelectorAll(":scope > p")];
    const heading = paragraphs.shift()?.textContent.trim();
    if (!heading?.startsWith("Subject: ") || !paragraphs.length) continue;
    const subject = heading.slice(9);
    const body = paragraphs.map(p => p.textContent.trim()).join("\n\n");
    if (!subject || !body) continue;
    const text = field === "subject" ? subject : field === "body" ? body : heading + "\n\n" + body;
    button.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      status.textContent = "";
      try {
        if (nativeCopy) {
          if (!copySelection(text, button)) throw Error("Copy unavailable");
        } else {
          await navigator.clipboard.writeText(text);
        }
        status.textContent = field === "subject" ? "Subject copied. Paste into the subject field."
          : field === "body" ? "Message copied. Paste into the email body or contact form."
          : "Copied. Paste into your own email or contact form, then review and edit.";
      } catch {
        fallback.open = true;
        status.textContent = "Could not copy. Select the displayed subject or message to copy manually.";
      } finally { busy = false; }
    });
    button.disabled = false;
    button.hidden = false;
  }
})();
