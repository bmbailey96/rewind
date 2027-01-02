(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory;else root.NextModel=factory({watch:root.WatchlistModel,release:root.ReleaseModel,hub:root.HubModel,rewind:root.RewindModel,media:root.MediaModel});})(globalThis,function({watch,release,hub,rewind,media}){
const arr=x=>Array.isArray(x)?x:[],norm=x=>String(x||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const year=m=>String(m.year||m.release_date||m.first_air_date||'').slice(0,4);
const key=m=>m.letterboxdURL||String(m.id??(norm(m.title)+'|'+year(m)));
const money=n=>typeof n==='number'&&Number.isFinite(n)?'$'+n.toFixed(2):'Price unknown';
const isTV=m=>media?.type?.(m)==='tv'||m.mediaType==='tv'||String(m.id||'').startsWith('tv:');
const isSeen=(m,seen)=>!!seen&&(seen.has(norm(m.title)+'|'+year(m))||(m.id!=null&&seen.has('id:'+m.id)));
function addSeenEvidence(seen,records,explicit=false){
 for(const m of arr(records)){if(!m||(!explicit&&!(Number(m.rating)>0||m.watchedAt||m.watched===true||Number(m.rewatches)>0)))continue;if(m.title&&year(m))seen.add(norm(m.title)+'|'+year(m));if(Number.isSafeInteger(Number(m.id))&&Number(m.id)>0)seen.add('id:'+m.id);}
 return seen;
}
const libraryAccess=o=>/^(kanopy|hoopla)(\b|$)/i.test(o?.provider||'');
const safeURL=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:null;}catch{return null;}};
function reconcile(local,hubState,baseline,catalog,seen){
 const matches=new Map([...arr(catalog?.matches),...arr(hubState.watchlistCatalogMatches)].map(x=>[x.key,x.film]));
 const hasLocal=Array.isArray(local),source=hasLocal?[...local,...arr(hubState.watchlistUnmatched)]:arr(baseline?.films); const reviewedTV=new Set(arr(catalog?.reviews).filter(r=>r.series).map(r=>r.key)); const series=arr(hubState.seriesRecords), seriesURLs=new Set(series.map(r=>r.letterboxdURL?.replace(/\/$/,'')).filter(Boolean));const seriesCatalog=new Map(arr(hubState.seriesCatalog).map(r=>[r.id,r]));const seasonKeys=new Set(series.flatMap(r=>{const d=seriesCatalog.get(r.seriesId)?.detail?.first_air_date;return d?[norm(media.clean(r.title))+'|'+String(d).slice(0,4)]:[];}));
 const result=new Map(),sourceKeys=new Map();for(const row of source){if(!row?.title)continue;const k=watch.sourceKey(row),match=matches.get(k);let m=row.id?row:match?{...row,...match,sourceTitle:row.title}:row;if(reviewedTV.has(k)||seriesURLs.has(m.letterboxdURL?.replace(/\/$/,''))||seasonKeys.has(norm(media.clean(m.title))+'|'+year(m)))m={...m,mediaType:'tv'};const identity=m.id!=null?'id:'+m.id:sourceKeys.get(k)||key(m),previous=sourceKeys.get(k);if(previous&&previous!==identity){if(result.get(previous)?.id&&!m.id)continue;result.delete(previous);}if(result.has(identity)&&result.get(identity).id&&!m.id)continue;if(isSeen(m,seen)&&!isTV(m))continue;result.set(identity,m);sourceKeys.set(k,identity);}
 for(const r of series){if(r.status!=='watchlist'&&!arr(hubState.seriesFollows).includes(r.seriesId))continue;const d=seriesCatalog.get(r.seriesId)?.detail||{},title=media.clean(r.title),m={id:r.seriesId||r.id,title,mediaType:'tv',year:String(d.first_air_date||'').slice(0,4),poster_path:d.poster_path,letterboxdURL:r.letterboxdURL};if(![...result.values()].some(x=>isTV(x)&&norm(media.clean(x.title))===norm(title)))result.set(key(m),m);} return [...result.values()];
}
// Dated independent audit. Keep raw observations in the source file; suppress disputed quotes until a newer check.
const auditDate=Date.parse('2027-01-02T16:48:00Z');
const priceAudits={1596326:{title:'Barbara Forever',date:'2027-01-08',provider:'MUBI',url:'https://mubi.com/fr/us/browse/genre/biography',reason:'The US rental listing conflicts with MUBI’s announced January 8 release. Awaiting a new provider check.'}};
function bestViewingCost(offers,budget){
 const base=release.cost(offers,budget,false);if(!['cheap','premium'].includes(base.band))return base;
 const valid=offers.filter(o=>o.kind==='rent'&&Number.isFinite(o.price)&&o.price>=0),hd=valid.filter(o=>release.qualityRank(o.format)<=1),pool=hd.length?hd:valid;
 const chosen=[...pool].sort((a,b)=>a.price-b.price||release.qualityRank(a.format)-release.qualityRank(b.format)||Number(b===base.offer)-Number(a===base.offer))[0];
 return chosen?{...base,offer:chosen,price:chosen.price,band:chosen.price<=budget?'cheap':'premium'}:base;
}
function classify(m,{budget,now,today,taste,receipts,services,seen}){
 const tv=isTV(m),owned=!tv&&m.id!=null&&taste.find(x=>x.id===m.id&&x.owned),raw={...(m.availabilitySnapshot||{}),announcements:[...arr(m.availabilitySnapshot?.announcements),...arr(m.releaseAnnouncements)]},audit=priceAudits[m.id],disputed=audit&&(!raw.quoteCheckedAt||raw.quoteCheckedAt<=auditDate||today<audit.date),s=disputed?{...raw,offers:arr(raw.offers).filter(o=>!['rent','buy'].includes(o.kind)),announcements:[...arr(raw.announcements),{kind:'subscription',provider:audit.provider,date:audit.date,link:audit.url}]}:raw,releaseDate=watch.upcomingHome(m,s,today),opening=watch.releaseOpening(m,s);
 const appleDisputed=m.id===1379486&&(!s.quoteCheckedAt||s.quoteCheckedAt<=auditDate);const recentQuotes=Number.isFinite(s.quoteCheckedAt)&&now-s.quoteCheckedAt>=0&&now-s.quoteCheckedAt<12*3600000;const snapshot=m.catalogDiscovery?{...s,offers:arr(s.offers).filter(o=>!['rent','buy'].includes(o.kind)||!Number.isFinite(o.price)||recentQuotes)}:s;const fresh=watch.freshSnapshot({...m,availabilitySnapshot:snapshot},now),offers=fresh?arr(snapshot.offers).filter(o=>!appleDisputed||o.kind!=='rent'||release.storeKey(o.provider)!=='apple').map(o=>o.kind==='subscription'&&Array.isArray(services)?{...o,included:rewind.included(o.provider,services)}:o):[];
 if(owned)offers.unshift(...hub.shelfStatus(owned).offers);
 // TV provider listings do not guarantee a particular season.
 const history=rentalHistory(m,now),historical=history.at(-1);
 const cost=bestViewingCost(offers.filter(o=>!libraryAccess(o)),budget),change=fresh?watch.actionable(m,{...s,offers},receipts,budget,now):null;
 let group='check',label='Not checked',offer=null,date=null;
 if(tv){group='wait';label='Series · check season';}
 else if(cost.band==='free'){group='free';label=cost.offer?.kind==='physical'?'On shelf':cost.offer?.kind==='subscription'?'Included':'Free';offer=cost.offer;}
 else if(cost.band==='cheap'){group='rent';label=money(cost.price);offer=cost.offer;}
 else if(fresh&&cost.band==='premium'){group='wait';label=money(cost.price);offer=cost.offer;}
 else if(releaseDate?.date){group='coming';date=releaseDate.date;label=date;}
 else if(opening?.date>today){group='coming';date=opening.date;label=date;}
 else if(fresh&&['buy','physicalbuy','unknown'].includes(cost.band)){group='wait';label=cost.band==='physicalbuy'?'Disc '+(cost.price!=null?money(cost.price):'price unknown'):cost.band==='buy'?'Buy '+(cost.price!=null?money(cost.price):'price unknown'):'Rental price unknown';offer=cost.offer;}
 else if(fresh){group='wait';const library=offers.find(libraryAccess);label=library?'Library account required':offers.some(o=>o.kind==='subscription')?'Separate subscription':'No offer found';offer=library||null;}
 else if(s.checkedAt)label='Needs fresh check';
 return {m,group,label,offer,offers,fresh,audit:disputed?audit:appleDisputed?{reason:"Apple’s last $9.99 quote conflicts with an independent listing. Other stores are shown; Apple needs another check.",url:"https://www.moviefone.com/"}:null,history,historical,checkedAt:s.checkedAt||null,quoteCheckedAt:s.quoteCheckedAt||null,change,date,announcements:arr(s.announcements),rewatch:isSeen(m,seen),tv,releaseDate,opening};
}
// Keep actual dated quotes when provider listings expire; never present them as current.
function rentalHistory(m,now=Date.now()){
 const s=m.availabilitySnapshot||{},audit=priceAudits[m.id],disputed=audit&&(!s.quoteCheckedAt||s.quoteCheckedAt<=auditDate),points=arr(m.rentalHistory).filter(p=>(!audit||p.at>auditDate)&&Number.isFinite(p.at)&&p.at<=now&&Number.isFinite(p.price)&&p.price>=0&&typeof p.provider==='string');
 const priced=arr(s.offers).filter(o=>o.kind==='rent'&&Number.isFinite(o.price)&&o.price>=0&&o.provider).sort((a,b)=>a.price-b.price);
 if(!disputed&&priced.length&&Number.isFinite(s.quoteCheckedAt)&&s.quoteCheckedAt<=now&&!points.some(p=>p.at===s.quoteCheckedAt))points.push({at:s.quoteCheckedAt,price:priced[0].price,provider:priced[0].provider,format:priced[0].format||null});
 return [...new Map(points.map(p=>[p.at,p])).values()].sort((a,b)=>a.at-b.at);
}
function mergeDiscovery(previous,incoming,now=Date.now()){
 const prev=previous||{},next=incoming||{},p=prev.availabilitySnapshot||{},n=next.availabilitySnapshot||{};
 const newer=(n.checkedAt||0)>=(p.checkedAt||0)?next:prev,older=newer===next?prev:next;
 const history=[...rentalHistory(older,now),...rentalHistory(newer,now)];
 return {...older,...newer,interest:!!(prev.interest||next.interest),followRelease:!!(prev.followRelease||next.followRelease),editorialReason:next.editorialReason||prev.editorialReason,priceTracking:!!(prev.priceTracking||next.priceTracking||history.some(x=>x.price>7.99)),rentalHistory:[...new Map(history.map(x=>[x.at,x])).values()].sort((a,b)=>a.at-b.at),availabilitySnapshot:newer.availabilitySnapshot||older.availabilitySnapshot};
}
function curatedExtras(editions,taste){const eligible=new Set(['making_of','documentary','commentary','featurette','short_film','archival','interview','alternate_cut','in_universe','video_essay','mockumentary','companion_film','companion_series','bonus_feature','tv_episode','behind_the_scenes','deleted_scenes']);
 const score=e=>Math.max(0,...arr(taste).filter(t=>[e.title,...arr(e.works)].some(n=>norm(n)===norm(t.title))).map(t=>Number(t.rating||0)+(t.rewatches||0)*0.2));
 return arr(editions).flatMap(e=>arr(e.extras).filter(v=>v.curated===true&&eligible.has(v.type)&&v.title&&v.recommendation_reason&&v.verification&&!/conditional|provisional|presence unconfirmed|availability not physically confirmed|exact pressing\/menu unconfirmed|individual SteelBook pressing unverified/i.test(v.verification)).map(v=>({e,v,score:score(e)+(['making_of','documentary','short_film','mockumentary','in_universe','archival','companion_film'].includes(v.type)?2:0)}))).sort((a,b)=>b.score-a.score||a.v.title.localeCompare(b.v.title));}
// Positive behavior and explicitly stated interests, not saved-list order.
function tasteContent(movie){
 const keywords=hub.features(movie).keywords,overview=String(movie.overview||movie.detailsSnapshot?.overview||''),text=[...keywords,overview].join(' ');
 const profiles=[
  ['artifact',/found footage|mockumentary|analog horror|archival footage|archive footage|home movies?|video diary|film within a film|faux documentary|pseudo.documentary|fiction.documentary hybrid|docufiction|reconstructs events/i,6,'A story built from recordings or documentary fragments fits your interest in found-document fiction and artifacts.'],
  ['handmade',/stop.motion|claymation|puppet animation|practical effects|miniatures|handmade|puppetry|rotoscoping/i,6,'The handmade craft or physical effects are a particular draw given your interest in how films are constructed.'],
  ['form',/surrealism|surreal|experimental film|experimental cinema|avant.garde|dreamlike|nonlinear narrative|absurdism|absurdist|metafiction|mundane absurdities|doppelganger|surrealist/i,5,'Its unusual form or dream logic is a closer match to your taste for risk-taking cinema than a genre label.'],
  ['horror',/folk horror|cosmic horror|body horror|psychological horror|ritual horror|satanic panic|creature feature|demonic possession|occult|haunted house|ghost story|ritual sacrifice|supernatural horror/i,4.5,'Its specific horror premise fits the strange, atmospheric or handmade side of your horror collection.'],
  ['process',/making of|film director|film restoration|behind.the.scenes|film production|independent filmmaking|cinematographer|special effects/i,4,'The filmmaking process itself is part of the subject, which fits your interest in film craft and film history.'],
  ['emotion',/grief|bereavement|estrangement|existential|loneliness|alienation|obsession|obsessive|identity crisis|loss of a loved one/i,2.8,'The emotional subject has potential for the intense, uneasy character work you gravitate toward.']
 ];return profiles.filter(p=>p[1].test(text)).map(p=>({key:p[0],score:p[2],reason:p[3]}));}
// A catalog match is not an endorsement. A second, stricter gate is applied only
// to Tonight; Radar still retains the complete set of tracked and checked titles.
const distinctiveKeyword=/found footage|mockumentary|analog horror|stop.motion|claymation|puppet|surreal|avant.garde|experimental|cosmic horror|folk horror|body horror|lovecraft|practical effects|archival|unfiction|film restoration|liminal|doppelganger|nonlinear|documentary filmmaking|existential|absurdism/i;
const weakKeyword=/^(christmas|holiday|winter|snow|superhero|teen movie|teen comedy|romcom|romantic comedy|dark comedy|independent film|anime|zombie|vampire|spirit|revenge|escape|paranoia|serial killer|sister sister relationship|lighthearted|compassionate|optimistic|sarcastic|sincere|uplifting message|introspective|philosophical|complicated|anxious|amused|battle|ex military|martial arts|wuxia|shower|suspense|nightmare|police|investigation|detective|friendship|family|love|drama|comedy|mysterious disappearance)$/i;
function rank(rows,state,{premium=false,future=false,monitoring=false}={}){
 const seeds=hub.evidence(state.taste.map(m=>m.ownedEvidence?{...m,owned:true}:m)).filter(m=>!isTV(m)).map(m=>({...m,meta:m.meta||m.detailsSnapshot||m})),features=new Map(seeds.map(s=>[s,hub.features(s)]));
 const freq=new Map();for(const f of features.values())for(const k of new Set(f.keywords.map(x=>x.toLowerCase())))freq.set(k,(freq.get(k)||0)+1);
 const meaningful=k=>distinctiveKeyword.test(k)||!weakKeyword.test(k)&&k.trim().split(/\s+/).length>=2&&(freq.get(k.toLowerCase())||0)<=Math.max(3,seeds.length*.025);
 const strictFeatures=f=>({...f,keywords:f.keywords.filter(meaningful)});
 const strictSeeds=new Map([...features].map(([seed,f])=>[seed,strictFeatures(f)]));
 const notForMe=new Set(arr(state.feedback).filter(x=>x.kind==='notforme').map(x=>x.id));
 return rows.filter(r=>(monitoring?!!r.historical&&['check','wait'].includes(r.group):future?r.group==='coming'||r.m.futureCandidate||r.m.interest||r.m.radarAuto||releaseEvents(r,state.today).some(a=>a.date>state.today)||r.releaseDate?.date>state.today||r.opening?.date>state.today||r.opening?.source==='listed'&&r.opening?.label==='US theatrical release'&&r.opening.date>=dayShift(state.today,-150):['free','rent'].includes(r.group)||premium&&r.group==='wait'&&r.offer?.kind==='rent'&&Number.isFinite(r.offer.price))&&!r.tv&&!notForMe.has(r.m.id)&&!r.rewatch).map(r=>{
  const genreNames={27:'Horror',9648:'Mystery',99:'Documentary',18:'Drama',878:'Science Fiction',14:'Fantasy',53:'Thriller',35:'Comedy',16:'Animation'};const m={...r.m,meta:r.m.meta||{...r.m,genres:arr(r.m.genre_ids).map(id=>genreNames[id]).filter(Boolean),...(r.m.detailsSnapshot||{})}};
  const f=hub.features(m),strict=strictFeatures(f),candidate={...m,meta:{...m.meta,keywords:{keywords:strict.keywords}}},a=hub.affinity(candidate,seeds,state.feedback,strictSeeds),c=a.connection;
  const themes=tasteContent(m).sort((a,b)=>b.score-a.score),theme=themes[0],concrete=themes.filter(t=>t.key!=='emotion'),shared=arr(c?.keywords),rare=shared.some(k=>distinctiveKeyword.test(k)),creator=!!(c?.directors?.length||c?.writers?.length||c?.creators?.length),creatorStrong=creator&&(Number(c.rating)>=4.5||c.rewatches>1||c.favorite||c.owned&&c.genres?.length>0),creatorMatches=seeds.filter(seed=>{const sf=features.get(seed);return Number(seed.rating)>=4&&f.directors.some(d=>sf.directors.includes(d));}).length,creatorFit=creatorStrong||creatorMatches>=2;
  const count=Number(m.vote_count)||0,rating=Number(m.vote_average)||0,quality=(rating*count+6.2*40)/(count+40),established=count>=25&&quality>=6.55,acclaimed=count>=35&&quality>=7.25,poor=count>=25&&quality<5.7;
  const international=!!m.original_language&&!['en','xx'].includes(m.original_language),subject=[m.overview,...f.keywords].join(' '),worldSubject=/samurai code|jidaigeki|moral downfall|moral dilemma|corruption|authoritarian|oppression|bureaucracy|existential|identity crisis|alienation|estrangement|grief|surreal|experimental|stop.motion|rotoscop|nightmar|dreamlike|psychological|film noir|film within a film|reenactment|fiction.documentary|dystopia|artistic creation|human condition|wrongful conviction|post.war|historical trauma/i.test(subject),worldFit=international&&acclaimed&&worldSubject&&!f.keywords.some(k=>/^(based on tv series|football \(soccer\)|sports documentary)$/i.test(k));
  const explicit=!!(m.interest||m.pinned),editorial=typeof m.editorialReason==='string'&&m.editorialReason.length>=45;
  const uncannyFormat=f.genres.includes('Horror')&&f.keywords.some(k=>/^(kids show|tv host|children.s television|public access television|broadcast horror)$/i.test(k));
  const thematic=(concrete.length>0||uncannyFormat)&&(established||rare||creatorFit||concrete.length>=2&&count>=8);
  const linked=creatorFit&&(established||concrete.length>0)||shared.length>=2&&(established||rare)&&rare;
  const genericCompanion=f.genres.includes('Documentary')&&/tribute to the .*series|cast members.*revisit|retrospective.*series|celebrates the legacy of the .*series/i.test(m.overview||'')&&!creatorFit;
  const anticipated=future&&(r.opening?.date>state.today||r.releaseDate?.date>state.today)&&(editorial||creatorFit&&concrete.length>0||concrete.some(t=>['artifact','handmade','form'].includes(t.key)));const recommended=explicit||!poor&&!genericCompanion&&(editorial||thematic||linked||worldFit)||anticipated;
  const plot=String(m.overview||m.detailsSnapshot?.overview||'').trim(),first=plot.length>150?plot.slice(0,147).replace(/\s+\S*$/,'')+'…':plot;
  const reason=m.editorialReason||(explicit?'You asked Rewind to keep this on your radar.':worldFit&&!thematic&&!linked?'International discovery with demonstrated audience reception. '+first:uncannyFormat?'A familiar children’s television format turned uncanny. '+first:concrete.length?({artifact:'Found-document / archival storytelling',handmade:'Handmade animation or physical effects',form:'Unusual form and surreal storytelling',horror:'Specific horror premise',process:'Filmmaking or restoration as subject'}[concrete[0].key]+(first?': '+first:'. '+concrete[0].reason)):linked&&creatorFit?((c?.directors?.[0]||c?.writers?.[0]||c?.creators?.[0]||'A recurring filmmaker')+' connects this to '+(c?.seedTitle||'your highly rated films')+'. '+first):linked&&shared.length?'Distinctive connection to '+c.seedTitle+': '+shared.slice(0,2).join(' / ')+'. '+first:first?first+' (Discovery lead; personal fit is tentative.)':'Personal fit not established yet.');
  const meaningfulAffinity=(linked||thematic)?Math.min(5,a.score*.35):0,score=(explicit?30:0)+(editorial?7:0)+(r.change?2:0)+meaningfulAffinity+Math.min(10,concrete.reduce((n,t)=>n+t.score,0))+(worldFit?5:0)+(uncannyFormat?3:0)+(creatorFit?2:0)+(rare?1:0)+Math.max(-4,(quality-6.3)*4)+(r.group==='free'?.25:0);
  return {...r,reason,score,quality,recommended,fitKind:concrete[0]?.key||(worldFit?'world':linked?'connection':editorial?'editorial':'tentative'),strongFit:recommended};
 }).sort((a,b)=>Number(b.recommended)-Number(a.recommended)||b.score-a.score||b.quality-a.quality||String(a.m.title).localeCompare(String(b.m.title)));
}
function tonightPicks(rows,options={}){
 const ranked=diversePicks(rows.filter(r=>r.recommended===true),3,options),first=ranked.slice(0,3),rest=ranked.slice(3);
 const protectedPick=r=>r.m.interest||r.m.pinned||r.change;
 const animation=r=>arr(r.m.genre_ids).includes(16)||hub.features(r.m).genres.includes('Animation');
 const directors=r=>hub.features(r.m).directors;
 // Avoid three films of one medium or repeated filmmakers when another
 // equally credible choice is available. Explicit priorities stay put.
 for(let i=first.length-1;i>0;i--){
  const current=first[i];if(protectedPick(current))continue;
  const previous=first.slice(0,i),repeated=directors(current).some(d=>previous.some(r=>directors(r).includes(d))),allAnimated=first.length===3&&first.every(animation);
  if(!repeated&&!allAnimated)continue;
  const j=rest.findIndex(r=>r.score>=current.score-6&&(!allAnimated||!animation(r))&&!directors(r).some(d=>first.some((x,k)=>k!==i&&directors(x).includes(d))));
  if(j>=0){first[i]=rest[j];rest[j]=current;}
 }
 return [...first,...rest.sort((a,b)=>b.score-a.score||b.quality-a.quality||String(a.m.title).localeCompare(String(b.m.title)))];
}
function diversePicks(rows,limit=3,{eraDiversity=false,discoveryDiversity=false,currentYear=new Date().getFullYear()}={}){const first=[],used=new Set();for(const r of rows){if(first.length>=limit)break;if(r.score<(rows[0]?.score||0)-4||!r.strongFit&&rows[0]?.strongFit)continue;if(!used.has(r.fitKind)){first.push(r);used.add(r.fitKind);}}for(const r of rows)if(first.length<limit&&!first.includes(r))first.push(r);if(eraDiversity&&first.length>=3&&first.every(r=>Number(year(r.m))>=currentYear-4)){const earlier=rows.find(r=>r.strongFit&&Number(year(r.m))>0&&Number(year(r.m))<currentYear-4&&r.score>=first[0].score-6&&!first.includes(r));if(earlier&&!first[2].m.interest&&!first[2].change)first[2]=earlier;}
 // A strong unsaved discovery earns a slot even when a high-scoring anticipation
 // would otherwise make the slate entirely familiar. Never promote a weak title merely to fill a slot.
 const discovered=r=>r.origin==='discovery'&&!r.m.interest&&!r.m.pinned;
 if(discoveryDiversity&&first.length>=3&&!first.some(discovered)){
  const reference=rows.find(r=>!r.m.interest&&!r.m.pinned)?.score??0;
  const candidate=rows.find(r=>discovered(r)&&r.strongFit&&r.score>=Math.max(4,reference-6)&&!first.includes(r));
  const index=first.findLastIndex((r,i)=>i>0&&!r.m.interest&&!r.m.pinned&&!r.change);
  if(candidate&&index>=0)first[index]=candidate;
 }
 return [...first,...rows.filter(r=>!first.includes(r))];}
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
function dayShift(date,days){const n=Date.parse(date+'T12:00:00Z');return Number.isFinite(n)?new Date(n+days*86400000).toISOString().slice(0,10):null;}
function mergeRadarFilm(old,lead){const o=old||{},n=lead||{},items=[...arr(o.releaseAnnouncements),...arr(n.releaseAnnouncements)];return {...o,...Object.fromEntries(Object.entries(n).filter(([k,v])=>v!==undefined)),interest:!!(o.interest||n.interest),availabilitySnapshot:o.availabilitySnapshot||n.availabilitySnapshot,rentalHistory:o.rentalHistory||n.rentalHistory,releaseAnnouncements:[...new Map(items.map(a=>[a.kind+'|'+a.provider+'|'+a.sourceUrl,a])).values()],detailsSnapshot:n.detailsSnapshot||o.detailsSnapshot,meta:n.meta||o.meta};}
function releaseEvents(r,today){const a=arr(r.announcements),items=a.filter(x=>['digital','subscription','theatrical'].includes(x.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')&&safeURL(x.sourceUrl||x.link)).map(x=>({...x,sourceUrl:x.sourceUrl||x.link,certainty:'Reported'}));const us=(r.m.detailsSnapshot?.release_dates?.results||[]).find(x=>x.iso_3166_1==='US')?.release_dates||[];for(const x of us){if(![2,3,4].includes(x.type))continue;const kind=x.type===4?'digital':'theatrical',date=String(x.release_date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||items.some(a=>a.kind===kind&&a.date===date)||kind==='theatrical'&&items.some(a=>a.kind===kind&&a.date>=today))continue;items.push({kind,date,provider:kind==='digital'?'Digital rent / buy':'US theaters',releasePattern:x.type===2?'Limited':x.type===3?'Unspecified':undefined,certainty:'Catalog listed',sourceUrl:Number.isSafeInteger(r.m.id)?'https://www.themoviedb.org/movie/'+r.m.id+'/releases':null});}const result=new Map();for(const a of items){const key=[a.kind,a.date,a.kind==='theatrical'?'US':a.kind==='digital'?'digital':a.provider].join('|'),old=result.get(key);if(!old||a.releasePattern&&!old.releasePattern||a.kind==='digital'&&old.provider.includes('unverified')&&!a.provider.includes('unverified'))result.set(key,a);}return [...result.values()].sort((a,b)=>a.date.localeCompare(b.date));}
const FORECAST_SOURCE={digital:'https://www.darkhorizons.com/theatrical-windows-now-averaging-32-days/',streaming:'https://www.advanced-television.com/2025/05/07/research-studios-delaying-movie-streaming-releases/',price:'https://franchisere.substack.com/p/the-wednesday-charts-theatrical-windows-disney-universal-the-netflix-warner-bros-deal'};
function forecasts(r,state){const today=state.today,events=releaseEvents(r,today),result=[],opening=events.filter(a=>a.kind==='theatrical'&&!['Limited','Special Engagement'].includes(a.releasePattern)).find(a=>a.date>=dayShift(today,-150)),digital=events.filter(a=>a.kind==='digital').find(a=>a.date>=dayShift(today,-150)),sub=events.some(a=>a.kind==='subscription'&&a.date>=dayShift(today,-150)),available=r.fresh&&r.offers.some(o=>['free','subscription','rent','buy'].includes(o.kind)&&(o.kind!=='subscription'||o.included)),hasDigital=r.fresh&&r.offers.some(o=>['rent','buy','free','subscription'].includes(o.kind)),add=(kind,anchor,lo,hi,basis)=>{if(!anchor)return;const start=dayShift(anchor,lo),end=dayShift(anchor,hi);if(!start||!end)return;result.push({kind,start,end,overdue:end<today,confidence:'Low',basis,sourceUrl:FORECAST_SOURCE[kind]});};
 if(opening&&!digital&&!hasDigital&&!sub)add('digital',opening.date,25,60,'US theatrical opening + broad industry digital window; no announced date');
 if(opening&&!sub&&!(available&&r.offers.some(o=>o.kind==='subscription'&&o.included||o.kind==='free')))add('streaming',opening.date,60,120,'US theatrical opening + broad subscription-release window; provider and access not guaranteed');
 const latest=r.history?.at(-1),current=r.offer?.kind==='rent'&&Number.isFinite(r.offer.price)?r.offer.price:null,price=current??latest?.price;
 if(price>state.budget&&((current!==null&&r.fresh)||latest)&&!events.some(a=>a.kind==='subscription'&&a.date>today&&rewind.included(a.provider,state.services||[]))){
  const first=r.history?.find(p=>p.price>state.budget),anchor=digital?.date&&digital.date<=today?digital.date:first&&new Date(first.at).toISOString().slice(0,10);
  if(anchor&&anchor>=dayShift(today,-150))add('price',anchor,price>=14.99?14:21,price>=14.99?35:60,'Low-confidence recheck window from '+(digital?.date===anchor?'listed digital release':'first observed above-target rental')+'; not a guaranteed reduction to '+money(state.budget));
 }
 return result;}
function theaterLabel(a){return (a.releasePattern==='Wide'?'Wide US release':a.releasePattern==='Limited'?'Limited US release':a.releasePattern==='Special Engagement'?'Special engagement':'US opening')+' · Kalispell not confirmed';}
function localListings(snapshot,today,now){if(!snapshot||!Number.isFinite(snapshot.checkedAt)||now-snapshot.checkedAt<0||now-snapshot.checkedAt>30*3600000)return [];return arr(snapshot.rows).filter(r=>r.date>=today&&r.date<=dayShift(today,7)&&typeof r.title==='string'&&safeURL(r.sourceUrl)&&arr(r.times).length);}
function radarSections(rows,state){
 const now=state.now||Date.now(),today=state.today||new Date(now).toISOString().slice(0,10),sections={changes:[],home:[],theatrical:[],catalog:[],premium:[],monitoring:[],estimated:[],waiting:[]};
 for(const r of arr(rows)){if(r.tv)continue;const drop=r.m.priceDrop,validDrop=r.fresh&&drop&&Number.isFinite(drop.from)&&Number.isFinite(drop.to)&&drop.to<drop.from&&Number.isFinite(drop.at)&&drop.at<=now&&now-drop.at<14*86400000&&r.offers.some(o=>o.kind==='rent'&&o.provider===drop.provider&&o.format===drop.format&&o.price===drop.to);
  const ac=r.m.accessChange,validAccess=r.fresh&&ac&&Number.isFinite(ac.at)&&ac.at<=now&&now-ac.at<14*86400000&&r.offers.some(o=>o.provider===ac.provider&&(o.kind==='free'||o.kind==='subscription'&&o.included));
  if(r.change||validDrop||validAccess){const c=r.change||{};const desc=validDrop?'Rent fell from '+money(drop.from)+' to '+money(drop.to):validAccess?'Now available on '+ac.provider:c.text||(c.type==='included'?'Newly included / free':'Price dropped from '+money(c.from)+' to '+money(c.to));sections.changes.push({r,desc,at:c?.at||drop?.at||ac?.at||0});}
  const dates=releaseEvents(r,today),futureDates=dates.filter(a=>a.date>today);const dedup=new Set();
  for(const a of futureDates){const k=a.kind+'|'+a.date+'|'+a.provider;if(dedup.has(k))continue;dedup.add(k);sections[a.kind==='theatrical'?'theatrical':'home'].push({r,date:a.date,desc:a.kind==='theatrical'?theaterLabel(a):a.provider+' · '+a.certainty,sourceUrl:a.sourceUrl,releasePattern:a.releasePattern});}
  if(!futureDates.some(a=>a.kind!=='theatrical')&&r.releaseDate?.date>today)sections.home.push({r,date:r.releaseDate.date,desc:r.releaseDate.label||'Digital release'});
  if(!futureDates.some(a=>a.kind==='theatrical')&&r.opening?.date>today)sections[r.opening.label==='US theatrical release'?'theatrical':'catalog'].push({r,date:r.opening.date,desc:r.opening.label==='US theatrical release'?'US opening · Kalispell not confirmed':r.opening.label||'Catalog date'});
  if(r.m.interest||r.m.radarAuto||r.strongFit||r.recommended||r.origin==='saved'&&r.m.followRelease)for(const f of forecasts(r,state))if(!f.overdue)sections.estimated.push({r,forecast:f,desc:({digital:'Estimated digital',streaming:'Estimated streaming',price:'Rental recheck window'})[f.kind],date:f.start});
  if(r.fresh&&r.group==='wait'&&r.offer?.kind==='rent'&&Number.isFinite(r.offer.price)&&r.offer.price>state.budget)sections.premium.push({r,desc:money(r.offer.price)+' · '+money(r.offer.price-state.budget)+' over target'});
  else if((r.m.priceTracking||r.historical?.price>state.budget)&&r.historical&&['check','wait'].includes(r.group))sections.monitoring.push({r,desc:'Last observed '+money(r.historical.price)+' · awaiting a new quote'});
  else if(['check','wait'].includes(r.group)&&!(r.releaseDate?.date>today)&&!(r.opening?.date>today))sections.waiting.push({r,desc:r.label});
 }
 sections.changes.sort((a,b)=>b.at-a.at);for(const k of ['home','theatrical','catalog','estimated'])sections[k].sort((a,b)=>a.date.localeCompare(b.date));sections.premium.sort((a,b)=>(b.r.score||0)-(a.r.score||0)||a.r.offer.price-b.r.offer.price);sections.monitoring.sort((a,b)=>b.r.historical.at-a.r.historical.at);sections.waiting.sort((a,b)=>a.r.m.title.localeCompare(b.r.m.title));return sections;
}
function shelfShape(e){const f=String(e.format||''),details=[e.title,e.detail,e.libib?.notes].filter(Boolean).join(' '),format=/VHS/i.test(f)?'vhs':/4K|UHD/i.test(f)?'uhd':/Blu.?ray/i.test(f)?'bluray':/DVD/i.test(f)?'dvd':'other';const works=arr(e.works).length;const collector=/A24 Collector.s Edition|clothbound|cloth slipcase|leather.grained slipcase/i.test(details);const box=/\bbox ?set\b|\b[3-9]-disc box\b|quadrilogy|[3-9]-movie collection/i.test(details)||works>=3&&!/Book Edit|single disc|triple feature/i.test(details);const steel=/steelbook/i.test(details);const packaging=collector?'collector':steel?'steel':box&&/box|quadrilogy/i.test(details)?'box':works>=3?'multi':'case';return {format,packaging,group:collector||box||works>=3?'sets':format,works};}
function tasteShelfEvidence(taste,editions){const names=new Set(arr(editions).filter(e=>e.ownershipStatus==='confirmed').flatMap(e=>arr(e.works).length?e.works:[String(e.title||'').replace(/\s*\[(?:DVD|Blu-ray|VHS|4K UHD)\]$/i,'')]).map(norm));const counts=new Map();for(const t of arr(taste))counts.set(norm(t.title),(counts.get(norm(t.title))||0)+1);return arr(taste).map(t=>names.has(norm(t.title))&&counts.get(norm(t.title))===1?{...t,ownedEvidence:true}:t);}
function shelfMerge(local,remote){const a=arr(local?.editions),b=arr(remote?.editions);if(!b.length)return a.filter(e=>e.ownershipStatus!=='archive-only');const by=new Map(a.map(e=>[e.id,e]));return b.filter(e=>e.ownershipStatus==='confirmed').map(e=>{const l=by.get(e.id);if(!l)return e;const extras=new Map([...arr(e.extras),...arr(l.extras)].map(x=>[x.supplement_id,x]));return {...e,...l,title:e.title,ownershipStatus:e.ownershipStatus,works:[...new Set([...arr(e.works),...arr(l.works)])],extras:[...extras.values()],cover:l.cover?.image?l.cover:e.cover};});}
return {arr,norm,year,key,money,theaterLabel,localListings,rentalHistory,mergeDiscovery,isTV,isSeen,addSeenEvidence,safeURL,libraryAccess,reconcile,classify,rank,shelfMerge,curatedExtras,offerGroups,scoutPriceHistory,radarSections,shelfShape,tasteContent,diversePicks,tonightPicks,tasteShelfEvidence,forecasts,releaseEvents,mergeRadarFilm,dayShift};
});
