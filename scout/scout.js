'use strict';
/* All private data stays in this panel's memory; only the static shell is cached. */
(()=>{
 const root=document.getElementById('tab-scout');if(!root)return;
 const $=id=>document.getElementById('scout-'+id),array=v=>Array.isArray(v)?v:[],num=v=>Number.isFinite(v)?String(v):'Not reported';
 const time=v=>{if(!v)return 'Not reported';if(/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return v+' (time unknown)';const d=new Date(v);return Number.isNaN(+d)?'Not reported':new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(d)+' MT';};
 const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=String(txt);if(cls)n.className=cls;return n;};
 function link(url){try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))return null;const a=el('a','Open source');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
 const textPart=v=>v===null||v===undefined||v===''?'':typeof v==='object'?JSON.stringify(v):String(v);
 const join=(...parts)=>parts.map(textPart).filter(Boolean).join(' · ');
 function group(parent,title,items,formatter,open=false){if(!items.length)return;const d=el('details'),list=el('ul');d.open=open;d.append(el('summary',title+' ('+items.length+')'),list);for(const item of items){const r=formatter(item),li=el('li',r.text),a=link(r.url);if(a)li.append(' · ',a);list.append(li);}parent.append(d);}
 function card(title,status,sub){const a=el('article',undefined,'scout-record'),top=el('div',undefined,'scout-top'),badge=el('span',status,'scout-tag');badge.dataset.status=status;top.append(el('h4',title),badge);a.append(top);if(sub)a.append(el('p',sub,'scout-note'));return a;}
 function activity(r,open){const a=card(time(r.started_at||r.finished_at)+' · '+(r.slot||'Run'),r.outcome||'unknown');
  const m=r.metrics||{};a.append(el('p',num(m.sources_checked)+' source checks · '+num(m.searches)+' searches · '+num(m.candidates_evaluated)+' candidates'));
  a.append(el('p','Duration: '+(Number.isFinite(m.elapsed_seconds)?m.elapsed_seconds+' sec':'Not reported')+' · Tool calls: '+num(m.tool_calls)+' · Tokens: '+num(m.tokens)+' · Allowance: '+(m.allowance_used??'Not reported'),'scout-note'));
  group(a,'Checked',array(r.checks).filter(i=>i.outcome==='checked'),i=>({text:join(i.source,i.detail),url:i.url}),open);
  group(a,'Unavailable or skipped',array(r.checks).filter(i=>i.outcome!=='checked'),i=>({text:join(i.source,i.outcome,i.detail),url:i.url}));
  group(a,'Searches',array(r.searches),i=>({text:join(i.query,i.result)}));
  const candidates=array(r.candidates);
  group(a,'Findings and other decisions',candidates.filter(i=>i.decision!=='rejected'),i=>({text:join(i.title,i.decision,i.price,i.shipping,i.reason),url:i.url}),open);
  group(a,'Rejected',candidates.filter(i=>i.decision==='rejected'),i=>({text:join(i.title,i.price,i.shipping,i.reason),url:i.url}));
  group(a,'Actions',array(r.actions),i=>({text:join(i.kind,i.status,i.detail)}),open);
  if(r.limits)a.append(el('p','Coverage: '+textPart(r.limits),'scout-note'));if(r.next_due)a.append(el('p','Next: '+textPart(r.next_due),'scout-note'));return a;
 }
 function lead(r){const a=card(r.title||'Untitled',r.status||'unknown',r.checked_at?'Checked '+time(r.checked_at):'Check time unknown');if(r.detail)a.append(el('p',r.detail));if(r.price!==null&&r.price!==undefined)a.append(el('p',r.price));if(r.next)a.append(el('p','Next: '+textPart(r.next),'scout-note'));const l=link(r.url);if(l)a.append(l);return a;}
 function deadline(r){const a=card(r.title||'Untitled',r.status||'upcoming',time(r.at));if(r.detail)a.append(el('p',r.detail));const l=link(r.url);if(l)a.append(l);return a;}
 let feed=null,tokenUsed=null,localImport=false,flight=null,lastAttempt=0,generation=0,limits={leads:12,deadlines:8,runs:5};
 const token=()=>{try{return localStorage.getItem('rewind-gh-token')||'';}catch{return '';}};
 const sortRuns=rows=>[...rows].sort((a,b)=>(Date.parse(b.finished_at||b.started_at)||0)-(Date.parse(a.finished_at||a.started_at)||0));
 const active=()=>root.classList.contains('active');
 const isValid=d=>d?.schema_version===1&&Array.isArray(d.runs)&&Array.isArray(d.leads)&&Array.isArray(d.deadlines);
 function metrics(){const rows=sortRuns(array(feed.runs)),recent=rows.filter(r=>{const d=Date.parse(r.started_at||r.finished_at);return Number.isFinite(d)&&Date.now()-d<=86400000&&Date.now()>=d;});
  const sum=key=>recent.length&&recent.every(r=>Number.isFinite(r.metrics?.[key]))?recent.reduce((a,r)=>a+r.metrics[key],0):'Not reported';
  const stats=$('stats');stats.replaceChildren();for(const [value,label] of [[rows.length?recent.length:'Not reported','Logged runs · 24h'],[sum('sources_checked'),'Source checks · 24h'],[sum('candidates_evaluated'),'Candidates · 24h']]){const n=el('div',undefined,'scout-stat');n.append(el('strong',value),el('span',label));stats.append(n);}
  const latest=rows[0];$('coverage').textContent=latest?'Latest recorded run: '+time(latest.finished_at||latest.started_at)+'. Reported outcomes only; this is not a scheduler health check.':'No verified run records have been received. Scout may have run without publishing activity; this is not a confirmed quiet result.';
 }
 function render(){if(!feed)return;const q=$('search').value.trim().toLowerCase(),matches=r=>!q||JSON.stringify(r).toLowerCase().includes(q);
  const closed=new Set(['rejected','acquired','closed']),leads=[...array(feed.leads)].sort((a,b)=>Number(closed.has(a.status))-Number(closed.has(b.status))||(Date.parse(b.checked_at)||0)-(Date.parse(a.checked_at)||0));
  const deadlines=[...array(feed.deadlines)].sort((a,b)=>(Date.parse(a.at)||Infinity)-(Date.parse(b.at)||Infinity));
  for(const [kind,rows,draw,empty] of [['leads',leads,lead,'No findings or follow-ups reported.'],['deadlines',deadlines,deadline,'No deadlines reported.'],['runs',sortRuns(array(feed.runs)),activity,'No verified run logs received.']]){
   const list=rows.filter(matches),out=$(kind);out.replaceChildren();for(const [n,r] of list.slice(0,limits[kind]).entries())out.append(draw(r,kind==='runs'&&(n===0||!!q)));
   if(!list.length)out.append(el('p',q?'No matching records.':empty,'scout-note'));$('more-'+kind).hidden=list.length<=limits[kind];
  }
 }
 function show(data,label){feed=data;$('content').hidden=false;$('status').textContent=label+(data.updated_at?' · published '+time(data.updated_at):'');metrics();render();}
 function clear(){feed=null;$('content').hidden=true;for(const id of ['stats','leads','deadlines','runs'])$(id).replaceChildren();$('coverage').textContent='';}
 function connectionChanged(){const t=token();if(tokenUsed!==null&&tokenUsed!==t){generation++;flight=null;lastAttempt=0;tokenUsed=null;localImport=false;$('refresh').disabled=false;clear();}return t;}
 async function refresh(force=false){const t=connectionChanged();if(!t){if(!localImport)clear();$('status').textContent=localImport?'Local import · not uploaded':'Private connection not configured';$('connection').hidden=false;$('offline-import').hidden=localImport;return;}
  if(flight)return flight;if(!force&&lastAttempt&&Date.now()-lastAttempt<900000)return;
  tokenUsed=t;lastAttempt=Date.now();const seq=++generation;$('refresh').disabled=true;$('connection').hidden=true;$('offline-import').hidden=true;
  if(!feed)$('status').textContent='Loading private Scout activity…';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);flight=(async()=>{try{const response=await fetch('/.netlify/functions/scout-feed',{headers:{Authorization:'Bearer '+t},cache:'no-store',credentials:'omit',signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(!isValid(data))throw Error('Unexpected response');if(seq!==generation||token()!==t)return;localImport=false;if(feed&&feed.updated_at===data.updated_at&&!force){$('status').textContent='Private snapshot'+(data.updated_at?' · published '+time(data.updated_at):'');return;}show(data,data.updated_at?'Private snapshot':'Connected · waiting for reported activity');
   }catch(e){if(seq!==generation)return;if(/HTTP (401|403)/.test(e.message)){clear();$('connection').hidden=false;$('offline-import').hidden=false;}$('status').textContent='Scout refresh unavailable · '+e.message+(feed?' · showing earlier snapshot':'');if(!feed)$('offline-import').hidden=false;
   }finally{clearTimeout(timer);if(seq===generation){flight=null;$('refresh').disabled=false;}}})();return flight;
 }
 $('refresh').onclick=()=>refresh(true);$('connect').onclick=()=>document.querySelector('[data-tab=import]')?.click();
 $('search').oninput=()=>{limits={leads:12,deadlines:8,runs:5};render();};
 for(const kind of ['leads','deadlines','runs'])$('more-'+kind).onclick=()=>{limits[kind]+=kind==='runs'?5:12;render();};
 async function importLog(e){try{const f=e.target.files[0];if(!f)return;if(f.size>5000000)throw Error('File too large');const t=await f.text();let data;try{data=JSON.parse(t);}catch{data={schema_version:1,runs:t.split('\n').filter(Boolean).map(JSON.parse).filter(r=>r.type!=='schema'),leads:[],deadlines:[]};}
  if(data.type==='schema')data={schema_version:1,runs:[],leads:[],deadlines:[]};if(!isValid(data))throw Error('Invalid log');generation++;flight=null;$('refresh').disabled=false;localImport=true;show(data,'Local import · not uploaded');$('offline-import').hidden=true;
 }catch(e){$('status').textContent='Import failed: '+e.message;}}
 $('import').onchange=importLog;$('offline-file').onchange=importLog;
 const scoutTab=document.querySelector('[data-tab=scout]');scoutTab.addEventListener('click',()=>refresh());
 window.addEventListener('focus',()=>{connectionChanged();if(active()&&!localImport)refresh();});
 window.addEventListener('storage',e=>{if(e.key==='rewind-gh-token'){connectionChanged();if(active())refresh(true);}});
 window.addEventListener('rewind:state',()=>{connectionChanged();if(active()&&!localImport)refresh();});
 if(new URLSearchParams(location.search).get('view')==='scout'){scoutTab.click();history.replaceState(null,'',location.pathname);}
 window.RewindScout={refresh};
})();
