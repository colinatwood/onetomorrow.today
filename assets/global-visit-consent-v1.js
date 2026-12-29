// Unmounted prototype. No page loads this module and the endpoint is disabled.
// A production integration must coordinate this prompt with share-link consent
// so a visit is not counted twice, and complete privacy and accessibility review.
export function mountGlobalVisitConsent({document, root, fetcher, focusAfterClose}) {
  const panel = document.createElement('section');
  panel.className = 'integrity-panel';
  panel.setAttribute('aria-label', 'Optional visit count');
  panel.setAttribute('lang', 'en');
  panel.setAttribute('dir', 'ltr');
  const heading = document.createElement('h2');
  heading.textContent = 'Count this visit?';
  const details = document.createElement('p');
  details.textContent = 'This choice is optional. If available, counting would add one visit to a global total; repeat visits may be counted. No name or email is requested. Hosting or security providers may process connection data. Once combined, an individual contribution cannot reliably be removed. Counting is not available yet.';
  const yes = document.createElement('button');
  yes.type = 'button'; yes.textContent = 'Yes, count this visit';
  const no = document.createElement('button');
  no.type = 'button'; no.textContent = 'No, continue without counting';
  const status = document.createElement('p');
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  panel.append(heading, details, yes, no, status);
  root.prepend(panel);
  let phase = 'offered';
  no.addEventListener('click', () => {
    if (phase === 'submitting' || phase === 'closed') return;
    phase = 'closed';
    panel.remove();
    if (focusAfterClose && typeof focusAfterClose.focus === 'function') focusAfterClose.focus({preventScroll:true});
  });
  yes.addEventListener('click', async () => {
    if (phase !== 'offered') return;
    // A click consumes this offer before any asynchronous work. Failure or a
    // repeated click never automatically retries or creates an identifier.
    phase = 'submitting';
    yes.disabled = true; no.disabled = true;
    status.textContent = 'Checking whether the visit can be counted…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetcher('/api/global-activity', {
        method:'POST', credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer',
        headers:{'content-type':'application/json'}, body:JSON.stringify({consent:true}), signal:controller.signal
      });
      status.textContent = response.status === 202 ? 'Your visit was accepted for counting.' : 'The service could not confirm whether this visit was counted.';
    } catch {
      status.textContent = 'The service could not confirm whether this visit was counted.';
    } finally {
      clearTimeout(timer);
      phase = 'finished';
      no.disabled = false;
      no.textContent = 'Close';
    }
  });
  return panel;
}
