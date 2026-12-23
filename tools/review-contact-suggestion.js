#!/usr/bin/env node
'use strict';
// Offline maintainer tool. It does not fetch URLs, authenticate a reviewer,
// monitor issues, deploy, or send email. Assertions require real human review.
const fs = require('node:fs');
const path = require('node:path');
const root=path.join(__dirname,'..');
const keys=(object, expected)=>{if(!object || typeof object!=='object' || Array.isArray(object) || Object.keys(object).sort().join(',')!==[...expected].sort().join(',')) throw Error('Unexpected or missing fields');};
const text=(value,name)=>{if(typeof value!=='string'||!value.trim()||value.length>500||/[\r\n]/.test(value))throw Error('Invalid '+name);return value.trim();};
const publicUrl=(value,suggestion=false)=>{const u=new URL(text(value,'URL'));if(u.protocol!=='https:'||u.username||u.password||u.hash||(suggestion&&u.search))throw Error('Invalid public URL');return u;};
const date=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
function prepare(register, review) {
  keys(register,['schema_version','records']);
  if(register.schema_version!==1||!Array.isArray(register.records))throw Error('Invalid register');
  keys(review,['suggested_url','id','jurisdiction','level','role','scope','email','source_url','date','review_after','note','checklist','evidence','reviewers','country_code']);
  const suggested=publicUrl(review.suggested_url,true), source=publicUrl(review.source_url);
  if(suggested.hostname!==source.hostname) throw Error('Source host differs; review a new suggestion for the official host');
  keys(review.checklist,['official_authority','jurisdiction_and_role','public_email','no_private_data']);
  if(Object.values(review.checklist).some(value=>value!==true))throw Error('Every review step must be completed');
  keys(review.evidence,['authority_url','jurisdiction_url','email_url']);
  for(const link of Object.values(review.evidence)) publicUrl(link);
  if(!Array.isArray(review.reviewers) || review.reviewers.length!==2) throw Error('Two reviewer identifiers are required');
  const reviewers=review.reviewers.map(value=>text(value,'reviewer'));
  if(reviewers.some(value=>!/^[A-Za-z0-9][A-Za-z0-9_.-]{1,38}$/.test(value)) || reviewers[0].toLowerCase()===reviewers[1].toLowerCase()) throw Error('Distinct reviewer identifiers required');
  for(const key of ['id','jurisdiction','role','scope','note'])text(review[key],key);
  if(!(review.level==='Global' ? review.country_code==='global' : /^[a-z]{2}$/.test(review.country_code)))throw Error('Invalid country code or global scope');
  if(!/^[a-z0-9-]+$/.test(review.id)||!['Local','State / provincial','Regional','National','Global'].includes(review.level))throw Error('Invalid office or level');
  if(!/^[A-Za-z0-9.!#$%&'*+\/=\?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(review.email)||review.email.includes('..'))throw Error('Invalid email');
  if(!date(review.date)||!date(review.review_after)||review.review_after<review.date)throw Error('Invalid dates');
  const event={date:review.date,status:'active',email:review.email,source_url:source.href,note:review.note,review_after:review.review_after,evidence:review.evidence,reviewers};
  const existing=register.records.find(record=>record.id===review.id);
  if(existing){
    if(existing.level!==review.level || existing.jurisdiction!==review.jurisdiction || existing.country_code!==review.country_code)throw Error('Changing an existing jurisdiction or level requires separate review');
    if(review.date < existing.events.at(-1).date)throw Error('Events must be chronological');
    return {...register,records:register.records.map(record=>record.id!==review.id?record:{...record,role:review.role,scope:review.scope,events:[...record.events,event]})};
  }
  return {...register,records:[...register.records,{id:review.id,jurisdiction:review.jurisdiction,level:review.level,role:review.role,scope:review.scope,country_code:review.country_code,events:[event]}]};
}
module.exports={prepare};
if(require.main===module){
  try {
    const args=process.argv.slice(2);if(args.length!==1 && !(args.length===2 && args[1]==='--apply'))throw Error('Usage: node tools/review-contact-suggestion.js reviewed.json [--apply]');
    const file=path.join(root,'assets/official-contact-history-v1.json');
    const result=prepare(JSON.parse(fs.readFileSync(file,'utf8')),JSON.parse(fs.readFileSync(args[0],'utf8')));
    if(args[1]==='--apply'){const temp=file+'.pending';fs.writeFileSync(temp,JSON.stringify(result,null,2)+'\n',{flag:'wx'});fs.renameSync(temp,file);console.log('Updated local register. Run the renderer and tests; review changes before release.');}
    else console.log(JSON.stringify(result,null,2));
  } catch(error){console.error('Review not applied: '+error.message);process.exitCode=1;}
}
