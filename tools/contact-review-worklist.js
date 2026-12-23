#!/usr/bin/env node
'use strict';
// Offline and read-only. No requests are made and no emails are sent.
// Observation data must be supplied by a maintainer from a public source.
const fs=require('node:fs');
const path=require('node:path');
const date=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
function worklist(register,today,observations=[]) {
  if(!date(today)||!register||!Array.isArray(register.records)||!Array.isArray(observations)) throw Error('Invalid worklist input');
  const observed=new Map();
  for(const item of observations) {
    if(!item||Object.keys(item).sort().join(',')!=='email,id,role,source_reachable' || typeof item.id!=='string' || typeof item.role!=='string' || typeof item.email!=='string' || typeof item.source_reachable!=='boolean' || observed.has(item.id)) throw Error('Invalid observation');
    observed.set(item.id,item);
  }
  const known=new Set(register.records.map(r=>r.id));
  for(const id of observed.keys()) if(!known.has(id)) throw Error('Unknown observation');
  return register.records.map(record=>{
    const current=record.events.at(-1), observedValue=observed.get(record.id), flags=[];
    if(current.status==='unverified')flags.push('needs-review');
    if(current.status==='retired')flags.push('retired');
    if(current.status==='active' && current.review_after<today)flags.push('review-overdue');
    if(observedValue && !observedValue.source_reachable) flags.push('source-unreachable');
    if(observedValue && (observedValue.role!==record.role || observedValue.email.toLowerCase()!==current.email.toLowerCase()))flags.push('contact-changed');
    return {id:record.id,flags};
  });
}
module.exports={worklist};
if(require.main===module){
  try {
    const today=process.argv[2]||new Date().toISOString().slice(0,10);
    const file=path.join(__dirname,'../assets/official-contact-history-v1.json');
    const observations=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8')):[];
    const rows=worklist(JSON.parse(fs.readFileSync(file,'utf8')),today,observations);
    const output=['# Public contact review worklist','As of '+today+' (UTC). No independent source checks are performed.',...rows.filter(r=>r.flags.length).map(r=>'- '+r.id+': '+r.flags.join(', '))];
    if(output.length===2)output.push('No flagged entries. This does not establish that records are current.');
    console.log(output.join('\n'));
    if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,output.join('\n')+'\n');
  } catch(e){console.error('Worklist failed: '+e.message);process.exitCode=1;}
}
