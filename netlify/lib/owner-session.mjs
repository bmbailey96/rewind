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

// Validate the actual incoming session cookie with the canonical Identity issuer.
// The library's server context may be missing the user's cookie in some functions.
export function getSessionCookie(req,context){
 let token;try{token=context?.cookies?.get('nf_jwt');}catch{}
 if(!token){const match=req.headers.get('cookie')?.match(/(?:^|;\s*)nf_jwt=([^;]+)/);if(match)try{token=decodeURIComponent(match[1]);}catch{return null;}}
 return typeof token==='string'?token:null;
}
export async function verifyRequestOwner(req,context,{fetcher=fetch,allowed=process.env.REWIND_OWNER_EMAIL,verify=getUser}={}){
 const token=getSessionCookie(req,context);
 if(!token)return isOwnerSession(verify,allowed);
 if(typeof token!=='string'||token.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))return false;
 return isOwnerSession(async()=>{const res=await fetcher('https://bekind-rewind.netlify.app/.netlify/identity/user',{headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});if(!res.ok)return null;const u=await res.json();return {id:u.id,email:u.email,confirmedAt:u.confirmed_at};},allowed);
}
