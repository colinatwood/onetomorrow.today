// Pure draft policy. No network, storage, identifiers, or visitor records.
// This module is not wired to the fail-closed endpoint. Callers must use a
// trusted server clock and atomic storage transactions when integration exists.
const MINIMUM = 10;
const MAX_COUNT = 1000000;
const DAY_MS = 86400000;
const COLLECTION_MS = 30 * DAY_MS;
const RETENTION_MS = 90 * DAY_MS;
const validCountry = value => typeof value === 'string' && (/^[A-Z]{2}$/.test(value) || value === 'unknown');
const validTime = value => Number.isSafeInteger(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER - RETENTION_MS;
function validate(aggregate, now) {
  if (!aggregate || !['open','closed'].includes(aggregate.state) || !validTime(aggregate.createdAt) || !validTime(now) || now < aggregate.createdAt || !Number.isSafeInteger(aggregate.total) || aggregate.total < 0 || aggregate.total > MAX_COUNT || !aggregate.countries || typeof aggregate.countries !== 'object' || Array.isArray(aggregate.countries)) throw Error('Invalid aggregate');
  if (Object.keys(aggregate).sort().join(',') !== 'countries,createdAt,state,total') throw Error('Unexpected aggregate fields');
  if (Object.getPrototypeOf(aggregate.countries) !== Object.prototype && Object.getPrototypeOf(aggregate.countries) !== null) throw Error('Invalid country map');
  const entries = Object.entries(aggregate.countries);
  if (entries.some(([country,count]) => !validCountry(country) || !Number.isSafeInteger(count) || count <= 0 || count > MAX_COUNT) || entries.reduce((sum,[,count]) => sum + count, 0) !== aggregate.total) throw Error('Inconsistent aggregate');
  return entries;
}
export function emptyAggregate(now) {
  if (!validTime(now)) throw Error('Invalid creation time');
  return {state:'open', createdAt:now, total:0, countries:{}};
}
export function addOptedInVisit(aggregate, country, now) {
  validate(aggregate, now);
  if (aggregate.state !== 'open' || now >= aggregate.createdAt + COLLECTION_MS || aggregate.total >= MAX_COUNT || !validCountry(country)) throw Error('Invalid or closed aggregate');
  const previous = aggregate.countries[country] || 0;
  return {...aggregate, total:aggregate.total + 1, countries:{...aggregate.countries, [country]:previous + 1}};
}
export function closeAggregate(aggregate, now) {
  validate(aggregate, now);
  if (aggregate.state !== 'open' || now < aggregate.createdAt + COLLECTION_MS || now >= aggregate.createdAt + RETENTION_MS) throw Error('Cannot close aggregate');
  return {...aggregate, state:'closed', countries:{...aggregate.countries}};
}
export function reportAggregate(aggregate, now) {
  const entries=validate(aggregate, now);
  if (now >= aggregate.createdAt + RETENTION_MS) return {status:'expired'};
  if (aggregate.state !== 'closed') return {status:'not-available'};
  if (now < aggregate.createdAt + COLLECTION_MS) throw Error('Premature closed aggregate');
  // Suppress all country cells if any is small to avoid simple subtraction.
  const countries = aggregate.total >= MINIMUM && entries.every(([,count]) => count >= MINIMUM) ? Object.fromEntries(entries) : null;
  return {status:'closed', optedInVisits:aggregate.total >= MINIMUM ? aggregate.total : null, countries};
}

// This is only an adapter instruction, not deletion. The caller must separately
// authenticate any owner request and verify removal from primary storage,
// caches, backups and provider systems before saying anything was deleted.
export function retirementAction(aggregate, now, authorizedDeleteRequested = false) {
  validate(aggregate, now);
  if (typeof authorizedDeleteRequested !== 'boolean') throw Error('Invalid deletion request');
  if (authorizedDeleteRequested || now >= aggregate.createdAt + RETENTION_MS) return 'delete';
  return 'retain';
}
