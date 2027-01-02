import { getSessionCookie } from '../lib/owner-session.mjs';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store, max-age=0','vary':'Cookie','x-content-type-options':'nosniff'};
const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
// Transmission validates the session with its issuer. No registration or scanning.
export async function handlerFor(req,context,fetcher=fetch){
 if(req.method!=='GET')return reply({error:'Method not allowed'},405);
 const token=getSessionCookie(req,context);
 if(!token||token.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))return reply({error:'Sign in to Rewind'},401);
 try{const upstream=await fetcher('https://transmissionalbum.netlify.app/.netlify/functions/rewind-library',{headers:{Authorization:'RewindIdentity '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!upstream.ok)return reply({error:upstream.status===401||upstream.status===403?'Private availability connection needs attention':'Availability service unavailable'},upstream.status===401||upstream.status===403?401:503);
 const data=await upstream.json();if(!Array.isArray(data.films)||!Array.isArray(data.registeredMovies))return reply({error:'Availability service not ready'},503);
 return reply(data);
 }catch{return reply({error:'Availability service unavailable'},503);}
}
export default (req,context)=>handlerFor(req,context);
