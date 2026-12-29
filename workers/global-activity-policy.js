// Offline policy prototype only: no networking, persistence or consent UI.
// A real service must atomically apply updates and validate consent and send
// acceptance at its trusted boundaries. Do not treat this as an audit trail.
const MINIMUM = 10;
const MAXIMUM = 1000000000;
const FIELDS = 'acceptedEmails,end,sharedVisits,start,state,visits';
const validInt = n => Number.isSafeInteger(n) && n >= 0;

function validate(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || Object.keys(a).sort().join(',') !== FIELDS ||
      !['open','closed'].includes(a.state) || !validInt(a.start) || !validInt(a.end) || a.end <= a.start ||
      ![a.visits,a.sharedVisits,a.acceptedEmails].every(n => validInt(n) && n <= MAXIMUM) || a.sharedVisits > a.visits) {
    throw new Error('Invalid global aggregate');
  }
}
function inWindow(a, now) {
  validate(a);
  if (!validInt(now) || a.state !== 'open' || now < a.start || now >= a.end) throw new Error('Collection window unavailable');
}
export function createPeriod(start, end) {
  const aggregate = {state:'open',start,end,visits:0,sharedVisits:0,acceptedEmails:0};
  validate(aggregate);
  return aggregate;
}
export function recordVisit(a, now, consent, fromSharedLink) {
  inWindow(a, now);
  if (typeof consent !== 'boolean' || typeof fromSharedLink !== 'boolean') throw new Error('Invalid visit choice');
  if (!consent) return {...a};
  if (a.visits === MAXIMUM || (fromSharedLink && a.sharedVisits === MAXIMUM)) throw new Error('Counter full');
  return {...a,visits:a.visits + 1,sharedVisits:a.sharedVisits + (fromSharedLink ? 1 : 0)};
}
// Call only after a trusted sender confirms acceptance; the policy cannot verify it.
export function recordAcceptedEmail(a, now) {
  inWindow(a, now);
  if (a.acceptedEmails === MAXIMUM) throw new Error('Counter full');
  return {...a,acceptedEmails:a.acceptedEmails + 1};
}
export function closePeriod(a, now) {
  validate(a);
  if (!validInt(now) || a.state !== 'open' || now < a.end) throw new Error('Cannot close period');
  return {...a,state:'closed'};
}
export function reportPeriod(a) {
  validate(a);
  if (a.state !== 'closed') return {status:'not-available'};
  // If either part of visits is small, hiding shared visits prevents simple
  // subtraction of that small part from the overall published visit total.
  const sharedSafe = a.sharedVisits >= MINIMUM && a.visits - a.sharedVisits >= MINIMUM;
  return {
    status:'closed',start:a.start,end:a.end,
    visits:a.visits >= MINIMUM ? a.visits : null,
    sharedVisits:sharedSafe ? a.sharedVisits : null,
    acceptedEmails:a.acceptedEmails >= MINIMUM ? a.acceptedEmails : null
  };
}
