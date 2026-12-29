// Unwired prototype for a single SQLite-backed Durable Object's asynchronous
// transactional KV API. No Worker class, binding, HTTP route, configuration,
// authentication, consent verification, rate limiter, or deployment is here.
// A trusted server must resolve an opaque link record ID after authorization;
// never pass a private management capability as the link record ID.
export function createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock,linkRecordId=null}) {
  if (!storage || typeof storage.transaction !== 'function' || typeof clock !== 'function' ||
      typeof globalPolicy?.reportPeriod !== 'function' || typeof sharePolicy?.reportAggregate !== 'function' ||
      (linkRecordId !== null && (typeof linkRecordId !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(linkRecordId)))) throw Error('Invalid adapter dependencies');
  const globalKey='aggregate:global';
  const linkKey=linkRecordId === null ? null : 'aggregate:link:' + linkRecordId;
  const validateGlobal = value => { globalPolicy.reportPeriod(value); return value; };
  const validateLink = value => {
    const report=sharePolicy.reportAggregate(value,clock());
    if (report.status === 'expired') throw Error('Aggregate expired');
    return value;
  };
  return async function transact(operation) {
    if (typeof operation !== 'function') throw Error('Invalid operation');
    return storage.transaction(async txn => {
      async function read(key,validate) {
        const value=await txn.get(key);
        return value === undefined ? null : validate(value);
      }
      function requireLink() { if (linkKey === null) throw Error('Link record unavailable'); return linkKey; }
      const tx={
        read:()=>read(globalKey,validateGlobal),
        replace:value=>txn.put(globalKey,validateGlobal(value)),
        remove:()=>txn.delete(globalKey),
        readGlobal:()=>read(globalKey,validateGlobal),
        replaceGlobal:value=>txn.put(globalKey,validateGlobal(value)),
        readShared:()=>read(requireLink(),validateLink),
        replaceShared:value=>txn.put(requireLink(),validateLink(value))
      };
      return operation(tx);
    });
  };
}
