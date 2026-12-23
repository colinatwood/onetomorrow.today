(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const country = get('finderCountry');
  const level = get('finderLevel');
  const advice = get('finderAdvice');
  const composer = get('composer');
  const place = get('composerPlace');
  const recipient = get('composerRecipient');
  const stage = get('composerStage');
  const subject = get('composerSubject');
  const message = get('composerMessage');
  const status = get('composerStatus');
  const open = get('composeEmail');
  const clear = get('clearComposer');
  if (!country || !composer) return;

  const directoryItems = Array.from(document.querySelectorAll('[data-directory]'));
  const suggestion = get('noDirectorySuggestion');
  const contacts = Array.from(document.querySelectorAll('[data-contact-countries]'));
  const resultsLink = get('contactResultsLink');
  const openResults = get('openContactResults');
  const contactRegister = get('public-contact-register');
  if (openResults && contactRegister) openResults.addEventListener('click', () => { contactRegister.open = true; });
  function showDirectoryAdvice() {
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
      const match = item.dataset.countries.split(' ').includes(country.value) &&
        item.dataset.levels.split(' ').includes(level.value);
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
        ' Check the area and level it covers; it may not cover your community.';
    } else if (level.value === 'global') {
      advice.textContent = 'Find the relevant international organization’s official public participation or contact process. It may not represent individual constituencies.';
    } else {
      advice.textContent = 'No directory is listed here for this selection. Open “Can’t find your area or the right office?” for steps you can use.';
    }
  }
  country.addEventListener('change', showDirectoryAdvice);
  level.addEventListener('change', showDirectoryAdvice);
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
      status.textContent = 'This draft may be too long for an email link. Shorten it or copy the message into your email app.';
      return;
    }
    open.href = uri;
    open.hidden = false;
    status.textContent = 'Draft ready. Opening it will not send your message.';
  }

  fetch('/assets/outreach-templates-v1.json', {credentials:'omit'})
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
        subject.value = chosen.subject;
        message.value = chosen.paragraphs.join('\n\n');
        updateDraft();
      }
      stage.addEventListener('change', selectTemplate);
      for (const field of [place,recipient,subject,message]) field.addEventListener('input', updateDraft);
      clear.addEventListener('click', () => {
        country.value = '';
        level.value = 'local';
        showDirectoryAdvice();
        place.value = '';
        recipient.value = '';
        subject.value = '';
        message.value = '';
        open.hidden = true;
        open.removeAttribute('href');
        status.textContent = 'Fields cleared from this page. Choose a template to start again.';
        stage.selectedIndex = -1;
      });
      composer.hidden = false;
      selectTemplate();
    })
    .catch(() => {
      status.textContent = 'The draft tool could not load. Use the downloadable templates below.';
      composer.hidden = false;
      stage.disabled = true;
      for (const field of [place,recipient,subject,message]) field.disabled = true;
      clear.disabled = true;
    });
})();
