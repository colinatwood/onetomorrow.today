// Isolated Cloudflare runtime checkpoint. Not a Pages function. No public
// activation switch, forwarding, request inspection, or object provisioning.
import {DurableObject} from 'cloudflare:workers';
import {disabledActivity,runSyntheticActivityCheck} from './activity-preview-service.mjs';

export default {fetch(request) { return disabledActivity(request); }};

export class ActivityPreview extends DurableObject {
  fetch(request) { return disabledActivity(request); }
  // Internal RPC for a future approved, isolated binding-based test runner.
  // No caller input can enter storage. The public Worker never calls this.
  runSyntheticCheck() {
    return this.ctx.blockConcurrencyWhile(()=>runSyntheticActivityCheck(this.ctx.storage));
  }
}
