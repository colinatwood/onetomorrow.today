(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const country = get('finderCountry');
  const level = get('finderLevel');
  const area = get('finderRegion');
  const advice = get('finderAdvice');
  const composer = get('composer');
  const place = get('composerPlace');
  const recipient = get('composerRecipient');
  const stage = get('composerStage');
  const subject = get('composerSubject');
  const message = get('composerMessage');
  const status = get('composerStatus');
  const templateStatus = get('composerTemplateStatus');
  const open = get('composeEmail');
  const clear = get('clearComposer');
  const restoreTemplate = get('restoreComposerTemplate');
  const composerFallback = get('composerFallback');
  if (!country || !composer) return;

  const directoryItems = Array.from(document.querySelectorAll('[data-directory]'));
  // Regional quick routes and their advanced mirrors share the exact public URL.
  // Limit only known local mirrors on explicit area selection; broad, non-local
  // and unenhanced directories retain their existing behavior.
  const areaMirrors = new Map();
  if (area) for (const row of document.querySelectorAll('[data-quick-region][data-quick-country]')) {
    const link = row.querySelector('a');
    if (!link) continue;
    const key = row.dataset.quickCountry + '|' + link.href;
    if (!areaMirrors.has(key)) areaMirrors.set(key, new Set());
    areaMirrors.get(key).add(row.dataset.quickRegion);
  }
  function areaSelected() {
    return !!(area && !area.disabled && area.dataset.country === country.value && area.value);
  }
  function directoryMatches(item, value) {
    if (!item.dataset.countries.split(' ').includes(country.value) ||
        !item.dataset.levels.split(' ').includes(value)) return false;
    if (value !== 'local' || !areaSelected()) return true;
    const link = item.querySelector('a');
    const regions = link && areaMirrors.get(country.value + '|' + link.href);
    return !regions || regions.has(area.value);
  }

  const suggestion = get('noDirectorySuggestion');
  const shortcuts = get('finderOtherLevels');
  const otherLevels = ['local','state','regional','national'].map(value => ({value,button:get('finderTry-'+value)}));
  const contacts = Array.from(document.querySelectorAll('[data-contact-countries]'));
  const resultsLink = get('contactResultsLink');
  const openResults = get('openContactResults');
  const contactRegister = get('public-contact-register');
  if (openResults && contactRegister) openResults.addEventListener('click', () => { contactRegister.open = true; });
  function showOtherLevels() {
    if (!shortcuts || !country.value || level.value === 'global') return false;
    let available = false;
    for (const {value,button} of otherLevels) {
      if (!button) continue;
      const listed = value !== level.value && directoryItems.some(item => directoryMatches(item,value));
      button.hidden = !listed;
      available ||= listed;
    }
    shortcuts.hidden = !available;
    return available;
  }
  function showDirectoryAdvice() {
    if (shortcuts) shortcuts.hidden = true;
    if (suggestion) suggestion.hidden = true;
    if (resultsLink) resultsLink.hidden = true;
    if (!country.value && level.value !== 'global') {
      directoryItems.forEach(item => { item.hidden = false; });
      contacts.forEach(item => { item.hidden = false; });
      advice.textContent = 'Choose a country and level to narrow these official directories.';
      return;
    }
    let matches = 0;
    for (const item of directoryItems) {
      const match = directoryMatches(item,level.value);
      item.hidden = !match;
      if (match) matches++;
    }
    let contactMatches = 0;
    for (const item of contacts) {
      const isGlobal = level.value === 'global' && item.dataset.contactCountries === 'global';
      const match = item.dataset.contactState !== 'retired' && (isGlobal || item.dataset.contactCountries.split(' ').includes(country.value)) && item.dataset.contactLevels.split(' ').includes(level.value);
      item.hidden = !match;
      if (match) contactMatches++;
    }
    if (contactMatches && resultsLink) resultsLink.hidden = false;
    if (!matches && !contactMatches && suggestion) suggestion.hidden = false;
    if (!matches && contactMatches) {
      advice.textContent = 'A public office record is listed below in the contact register. Check its jurisdiction and review status.';
      return;
    }
    if (matches) {
      advice.textContent = matches + (matches === 1 ? ' starting point shown.' : ' starting points shown.') +
        (level.value === 'local' && areaSelected() ? ' Regional local links are narrowed to your area.' : '') +
        ' Check the area and level it covers; it may not cover your community.';
    } else if (level.value === 'global') {
      advice.textContent = 'Find the relevant international organization’s official public participation or contact process. It may not represent individual constituencies.';
    } else {
      const hasOtherLevels = showOtherLevels();
      advice.textContent = 'No directory is listed here for this selection. ' +
        (hasOtherLevels ? 'Other listed directory levels are available below. ' : '') +
        'Open “Can’t find your area or the right office?” for steps you can use.';
    }
  }
  for (const {value,button} of otherLevels) {
    if (button) button.addEventListener('click', () => {
      // Explicit visitor choice only. Focus the level control before hiding
      // the shortcut so keyboard focus never falls back to the document.
      level.value = value;
      level.focus();
      showDirectoryAdvice();
    });
  }
  country.addEventListener('change', showDirectoryAdvice);
  level.addEventListener('change', showDirectoryAdvice);
  if (area) area.addEventListener('change',showDirectoryAdvice);
  window.addEventListener?.('pageshow',showDirectoryAdvice);
  // Enable only after both filters and their change handlers are ready.
  country.disabled = false;
  level.disabled = false;
  showDirectoryAdvice();

  function updateDraft() {
    const to = recipient.value.trim();
    const title = subject.value.trim();
    const body = message.value;
    open.hidden = true;
    open.removeAttribute('href');
    if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(to) || to.includes('..') || !title || !body.trim()) {
      status.textContent = 'Enter one valid public recipient email address, a subject and a message to prepare a draft.';
      return;
    }
    const text = body + (place.value.trim() ? '\n\nCommunity or region: ' + place.value.trim() : '');
    const uri = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(text);
    if (uri.length > 1800) {
      status.textContent = 'This draft may be too long for an email link. Shorten it or select and copy the message into your email app.';
      return;
    }
    open.href = uri;
    open.hidden = false;
    status.textContent = 'Draft ready. Opening it will not send your message.';
  }

  let selectedStage = '';
  let templateSubject = '';
  let templateMessage = '';
  let touched = false;

  // Selecting does not copy or transmit text; the visitor chooses whether to copy.
  const selectMessage = get('selectComposerMessage');
  if (selectMessage) selectMessage.addEventListener('click', () => {
    if (!message.value.trim()) {
      status.textContent = 'Write a message before selecting it to copy.';
      message.focus();
      return;
    }
    message.focus();
    message.select();
    status.textContent = 'Message selected. Use your device’s copy command; copy the subject, recipient and community separately.';
  });

  // Manual drafting and clearing must work even when templates cannot load.
  for (const field of [place,recipient,subject,message]) field.addEventListener('input', () => {
    touched = true;
    updateDraft();
  });
  clear.addEventListener('click', () => {
    touched = true;
    country.value = '';
    level.value = 'local';
    showDirectoryAdvice();
    place.value = '';
    recipient.value = '';
    subject.value = '';
    message.value = '';
    open.hidden = true;
    open.removeAttribute('href');
    status.textContent = 'Fields cleared from this page.';
    stage.selectedIndex = -1;
    selectedStage = '';
    templateSubject = '';
    templateMessage = '';
    if (restoreTemplate) restoreTemplate.disabled = true;
  });

  // The manual composer never waits for the optional template request.
  stage.disabled = true;
  composer.hidden = false;
  if (composerFallback) composerFallback.hidden = true;
  // Quick lookup and private static email do not require template JSON.
  // Load it exactly once, only when the optional editor is opened (including deep links).
  const editor = get('advancedComposer');
  let templateRequested = false;
  function loadTemplates() {
    if (!editor?.open || templateRequested) return;
    templateRequested = true;
    templateStatus.textContent = 'Loading the optional template. You can write your own message now.';
    fetch('/assets/outreach-templates-v5.json', {credentials:'omit'})
    .then(response => { if (!response.ok) throw new Error('Templates unavailable'); return response.json(); })
    .then(data => {
      if (!Array.isArray(data.templates) || !data.templates.length) throw new Error('Templates unavailable');
      for (const template of data.templates) {
        const option = document.createElement('option');
        option.value = template.id;
        option.textContent = template.title;
        stage.appendChild(option);
      }
      function selectTemplate() {
        const chosen = data.templates.find(template => template.id === stage.value);
        if (!chosen) return;
        const hasEdits = subject.value !== templateSubject || message.value !== templateMessage;
        if (hasEdits && !window.confirm('Using this template will replace your subject and message. Continue?')) {
          if (selectedStage) stage.value = selectedStage;
          else stage.selectedIndex = -1;
          if (restoreTemplate) restoreTemplate.disabled = !selectedStage;
          status.textContent = 'Your draft was kept.';
          return;
        }
        selectedStage = chosen.id;
        templateSubject = chosen.subject;
        templateMessage = chosen.paragraphs.join('\n\n');
        subject.value = templateSubject;
        message.value = templateMessage;
        if (restoreTemplate) restoreTemplate.disabled = false;
        updateDraft();
      }
      stage.addEventListener('change', selectTemplate);
      if (restoreTemplate) {
        restoreTemplate.hidden = false;
        restoreTemplate.disabled = true;
        restoreTemplate.addEventListener('click', selectTemplate);
      }
      stage.disabled = false;
      if (touched || subject.value || message.value) {
        stage.selectedIndex = -1;
        templateStatus.textContent = 'Template available. Choose it if you want to replace your draft.';
      } else {
        templateStatus.textContent = 'Template loaded. Edit it to suit your concern.';
        selectTemplate();
      }
    })
    .catch(() => {
      templateStatus.textContent = 'Templates could not load. Write your own subject and message, or use the downloadable template below.';
      stage.disabled = true;
      if (restoreTemplate) { restoreTemplate.hidden = true; restoreTemplate.disabled = true; }
    });
  }
  editor?.addEventListener('toggle', loadTemplates);
  window.addEventListener?.('pageshow', loadTemplates);
  loadTemplates();
})();
