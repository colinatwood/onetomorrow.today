// Isolated feedback routing prototype. No queue, network, storage, logging or
// live model binding is configured. Successful assessments cannot publish.
import {assessPublicContact} from './ai-contact-review-prototype.js';
const exact=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).sort().join(',')===[...keys].sort().join(',');
const validId=x=>typeof x==='string' && /^[a-z0-9-]{1,80}$/.test(x);
export async function reviewFeedback(feedback,record,sources,evaluate) {
  if(!exact(feedback,['action','record_id']) || !['check','suggest'].includes(feedback.action) || !validId(feedback.record_id)) throw Error('Invalid feedback');
  if(!record || feedback.record_id!==record.id) throw Error('Record does not match feedback');
  // Both cases remain proposed reviews, not proofs of truth or existence.
  // Sources must already have been selected and checked by an operator.
  try {
    const assessment=await assessPublicContact({record,sources},evaluate);
    return {action:feedback.action,record_id:feedback.record_id,status:'human-review-required',findings:assessment.findings};
  } catch {
    return {action:feedback.action,record_id:feedback.record_id,status:'verification-unavailable',findings:null};
  }
}
