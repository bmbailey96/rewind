(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.TasteModel=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const themes=[[/\bfound footage\b|\bmockumentary\b|\bfake documentary\b|\banalog horror\b/i,'recovered tapes and unreliable documents',2.5],[/\bsurreal\w*\b|\bexperimental\b|\bdream logic\b|\bdeadpan\b/i,'reality becoming less cooperative',2],[/\barchiv\w*\b|\binternet archaeology\b|\bobsess\w*\b/i,'archives and obsession spirals',1.5],[/\bfolk horror\b|\bwitchcraft\b|\bcosmic horror\b|\bliminal\b/i,'something spiritually off',2],[/\bmicrobudget\b|\boutsider art\b|\bregional filmmaking\b|\bunderground film\b/i,'outsider filmmaking',2]];
 function affinity(movie){const d=movie.meta||movie,words=[movie.title,movie.overview,d.overview,...(d.keywords?.keywords||[]).map(k=>k.name||k)].filter(Boolean).join(' '),matches=themes.filter(([p])=>p.test(words));return {score:Math.min(6,matches.reduce((n,r)=>n+r[2],0)),themes:matches.map(r=>r[1]),source:'Your STATIC profile'};}
 function availableCandidates(movies,history,at=Date.now(),days=30){const recent=new Set((history||[]).filter(r=>at-r.at>=0&&at-r.at<days*86400000).map(r=>r.id));return movies.filter(m=>!recent.has(m.id));}
 function viewingEligible(status,choice,budget,costModel){
  // Discovery considers films independently from provider coverage. A chosen
  // verified-only filter still requires a nonstale price/service observation.
  if(choice==='any')return true;
  if(!status||status.stale||!costModel)return false;
  const cost=costModel.cost(status.offers||[],budget,false);
  return cost.band==='free'||choice==='budget'&&cost.band==='cheap';
 }
 function remember(history,id,at=Date.now()){return [...(history||[]).filter(r=>r.id!==id&&at-r.at<90*86400000),{id,at}].slice(-200);}
 function rewatchEvidence(movie){return !!(movie.owned||movie.favorite||Number(movie.rating)>=4.5||Number(movie.rewatches)>=2);}
 function eligibleDiscovery(movie,fit){return !!fit?.connection&&fit.score>=3&&((fit.connection.creators||[]).length>0||fit.connection.directors.length>0||fit.connection.writers.length>0||fit.connection.keywords.length>=2)||affinity(movie).score>=2;}
 // Rank the whole locally available pool before spending requests on detailed checks.
 // Source quotas protect physical media and discoveries from a long saved list.
 function shortlist(rows,max,score,bucket=m=>m.oracleSource||'other',random=Math.random){
  const ranked=[...new Map(rows.map(m=>[m.id,m])).values()].map(movie=>({movie,score:Number(score(movie))||0,tie:random()})).sort((a,b)=>b.score-a.score||a.tie-b.tie);
  const groups=new Map();for(const row of ranked){const key=bucket(row.movie);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
  const quota=Math.max(1,Math.floor(max/Math.max(1,groups.size)/2)),selected=[],ids=new Set();
  for(const group of groups.values())for(const row of group.slice(0,quota)){if(selected.length>=max)break;selected.push(row);ids.add(row.movie.id);}
  for(const row of ranked){if(selected.length>=max)break;if(!ids.has(row.movie.id)){selected.push(row);ids.add(row.movie.id);}}
  return selected.sort((a,b)=>b.score-a.score||a.tie-b.tie).map(x=>x.movie);
 }
 function mediaEligible(movie,source,isTV=m=>m.mediaType==='tv'){return source==='tv'?isTV(movie):!isTV(movie);}
 function archiveConnection(movie,records){
  if(!movie.archiveEdition)return null;
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
  const titles=movie.archiveEdition.works||[],matches=[];
  for(const title of titles){
   const found=records.filter(r=>norm(r.title)===norm(title)&&!String(r.id).startsWith('tv:'));
   if(found.length!==1)continue;const record=found[0];
   const score=Math.min(6,(Number(record.rating)>=4?(Number(record.rating)-3)*2:0)+(record.favorite?1:0)+(record.rewatches>=2?1:0));
   if(score>0)matches.push({score,title,record});
  }
  return matches.sort((a,b)=>b.score-a.score)[0]||null;
 }
 return {affinity,availableCandidates,viewingEligible,remember,rewatchEvidence,eligibleDiscovery,shortlist,mediaEligible,archiveConnection};
});
