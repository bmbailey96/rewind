import { getStore } from '@netlify/blobs';
import { verifyRequestOwner } from '../lib/owner-session.mjs';
import { seedVideos } from '../lib/personal-video-seed.mjs';
const ARCHIVE='https://aesthetic-croissant-98028e.netlify.app/data/youtube_watch_later.csv';
const ID=/^[A-Za-z0-9_-]{11}$/;
const watched=[{id:1083381,title:'Backrooms',year:'2026',source:'Owner-confirmed viewing'},{title:'Incantation',year:'2022',source:'Owner-confirmed viewing'}];
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','vary':'Authorization, Cookie','x-content-type-options':'nosniff'}});
function parseSaved(csv){
 return csv.split(/\r?\n/).slice(1).map(line=>line.split(',')).filter(([id,at,flag])=>ID.test(id)&&Number.isFinite(Date.parse(at))&&flag==='no').map(([id,savedAt])=>({id,savedAt})).sort((a,b)=>b.savedAt.localeCompare(a.savedAt));
}
async function checked(fetcher,url,kind){const r=await fetcher(url,{signal:AbortSignal.timeout(4500)});if(!r.ok)throw Error('source '+r.status);return kind==='text'?r.text():r.json();}
export async function handlerFor(req,{verifyOwner,fetcher=fetch,store,now=Date.now(),seed=seedVideos}={}){
 if(req.method!=='GET')return reply({error:'Method not allowed'},405);
 let verified=false;try{const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];if(token){const r=await fetcher('https://api.github.com/user',{headers:{Authorization:'Bearer '+token,'User-Agent':'Rewind'},redirect:'error',signal:AbortSignal.timeout(6000)});if(r.ok){const u=await r.json();verified=String(u.id)==='153319910'&&u.login?.toLowerCase()==='bmbailey96';}}else verified=!!await verifyOwner?.();}catch{}
 if(!verified)return reply({error:'Authentication required'},401);
 let prior;try{prior=await store?.get('saved-video-index',{type:'json'});}catch{}
 const videos=new Map([...seed,...(Array.isArray(prior?.videos)?prior.videos:[])].filter(v=>ID.test(v.id)&&typeof v.title==='string').map(v=>[v.id,v]));
 let savedTotal=prior?.savedTotal||1238,sourceDate=prior?.sourceDate||'2026-07-27',checkedAt=prior?.checkedAt||null,attempted=0,failed=0;
 if(!prior?.checkedAt||now-prior.checkedAt>30*60000){
  try{
   const csv=await checked(fetcher,ARCHIVE,'text'),rows=parseSaved(csv),lines=csv.split(/\r?\n/).slice(1).filter(l=>ID.test(l.split(',')[0]));if(!rows.length)throw Error('No saved IDs');
   savedTotal=lines.length;sourceDate=lines.map(l=>l.split(',')[1]).filter(x=>Number.isFinite(Date.parse(x))).sort().at(-1)?.slice(0,10)||sourceDate;
   const known=new Set(rows.map(r=>r.id));for(const id of videos.keys())if(!known.has(id))videos.delete(id);
   const batch=rows.filter(r=>!videos.has(r.id)).slice(0,24);attempted=batch.length;
   await Promise.all(batch.map(async row=>{try{const d=await checked(fetcher,'https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+row.id),'json');if(typeof d.title!=='string'||!d.title)throw Error('Missing title');videos.set(row.id,{...row,title:d.title,channel:d.author_name||'',source:'Saved video · dated archive',url:'https://www.youtube.com/watch?v='+row.id});}catch{failed++;}}));
   checkedAt=now;
   try{await store?.setJSON('saved-video-index',{checkedAt,sourceDate,savedTotal,videos:[...videos.values()]});}catch{}
  }catch{failed++;}
 }
 return reply({watched,youtube:{sourceDate,savedTotal,checkedAt,attempted,failed,videos:[...videos.values()].sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)))}});
}
export default async(req,context)=>{let store;try{store=getStore({name:'rewind-personal-video-index'});}catch{}return handlerFor(req,{verifyOwner:()=>verifyRequestOwner(req,context),store});};
