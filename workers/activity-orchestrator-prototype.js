// Unwired prototype: this module does not export a Worker handler or create
// Cloudflare bindings. It must not be deployed as-is. All dependencies are
// trusted injections; real authentication, consent, rate limits, provider
// settings, deletion, operations and security review remain unresolved.
const ORIGIN='https://onetomorrow.today';
export function createActivityOrchestrator({enabled=false,origin,storage,capabilities,globalPolicy,sharePolicy,cryptoImpl,clock,isEligiblePath,admit,
  createGateway,createRegistry,createTransactions,createGlobalStore,createCoordinator}={}) {
  if (typeof createGateway !== 'function') throw Error('Gateway unavailable');
  // Safe default, without touching storage or the request.
  if (enabled !== true) return createGateway({enabled:false});
  if (origin !== ORIGIN || typeof admit !== 'function' || typeof isEligiblePath !== 'function' ||
      typeof createRegistry !== 'function' || typeof createTransactions !== 'function' ||
      typeof createGlobalStore !== 'function' || typeof createCoordinator !== 'function') return createGateway({enabled:false});
  const transact=linkRecordId=>createTransactions({storage,globalPolicy,sharePolicy,clock,linkRecordId});
  let registry,globalStore;
  try {
    registry=createRegistry({storage,capabilities,sharePolicy,cryptoImpl,clock,isEligiblePath});
    globalStore=createGlobalStore({transact:transact(null),policy:globalPolicy,clock});
  } catch { return createGateway({enabled:false}); }
  const handlers={
    readGlobal:()=>globalStore.report(),
    async recordPlain() {
      const record=createCoordinator({transact:transact(null),globalPolicy,sharePolicy,clock});
      return record({consent:true,shared:false,country:null});
    },
    async recordShared({token,country}) {
      const recordId=await registry.resolveShare(token);
      if (!recordId) throw Error('Unavailable');
      const record=createCoordinator({transact:transact(recordId),globalPolicy,sharePolicy,clock});
      return record({consent:true,shared:true,country});
    },
    createLink:destination=>registry.create(destination),
    readLink:capability=>registry.lookup(capability),
    deleteLink:capability=>registry.retire(capability)
  };
  // No public accepted-email route exists. A trusted sender would need an
  // independently reviewed way to count accepted sends without duplicates.
  return createGateway({enabled:true,origin,admit,handlers});
}
