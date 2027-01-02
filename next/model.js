(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory;else root.NextModel=factory({watch:root.WatchlistModel,release:root.ReleaseModel,hub:root.HubModel,rewind:root.RewindModel,media:root.MediaModel});})(globalThis,function({watch,release,hub,rewind,media}){
const arr=x=>Array.isArray(x)?x:[],norm=x=>String(x||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const year=m=>String(m.year||m.release_date||m.first_air_date||'').slice(0,4);
const key=m=>m.letterboxdURL||String(m.id??(norm(m.title)+'|'+year(m)));
const money=n=>typeof n==='number'&&Number.isFinite(n)?'$'+n.toFixed(2):'Price unknown';
const isTV=m=>media?.type?.(m)==='tv'||m.mediaType==='tv'||String(m.id||'').startsWith('tv:');
const isSeen=(m,seen)=>seen.has(norm(m.title)+'|'+year(m));
const libraryAccess=o=>/^(kanopy|hoopla)(\b|$)/i.test(o?.provider||'');
const safeURL=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:null;}catch{return null;}};
function reconcile(local,hubState,baseline,catalog,seen){
 const matches=new Map([...arr(catalog?.matches),...arr(hubState.watchlistCatalogMatches)].map(x=>[x.key,x.film]));
 const hasLocal=Array.isArray(local),source=hasLocal?[...local,...arr(hubState.watchlistUnmatched)]:arr(baseline?.films); const reviewedTV=new Set(arr(catalog?.reviews).filter(r=>r.series).map(r=>r.key)); const series=arr(hubState.seriesRecords), seriesURLs=new Set(series.map(r=>r.letterboxdURL?.replace(/\/$/,'')).filter(Boolean));const seriesCatalog=new Map(arr(hubState.seriesCatalog).map(r=>[r.id,r]));const seasonKeys=new Set(series.flatMap(r=>{const d=seriesCatalog.get(r.seriesId)?.detail?.first_air_date;return d?[norm(media.clean(r.title))+'|'+String(d).slice(0,4)]:[];}));
 const result=new Map(),sourceKeys=new Map();for(const row of source){if(!row?.title)continue;const k=watch.sourceKey(row),match=matches.get(k);let m=row.id?row:match?{...row,...match,sourceTitle:row.title}:row;if(reviewedTV.has(k)||seriesURLs.has(m.letterboxdURL?.replace(/\/$/,''))||seasonKeys.has(norm(media.clean(m.title))+'|'+year(m)))m={...m,mediaType:'tv'};const identity=m.id!=null?'id:'+m.id:sourceKeys.get(k)||key(m),previous=sourceKeys.get(k);if(previous&&previous!==identity){if(result.get(previous)?.id&&!m.id)continue;result.delete(previous);}if(result.has(identity)&&result.get(identity).id&&!m.id)continue;if(isSeen(m,seen)&&!isTV(m))continue;result.set(identity,m);sourceKeys.set(k,identity);}
 for(const r of series){if(r.status!=='watchlist'&&!arr(hubState.seriesFollows).includes(r.seriesId))continue;const d=seriesCatalog.get(r.seriesId)?.detail||{},title=media.clean(r.title),m={id:r.seriesId||r.id,title,mediaType:'tv',year:String(d.first_air_date||'').slice(0,4),poster_path:d.poster_path,letterboxdURL:r.letterboxdURL};if(![...result.values()].some(x=>isTV(x)&&norm(media.clean(x.title))===norm(title)))result.set(key(m),m);} return [...result.values()];
}
function classify(m,{budget,now,today,taste,receipts,services,seen}){
 const tv=isTV(m),owned=!tv&&m.id!=null&&taste.find(x=>x.id===m.id&&x.owned),s=m.availabilitySnapshot||{},releaseDate=watch.upcomingHome(m,s,today),opening=watch.releaseOpening(m,s);
 const fresh=watch.freshSnapshot(m,now),offers=fresh?arr(s.offers).map(o=>o.kind==='subscription'&&Array.isArray(services)?{...o,included:rewind.included(o.provider,services)}:o):[];
 if(owned)offers.unshift(...hub.shelfStatus(owned).offers);
 // TV provider listings do not guarantee a particular season.
 const cost=release.cost(offers.filter(o=>!libraryAccess(o)),budget,false),change=fresh?watch.actionable(m,{...s,offers},receipts,budget,now):null;
 let group='check',label='Not checked',offer=null,date=null;
 if(tv){group='wait';label='Series · check season';}
 else if(cost.band==='free'){group='free';label=cost.offer?.kind==='physical'?'On shelf':cost.offer?.kind==='subscription'?'Included':'Free';offer=cost.offer;}
 else if(cost.band==='cheap'){group='rent';label=money(cost.price);offer=cost.offer;}
 else if(releaseDate?.date){group='coming';date=releaseDate.date;label=date;}
 else if(opening?.date>today){group='coming';date=opening.date;label=date;}
 else if(fresh&&cost.band==='premium'){group='wait';label=money(cost.price);offer=cost.offer;}
 else if(fresh&&['buy','physicalbuy','unknown'].includes(cost.band)){group='wait';label=cost.band==='physicalbuy'?'Disc '+(cost.price!=null?money(cost.price):'price unknown'):cost.band==='buy'?'Buy '+(cost.price!=null?money(cost.price):'price unknown'):'Rental price unknown';offer=cost.offer;}
 else if(fresh){group='wait';const library=offers.find(libraryAccess);label=library?'Library account required':offers.some(o=>o.kind==='subscription')?'Separate subscription':'No offer found';offer=library||null;}
 else if(s.checkedAt)label='Needs fresh check';
 return {m,group,label,offer,offers,fresh,checkedAt:s.checkedAt||null,quoteCheckedAt:s.quoteCheckedAt||null,change,date,rewatch:isSeen(m,seen),tv,releaseDate,opening};
}
function dailyTie(m,date){let h=2166136261;for(const c of String(date||'')+'|'+String(m.id??m.title)){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
function curatedExtras(editions,taste){const eligible=new Set(['making_of','documentary','commentary','featurette','short_film','archival','interview','alternate_cut','in_universe','video_essay','mockumentary','companion_film','companion_series','bonus_feature','tv_episode','behind_the_scenes','deleted_scenes']);
 const score=e=>Math.max(0,...arr(taste).filter(t=>[e.title,...arr(e.works)].some(n=>norm(n)===norm(t.title))).map(t=>Number(t.rating||0)+(t.rewatches||0)*0.2));
 return arr(editions).flatMap(e=>arr(e.extras).filter(v=>v.curated===true&&eligible.has(v.type)&&v.title&&v.recommendation_reason&&v.verification&&!/conditional|provisional|presence unconfirmed|availability not physically confirmed|exact pressing\/menu unconfirmed|individual SteelBook pressing unverified/i.test(v.verification)).map(v=>({e,v,score:score(e)+(['making_of','documentary','short_film','mockumentary','in_universe','archival','companion_film'].includes(v.type)?2:0)}))).sort((a,b)=>b.score-a.score||a.v.title.localeCompare(b.v.title));}
function rank(rows,state,{premium=false}={}){
 const seeds=hub.evidence(state.taste).filter(m=>!isTV(m)).map(m=>({...m,meta:m.meta||m.detailsSnapshot||m})),features=new Map(seeds.map(s=>[s,hub.features(s)]));
 const notForMe=new Set(arr(state.feedback).filter(x=>x.kind==='notforme').map(x=>x.id));
 return rows.filter(r=>(['free','rent'].includes(r.group)||premium&&r.group==='wait'&&r.offer?.kind==='rent'&&Number.isFinite(r.offer.price))&&!r.tv&&!notForMe.has(r.m.id)&&(!r.m.catalogDiscovery||!r.rewatch)).map(r=>{
  const genreNames={27:'Horror',9648:'Mystery',99:'Documentary',18:'Drama',878:'Science Fiction',14:'Fantasy',53:'Thriller',35:'Comedy',16:'Animation'};const m={...r.m,meta:r.m.meta||r.m.detailsSnapshot||{...r.m,genres:arr(r.m.genre_ids).map(id=>genreNames[id]).filter(Boolean)}},a=hub.affinity(m,seeds,state.feedback,features);
  const specific=a.connection&&(a.connection.creators?.length||a.connection.directors?.length||a.connection.writers?.length||a.connection.keywords?.length);
  const theme=/found footage|mockumentary|surreal|experimental|underground|folk horror|archive|obsess|unreliable/i.test(r.m.overview||'');const reason=r.change?.text|| (specific?a.reasons[0]+(a.reasons[1]?'. '+a.reasons[1]:''):r.m.pinned?'You pinned this film.':r.rewatch?'A film you already know.':theme?'Premise overlaps with your interests in unusual and experimental film.':a.reasons[0]?a.reasons[0]+' (genre connection only)':r.m.catalogDiscovery?'Available in the current catalog; taste connection not established.':'Saved film; no stronger taste connection established.');
  return {...r,reason,score:(r.change?5:0)+(m.pinned?4:0)+Math.min(14,a.score)+(r.group==='free'?1:0)+(theme?3:0)+Math.min(1.5,(r.m.vote_average||0)/6)-(r.rewatch?8:0)};
 }).sort((a,b)=>b.score-a.score||dailyTie(a.m,state.today)-dailyTie(b.m,state.today));
}
function offerGroups(offers){
 const groups={now:[],rent:[],buy:[],other:[]},seen=new Map();
 for(const o of arr(offers)){if(!o?.provider||!o.kind)continue;const priced=Number.isFinite(o.price),owned=o.kind==='physical',library=libraryAccess(o),group=owned||!library&&(o.kind==='free'||o.kind==='subscription'&&o.included)?'now':o.kind==='rent'&&priced?'rent':o.kind==='buy'&&priced?'buy':'other';
 const label=owned?'Your copy':library?'Library account required':o.kind==='free'?'Free'+(o.adSupported?' with ads':''):o.kind==='subscription'?o.included?'Included':'Separate subscription':priced?money(o.price):o.kind==='rent'?'Rental price unchecked':o.kind==='buy'?'Purchase price unchecked':o.kind==='physicalbuy'?'Physical purchase':'Access unverified';
 const k=group+'|'+norm(o.provider)+(group==='rent'||group==='buy'?'|'+(o.format||''):'');const old=seen.get(k);
 if(old){if(group==='other'){if(!old.labels.includes(label))old.labels.push(label);if(!old.link&&o.link)old.link=o.link;}else if(priced&&o.price<old.price){Object.assign(old,o,{labels:[label]});}continue;}
 const row={...o,labels:[label]};seen.set(k,row);groups[group].push(row);}
 for(const k of ['rent','buy'])groups[k].sort((a,b)=>a.price-b.price||a.provider.localeCompare(b.provider));
 return groups;
}
function scoutPriceHistory(runs){const map=new Map();for(const r of arr(runs)){for(const c of arr(r.candidates)){const at=c.checked_at||r.finished_at||r.started_at;const match=typeof c.price==='string'&&c.price.trim().match(/^(?:USD\s*|\$)(\d{1,6}(?:\.\d{1,2})?)$/i);const url=safeURL(c.url);if(!c.key||!c.title||!url||!match||!Number.isFinite(Date.parse(at)))continue;const key=c.key+'|'+url;let p=map.get(key);if(!p){p={title:c.title,url,points:[]};map.set(key,p);}const price=Number(match[1]);if(!p.points.some(x=>x.at===at&&x.price===price))p.points.push({at,price});}}
 return [...map.values()].map(p=>({...p,points:p.points.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))})).filter(p=>p.points.length).sort((a,b)=>Date.parse(b.points.at(-1).at)-Date.parse(a.points.at(-1).at));}
function shelfMerge(local,remote){const a=arr(local?.editions),b=arr(remote?.editions);if(!b.length)return a.filter(e=>e.ownershipStatus!=='archive-only');const by=new Map(a.map(e=>[e.id,e]));return b.filter(e=>e.ownershipStatus==='confirmed').map(e=>{const l=by.get(e.id);if(!l)return e;const extras=new Map([...arr(e.extras),...arr(l.extras)].map(x=>[x.supplement_id,x]));return {...e,...l,title:e.title,ownershipStatus:e.ownershipStatus,works:[...new Set([...arr(e.works),...arr(l.works)])],extras:[...extras.values()],cover:l.cover?.image?l.cover:e.cover};});}
return {arr,norm,year,key,money,isTV,isSeen,safeURL,libraryAccess,reconcile,classify,rank,shelfMerge,curatedExtras,offerGroups,scoutPriceHistory};
});
