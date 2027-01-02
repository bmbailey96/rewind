import { getStore } from '@netlify/blobs';
import { verifyRequestOwner } from '../lib/owner-session.mjs';
import { timingSafeEqual, createHash } from 'node:crypto';
const HASH='f80df2cfb9aa008990d5c6c999ddfa18544173c615ba8104eccb273b79c28af4';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store, max-age=0','x-content-type-options':'nosniff','vary':'Authorization, Cookie'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const snapshotValid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}-[a-f0-9]{16}$/.test(s);
const partValid=p=>Number.isInteger(p)&&p>=0&&p<32;
const rowValid=e=>e&&typeof e.id==='string'&&typeof e.title==='string'&&Array.isArray(e.works)&&Array.isArray(e.extras);
const get=(store,key)=>store.get(key,{type:'json',consistency:'strong'});
const key=(s,p)=>'snapshots/'+s+'/part-'+p;
export async function handlerFor(req,{store,fetcher=fetch,production=true,hash=HASH,verifyOwner=async()=>false}){
 const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]||'';
 if(!['GET','POST'].includes(req.method))return reply({error:'Method not allowed'},405);
 if(!token&&req.method!=='GET')return reply({error:'Authentication required'},401);
 try{
  if(req.method==='GET'){
   if(!token){if(!await verifyOwner())return reply({error:'Authentication required'},401);}else{
   let identity;
   try{const res=await fetcher('https://api.github.com/user',{headers:{authorization:'Bearer '+token,accept:'application/vnd.github+json','user-agent':'Rewind-Shelf'},redirect:'error',signal:AbortSignal.timeout(8000)});if(!res.ok)return reply({error:'GitHub connection needs attention'},401);identity=await res.json();}catch{return reply({error:'GitHub verification unavailable'},503);}
   if(String(identity.id)!=='153319910'||identity.login?.toLowerCase()!=='bmbailey96')return reply({error:'Not authorized'},403);}
   const manifest=await get(store,'manifest');
   if(!manifest)return reply({error:'No shelf published yet'},404);
   const params=new URL(req.url).searchParams;
   if(params.get('summary')==='1'){
    if(!Number.isInteger(manifest.parts)||manifest.parts<1||manifest.parts>32)return reply({error:'Invalid shelf snapshot'},503);
    const editions=[],ids=new Set();
    for(let n=0;n<manifest.parts;n++){const part=await get(store,key(manifest.snapshot,n));if(!part||part.snapshot!==manifest.snapshot||part.part!==n||!Array.isArray(part.editions))return reply({error:'Incomplete shelf snapshot'},503);for(const e of part.editions){if(!rowValid(e)||ids.has(e.id))return reply({error:'Invalid shelf snapshot'},503);ids.add(e.id);if(e.ownershipStatus==='confirmed')editions.push({id:e.id,title:e.title,format:e.format||null,works:e.works,extras:e.extras.map(x=>({supplement_id:x.supplement_id,title:x.title,type:x.type,runtime_minutes:x.runtime_minutes,verification:x.verification,recommendation_reason:x.recommendation_reason,source_url:x.source_url,curated:x.curated===true})),ownershipStatus:'confirmed',part:n,coverAvailable:/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(e.cover?.image||'')});}}
    if(ids.size!==manifest.count||editions.length!==manifest.confirmed)return reply({error:'Shelf count mismatch'},503);
    return reply({date:manifest.date,snapshot:manifest.snapshot,editions});
   }
   if(!params.has('part'))return reply(manifest);
   const p=Number(params.get('part'));
   if(!partValid(p)||p>=manifest.parts||params.get('snapshot')!==manifest.snapshot)return reply({error:'Snapshot changed; reload'},409);
   const body=await get(store,key(manifest.snapshot,p));
   if(!body)return reply({error:'Part unavailable'},503);
   if(params.has('edition')){const eid=params.get('edition');if(!eid||eid.length>250||body.snapshot!==manifest.snapshot||body.part!==p||!Array.isArray(body.editions))return reply({error:'Invalid edition request'},400);const edition=body.editions.find(e=>e.id===eid&&e.ownershipStatus==='confirmed');return edition?reply({edition}):reply({error:'Edition unavailable'},404);}
   return reply(body);
  }
  if(!production||!timingSafeEqual(Buffer.from(createHash('sha256').update(token).digest('hex')),Buffer.from(hash)))return reply({error:'Not authorized'},403);
  let body;try{const raw=await req.text();if(Buffer.byteLength(raw)>2500000)return reply({error:'Part too large'},413);body=JSON.parse(raw);}catch{return reply({error:'Invalid JSON'},400);}
  if(!snapshotValid(body?.snapshot))return reply({error:'Invalid snapshot'},400);
  const existing=await get(store,'manifest');
  if(existing?.snapshot===body.snapshot&&body.part!==undefined)return reply({error:'Published parts are immutable'},409);
  if(body.part!==undefined){
   if(!partValid(body.part)||!Array.isArray(body.editions)||!body.editions.length||!body.editions.every(rowValid))return reply({error:'Invalid part'},400);
   await store.setJSON(key(body.snapshot,body.part),body);
   return reply({ok:true,part:body.part,count:body.editions.length});
  }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(body.date)||!body.snapshot.startsWith(body.date)||!Number.isInteger(body.parts)||body.parts<1||body.parts>32||!Number.isInteger(body.count)||!Number.isInteger(body.confirmed))return reply({error:'Invalid manifest'},400);
  if(existing&&existing.date>body.date)return reply({error:'Older snapshot'},409);
  const ids=new Set();let confirmed=0;
  for(let i=0;i<body.parts;i++){
   const part=await get(store,key(body.snapshot,i));
   if(!part||part.snapshot!==body.snapshot||part.part!==i||!Array.isArray(part.editions))return reply({error:'Missing part '+i},409);
   for(const e of part.editions){if(!rowValid(e)||ids.has(e.id))return reply({error:'Invalid or duplicate record'},400);ids.add(e.id);if(e.ownershipStatus==='confirmed')confirmed++;}
  }
  if(ids.size!==body.count||confirmed!==body.confirmed)return reply({error:'Count mismatch'},400);
  await store.setJSON('manifest',body);
  return reply({ok:true,count:ids.size,confirmed,parts:body.parts});
 }catch{return reply({error:'Shelf storage unavailable'},503);}
}
export default async(req,context)=>handlerFor(req,{store:getStore({name:'rewind-shelf-private-v1',consistency:'strong'}),production:context?.deploy?.context==='production',verifyOwner:()=>verifyRequestOwner(req,context)});

