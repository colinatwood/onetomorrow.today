(function(){
 'use strict';
 const country=document.getElementById('finderCountry'), region=document.getElementById('finderRegion'), field=document.getElementById('finderRegionField'), status=document.getElementById('quickLookupStatus'), fallback=document.getElementById('quickLookupFallback');
 const other=document.getElementById('quickOtherLevels'), advanced=document.getElementById('advancedDirectory'), level=document.getElementById('finderLevel');
 const alternateResults=document.getElementById('quickOtherLevelResults'), alternateList=document.getElementById('quickOtherLevelList'), alternateHeading=document.getElementById('quickOtherLevelHeading');
 const buttons=Array.from(document.querySelectorAll('[data-quick-level]'));
 const directories=Array.from(document.querySelectorAll('[data-directory]'));
 function matching(button){return directories.filter(row=>row.dataset.countries.split(' ').includes(country.value)&&row.dataset.levels.split(' ').includes(button.dataset.quickLevel));}
 function available(button){return matching(button).length>0;}
 function clearAlternates(){if(alternateResults)alternateResults.hidden=true;alternateList?.replaceChildren();}
 function renderOther(missing){
  if(!other)return;
  clearAlternates();
  let shown=false;
  for(const button of buttons){
   const show=!!(missing&&available(button)&&((advanced&&level&&!level.disabled)||(alternateResults&&alternateList&&alternateHeading)));
   button.hidden=!show;shown||=show;
  }
  other.hidden=!shown;
 }
 for(const button of buttons)button.addEventListener('click',()=>{
  const rows=matching(button);
  if(fallback.hidden||button.hidden||!rows.length)return;
  clearAlternates();
  // This is an explicit user choice, not an inferred jurisdiction or contact.
  if(advanced&&level&&!level.disabled){
   advanced.open=true;level.value=button.dataset.quickLevel;
   level.dispatchEvent(new Event('change',{bubbles:true}));level.focus();
   return;
  }
  // The optional advanced composer may not load on slow or interrupted connections.
  // Copy only the static, already-published matching directory entries; never
  // fetch or infer contacts, reconstruct URLs, or copy the visitor's selection.
  if(!alternateResults||!alternateList||!alternateHeading)return;
  for(const row of rows){
   const entry=document.createElement('li');
   for(const child of row.childNodes)entry.append(child.cloneNode(true));
   alternateList.append(entry);
  }
  alternateResults.hidden=false;alternateHeading.focus();
 });
 const routes=Array.from(document.querySelectorAll('[data-quick-country]'));
 if(!country||!region||!field||!status||!fallback||!routes.length)return;
 function render(){
  const selected=country.value;
  const candidates=routes.filter(route=>!!selected&&route.dataset.quickCountry===selected);
  // Mixed coverage: broader starting points never imply a local match.
  // Only show area-specific routes after explicit selection, even alongside broader routes.
  const scoped=candidates.filter(route=>route.dataset.quickRegion&&route.dataset.regionLabel);
  const broad=candidates.filter(route=>!route.dataset.quickRegion&&!route.dataset.regionLabel);
  const needsRegion=scoped.length>0;
  const mixed=needsRegion&&broad.length>0;
  if(!needsRegion){field.hidden=true;region.disabled=true;}
  else{field.hidden=false;region.disabled=false;}
  if(needsRegion&&region.dataset.country!==selected){
   region.replaceChildren(new Option('Choose your area',''));
   const choices=new Map(scoped.map(route=>[route.dataset.quickRegion,route.dataset.regionLabel]));
   for(const [code,label] of Array.from(choices).sort((a,b)=>a[1].localeCompare(b[1],'en')))region.add(new Option(label,code));
   region.add(new Option('My area is not listed','other'));
   region.dataset.country=selected;
  }
  if(!needsRegion){region.value='';region.dataset.country='';}
  let count=0;
  for(const route of routes){
   const match=broad.includes(route)||(scoped.includes(route)&&route.dataset.quickRegion===region.value);
   route.hidden=!match;if(match)count++;
  }
  const awaitingRegion=needsRegion&&!region.value;
  fallback.hidden=!selected||awaitingRegion||count>0;
  renderOther(!fallback.hidden);
  const mixedMissing=mixed&&!scoped.some(route=>route.dataset.quickRegion===region.value);
  status.classList.toggle('sr-only',!mixedMissing&&(count>0||!fallback.hidden));
  status.textContent=!selected?'Choose a country to show an official starting point.':
   mixedMissing?(awaitingRegion?'Choose your area to see more specific listed routes. The broader starting point may not cover every community.':'No area-specific starting point is listed. Use the broader directory and verify its coverage.'):
   awaitingRegion?'Choose your area. Only areas with verified starting points are listed.':count?'Use the listed starting point for your area.':'No verified local locator is listed for this selection.';
 }
 country.addEventListener('change',()=>{region.value='';render();});
 region.addEventListener('change',render);
 // The quick finder is usable even when the optional advanced composer failed.
 // Enable its country selector only after the quick change handlers are ready.
 country.disabled=false;
 render();
 // The unenhanced advanced register remains a complete, unfiltered list.
 const advice=document.getElementById('finderAdvice');
 if(level?.disabled&&advice)advice.textContent='Advanced filters are unavailable. All listed directories are shown below; check their country and level before opening a link.';
 window.addEventListener('pageshow',()=>{if(!country.disabled)render();});
 // Preserve deep links to advanced sections, including custom composer and register.
 function revealHash(){
  if(!location.hash)return;
  let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  let target=document.getElementById(id);if(!target)return;
  for(let current=target;current;current=current.parentElement)if(current.tagName==='DETAILS')current.open=true;
 }
 window.addEventListener('hashchange',revealHash);revealHash();
 document.getElementById('clearComposer')?.addEventListener('click',()=>{region.value='';render();});
})();
