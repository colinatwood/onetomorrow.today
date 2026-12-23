(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const enable = get('enableDirectSend');
  const info = get('directInfo');
  const fields = get('directFields');
  const reply = get('directReply');
  const consent = get('directConsent');
  const button = get('directSendButton');
  const challenge = get('directChallenge');
  const recipient = get('composerRecipient');
  const subject = get('composerSubject');
  const message = get('composerMessage');
  const place = get('composerPlace');
  const stage = get('composerStage');
  const clear = get('clearComposer');
  if (!enable || !recipient) return;
  enable.disabled = false;
  let widget = null;
  let token = '';
  let recipients = [];
  let sending = false;
  const editingControls = [recipient, reply, subject, message, place, stage, clear, consent];
  let previousDisabled = null;
  function lockEditing(locked) {
    if (locked) {
      previousDisabled = editingControls.filter(Boolean).map(control => [control, control.disabled]);
      for (const [control] of previousDisabled) control.disabled = true;
    } else if (previousDisabled) {
      for (const [control, wasDisabled] of previousDisabled) control.disabled = wasDisabled;
      previousDisabled = null;
    }
  }
  function refresh() { button.disabled = !token || !consent.checked || sending; }
  function resetChallenge() {
    token = '';
    if (widget !== null && window.turnstile) window.turnstile.reset(widget);
    refresh();
  }
  consent.addEventListener('change', refresh);
  get('clearComposer').addEventListener('click', () => {
    reply.value = '';
    get('directReference').textContent = '';
    consent.checked = false;
    if (!sending) resetChallenge();
    if (!fields.hidden && !sending) info.textContent = 'Fields cleared from this page. Complete verification again to send.';
  });
  enable.addEventListener('click', async () => {
    enable.disabled = true;
    info.textContent = 'Checking availability…';
    try {
      const response = await fetch('/api/representative-send', {credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer'});
      const config = await response.json();
      if (!response.ok || !config.enabled || typeof config.siteKey !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(config.siteKey) || !Array.isArray(config.recipients) || !config.recipients.length || config.recipients.some(value => typeof value !== 'string')) throw Error('unavailable');
      recipients = config.recipients;
      get('approvedRecipients').textContent = 'Currently approved recipient addresses: ' + recipients.join(', ') + '.';
      const loadWidget = () => {
        if (!window.turnstile) { info.textContent = 'Verification could not load. Use your own email app instead.'; enable.disabled=false; return; }
        fields.hidden = false;
        info.textContent = 'Enter a reply address, agree to processing, and complete the verification.';
        try { widget = window.turnstile.render(challenge, {
          sitekey:config.siteKey,
          action:'representative_send',
          callback:value => { token = value; refresh(); },
          'expired-callback':() => { token = ''; info.textContent = 'Verification expired. Complete it again.'; refresh(); },
          'error-callback':() => { token = ''; info.textContent = 'Verification failed. Use your email app or try again.'; refresh(); }
        }); } catch {
          fields.hidden = true;
          info.textContent = 'Verification could not load. Use your own email app instead.';
          enable.disabled = false;
        }
      };
      if (window.turnstile) { loadWidget(); return; }
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = loadWidget;
      script.onerror = () => { info.textContent = 'Verification could not load. Use your own email app instead.'; enable.disabled=false; };
      document.head.appendChild(script);
    } catch {
      info.textContent = 'Direct sending is not available here. You can still use your own email app.';
      enable.disabled = false;
    }
  });
  button.addEventListener('click', async () => {
    if (sending || !token || !consent.checked) return;
    const to = recipient.value.trim();
    const replyTo = reply.value.trim();
    const title = subject.value.trim();
    const text = message.value + (place.value.trim() ? '\n\nCommunity or region: ' + place.value.trim() : '');
    if (!recipients.includes(to.toLowerCase())) { info.textContent = 'Enter an approved public recipient address.'; recipient.focus(); return; }
    if (!replyTo) { info.textContent = 'Enter an email address for replies.'; reply.focus(); return; }
    if (!title) { info.textContent = 'Enter a subject.'; subject.focus(); return; }
    if (!text.trim()) { info.textContent = 'Enter a message.'; message.focus(); return; }
    if (text.length > 6000) { info.textContent = 'The message is too long. Shorten it before sending.'; message.focus(); return; }
    sending = true;
    lockEditing(true);
    refresh();
    info.textContent = 'Sending…';
    try {
      const response = await fetch('/api/representative-send', {
        method:'POST', credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({to,replyTo,subject:title,message:text,token})
      });
      const result = await response.json();
      if (response.status === 202 && result.accepted) {
        // The visitor can optionally keep the provider reference for a deletion request.
        const reference = typeof result.reference === 'string' ? result.reference : '';
        lockEditing(false);
        get('clearComposer').click();
        get('directReference').textContent = reference ? 'Optional deletion-request reference: ' + reference + '. Keep this privately if you wish.' : 'No deletion-request reference was provided.';
        info.textContent = 'Accepted by the sending service. Delivery is not guaranteed. Page fields have been cleared.';
      } else {
        info.textContent = 'The message was not confirmed as accepted. Check the fields and availability before trying again.';
      }
    } catch {
      info.textContent = 'The sending service could not confirm acceptance. Check before retrying; it may have been accepted.';
    } finally {
      sending = false;
      lockEditing(false);
      resetChallenge();
    }
  });
})();
