#!/usr/bin/env node
'use strict';
// Offline candidate assessment, not an authority or independence verifier.
// Only accept maintainer-vetted public excerpts; never run on raw issue text.
// No network, model, register writes, contact submission or publication.
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {isIP} = require('node:net');
const MAX_AGE_DAYS = 90;
const MAX_BYTES = 48 * 1024;
const levels = ['Local','State / provincial','Regional','National','Global'];
const exact = (value, fields) => {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== fields.length || !fields.every(field=>Object.hasOwn(value,field))) throw Error('Unexpected or missing fields');
};
function clean(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max ||
      /[\p{Cc}\p{Cf}]/u.test(value)) throw Error('Invalid bounded text');
  return value.trim();
}
const norm = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const id = value => {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(value)) throw Error('Invalid identifier');
  return value;
};
function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) throw Error('Invalid date');
  return Date.parse(value) / 86400000;
}
function sourceURL(value) {
  const raw = clean(value,500);
  // Deliberately narrow public permalink subset. No query/fragment, encoded
  // path, credentials, alternate port, local address or personalized lookup.
  if (!/^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._~/-]*)?$/i.test(raw) ||
      raw.includes('\\') || raw.includes('//',8) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(raw)) throw Error('Use a simple public HTTPS permalink');
  const u = new URL(raw);
  const host = u.hostname.replace(/\.$/,'');
  if (isIP(host) || !host.includes('.') || /(?:^|\.)(?:localhost|local|internal|invalid|test|onion)$/.test(host)) throw Error('Invalid public hostname');
  return {host, canonical:'https://'+host+u.pathname.replace(/\/+$/,'')};
}
function office(value) {
  exact(value,['jurisdiction','level','country_code','role','email']);
  const result = {
    jurisdiction:clean(value.jurisdiction,160),
    level:clean(value.level,40),
    country_code:clean(value.country_code,6),
    role:clean(value.role,160),
    email:clean(value.email,200)
  };
  if (!levels.includes(result.level) ||
      !(result.level === 'Global' ? result.country_code === 'global' : /^[a-z]{2}$/.test(result.country_code)) ||
      !/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(result.email) ||
      result.email.includes('..')) throw Error('Invalid office fields');
  return result;
}
function sameOffice(a,b) {
  return Object.keys(a).every(key => norm(a[key]) === norm(b[key]));
}
function hasLiteral(text, value) {
  const escaped = norm(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  // Exact bounded email/word, not a substring of another email or role.
  return new RegExp('(?:^|[^\\p{L}\\p{N}@._+%-])'+escaped+'(?=$|[^\\p{L}\\p{N}@._+%-])','u').test(norm(text));
}
function assess(packet, asOf = new Date().toISOString().slice(0,10)) {
  exact(packet,['schema_version','record','sources']);
  if (packet.schema_version !== 1) throw Error('Unsupported packet version');
  exact(packet.record,['id','jurisdiction','level','country_code','role','email']);
  const {id:recordId,...recordFields}=packet.record;
  id(recordId);
  const record=office(recordFields);
  const today=day(asOf);
  if (!Array.isArray(packet.sources) || packet.sources.length>8) throw Error('Too many sources');
  const supported=[];
  let stale=0, duplicates=0, insufficient=0, conflicts=0;
  for (const source of packet.sources) {
    exact(source,['url','publisher','checked_on','checklist','observation','excerpt']);
    const {host,canonical}=sourceURL(source.url);
    const publisher=id(source.publisher);
    const checked=day(source.checked_on);
    if (checked>today) throw Error('Future evidence date');
    exact(source.checklist,['official_authority','same_office','public_only','independent_origin']);
    if (Object.values(source.checklist).some(v=>typeof v !== 'boolean')) throw Error('Invalid checklist');
    // Vetted excerpts still require human judgment: exact text alone cannot
    // prove scope, authority, current officeholder or independence.
    const excerpt=clean(source.excerpt,3000);
    const observation=source.observation===null ? null : office(source.observation);
    if (observation && !['jurisdiction','role','email'].every(k=>hasLiteral(excerpt,observation[k]))) throw Error('Observation lacks bounded literal evidence');
    if (today-checked>MAX_AGE_DAYS) {stale++;continue;}
    if (!source.checklist.official_authority || !source.checklist.same_office ||
        !source.checklist.public_only || !observation) {insufficient++;continue;}
    // Conflicts must not be hidden by duplicates or claimed publisher status.
    if (!sameOffice(record,observation)) {conflicts++;continue;}
    const digest=createHash('sha256').update(norm(excerpt)).digest('hex');
    supported.push({host,publisher,canonical,digest,independent:source.checklist.independent_origin});
  }
  // Require a distinct publisher and a host outside the other's subdomain
  // tree. Different hosts/publishers are only claims, not proof of independence.
  const distinct=(a,b)=>a.publisher!==b.publisher && a.host!==b.host &&
    !a.host.endsWith('.'+b.host) && !b.host.endsWith('.'+a.host);
  // Merge linked duplicate URLs/excerpts into one evidence group, even when
  // a chain links multiple mirrors. Ambiguous publisher/host attribution in
  // a group cannot count toward independent corroboration. Order independent.
  const groups=[];
  for (const row of supported) {
    const matched=groups.filter(g=>g.some(r=>r.canonical===row.canonical || r.digest===row.digest));
    for (const group of matched) groups.splice(groups.indexOf(group),1);
    groups.push([row,...matched.flat()]);
  }
  duplicates=supported.length-groups.length;
  const eligible=groups.filter(g=>g.every(r=>r.independent && r.publisher===g[0].publisher && r.host===g[0].host)).map(g=>g[0]);
  const corroborated=eligible.some((a,i)=>eligible.slice(i+1).some(b=>distinct(a,b)));
  const status=conflicts ? 'conflicting' : corroborated ? 'corroborated-candidate' :
    packet.sources.length ? 'insufficient' : 'pending';
  return {status,as_of:asOf,source_count:packet.sources.length,supporting_sources:groups.length,
    stale_sources:stale,duplicate_sources:duplicates,insufficient_sources:insufficient,
    conflicting_sources:conflicts,decision:'human-review-required',publishable:false};
}
module.exports={assess,MAX_AGE_DAYS};
if (require.main===module) {
  try {
    if (process.argv.length!==3) throw Error('Usage: node tools/check-contact-evidence.js /private/path/packet.json');
    const file=process.argv[2];
    if (!fs.statSync(file).isFile() || fs.statSync(file).size>MAX_BYTES) throw Error('Invalid packet file');
    const bytes=fs.readFileSync(file);
    if (bytes.length>MAX_BYTES) throw Error('Packet too large');
    console.log(JSON.stringify(assess(JSON.parse(bytes.toString('utf8'))),null,2));
  } catch {
    // Do not echo untrusted filenames, JSON errors, excerpts or contact details.
    console.error('Invalid evidence packet. No contact was published.');
    process.exitCode=1;
  }
}
