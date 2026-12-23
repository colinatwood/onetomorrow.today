// Isolated prototype: no bindings, HTTP endpoint, scheduling, credentials or logs.
// The adapter must atomically compare the revision and delete the same record.
// A successful return only confirms the adapter's response; provider backups,
// caches, logs and replicas still require independent deletion verification.
import { retirementAction } from './share-aggregate-policy.js';

export async function retireShareAggregate(adapter, key, now, authorizedDeleteRequested = false) {
  if (!adapter || typeof adapter.read !== 'function' || typeof adapter.deleteIfRevision !== 'function') throw Error('Invalid adapter');
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(key)) throw Error('Invalid key');
  const entry = await adapter.read(key);
  if (entry === null) return {status:'not-found'};
  if (!entry || typeof entry.revision !== 'string' || !entry.revision || !entry.aggregate) throw Error('Invalid stored aggregate');
  if (retirementAction(entry.aggregate, now, authorizedDeleteRequested) !== 'delete') return {status:'retained'};
  const removed = await adapter.deleteIfRevision(key, entry.revision);
  if (removed !== true && removed !== false) throw Error('Invalid adapter response');
  return {status: removed ? 'primary-delete-requested' : 'conflict'};
}
