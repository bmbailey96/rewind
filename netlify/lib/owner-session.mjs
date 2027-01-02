import { getUser } from '@netlify/identity';
import { createHash, timingSafeEqual } from 'node:crypto';
// Owner-only allowlist. This digest is an identifier, not an authentication secret.
// Netlify must verify an active, confirmed Identity account before comparison.
const OWNER_DIGEST='c43a752407cfbe4b40fe78fde4838f200dfedf18eb513a5af2fc9dcbe7f487cb';
const normalize=v=>typeof v==='string'?v.trim().toLowerCase():'';
const digest=v=>createHash('sha256').update('rewind-owner-v1:'+normalize(v)).digest();
export async function isOwnerSession(verify=getUser,allowed=process.env.REWIND_OWNER_EMAIL){
 const expected=allowed===undefined?Buffer.from(OWNER_DIGEST,'hex'):normalize(allowed)?digest(allowed):null;
 if(!expected)return false;
 try{const user=await verify();return !!(user?.id&&user.confirmedAt&&Number.isFinite(Date.parse(user.confirmedAt))&&normalize(user.email)&&timingSafeEqual(expected,digest(user.email)));}catch{return false;}
}
