import { getStore } from '@netlify/blobs';
import { verifyRequestOwner } from '../lib/owner-session.mjs';
import { timingSafeEqual, createHash } from 'node:crypto';
// SHA-256 verifier of a randomly generated, high-entropy publisher credential. Never commit the credential itself.
const PUBLISHER_VERIFIER = 'f80df2cfb9aa008990d5c6c999ddfa18544173c615ba8104eccb273b79c28af4';

const headers = {'content-type':'application/json; charset=utf-8','cache-control':'private, no-store, max-age=0','x-content-type-options':'nosniff','vary':'Authorization, Cookie'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||!b)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
const valid=(v)=>v && v.schema_version===1 && typeof v.updated_at==='string' && Number.isFinite(Date.parse(v.updated_at)) && Array.isArray(v.runs) && v.runs.length<=500 && v.runs.every(r=>r && typeof r.run_key==='string' && ['quiet','findings','partial','failed'].includes(r.outcome)) && Array.isArray(v.leads) && v.leads.length<=200 && v.leads.every(r=>r&&typeof r.title==='string'&&typeof r.status==='string') && Array.isArray(v.deadlines) && v.deadlines.length<=100;
export async function handlerFor(req,{store,writeSecretHash,fetcher=fetch,production=true,verifyOwner=async()=>false}){
 const method=req.method; if(!['GET','POST'].includes(method))return reply({error:'Method not allowed'},405);
 const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]||'';
 if(!token&&method!=='GET')return reply({error:'Authentication required'},401);
 if(method==='GET'){
   if(!token){if(!await verifyOwner())return reply({error:'Authentication required'},401);}else{
   let identity;
   try {const res=await fetcher('https://api.github.com/user',{headers:{authorization:'Bearer '+token,accept:'application/vnd.github+json','user-agent':'Rewind-Scout-Room'},redirect:'error',signal:AbortSignal.timeout(8000)});if(!res.ok)return reply({error:'GitHub connection needs attention'},401);identity=await res.json();}catch{return reply({error:'GitHub verification unavailable'},503);}
   if(String(identity.id)!=='153319910'||identity.login?.toLowerCase()!=='bmbailey96')return reply({error:'Not authorized'},403);}
   try{const v=await store.get('snapshot',{type:'json',consistency:'strong'});return reply(v??{schema_version:1,updated_at:null,runs:[],leads:[],deadlines:[]});}catch{return reply({error:'Scout storage unavailable'},503);}
 }
 if(!production)return reply({error:'Writes only allowed on production'},403);
 if(!equal(createHash('sha256').update(token).digest('hex'),writeSecretHash))return reply({error:'Not authorized'},403);
 let raw,body;
 try{raw=await req.text();if(Buffer.byteLength(raw)>1500000)return reply({error:'Snapshot too large'},413);body=JSON.parse(raw);}catch{return reply({error:'Invalid JSON'},400);}
 if(!valid(body))return reply({error:'Invalid snapshot'},400);
 try{
   const existing=await store.get('snapshot',{type:'json',consistency:'strong'});
   if(existing&&Date.parse(existing.updated_at)>Date.parse(body.updated_at))return reply({error:'Stale snapshot'},409);
   // Preserve verified historical runs even if a later publisher sends an incomplete window.
   // Leads and deadlines remain the current canonical projection; do not resurrect closed leads.
   const byRun=new Map((existing?.runs||[]).map(r=>[r.run_key,r]));
   for(const run of body.runs)byRun.set(run.run_key,run);
   const runs=[...byRun.values()].sort((a,b)=>(Date.parse(b.finished_at||b.started_at)||0)-(Date.parse(a.finished_at||a.started_at)||0)).slice(0,500);
   const snapshot={...body,runs};
   await store.setJSON('snapshot',snapshot);
   return reply({ok:true,updated_at:body.updated_at,runs:body.runs.length,retained_runs:runs.length,leads:body.leads.length});
 }catch{return reply({error:'Scout storage unavailable'},503);}
}
export default async (req,context)=>{
 try{
   const production=context?.deploy?.context==='production';
   return await handlerFor(req,{store:getStore({name:'rewind-scout-private-v1',consistency:'strong'}),writeSecretHash:PUBLISHER_VERIFIER,verifyOwner:()=>verifyRequestOwner(req,context),production});
 }catch{return reply({error:'Scout storage unavailable'},503);}
};
