// Unmounted prototype. The current page does not load this module and the
// endpoint remains disabled. Provider logging and browser history are outside
// this component's control and must be reviewed before any integration.
function safeReport(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).sort().join(',') !== 'countries,optedInVisits,status' || data.status !== 'ready') return null;
  const total=data.optedInVisits, countries=data.countries;
  if (total !== null && (!Number.isSafeInteger(total) || total < 10 || total > 1000000)) return null;
  if (countries === null) return {total,countries:null};
  if (total === null || !countries || typeof countries !== 'object' || Array.isArray(countries)) return null;
  const entries=Object.entries(countries);
  if (entries.length > 250 || entries.some(([code,n])=>!(/^[A-Z]{2}$/.test(code) || code === 'unknown') || !Number.isSafeInteger(n) || n < 10 || n > 1000000) ||
      entries.reduce((sum,[,n])=>sum+n,0) !== total) return null;
  return {total,countries:entries.sort(([a],[b])=>a.localeCompare(b))};
}
export function mountLinkReachManager({document,root,location,history,fetcher,confirmDelete}) {
  if (!['/link-reach','/link-reach.html'].includes(location.pathname) || !location.hash.startsWith('#ot-manage=')) return {status:'not-applicable'};
  const fragment=location.hash.slice(1);
  // Strip the fragment before any lookup or UI containing the capability.
  try { history.replaceState(history.state,'',location.pathname+location.search); }
  catch { return {status:'unavailable'}; }
  if (fragment.length > 1024 || typeof fetcher !== 'function' || typeof confirmDelete !== 'function') return {status:'unavailable'};
  const params=new URLSearchParams(fragment), values=params.getAll('ot-manage');
  if (values.length !== 1 || [...params.keys()].some(k=>k !== 'ot-manage') || !/^[A-Za-z0-9_-]{43}$/.test(values[0])) return {status:'unavailable'};
  let capability=values[0], phase='ready';
  const panel=document.createElement('section');
  panel.className='integrity-panel'; panel.setAttribute('aria-label','Private link results'); panel.setAttribute('lang','en'); panel.setAttribute('dir','ltr');
  const heading=document.createElement('h2'); heading.textContent='Private link results';
  const details=document.createElement('p');
  details.textContent='Keep this management link private. Results contain only consented aggregate visits, not people or a route. A deletion request cannot remove previously combined global counts or guarantee deletion from backups.';
  const view=document.createElement('button'); view.type='button'; view.textContent='View aggregate results';
  const remove=document.createElement('button'); remove.type='button'; remove.textContent='Request deletion of this link';
  const close=document.createElement('button'); close.type='button'; close.textContent='Close';
  const status=document.createElement('p'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  panel.append(heading,details,view,remove,close,status); root.prepend(panel);
  function setBusy(busy) { view.disabled=busy; remove.disabled=busy; close.disabled=busy; }
  async function request(action) {
    if (phase !== 'ready' || !capability) return;
    if (action === 'delete' && !confirmDelete('Request removal of this link and its aggregate? Combined global totals and provider backups may remain.')) return;
    phase='submitting'; setBusy(true); status.textContent='Checking…';
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await fetcher('/api/link-reach',{
        method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{'content-type':'application/json'},body:JSON.stringify({action,capability}),signal:controller.signal
      });
      if (response.status !== 200) throw Error('unavailable');
      const data=await response.json();
      if (action === 'delete') {
        if (!data || Object.keys(data).join(',') !== 'status' || data.status !== 'primary-delete-requested') throw Error('unavailable');
        capability=''; phase='retired';
        status.textContent='Removal was requested from the main store. Backups, provider records and combined global totals may remain.';
      } else {
        const report=safeReport(data);
        if (!report) throw Error('unavailable');
        status.textContent=report.total === null ? 'The total is withheld or unavailable for this period.' :
          report.total+' consented visits in the completed period. '+(report.countries === null ? 'Country totals are withheld or unavailable.' : 'Country totals: '+report.countries.map(([code,n])=>code+': '+n).join(', ')+'.');
      }
    } catch { status.textContent='Results or deletion could not be confirmed. Please try again later.'; }
    finally {
      clearTimeout(timer);
      if (phase !== 'retired') phase='ready';
      setBusy(false);
      if (phase === 'retired') { view.disabled=true; remove.disabled=true; }
    }
  }
  view.addEventListener('click',()=>request('view'));
  remove.addEventListener('click',()=>request('delete'));
  close.addEventListener('click',()=>{ if (phase === 'submitting') return; capability=''; phase='closed'; panel.remove(); });
  return {status:'mounted'};
}
