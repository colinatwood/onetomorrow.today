// Unwired transaction boundary prototype. transact(callback) must serialize
// callbacks and roll back on failure; the supplied clock must be trusted.
// No authentication, transport, real adapter, rate limiting or logging controls
// are provided here. Only trusted future server code may invoke these functions.
export function createGlobalActivityStore({transact,policy,clock}) {
  if (typeof transact !== 'function' || typeof clock !== 'function' || !policy ||
      ['createPeriod','recordVisit','recordAcceptedEmail','closePeriod','reportPeriod'].some(k=>typeof policy[k] !== 'function')) throw Error('Invalid store dependencies');
  async function update(transform) {
    return transact(async tx => {
      const current = await tx.read();
      if (current === null) throw Error('Period unavailable');
      const next = transform(current,clock());
      await tx.replace(next);
      return {status:'updated'};
    });
  }
  return {
    async open(start,end) {
      const fresh=policy.createPeriod(start,end);
      return transact(async tx => {
        if (await tx.read() !== null) throw Error('Period already exists');
        await tx.replace(fresh);
        return {status:'opened'};
      });
    },
    async visit(...args) {
      if (args.length !== 2 || typeof args[0] !== 'boolean' || typeof args[1] !== 'boolean') throw Error('Invalid choice');
      const [consent,shared]=args;
      if (!consent) return {status:'declined'};
      return update((current,now)=>policy.recordVisit(current,now,true,shared));
    },
    // Only an already trusted sender may call this after acceptance. This
    // function itself cannot verify acceptance or prevent retry duplicates.
    async acceptedEmail(...args) {
      if (args.length) throw Error('Unexpected fields');
      return update((current,now)=>policy.recordAcceptedEmail(current,now));
    },
    async close() { return update((current,now)=>policy.closePeriod(current,now)); },
    async report() {
      return transact(async tx => {
        const current=await tx.read();
        return current === null ? {status:'not-available'} : policy.reportPeriod(current);
      });
    },
    // Removes only the aggregate in this adapter; backups and replicas remain
    // separate operational concerns. Callers must independently authorize this.
    async retire() {
      return transact(async tx => {
        if (await tx.read() === null) return {status:'not-available'};
        await tx.remove();
        return {status:'primary-delete-requested'};
      });
    }
  };
}
