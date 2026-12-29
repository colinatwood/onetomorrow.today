// Unwired, read-only prototype. A future adapter must authenticate a private
// management capability separately from the public share token, and prevent
// logging or exposing it. This function cannot establish authorization itself.
export function createReachLookup({readAuthorized,reportAggregate,clock}) {
  if (typeof readAuthorized !== 'function' || typeof reportAggregate !== 'function' || typeof clock !== 'function') throw Error('Invalid dependencies');
  return async function lookup(capability) {
    if (typeof capability !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(capability)) return {status:'unavailable'};
    try {
      const aggregate=await readAuthorized(capability);
      if (aggregate === null) return {status:'unavailable'};
      const report=reportAggregate(aggregate,clock());
      if (report.status !== 'closed') return {status:'unavailable'};
      // Do not return the capability, internal record, individual activity,
      // office data or identifiers. Null fields mean withheld, not zero.
      return {status:'ready',optedInVisits:report.optedInVisits,countries:report.countries};
    } catch { return {status:'unavailable'}; }
  };
}
