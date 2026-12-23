(function () {
  'use strict';
  // Prototype only: the paired endpoint always rejects requests.
  const params = new URLSearchParams(location.hash.slice(1));
  const tokens = params.getAll('ot-share');
  if (tokens.length !== 1 || !/^[A-Za-z0-9_-]{32,128}$/.test(tokens[0]) || [...params.keys()].some(k => k !== 'ot-share')) return;
  let token = tokens[0];
  try { history.replaceState(history.state, '', location.pathname + location.search); }
  catch { return; } // Do not offer counting if the token cannot be removed.
  const main = document.getElementById('main');
  if (!main) return;
  const section = document.createElement('section');
  section.setAttribute('aria-label', 'Optional share visit');
  section.setAttribute('lang', 'en');
  section.setAttribute('dir', 'ltr');
  section.className = 'integrity-panel';
  const heading = document.createElement('h2'); heading.textContent = 'Count this visit?';
  const details = document.createElement('p');
  details.textContent = 'Counting is optional. If the service becomes available, it would count this visit and an approximate country for the shared link. No name or email is requested. Visits are not unique people; providers may process connection data. Once combined, an individual visit cannot reliably be removed. This prototype cannot count visits yet.';
  const yes = document.createElement('button'); yes.type = 'button'; yes.textContent = 'Yes, count this visit';
  const no = document.createElement('button'); no.type = 'button'; no.textContent = 'No, continue without counting';
  const status = document.createElement('p'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  section.append(heading,details,yes,no,status); main.prepend(section);
  no.addEventListener('click', () => { token = ''; section.remove(); main.setAttribute('tabindex','-1'); main.focus({preventScroll:true}); });
  yes.addEventListener('click', async () => {
    if (!token) return;
    // Consume the capability before awaiting any network operation. A second
    // click, timeout, rejection or programmatic event cannot resubmit it.
    const submittedToken = token;
    token = '';
    yes.disabled = true; no.disabled = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/api/share-impact', {method:'POST', credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer', headers:{'content-type':'application/json'}, body:JSON.stringify({token:submittedToken}), signal:controller.signal});
      status.textContent = response.status === 202 ? 'Your visit was accepted for counting.' : 'The service could not confirm whether this visit was counted.';
    } catch { status.textContent = 'The service could not confirm whether this visit was counted.'; }
    finally { clearTimeout(timer); yes.disabled = true; no.disabled = false; }
  });
})();
