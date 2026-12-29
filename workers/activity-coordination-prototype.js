// Unwired prototype. The trusted adapter must atomically update BOTH records
// in one rollback-capable transaction. This module supplies no backend,
// authentication, rate limits, request handling, deduplication or logging rules.
export function createVisitCoordinator({transact,globalPolicy,sharePolicy,clock}) {
  if (typeof transact !== 'function' || typeof clock !== 'function' ||
      typeof globalPolicy?.recordVisit !== 'function' || typeof sharePolicy?.addOptedInVisit !== 'function') throw Error('Invalid dependencies');
  return async function recordVisit(choice) {
    if (!choice || typeof choice !== 'object' || Array.isArray(choice) ||
        Object.keys(choice).sort().join(',') !== 'consent,country,shared' ||
        typeof choice.consent !== 'boolean' || typeof choice.shared !== 'boolean' ||
        (choice.shared ? !(typeof choice.country === 'string' && (/^[A-Z]{2}$/.test(choice.country) || choice.country === 'unknown')) : choice.country !== null)) throw Error('Invalid choice');
    // A real service must derive country from trusted provider metadata, not
    // accept an arbitrary visitor-supplied country. No visitor identifiers here.
    if (!choice.consent) return {status:'declined'};
    return transact(async tx => {
      const now = clock();
      const global = await tx.readGlobal();
      if (global === null) throw Error('Global period unavailable');
      const nextGlobal = globalPolicy.recordVisit(global,now,true,choice.shared);
      let nextShared;
      if (choice.shared) {
        const link = await tx.readShared(); // adapter is pre-bound to one authorized link
        if (link === null) throw Error('Link unavailable');
        nextShared = sharePolicy.addOptedInVisit(link,choice.country,now);
      }
      // Both validations occur before either write. A real transaction must
      // also roll back if either write or the commit itself fails.
      await tx.replaceGlobal(nextGlobal);
      if (choice.shared) await tx.replaceShared(nextShared);
      return {status:'accepted'};
    });
  };
}
