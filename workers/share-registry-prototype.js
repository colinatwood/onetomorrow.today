// Unwired prototype: only trusted server code may call this registry. It has
// no HTTP route, deployment, consent collection, rate limiting, real provider
// configuration, or automatic expiry. Storage must provide atomic rollback.
// No visitor identity, event, IP address or message is stored by this code.
const INDEX=/^[A-Za-z0-9_-]{43}$/;
export function createShareRegistry({storage,capabilities,sharePolicy,cryptoImpl,clock,isEligiblePath}) {
  if (typeof storage?.transaction !== 'function' || typeof capabilities?.prepareShareLinks !== 'function' ||
      typeof capabilities?.capabilityIndex !== 'function' || typeof sharePolicy?.emptyAggregate !== 'function' ||
      typeof sharePolicy?.reportAggregate !== 'function' || typeof sharePolicy?.addOptedInVisit !== 'function' || typeof clock !== 'function' || typeof isEligiblePath !== 'function') throw Error('Invalid dependencies');
  const key=(kind,id)=>kind+':'+id;
  async function find(tx,kind,index) {
    const recordId=await tx.get(key(kind,index));
    if (typeof recordId !== 'string' || !INDEX.test(recordId)) return null;
    const meta=await tx.get(key('link-meta',recordId));
    if (!meta || Object.keys(meta).sort().join(',') !== 'manageIndex,shareIndex' ||
        !INDEX.test(meta.manageIndex) || !INDEX.test(meta.shareIndex) ||
        (kind === 'manage-index' ? meta.manageIndex : meta.shareIndex) !== index) return null;
    const aggregate=await tx.get(key('aggregate:link',recordId));
    if (!aggregate) return null;
    return {recordId,meta,aggregate};
  }
  async function indexed(kind,token) {
    try { return await capabilities.capabilityIndex(cryptoImpl,kind,token); }
    catch { return null; }
  }
  return {
    async create(destination) {
      const generated=await capabilities.prepareShareLinks({cryptoImpl,destination,isEligiblePath});
      const {recordId,shareIndex,manageIndex}=generated.mapping;
      const aggregate=sharePolicy.emptyAggregate(clock());
      await storage.transaction(async tx=>{
        const keys=[key('share-index',shareIndex),key('manage-index',manageIndex),key('link-meta',recordId),key('aggregate:link',recordId)];
        for (const k of keys) if (await tx.get(k) !== undefined) throw Error('Record already exists');
        await tx.put(keys[0],recordId);
        await tx.put(keys[1],recordId);
        await tx.put(keys[2],{shareIndex,manageIndex});
        await tx.put(keys[3],aggregate);
      });
      // Return links only after the transaction succeeds; never log them.
      return generated.client;
    },
    // Internal-only: the caller must still verify consent and use a single
    // transaction for the global and link updates; never return the ID publicly.
    async resolveShare(token) {
      const index=await indexed('share',token);
      if (!index) return null;
      try { return await storage.transaction(async tx=>{
        const entry=await find(tx,'share-index',index);
        if (!entry || entry.aggregate.state !== 'open') return null;
        // Validate that the collection window is still open, without persisting
        // the temporary result or assuming consent has been granted.
        sharePolicy.addOptedInVisit(entry.aggregate,'unknown',clock());
        return entry.recordId;
      }); } catch { return null; }
    },
    async lookup(token) {
      const index=await indexed('manage',token);
      if (!index) return {status:'unavailable'};
      try { return await storage.transaction(async tx=>{
        const entry=await find(tx,'manage-index',index);
        if (!entry) return {status:'unavailable'};
        const report=sharePolicy.reportAggregate(entry.aggregate,clock());
        return report.status === 'closed' ? {status:'ready',optedInVisits:report.optedInVisits,countries:report.countries} : {status:'unavailable'};
      }); } catch { return {status:'unavailable'}; }
    },
    async retire(token) {
      const index=await indexed('manage',token);
      if (!index) return {status:'unavailable'};
      try { return await storage.transaction(async tx=>{
        const entry=await find(tx,'manage-index',index);
        if (!entry) return {status:'unavailable'};
        // Validate aggregate shape even for a retired/expired record.
        sharePolicy.reportAggregate(entry.aggregate,clock());
        if (await tx.get(key('share-index',entry.meta.shareIndex)) !== entry.recordId) return {status:'unavailable'};
        await tx.delete(key('share-index',entry.meta.shareIndex));
        await tx.delete(key('manage-index',entry.meta.manageIndex));
        await tx.delete(key('link-meta',entry.recordId));
        await tx.delete(key('aggregate:link',entry.recordId));
        // This is a primary-store operation, not proof about backups or logs.
        return {status:'primary-delete-requested'};
      }); } catch { return {status:'unavailable'}; }
    }
  };
}
