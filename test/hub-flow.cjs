const {JSDOM}=require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const feed=JSON.parse(fs.readFileSync(__dirname+'/../release-announcements.json'));
const films=[{id:1204680,title:'Coyote vs. Acme',release_date:'2026-08-28',poster_path:'/c.jpg',alert:{mode:'any',maxPrice:5.99}},{id:1290418,title:'The Cycle',release_date:'2026-09-24',poster_path:'/s.jpg',alert:{mode:'mine',maxPrice:5.99}},{id:3,title:'Included Movie',release_date:'2026-08-28',poster_path:'/i.jpg',alert:{mode:'mine',maxPrice:5.99}}];
const details=m=>({...m,runtime:m.id===7?4:100,overview:'A useful synopsis. More details after that.',credits:{crew:[{job:'Director',name:'Jane Director'}]},release_dates:{results:[{iso_3166_1:'US',release_dates:[{type:3,release_date:m.release_date+'T00:00:00Z'},...(m.id===1204680?[{type:4,release_date:'2026-09-29T00:00:00Z'}]:[])]}]}});
const wait=()=>new Promise(r=>setTimeout(r,100));
(async()=>{
 const dom=new JSDOM(fs.readFileSync(__dirname+'/../index.html','utf8'),{url:'https://bekind-rewind.netlify.app',runScripts:'outside-only'}),w=dom.window;let failed=false,price=19.99,posted,discoverQueries=[],deckRequests=0,included3=true,searchMatches=[films[1]],cinemaRevision=0;
 // Keep dated screening fixtures independent of the day CI runs.
 const NativeDate=w.Date;
 w.Date=class extends NativeDate {
  constructor(...args){super(...(args.length?args:['2026-10-05T18:00:00Z']));}
  static now(){return NativeDate.parse('2026-10-05T18:00:00Z');}
 };
 w.document.getElementById('letterboxd-export-additions').remove();w.document.getElementById('letterboxd-export-note').remove(); // A cached pre-export page must still boot with the new script.
 w.IntersectionObserver=class {constructor(callback){this.callback=callback;w.offerObserver=this;}observe(target){if(target?.id==='watchlist-more')w.watchlistScrollObserver=this;}unobserve(){}};
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new this.ownerDocument.defaultView.Event('close'))};
 w.localStorage.setItem('rewind-last-visit-v1',String(w.Date.now()-3600000));
 w.localStorage.setItem('rewind-ui-v1',JSON.stringify({pickerCost:'included',pickerMode:'oracle'}));
 w.localStorage.setItem('rewind-watchlist-v1',JSON.stringify(films));w.localStorage.setItem('rewind-coyote-seeded-v1','1');w.localStorage.setItem('rewind-watchmode-key','fixture');
 w.fetch=async(raw,opts={})=>{const u=new URL(raw,'https://bekind-rewind.netlify.app');let body;
  if(u.pathname.includes('rewind-cinema')||u.pathname==='/cinema-snapshot.json')body={events:{items:[{id:'event-a',title:'Coyote vs. Acme Special Screening',dates:['2026-10-06','2026-10-08'],ranges:[],start:'2026-10-06',end:'2026-10-08',dateLabel:'Oct 6 · Oct 8',url:'https://www.fathomentertainment.com/releases/test/'}],checkedAt:Date.now(),stale:false},local:{items:[{id:'local-coyote-'+cinemaRevision,title:'Coyote vs. Acme',dates:['2026-10-06','2026-10-07','2026-10-09'],start:'2026-10-06',end:'2026-10-09',screenings:[{date:'2026-10-06',time:'7:00pm',format:'Standard',url:'https://tickets.fandango.com/test'}],url:'https://www.cinemark.com/theatres/test'}],checkedAt:Date.now(),stale:false}};
  else if(u.pathname.includes('rewind-horizon')||u.pathname==='/horizon-snapshot.json')body={checkedAt:w.Date.now(),stale:false,items:[{id:1599181,title:'Chronovisor',source:'Grasshopper Film',sourceURL:'https://grasshopperfilm.com/film/chronovisor/',sourceStatus:'limited',checkedAt:w.Date.now(),screenings:[{date:'2026-10-24',time:'5:30pm',location:'Missoula, MT',label:'Montana Film Festival',sourceURL:'https://www.montanafilmfestival.org/films/feature/chronovisor/',checkedAt:w.Date.now()}]}]};
  else if(u.pathname==='/roulette-deck.json'){deckRequests++;body=[{...films[2],tags:['folk'],tones:{cozy:80},runtime:100}];}
  else if(u.pathname==='/release-announcements.json')body=feed;
  else if(u.pathname.includes('rewind-watchlist')){if(opts.method==='POST'){posted=JSON.parse(opts.body);body={count:posted.movies.length};}else body={enabled:true,movies:films,pricesConfigured:false};}
  else if(u.pathname.includes('rewind-prices'))body={id:Number(u.searchParams.get('id')),offers:[],checkedAt:w.Date.now(),source:'JustWatch US prices'};
  else if(u.pathname.includes('rewind-status'))body={enabled:true,tracked:3,pricesConfigured:false};
  else if(u.hostname==='api.watchmode.com') {assert.equal(opts.headers['X-API-Key'],'fixture');if(u.pathname.includes('/releases'))body={releases:[]};else body=u.pathname.includes('1204680')?[{name:'Apple TV Store',type:'rent',region:'US',price,format:'HD',web_url:'https://tv.apple.com/test'}]:[];}
  else if(u.pathname.endsWith('/watch/providers')){if(failed)throw Error('offline');body={results:{US:u.pathname.includes('/1204680/')?{rent:[{provider_id:2,provider_name:'Apple TV Store'}]}:u.pathname.includes('/movie/3/')&&included3?{flatrate:[{provider_id:386,provider_name:'Peacock Premium'}]}:{}}};}
  else if(u.pathname.includes('/discover/')){discoverQueries.push(u.searchParams);body={results:[{id:5,title:'Small Feature',release_date:'2026-08-28',poster_path:'/f.jpg',vote_count:2},{id:7,title:'Short',release_date:'2026-08-28',poster_path:'/z.jpg',vote_count:300}],total_pages:1};}
  else if(u.pathname.includes('/search/'))body={results:searchMatches};
  else {const id=Number(u.pathname.split('/').at(-1));body=details(films.find(m=>m.id===id)||{id,title:'Feature',release_date:'2026-08-28',poster_path:'/f.jpg'});}
  return {ok:true,json:async()=>body};
 };
 w.eval(['startup.js','rewind-model.js','release-model.js','availability-ui.js','counter-model.js','discovery-model.js','taste-model.js','hub-model.js','artwork-model.js','occasion-model.js','oracle.js','storage-model.js','sync-model.js','static-model.js','watchlist-model.js','movie-news-model.js','app.js','hub.js','static-experience.js','movie-news.js','watchlist-browser.js','letterboxd-diary.js'].map(file=>fs.readFileSync(__dirname+'/../'+file,'utf8')).join('\n')+'\nwindow.testState={movies:()=>watchlist,replaceMovies:m=>watchlist=m,hub:()=>hubState,hubInterface:Hub,saveFailure:()=>{cloudSavePhase="synced";failedStorageKeys.add("test-failure");renderSaveState()},clearSaveFailure:()=>{failedStorageKeys.delete("test-failure");cloudSavePhase="idle";renderSaveState()},syncBase,seen:()=>seenSet,changed:()=>Hub.stateChanged()};');
 await wait();
 // JSDOM reports document.hidden=true by default. Simulate an open Safari tab
 // to exercise the automatic worker as it runs in the real visible site.
 Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
 // Saved films paint immediately; remote provider checks run in their own queue.
 await w.eval('checkAutomaticAvailabilityBatch()');await wait();
 assert.ok(w.document.getElementById('export-native-backup'),'A visible Settings export exists for native app migration');
 assert.equal(typeof w.document.getElementById('export-native-backup').onclick,'function','Native export uses the same existing full-library JSON backup');
 assert.equal(w.document.getElementById('tab-watchlist').dataset.scope,'release','Release Watch is the initial film view');
 assert.equal(w.document.getElementById('release-watch-empty').hidden,true,'All saved films appear in Release Watch without a second follow');
 assert.equal(w.document.getElementById('rw-recovery').hidden,false,'Old watchlist candidates can be followed individually');
 assert.ok(w.document.getElementById('rw-recovery').closest('#film-drawer'),'Recovery is inside Collection, not above movie shelves');
 assert.ok(w.document.querySelectorAll('#rw-recovery-list button').length>0,'Uncertain old films are offered for manual review, not silently flagged');
 w.document.querySelector('[data-watchlist-scope="all"]').click();await w.eval("renderWatchlist()");
 const waitingFixture=w.testState.movies()[0],waitingStatus={offers:[],stale:true,checkedAt:w.Date.now()-2*86400000};
 const releaseFixture={...waitingFixture,releaseFile:{title:waitingFixture.title,screenings:[],source:'Catalog',sourceURL:'https://example.com/film'}};
 for(const film of [waitingFixture,releaseFixture]){
  const card=w.renderCard(film,{context:'watchlist',status:waitingStatus,collectionCost:{...w.ReleaseModel.cost([],7.99,false),stale:true}});
  assert.equal(card.querySelector('.cost-badge').textContent,'WAITING','Release metadata must not hide the availability label');
  assert.ok(card.querySelector('.cost-warning'),'Both card types show the previous-check date');
 }
 const pinButton=w.document.querySelector('.poster-pin[aria-label="Pin Coyote vs. Acme"]');assert.ok(pinButton,'Saved films expose a poster pin');
 pinButton.click();await wait();
 assert.equal(w.testState.movies().find(m=>m.id===1204680).pinned,true);assert.equal(w.StorageModel.read(w.localStorage,'rewind-watchlist-v1').find(m=>m.id===1204680).pinned,true,'Pin persists locally');
 assert.equal(w.document.querySelector('.poster-pin[aria-label="Unpin Coyote vs. Acme"]').getAttribute('aria-pressed'),'true');
 assert.ok(!w.document.querySelector('#film-detail-dialog[open]'),'Pin does not open film details');
 w.document.querySelector('.poster-pin[aria-label="Unpin Coyote vs. Acme"]').click();await wait();
 assert.equal(w.testState.movies().find(m=>m.id===1204680).pinned,false);assert.equal(w.StorageModel.read(w.localStorage,'rewind-watchlist-v1').find(m=>m.id===1204680).pinned,false,'Unpin persists locally');
 assert.equal(w.document.querySelector('.poster-pin[aria-label="Pin Coyote vs. Acme"]').getAttribute('aria-pressed'),'false');

 const forecastMovie={id:88991,title:'Past estimate fixture',detailsSnapshot:{release_dates:{results:[{iso_3166_1:'US',release_dates:[{type:4,release_date:'2026-09-01T00:00:00Z'}]}]}}};
 const forecastStatus={offers:[{kind:'rent',provider:'Apple TV',format:'4K',price:19.99}],checkedAt:w.Date.now()-86400000,stale:true};
 const forecastCard=w.renderCard(forecastMovie,{context:'watchlist',status:forecastStatus,collectionCost:{...w.ReleaseModel.cost(forecastStatus.offers,7.99,false),stale:true}});
 assert.equal(forecastCard.querySelector('.forecast-note-date').textContent,'Sep 22');
 assert.equal(forecastCard.querySelector('.forecast-note-away').textContent,'13 days past estimate');
 assert.match(forecastCard.querySelector('.rental-forecast-note').title,/Price needs a fresh check/);
 assert.doesNotMatch(forecastCard.querySelector('.rental-forecast-note').textContent,/ to /,'Card uses one date rather than a wrapping range');
 const forecastDetails=w.renderRentalForecast(forecastMovie,forecastStatus,{});
 assert.match(forecastDetails.textContent,/Sep 22 · 13 days past estimate/);
 assert.doesNotMatch(forecastDetails.textContent,/still above|has not fallen/,'An old quote cannot prove the current price has not fallen');
 assert.equal(w.document.querySelectorAll('.tabs [data-tab]').length,5);
 assert.equal(w.document.getElementById('card-options').open,false);
 assert.equal(w.document.querySelector('[data-calendar-source=kalispell]').getAttribute('aria-pressed'),'true');assert.equal(w.document.getElementById('calendar-saved-only').checked,false);assert.equal(w.document.getElementById('calendar-scope'),null,'Duplicate scope dropdown is removed');
 assert.match(w.document.getElementById('tonight-grid').textContent,/Included Movie/);assert.doesNotMatch(w.document.getElementById('tonight-grid').textContent,/Coyote/,'Over-budget rental is absent from Tonight');
 assert.equal(w.document.getElementById('picker-cost').value,'included');
 w.document.getElementById('choose-tonight').click();
 assert.equal(w.document.getElementById('tab-discover').classList.contains('active'),true);
 assert.equal(w.document.querySelector('[data-find-mode=oracle]').getAttribute('aria-pressed'),'true');
 w.document.querySelector('[data-tab=watchlist]').click();
 await w.eval('renderWatchlist()');
 const manual=[...w.document.querySelectorAll('#tab-import>.settings-group')].find(g=>g.querySelector('summary').textContent==='Maintenance & backups');assert.ok(manual);assert.equal(manual.open,false);assert.ok([...manual.querySelectorAll('.settings-group>summary')].some(s=>s.textContent==='Taste & physical shelf'));assert.ok(w.document.getElementById('gh-connect-btn').closest('details.settings-group'));assert.ok(w.document.getElementById('gh-sync-now-btn').closest('details.settings-group').open);w.document.getElementById('discover-import-watchlist').click();assert.equal(manual.open,true);assert.equal(w.document.getElementById('import-watchlist').closest('details').open,true);w.document.querySelector('[data-tab=watchlist]').click();

 assert.match(w.document.getElementById('watch-now-grid').textContent,/Included Movie/);assert.match(w.document.getElementById('paid-grid').textContent,/Coyote/);assert.match(w.document.getElementById('waiting-grid').textContent,/The Cycle/);
 const decorated=w.document.querySelector('#paid-grid .rental-card[data-movie-id="1204680"]');
 w.testState.hubInterface.stateChanged();
 const firstCinemaNote=decorated?.querySelector('.local-card-note');
 assert.ok(firstCinemaNote,'Known local screening is annotated on its movie card');
 w.testState.hubInterface.stateChanged();
 assert.equal(decorated.querySelector('.local-card-note'),firstCinemaNote,'Unchanged venue checks reuse notes instead of recreating them on every repaint');
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-watchlist-v1')).find(m=>m.id===3).includedSince,undefined,'First observation is not a new arrival');
 included3=false;await w.eval('renderWatchlist(true)');included3=true;await w.eval('renderWatchlist(true)');
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-watchlist-v1')).find(m=>m.id===3).includedSince,w.Date.now(),'Only a confirmed transition earns arrival priority');
 assert.match(w.document.getElementById('waiting-grid').textContent,/Shudder on Oct 23/);
 w.document.querySelector('#waiting-grid .film-details-trigger').click();await wait();assert.match(w.document.getElementById('film-detail-dialog').textContent,/Shudder official US lineup/);w.document.querySelector('.film-detail-close').click();
 assert.match(w.document.getElementById('paid-grid').textContent,/\$19\.99/);w.document.querySelector('#paid-grid .film-details-trigger').click();await wait();assert.match(w.document.getElementById('film-detail-dialog').textContent,/Oct 20 · in 15 days/);assert.match(w.document.getElementById('film-detail-dialog').textContent,/32 days after theatrical/);
 assert.ok(discoverQueries.every(p=>!p.has('vote_count.gte')));assert.match(w.document.getElementById('discover-grid').textContent,/Small Feature/);assert.ok(discoverQueries.length<=3,'Initial Discover does not scan six catalog pages');
 const select=w.document.querySelector('[aria-label="Alert preference for Coyote vs. Acme"]');select.value='rental';select.dispatchEvent(new w.Event('change'));const amount=w.document.querySelector('[aria-label="Maximum rental price for Coyote vs. Acme"]');amount.value='6.99';amount.dispatchEvent(new w.Event('change'));
 const saved=JSON.parse(w.localStorage.getItem('rewind-watchlist-v1'));assert.deepEqual(saved[0].alert,{mode:'rental',maxPrice:6.99});assert.equal(saved[0].priceHistory.length,1);assert.ok(!saved[0].detailsSnapshot.credits);w.document.querySelector('.film-detail-close').click();
 w.localStorage.setItem('rewind-gh-token','fake');await w.eval('testState.movies()[0].followRelease=true;syncEmailCard(true)');assert.deepEqual(posted.movies[0].alert,{mode:'rental',maxPrice:6.99});assert.equal(JSON.stringify(posted).includes('fixture'),false);
 price=5.99;await w.eval('renderWatchlist(true)');assert.match(w.document.getElementById('change-receipts').textContent,/rental fell from \$19.99 to \$5.99/);assert.match(w.document.getElementById('change-receipts').textContent,/Previous check:/);w.document.querySelector('#paid-grid .film-details-trigger').click();await wait();assert.match(w.document.getElementById('film-detail-dialog').textContent,/19\.99 → \$5\.99/);w.document.querySelector('.film-detail-close').click();
 failed=true;await w.eval('renderWatchlist(true)');assert.match(w.document.getElementById('waiting-grid').textContent,/PREVIOUS CHECK/);assert.match(w.document.getElementById('waiting-grid').textContent,/Coyote/);
 failed=false;await w.eval('renderWatchlist(true)');
 w.document.querySelector('[data-cost-filter=cheap]').click();await wait();assert.match(w.document.getElementById('paid-grid').textContent,/Coyote/);assert.equal(w.document.getElementById('watch-now-section').hidden,true);w.document.querySelector('[data-cost-filter=all]').click();await wait();
 const card=w.document.querySelector('#watch-now-grid .rental-card[data-movie-id="3"]');card.querySelector('.film-details-trigger').click();await wait();[...w.document.querySelectorAll('#film-detail-dialog button')].find(b=>b.textContent==='MARK WATCHED').click();w.document.querySelector('.film-detail-close').click();await wait();assert.equal(JSON.parse(w.localStorage.getItem('rewind-watchlist-v1')).length,2);w.document.querySelector('#toast button').click();await wait();assert.equal(JSON.parse(w.localStorage.getItem('rewind-watchlist-v1')).length,3);
 w.document.getElementById('search-input').value='Cycle';w.document.getElementById('search-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait();assert.equal(w.document.getElementById('search-grid').hidden,false);assert.match(w.document.getElementById('search-grid').textContent,/On watchlist/);const trackedBeforeSearch=w.testState.movies().length;w.document.querySelector('#search-grid .track-action').click();await wait();assert.equal(w.testState.movies().find(m=>m.id===1290418).followRelease,undefined,'Searching a saved film does not change email preferences');assert.equal(w.testState.movies().length,trackedBeforeSearch,'Following an existing film does not duplicate it');
 const cycleDetails=w.document.querySelector('#waiting-grid [data-movie-id="1290418"] .film-details-trigger');
 assert.ok(cycleDetails,'Followed film remains accessible from All Watchlist');
 cycleDetails.click();await wait();
 const emailToggle=w.document.querySelector('#film-detail-dialog [data-follow-movie]');assert.match(emailToggle.textContent,/email alerts/);emailToggle.click();await wait();
 const unfollow=w.document.querySelector('#film-detail-dialog [data-follow-movie][aria-pressed=true]');
 assert.ok(unfollow,'Email alerts can be changed independently of saving');
 unfollow.click();await wait();
 assert.equal(w.testState.movies().find(m=>m.id===1290418).followRelease,false);
 assert.equal(w.testState.movies().length,trackedBeforeSearch,'Unfollow keeps the permanent watchlist entry');
 w.document.querySelector('#toast button').click();await wait();
 assert.equal(w.testState.movies().find(m=>m.id===1290418).followRelease,true,'Undo restores special monitoring');w.document.getElementById('search-clear-btn').click();assert.equal(w.document.getElementById('discover-grid').hidden,false);
 assert.equal(w.document.querySelectorAll('#calendar-bars .run-bar.local').length,2,'Exact-date gaps must split bars');assert.equal(w.document.querySelector('#calendar-bars .run-bar.local').style.gridColumn,'2 / 4');
 w.document.getElementById('calendar-list').click();assert.equal(JSON.parse(w.localStorage.getItem('rewind-ui-v1')).calendarView,'list');assert.equal(w.document.getElementById('calendar-listings').hidden,false);w.document.querySelector('#calendar-listings button').click();assert.match(w.document.getElementById('event-detail').textContent,/KALISPELL|FATHOM/);
 w.document.querySelector('[data-find-mode=roulette]').click();assert.equal(w.document.getElementById('hub-picker').hidden,false);assert.equal(w.document.getElementById('discover-grid').hidden,true);w.document.getElementById('picker-cost').value='included';w.document.getElementById('pick-film').click();await wait();await wait();assert.match(w.document.getElementById('picker-results').textContent,/Included Movie/);assert.match(w.document.getElementById('picker-results').textContent,/Confirmed newly included/);assert.equal(w.document.querySelectorAll('#picker-results .rental-card').length,1);
 w.document.querySelector('[data-find-mode=oracle]').click();w.document.getElementById('picker-cost').value='any';w.document.getElementById('pick-film').click();await wait();await wait();assert.doesNotMatch(w.document.getElementById('picker-results').textContent,/Included Movie/);assert.equal(deckRequests,0,'The old horror deck must never be fetched');assert.match(w.document.querySelector('.oracle-pool-label').textContent,/FROM YOUR WATCHLIST/,'Oracle includes intended films and identifies the pool');assert.ok(w.document.querySelector('.oracle-comparison'),'Oracle pick includes its comparison drawer');assert.match(w.document.querySelector('.oracle-comparison').textContent,/Why this won|checked batch/);assert.equal(w.document.getElementById('roulette-controls'),null);assert.equal(w.document.querySelectorAll('#picker-results .rental-card').length,1);w.document.querySelector('#picker-results .film-details-trigger').click();await wait();assert.ok(w.document.querySelector('#film-detail-dialog .visual-release .release-milestones'));w.document.querySelector('.film-detail-close').click();assert.ok(w.document.querySelector('.source-disclosure:not([open])'));assert.equal(w.document.querySelectorAll('.screening-date.active').length,3,'Visual screening strip preserves exact dates and gaps');
 assert.equal(w.document.getElementById('pick-again').textContent,'PICK ANOTHER');assert.equal(w.document.getElementById('banish-pick').textContent,'NOT FOR ME');assert.equal(w.document.querySelector('#picker-results .oracle-moment'),null,'Atmospheric tiles no longer interrupt the written case');
 const rejectedId=Number(w.document.querySelector('#picker-results .rental-card').dataset.movieId),originalCollection=w.testState.movies().map(m=>m.id);w.document.getElementById('banish-pick').click();await wait();await wait();assert.ok(w.testState.hub().feedback.some(r=>r.id===rejectedId&&r.kind==='notforme'));assert.deepEqual(w.testState.movies().map(m=>m.id),originalCollection,'Not for me retains the collection');assert.equal(w.document.querySelector('#picker-results [data-movie-id="'+rejectedId+'"]'),null);w.document.querySelector('#toast button').click();await wait();assert.ok(!w.testState.hub().feedback.some(r=>r.id===rejectedId&&r.kind==='notforme'),'Undo restores recommendation eligibility');
 // Produce a new pick for the existing correction tests.
 w.document.getElementById('pick-again').click();await wait();await wait();
 const correctionTitle=w.document.querySelector('#picker-results .card-title').textContent;
 w.document.getElementById('feedback-familiar').click();await wait();await wait();
 const familiar=JSON.parse(w.localStorage.getItem('rewind-hub-v1')).setAsides.find(r=>r.title===correctionTitle);assert.ok(familiar);assert.equal(familiar.scope,'oracle');assert.equal(familiar.mode,'forever');assert.ok(JSON.parse(w.localStorage.getItem('rewind-hub-v1')).feedback.some(r=>r.kind==='familiar'&&r.title===correctionTitle));
 const restoreCorrection=[...w.document.querySelectorAll('#set-aside-records .aside-record')].find(r=>r.textContent.includes(correctionTitle));restoreCorrection.querySelector('button').click();assert.ok(!JSON.parse(w.localStorage.getItem('rewind-hub-v1')).setAsides.some(r=>r.title===correctionTitle));
 const profile=w.document.getElementById('import-taste');Object.defineProperty(profile,'files',{value:[{text:async()=>"Name,Year,Rating,Watched,Watched Date,Recorded Date,Diary Count,Liked\nThe Cycle,2026,4.5,yes,2026-10-04,2026-10-05,2,yes\n"}],configurable:true});w.document.getElementById('taste-import-kind').value='profile';profile.dispatchEvent(new w.Event('change'));await wait();await wait();const taste=JSON.parse(w.localStorage.getItem('rewind-hub-v1')).taste;assert.equal(taste[0].rating,4.5);assert.equal(taste[0].meta.credits.crew[0].name,'Jane Director');assert.equal(taste[0].watchedAt,'2026-10-04');assert.ok(JSON.parse(w.localStorage.getItem('rewind-seen-v1')).includes('thecycle|2026'));assert.equal(w.eval("formatFilmDate('Mon, 05 Oct 2026 14:00:00 GMT')"),'Oct 5, 2026');
 Object.defineProperty(profile,'files',{value:[{text:async()=>"Title,Release Year,Media Type\nThe Cycle,2026,VHS\n"}],configurable:true});w.document.getElementById('taste-import-kind').value='owned';profile.dispatchEvent(new w.Event('change'));await wait();await wait();const ownedStatus=await w.eval("deriveStatus("+JSON.stringify(films[1])+")");assert.equal(ownedStatus.offers[0].kind,'physical');assert.equal(ownedStatus.offers[0].format,'VHS');assert.equal(w.ReleaseModel.cost(ownedStatus.offers).badge,'ON YOUR SHELF');assert.equal(w.ReleaseModel.group(ownedStatus),'now');
 const passFilms=[{id:55,title:'Unwanted A',release_date:'2026-08-28'},{id:56,title:'Unwanted B',release_date:'2026-08-28'},films[2]];
 searchMatches=passFilms;w.document.querySelector('[data-find-mode=shelf]').click();
 w.document.getElementById('search-input').value='Unwanted';w.document.getElementById('search-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait();
 w.document.getElementById('browse-dismiss').click();
 assert.deepEqual(JSON.parse(w.localStorage.getItem('rewind-skipped-v1')).sort((a,b)=>a-b),[55,56]);
 assert.equal(w.document.querySelectorAll('#search-grid .rental-card').length,1,'Added film survives clearing the visible search shelf');
 assert.equal(w.document.querySelector('#search-grid .rental-card').dataset.movieId,'3');
 const reopened=new JSDOM(fs.readFileSync(__dirname+'/../index.html','utf8'),{url:'https://bekind-rewind.netlify.app',runScripts:'outside-only'}),rw=reopened.window;
 rw.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};rw.HTMLDialogElement.prototype.showModal=function(){this.open=true};rw.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new this.ownerDocument.defaultView.Event('close'))};rw.fetch=w.fetch;
 for(const key of ['rewind-watchlist-v1','rewind-skipped-v1','rewind-seen-v1','rewind-coyote-seeded-v1']){const value=w.localStorage.getItem(key);if(value!=null)rw.localStorage.setItem(key,value);}
 rw.eval(['startup.js','rewind-model.js','release-model.js','availability-ui.js','counter-model.js','discovery-model.js','taste-model.js','hub-model.js','artwork-model.js','occasion-model.js','oracle.js','storage-model.js','sync-model.js','static-model.js','watchlist-model.js','movie-news-model.js','app.js','hub.js','static-experience.js','movie-news.js','watchlist-browser.js','letterboxd-diary.js'].map(file=>fs.readFileSync(__dirname+'/../'+file,'utf8')).join('\n')+'\nwindow.slowState={replaceMovies:m=>watchlist=m};');await wait();
 rw.document.getElementById('search-input').value='Unwanted';rw.document.getElementById('search-form').dispatchEvent(new rw.Event('submit',{cancelable:true}));await wait();
 assert.equal(rw.document.querySelectorAll('#search-grid .rental-card').length,1,'Passed films stay hidden after opening a new browser session');assert.equal(rw.document.querySelector('#search-grid .rental-card').dataset.movieId,'3');reopened.window.close();
 w.eval('skipMovie(99)');w.document.querySelector('#toast button').click();
 assert.deepEqual(JSON.parse(w.localStorage.getItem('rewind-skipped-v1')),[99],'Undo preserves a later unrelated dismissal');
 assert.equal(w.document.querySelectorAll('#search-grid .rental-card').length,3);
 w.document.getElementById('search-grid').hidden=true;w.document.getElementById('discover-grid').hidden=false;
 const skipCard=w.eval('renderCard('+JSON.stringify(passFilms[0])+')');
 w.document.body.appendChild(skipCard);
 const options=skipCard.querySelector('.film-details-trigger'),cardChildren=skipCard.children.length;options.click();await wait();await wait();assert.equal(skipCard.children.length,cardChildren,'Opening a modal never expands or moves card content');assert.ok(w.document.getElementById('film-detail-dialog').open);assert.ok(w.document.body.classList.contains('film-dialog-open'));
 assert.ok([...skipCard.querySelectorAll('.card-actions button')].some(b=>b.textContent==='HIDE'),'Hide remains directly on the film after details load');
 w.document.querySelector('.film-detail-close').click();assert.equal(w.document.getElementById('film-detail-dialog').open,false);assert.equal(w.document.body.classList.contains('film-dialog-open'),!!w.document.querySelector('dialog[open]'),'Background remains locked while another modal is open');skipCard.querySelector('.card-poster').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert.equal(w.document.getElementById('film-detail-dialog').open,true,'Posters open details with the keyboard');w.document.querySelector('.film-detail-close').click();options.click();await wait();w.document.querySelector('.film-detail-close').click();
 assert.equal([...skipCard.querySelectorAll('.card-actions button')].filter(b=>b.textContent==='HIDE').length,1,'Reopening keeps exactly one skip action');
 w.document.getElementById('picker-cost').value='physical';w.document.getElementById('picker-cost').dispatchEvent(new w.Event('change'));
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-ui-v1')).pickerCost,'physical');
 assert.match(w.document.getElementById('return-stamp').textContent,/RETURNED OCT 5, 2026/);
 assert.ok(w.document.getElementById('watched-dialog').open);assert.match(w.document.getElementById('watched-letterboxd').href,/letterboxd.com\/tmdb\/3/);
 // Native search clear and an empty query result must restore a usable shelf.
 w.document.querySelector('[data-find-mode=shelf]').click();searchMatches=[];
 w.document.getElementById('search-input').value='NoSuchFilm';w.document.getElementById('search-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait();
 assert.match(w.document.getElementById('search-grid').textContent,/No films found/);
 w.document.getElementById('search-input').value='';w.document.getElementById('search-input').dispatchEvent(new w.Event('search'));
 assert.equal(w.document.getElementById('search-grid').hidden,true);assert.equal(w.document.getElementById('search-clear-btn').hidden,true);
 assert.equal(w.document.getElementById('discover-grid').hidden,false);
 // Removing a film can be reversed without touching its alert, pin or history.
 const beforeRemove=JSON.parse(w.localStorage.getItem('rewind-watchlist-v1'));w.eval('removeFromWatchlist(1204680)');await wait();
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-watchlist-v1')).some(m=>m.id===1204680),false);
 w.document.querySelector('#toast button').click();await wait();
 const restored=JSON.parse(w.localStorage.getItem('rewind-watchlist-v1')).find(m=>m.id===1204680);
 assert.deepEqual(restored.alert,beforeRemove.find(m=>m.id===1204680).alert);
 // A slow lookup keeps saved cards visible and exposes progress outside the closed controls.
 const steadyFetch=w.fetch;let releaseRefresh;const refreshGate=new Promise(resolve=>releaseRefresh=resolve);
 w.fetch=async(raw,opts)=>{if(String(raw).includes('/watch/providers'))await refreshGate;return steadyFetch(raw,opts);};
 const refreshing=w.eval('renderWatchlist(true)');await wait();
 assert.ok(w.document.querySelectorAll('#tab-watchlist .rental-card').length>0,'Saved cards remain during refresh');
 assert.match(w.document.getElementById('watchlist-load-status').textContent,/Checking saved films · 0 of 3/);
 releaseRefresh();await refreshing;w.fetch=steadyFetch;assert.equal(w.document.getElementById('watchlist-load-status').textContent,'');
 // An optional key is no longer required for verified public store quotes.
 w.localStorage.removeItem('rewind-watchmode-key');const publicFilm={id:1091,title:'The Thing'};
 const underlying=w.fetch;w.fetch=async(raw,opts)=>String(raw).includes('rewind-prices?id=1091')?{ok:true,json:async()=>({id:1091,checkedAt:w.Date.now(),source:'JustWatch US prices',offers:[{provider:'Apple TV Store',kind:'rent',price:3.99,format:'HD',link:'https://tv.apple.com/us/movie/the-thing',region:'US',source:'JustWatch US prices'}]})}:underlying(raw,opts);
 const publicStatus=await w.eval('deriveStatus('+JSON.stringify(publicFilm)+')');assert.ok(publicStatus.offers.some(o=>o.price===3.99&&o.format==='HD'));
 assert.ok(publicStatus.priceSources.includes('JustWatch US prices'));
 assert.equal(w.document.querySelectorAll('.tab-btn[aria-current=page]').length,1);

 // Visible Browse cards obtain a price and a direct link without opening Details.
 const pricedCard=w.eval('renderCard('+JSON.stringify(publicFilm)+',{context:"search"})');w.document.body.appendChild(pricedCard);
 assert.match(pricedCard.querySelector('.cost-block').textContent,/VIEWING OPTIONS|CATALOG DATE/);w.offerObserver.callback([{target:pricedCard,isIntersecting:true}]);await wait();await wait();
 assert.match(pricedCard.querySelector('.cost-block').textContent,/\$3\.99/);assert.equal(pricedCard.querySelector('.film-details-trigger').getAttribute('aria-haspopup'),'dialog');assert.equal(pricedCard.querySelector('.watch-link'),null,'Compact cards use one details entry for viewing links');pricedCard.querySelector('.film-details-trigger').click();await wait();assert.ok([...w.document.querySelectorAll('#film-detail-dialog .offer-row a')].some(a=>a.href.includes('tv.apple.com')),'Direct store link remains in the popup');w.document.querySelector('.film-detail-close').click();
 w.document.querySelectorAll('dialog[open]').forEach(d=>d.close());await wait();
 // Tonight never substitutes stale or unquoted rentals, while owned discs survive an outage.
 w.eval("testState.movies().find(m=>m.id===1204680).availabilitySnapshot.stale=true;testState.changed()");
 assert.doesNotMatch(w.document.getElementById('tonight-grid').textContent,/Coyote/);
 assert.match(w.document.getElementById('tonight-grid').textContent,/The Cycle/);
 w.eval("testState.movies().find(m=>m.id===1204680).availabilitySnapshot.stale=false;testState.changed()");
 assert.ok(w.document.querySelectorAll('#tonight-grid .tonight-card').length<=3);
 assert.match(w.document.querySelector('#paid-grid .card-meta').textContent,/100 min/);
 // The owned shelf keeps rewatches and exposes a reversible removal, even after opening details.
 w.document.querySelector('[data-find-mode=physical]').click();assert.equal(w.document.getElementById('hub-picker').hidden,true);
 assert.match(w.document.getElementById('physical-grid').textContent,/VHS|A REWATCH/);
 w.document.querySelector('#physical-grid .film-details-trigger').click();await wait();const shelfDetails=w.document.getElementById('film-detail-dialog');
 assert.equal(shelfDetails.querySelector('.availability h4').textContent,'Where to watch');
 assert.ok(shelfDetails.querySelector('.availability>.visual-release'),'Release timeline is visible without opening sources');
 const shelfRemove=[...shelfDetails.querySelectorAll('button')].find(b=>/^remove from physical shelf$/i.test(b.textContent));assert.ok(shelfRemove);shelfRemove.click();w.document.querySelector('.film-detail-close').click();await wait();
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-hub-v1')).taste.find(m=>m.id===1290418).owned,false);
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-hub-v1')).taste.find(m=>m.id===1290418).rating,4.5,'Shelf removal preserves the rating');
 assert.doesNotMatch(w.document.getElementById('watch-now-grid').textContent,/The Cycle/,'Removed ownership does not remain in cached offers');
 w.document.querySelector('#toast button').click();await wait();assert.match(w.document.getElementById('physical-grid').textContent,/The Cycle/);
 // Digital dates and local theater hides remain independent, in separate views.
 w.document.querySelector('[data-calendar-source=digital]').click();
 w.eval("testState.movies().find(m=>m.id===1204680).availabilitySnapshot.announcements=[{date:'2026-10-08',provider:'Apple TV',kind:'digital'}];testState.hub().suggestionsVersion=3;testState.hub().suggestions=[{id:98,title:'Suggested Film',release_date:'2026-10-01',suggestionReason:'Same writer',availabilitySnapshot:{announcements:[{date:'2026-10-09',provider:'Shudder'}]}}];testState.changed()");
 const digitalCard=[...w.document.querySelectorAll('#calendar-mobile .calendar-mobile-card')].find(c=>c.querySelector('.calendar-source-note')?.textContent.includes('On Apple TV'));
 assert.ok(digitalCard,'Digital release should display its platform');
 assert.match(digitalCard.querySelector('.calendar-source-note').textContent,/Price not listed/);
 assert.equal(digitalCard.querySelectorAll('.mobile-week-day').length,7,'Each film retains a complete week');
 const digitalDay=[...digitalCard.querySelectorAll('button.mobile-week-day')].find(b=>b.textContent.includes('8'));
 assert.ok(digitalDay,'Release dates must be tappable');
 digitalDay.click();
 assert.match(digitalCard.querySelector('.calendar-inline-details').textContent,/Platform: Apple TV/);
 assert.match(digitalCard.querySelector('.calendar-inline-details').textContent,/Price: Not listed/);
 assert.doesNotMatch(digitalCard.querySelector('.calendar-inline-details').textContent,/Showtimes & event options/);
 assert.equal(digitalCard.querySelector('.calendar-inline-details .screening-strip'),null,'No repeated date strip on mobile');
 digitalCard.querySelector('.calendar-film-head').click();
 assert.equal(digitalCard.querySelector('.calendar-inline-details').hidden,true,'Tapping the header again closes details');
 w.eval("testState.movies().find(m=>m.id===3).availabilitySnapshot.announcements=[{date:'2026-10-08',kind:'theatrical'}];testState.changed()");
 w.document.querySelector('[data-calendar-source=digital]').click();
 assert.match(w.document.getElementById('calendar-listings').textContent,/Arrives on Apple TV/,'Streaming filter retains digital provider dates');
 assert.doesNotMatch(w.document.getElementById('calendar-listings').textContent,/US theatrical release/,'Streaming filter excludes theatrical-only dates');
 w.document.querySelector('[data-calendar-source=local]').click();
 assert.doesNotMatch(w.document.getElementById('calendar-listings').textContent,/Suggested Film/);
 assert.equal(w.document.getElementById('calendar-recommendations'),null,'Recommendations are not a competing calendar filter');
 const openCoyote=()=>[...w.document.querySelectorAll('#calendar-bars .board-label')].find(b=>b.textContent.includes('Coyote')).click();
 openCoyote();[...w.document.querySelectorAll('#event-detail button')].find(b=>b.textContent==='HIDE').click();
 assert.equal(w.document.querySelectorAll('#calendar-bars .run-bar.local').length,0);
 w.document.querySelector('[data-calendar-source=digital]').click();assert.match(w.document.getElementById('calendar-listings').textContent,/Arrives on Apple TV/,'Hiding theater listings must not remove an independent digital date');
 const digitalToHide=[...w.document.querySelectorAll('#calendar-mobile .calendar-mobile-card')].find(c=>c.querySelector('.calendar-source-note')?.textContent.includes('On Apple TV'));
 assert.ok(digitalToHide,'Digital release remains after its local theater listing is hidden');
 digitalToHide.querySelector('.hide-action').click();
 assert.doesNotMatch(w.document.getElementById('calendar-listings').textContent,/Arrives on Apple TV/,'Hiding a digital date works independently');
 assert.equal(JSON.parse(w.localStorage.getItem('rewind-hub-v1')).hiddenTheaterFilms.length,1,'Digital hide does not clear theater hide');
 const restoreDigital=[...w.document.querySelectorAll('#cinema-hidden button')].find(b=>b.textContent.startsWith('SHOW ')&&b.textContent.includes('Coyote'));
 assert.ok(restoreDigital,'A hidden digital date has a named restore control');
 restoreDigital.click();
 assert.match(w.document.getElementById('calendar-listings').textContent,/Arrives on Apple TV/,'Restoring the digital date does not restore theater listings');

 assert.equal(JSON.parse(w.localStorage.getItem('rewind-hub-v1')).hiddenTheaterFilms.length,1,'Hide always persists and syncs');
 w.document.querySelector('[data-calendar-source=local]').click();[...w.document.querySelectorAll('#cinema-hidden button')].find(b=>b.textContent.startsWith('RESTORE')).click();assert.equal(w.document.querySelectorAll('#calendar-bars .run-bar.local').length,2);
 openCoyote();[...w.document.querySelectorAll('#event-detail button')].find(b=>b.textContent==='HIDE').click();
 w.eval('testState.hub().hiddenTheaterFilms=[]');await w.eval('renderWatchlist(true)');const hiddenSaved=JSON.parse(w.localStorage.getItem('rewind-hub-v1')).hiddenTheaterFilms;assert.equal(hiddenSaved.length,1,'Saving from a stale open tab cannot erase a newer permanent hide');assert.equal(hiddenSaved[0].id,1204680);
 assert.equal(w.eval('collectSyncData().hub.hiddenTheaterFilms.length'),1);w.eval('applySyncData({...collectSyncData(),hub:{...collectSyncData().hub,hiddenTheaterFilms:[]}});testState.changed()');assert.equal(w.document.querySelectorAll('#calendar-bars .run-bar.local').length,0,'An older sync response cannot erase a new local hide');
 cinemaRevision++;w.document.getElementById('cinema-refresh').click();await wait();await wait();assert.equal(w.document.querySelectorAll('#calendar-bars .run-bar.local').length,0,'A fresh listing ID does not defeat permanent movie hiding');
 // A second page load retains permanent hiding, and restore brings the current listings back.
 const reload=new JSDOM(fs.readFileSync(__dirname+'/../index.html','utf8'),{url:'https://bekind-rewind.netlify.app',runScripts:'outside-only'}),r=reload.window;
 r.Date=w.Date;r.HTMLElement.prototype.scrollIntoView=function(){};r.HTMLDialogElement.prototype.showModal=function(){this.open=true};r.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new this.ownerDocument.defaultView.Event('close'))};r.fetch=w.fetch;
 for(let i=0;i<w.localStorage.length;i++){const key=w.localStorage.key(i);if(key!=='rewind-gh-token')r.localStorage.setItem(key,w.localStorage.getItem(key));}
 r.eval(['startup.js','rewind-model.js','release-model.js','availability-ui.js','counter-model.js','discovery-model.js','taste-model.js','hub-model.js','artwork-model.js','occasion-model.js','oracle.js','storage-model.js','sync-model.js','static-model.js','watchlist-model.js','movie-news-model.js','app.js','hub.js','static-experience.js','movie-news.js','watchlist-browser.js','letterboxd-diary.js'].map(file=>fs.readFileSync(__dirname+'/../'+file,'utf8')).join('\n')+'\nwindow.changed=()=>Hub.stateChanged();window.reloadMovies=()=>watchlist;');await wait();await wait();
 assert.equal(r.document.querySelector('[data-calendar-source=kalispell]').getAttribute('aria-pressed'),'true','Every new visit defaults to Kalispell only');assert.equal(r.document.querySelectorAll('#calendar-bars .run-bar.local').length,0);
 [...r.document.querySelectorAll('#cinema-hidden button')].find(b=>b.textContent.startsWith('RESTORE')).click();assert.equal(r.document.querySelectorAll('#calendar-bars .run-bar.local').length,2);
 r.eval('applySyncData({...collectSyncData(),hub:{...collectSyncData().hub,hiddenTheaterFilms:'+JSON.stringify(hiddenSaved)+'}});changed()');assert.equal(r.document.querySelectorAll('#calendar-bars .run-bar.local').length,2,'Restore tombstones defeat old synced hide records');r.eval("reloadMovies().find(m=>m.id===1204680).availabilitySnapshot.announcements=[{date:'2026-10-08',provider:'Apple TV'}];changed()");r.document.querySelector('[data-calendar-source=local]').click();r.document.querySelector('[data-calendar-source=digital]').click();assert.equal(r.document.querySelectorAll('#calendar-bars .run-bar.local').length,0);assert.match(r.document.getElementById('calendar-listings').textContent,/Arrives on Apple TV/);
 await wait();await wait();reload.window.close();
 // A date-only backup with a newer generated timestamp must not displace a
 // bounded, detailed audited snapshot during an outage.
 const originalFetch=w.fetch,localAudit={id:'audit-film',title:'Audited Film',dates:['2026-10-07'],start:'2026-10-07',end:'2026-10-07',screenings:[{date:'2026-10-07',time:'7:00pm',url:'https://tickets.fandango.com/test'}]};
 w.fetch=async(raw,opts)=>{if(String(raw).includes('rewind-cinema'))return {ok:true,json:async()=>({events:{items:[],stale:false,checkedAt:w.Date.now()},local:{items:[{...localAudit,dates:['2026-10-06'],screenings:[]}],stale:true,checkedAt:w.Date.now()}})};if(raw==='cinema-snapshot.json')return {ok:true,json:async()=>({events:{items:[],checkedAt:w.Date.now()-3600000},local:{items:[localAudit],checkedAt:w.Date.now()-3600000}})};return originalFetch(raw,opts);};
 w.document.querySelector('[data-calendar-source=local]').click();w.document.getElementById('cinema-refresh').click();await wait();await wait();
 const auditCard=[...w.document.querySelectorAll('#calendar-mobile article')].find(c=>c.textContent.includes('Audited Film'));assert.ok(auditCard);assert.equal(auditCard.querySelectorAll('.mobile-week-day.listed').length,1);assert.equal(auditCard.querySelector('.mobile-week-day.listed strong').textContent,'7');assert.match(auditCard.textContent,/PREVIOUS CHECK/);
 w.document.querySelector('[data-find-mode="shelf"]').click();w.document.querySelector('[data-discovery-stage="circuit"]').click();await wait();await wait();const chrono=w.document.querySelector('#discover-grid [data-movie-id="1599181"]');assert.ok(chrono);assert.match(chrono.textContent,/Missoula/);assert.doesNotMatch(chrono.querySelector('.release-file').textContent,/No US home date listed/,'The card keeps the dated regional screening instead of repeating unknown fields');assert.match(chrono.textContent,/You asked to keep an eye/);assert.equal(chrono.querySelector('.release-file a'),null);chrono.querySelector('.film-details-trigger').click();await wait();assert.match(w.document.getElementById('film-detail-dialog').textContent,/Grasshopper|film page/);assert.match(w.document.getElementById('film-detail-dialog').textContent,/No US home date listed/,'The full unknown home-release information stays in the popup');assert.match(w.document.getElementById('film-detail-dialog').textContent,/What we’re watching for|Next development/);w.document.querySelector('.film-detail-close').click();[...chrono.querySelectorAll('button')].find(b=>b.textContent==='Add to watchlist').click();assert.equal(w.testState.movies().find(m=>m.id===1599181).followRelease,false,'Discover saves release tracking without silently enabling emails');assert.equal(w.testState.movies().find(m=>m.id===1599181).alert.mode,'any');assert.equal(w.testState.hub().taste.some(m=>m.id===1599181),false,'Interest does not manufacture a rating');assert.equal(w.testState.movies().find(m=>m.id===1599181).releaseFile.screenings[0].location,'Missoula, MT');w.document.querySelector('[data-find-mode="oracle"]').click();assert.equal(w.document.getElementById('discovery-stages').hidden,true);w.document.querySelector('[data-find-mode="shelf"]').click();assert.equal(w.document.getElementById('discover-more').hidden,true,'Circuit has no ineffective paging button');
 w.document.querySelector('.header-saved').click();assert.equal(w.document.getElementById('film-drawer').open,true,'Saved films opens the side drawer');assert.ok(w.document.querySelector('#film-drawer').textContent.includes('Chronovisor'));const drawerSearch=w.document.querySelector('#film-drawer input[type=search]');drawerSearch.value='no such title xyz';drawerSearch.dispatchEvent(new w.Event('input'));assert.match(w.document.querySelector('#film-drawer [role=status]').textContent,/No watchlist films match/);assert.ok([...w.document.querySelectorAll('#film-drawer .drawer-film')].every(row=>row.hidden));drawerSearch.value='';drawerSearch.dispatchEvent(new w.Event('input'));w.document.getElementById('film-drawer').close();
 w.document.querySelector('[data-tab=upcoming]').click();[...w.document.querySelectorAll('.calendar-kind')].find(b=>b.textContent==='Anniversaries').click();await wait();assert.equal(w.document.querySelector('.anniversary-panel').hidden,false);assert.equal(w.document.querySelector('.cinema-board').hidden,true);[...w.document.querySelectorAll('.calendar-kind')].find(b=>b.textContent==='Screenings & releases').click();assert.equal(w.document.querySelector('.cinema-board').hidden,false);assert.equal(w.document.querySelector('.anniversary-panel').hidden,true);
 const syncTestFetch=w.fetch;w.fetch=async()=>({ok:false,status:401,json:async()=>({})});w.localStorage.setItem('rewind-gh-token','test-only-invalid-token');await assert.rejects(w.eval('pushToGist()'));assert.equal(w.document.getElementById('sync-status').dataset.tone,'error');assert.doesNotMatch(w.document.getElementById('sync-status').textContent,/^Synced/);w.localStorage.removeItem('rewind-gh-token');w.fetch=syncTestFetch;
 // Large gists must not send a token to the raw host or trigger its rejected preflight.
 const savedSync=w.eval('collectSyncData()');let rawRead=false;
 w.fetch=async(url,opts={})=>{if(String(url).startsWith('https://gist.githubusercontent.com/')){rawRead=true;assert.equal(opts.headers,undefined);assert.equal(opts.credentials,'omit');return {ok:true,text:async()=>JSON.stringify(savedSync)};}return {ok:true,json:async()=>({files:{'rewind-sync.json':{truncated:true,raw_url:'https://gist.githubusercontent.com/fixture/abc/raw/profile/rewind-sync.json'}}})};};
 await w.eval("readGist('test-gist')");assert.equal(rawRead,true);
 w.localStorage.setItem('rewind-gh-token','test-only-invalid-token');const beforeNetworkFailure=JSON.stringify(w.testState.movies());w.fetch=async()=>{throw new TypeError('Failed to fetch');};await assert.rejects(w.eval('pushToGist()'));assert.match(w.document.getElementById('sync-status').textContent,/Could not reach GitHub/);assert.equal(JSON.stringify(w.testState.movies()),beforeNetworkFailure);w.localStorage.removeItem('rewind-gh-token');w.fetch=syncTestFetch;

 w.Hub=w.testState.hubInterface;const flowErrors=[];w.addEventListener('error',e=>flowErrors.push(e.error));
 w.eval(fs.readFileSync(__dirname+'/../flow.js','utf8'));
 assert.equal(w.document.querySelectorAll('.discover-intents button').length,3,'Browse, Pick something and News are the three Discover destinations');
 assert.deepEqual([...w.document.querySelectorAll('.rewind-main-nav > :not([hidden])')].map(e=>e.textContent.trim()),['Tonight','Watchlist','My Shelf','Scout']);assert.ok(w.document.querySelector('#tab-watchlist .calendar-shortcut'),'Release calendar belongs to Watchlist');assert.equal(w.document.querySelectorAll('#tab-import>.settings-group').length,4,'Three everyday preference groups and one maintenance drawer');
 assert.ok(w.document.querySelector('.pick-adjust [data-discover-intent=surprise]'),'Surprise is available inside picker adjustments');assert.equal(w.document.getElementById('watchlist-suggestions').open,false,'Tonight suggestions do not precede the watchlist');assert.ok(w.document.querySelector('#tab-import #rental-budget'),'Rental limit has one home in Settings');assert.equal(w.document.getElementById('watchlist-availability').closest('label').hidden,false,'Availability filter is visible');assert.equal(w.document.getElementById('sort-select').hidden,false,'Global sort is visible');assert.equal(w.document.getElementById('refresh-card-btn'),null,'Routine availability checks run automatically without a manual batching button');assert.equal(w.document.getElementById('card-check-status').parentElement.className,'watchlist-filter-drawer','Scan progress is available inside Filters');assert.equal(w.eval('typeof checkAutomaticAvailabilityBatch'),'function','Availability uses a standalone worker independent of Watchlist rendering');const liveUnchecked=w.eval('updateAvailabilityCountWithoutRepaint()');if(liveUnchecked!==null)assert.equal(w.document.getElementById('rw-unchecked-count').textContent,'('+liveUnchecked+')','Live unchecked count agrees with current evidence without repaint');else assert.equal(liveUnchecked,null,'Do not overwrite the count outside the unfiltered overview');assert.match(fs.readFileSync(__dirname+'/../media.css','utf8'),/#tab-watchlist\[data-scope="release"\] #sort-select:not\(\[hidden\]\)\{display:block\}/,'Release Watch no longer hides the shared sort menu');const budgetControl=w.document.getElementById('rental-budget'),oldBudget=budgetControl.value;budgetControl.value='999';budgetControl.dispatchEvent(new w.Event('change'));assert.equal(Number(budgetControl.value),Number(oldBudget),'Invalid rental price reverts rather than showing an unsaved value');assert.equal(w.document.getElementById('watchlist-shelf-shortcut').hidden,true,'Physical shelf has a single entry point');const availabilityMenu=w.document.getElementById('watchlist-availability');availabilityMenu.value='free';availabilityMenu.dispatchEvent(new w.Event('change'));await wait();assert.equal(w.document.querySelector('[data-cost-filter=free]').getAttribute('aria-pressed'),'true');w.document.getElementById('reset-cost-filter').click();await wait();assert.equal(availabilityMenu.value,'all','Reset synchronizes the visible availability menu');const savedSearch=w.document.getElementById('watchlist-search');savedSearch.value='Coyote';savedSearch.dispatchEvent(new w.Event('input'));await wait();await wait();assert.match(w.document.getElementById('tab-watchlist').textContent,/Coyote/);assert.equal(w.document.querySelector('#tab-watchlist .shelf-group [data-movie-id=3]'),null,'Search filters the saved cards instead of searching the external catalog');savedSearch.value='';savedSearch.dispatchEvent(new w.Event('input'));await wait();await wait();
 // The moved physical shelf is owned by Watchlist, not the hidden Discover shelf view.
 w.document.querySelector('.header-saved').click();
 assert.equal(w.document.getElementById('tab-watchlist').dataset.collection,'physical');
 assert.equal(w.document.getElementById('physical-shelf').hidden,false,'My Shelf opens directly from the Watchlist heading');assert.equal(w.document.querySelector('#tab-watchlist .panel-head h2').textContent,'My Shelf');assert.equal(w.document.querySelector('#tab-watchlist .watchlist-primary').hidden,true,'Watchlist filters do not appear above My Shelf');assert.equal(w.document.querySelector('.watchlist-price-help').hidden,true,'Price-filter explanation does not appear in My Shelf');
 w.document.querySelector('[data-find-mode=shelf]').click();
 assert.equal(w.document.getElementById('physical-shelf').hidden,false,'Changing Discover modes does not erase My Shelf');
 w.document.querySelector('.collection-switch [data-collection=tracked]').click();
 assert.equal(w.document.getElementById('physical-shelf').hidden,true);assert.equal(w.document.querySelector('#tab-watchlist .panel-head h2').textContent,'Watchlist');assert.equal(w.document.querySelector('.watchlist-price-help').hidden,false);
 // Import-review catalog searches must open a visible Discover search, not the hidden Watchlist panel.
 w.testState.hub().watchlistUnmatched=[{title:'A Lost Movie',year:2026,catalogMatch:{state:'review',reason:'No verified catalog match',candidates:[]}}];
 w.eval('renderImportReview()');
 const locate=[...w.document.querySelectorAll('#watchlist-import-review button')].find(b=>b.textContent==='Search by title');
 assert.ok(locate,'Unmatched film has a catalog-search action');locate.click();
 assert.equal(w.document.querySelector('[data-tab=discover]').classList.contains('active'),true,'Catalog lookup opens Discover');
 assert.equal(w.document.getElementById('search-input').value,'A Lost Movie');
 assert.equal(w.document.getElementById('search-grid').hidden,false,'Catalog results are not hidden behind Watchlist');
 w.testState.hub().watchlistUnmatched=[];w.eval('renderImportReview()');
 w.document.getElementById('search-clear-btn').click();
 w.document.querySelector('[data-tab=watchlist]').click();
 assert.equal(w.document.querySelector('[data-tab=import]').getAttribute('aria-label'),'Settings');
 assert.ok(w.document.querySelector('.counter-inner [data-tab=import]'));
 w.document.querySelector('[data-discover-intent=pick]').click();assert.equal(w.document.getElementById('hub-picker').hidden,false);assert.ok(w.document.querySelector('.pick-adjust #picker-source'));assert.ok(w.document.querySelector('.pick-adjust #picker-cost'));assert.equal(w.document.querySelector('[data-pick-method=oracle]').getAttribute('aria-pressed'),'true');assert.equal(w.document.getElementById('picker-methods'),null);w.document.querySelector('[data-pick-method=roulette]').click();assert.equal(w.document.getElementById('picker-order').value,'shuffle','Random draw is a pure shuffle');assert.equal(w.document.getElementById('picker-source').value,'watchlist','Random draw uses saved films');w.document.querySelector('[data-pick-method=oracle]').click();assert.equal(w.document.querySelector('[data-pick-method=oracle]').getAttribute('aria-pressed'),'true');
 assert.match(w.document.querySelector('.flow-note').textContent,/One film for right now/);assert.equal(w.document.querySelector('.picker-actions .text-action'),null,'Surprise is a destination, not an Oracle action');
 const surpriseFetch=w.fetch,discoveryFixtures=[{id:911111,title:'Sonic the Hedgehog 3',release_date:'2024-12-20',genre_ids:[16]},{id:911112,title:'Recovered Tapes',release_date:'2020-10-01',genre_ids:[27]}];
 w.fetch=async(raw,opts)=>{const u=new URL(raw,'https://bekind-rewind.netlify.app');if(u.hostname==='api.themoviedb.org'){let body;if(/discover\/movie|recommendations/.test(u.pathname))body={results:discoveryFixtures};else if(/91111[12]\/keywords/.test(u.pathname))body={keywords:[]};else if(/movie\/91111[12]$/.test(u.pathname)){const m=discoveryFixtures.find(m=>u.pathname.endsWith('/'+m.id));body={...m,runtime:100,overview:m.id===911112?'An experimental found footage film.':'A speedy family adventure.',genres:[{id:m.genre_ids[0],name:m.id===911112?'Horror':'Animation'}],credits:{crew:[{job:'Director',name:m.id===911112?'A New Director':'Jeff Fowler'}]}};}if(body)return {ok:true,json:async()=>body};}return surpriseFetch(raw,opts);};
 w.document.querySelector('[data-discover-intent=surprise]').click();await wait();await wait();assert.equal(w.document.querySelector('#signal-shelf [data-movie-id="911111"]'),null,'Genre popularity alone cannot qualify Sonic 3');assert.ok(w.document.querySelector('#signal-shelf [data-movie-id="911112"]'),'Specific taste-profile themes qualify discoveries');assert.ok(JSON.parse(w.localStorage.getItem('rewind-recommendations-v1')).some(m=>m.id===911112),'Surprise history persists across visits');w.document.querySelector('.signal-actions button:first-child').click();await wait();await wait();assert.equal(w.document.querySelector('#signal-shelf [data-movie-id="911112"]'),null,'Shuffle avoids recently suggested films');w.fetch=surpriseFetch;
assert.equal(w.document.querySelector('[data-discover-intent=surprise]').getAttribute('aria-pressed'),'true');assert.equal(w.document.getElementById('signal-shelf').hidden,false);assert.equal(w.document.querySelector('.flow-note').hidden,true,'Surprise uses one description instead of repeating the source');w.document.querySelector('.signal-actions button:last-child').click();assert.equal(w.document.getElementById('hub-picker').hidden,false);assert.equal(w.document.getElementById('signal-shelf').hidden,true);
 const drawOriginal=w.testState.movies(),drawFixture=(id,title,genre,date='2020-01-01')=>({id,title,release_date:date,genre_ids:[genre],source:'Letterboxd watchlist',detailsSnapshot:{id,title,runtime:90,release_date:date,genres:[{id:genre,name:genre===27?'Horror':'Comedy'}]},availabilitySnapshot:{checkedAt:w.Date.now(),offers:[{kind:'subscription',provider:'Shudder',included:true}]}});w.testState.replaceMovies([drawFixture(14001,'Watchlist horror',27),drawFixture(14002,'Wrong genre',35),drawFixture(14003,'Future horror',27,'2027-01-01'),drawFixture(14004,'The Cycle',27,'2026-09-24')]);w.document.querySelector('[data-surprise-source=watchlist]').click();w.document.querySelector('.surprise-genre-choice summary').click();w.document.querySelector('[data-surprise-genre="27"]').click();await wait();await wait();assert.equal(w.document.querySelectorAll('#signal-shelf .rental-card').length,1);assert.equal(w.document.querySelector('#signal-shelf .rental-card').dataset.movieId,'14001','Watchlist draw honors genre and excludes future and positively watched films');assert.match(w.document.querySelector('.draw-origin').textContent,/WATCHLIST.*BLIND DRAW/);w.document.querySelector('.signal-actions button:first-child').click();await wait();await wait();assert.equal(w.document.querySelectorAll('#signal-shelf .rental-card').length,0,'The hat does not immediately repeat its only eligible film');w.testState.replaceMovies(drawOriginal);w.document.querySelector('[data-discover-intent=explore]').click();
 const filterToggle=w.document.getElementById('watchlist-filter-toggle');filterToggle.click();assert.equal(w.document.getElementById('card-options').open,true);assert.equal(filterToggle.getAttribute('aria-expanded'),'true');filterToggle.click();assert.equal(w.document.getElementById('card-options').open,false);
 const oldCollection=w.testState.movies(),scaleFilms=Array.from({length:600},(_,i)=>({id:100000+i,title:'Scale film '+i,release_date:i<400?'2026-09-01':'2020-01-01',genre_ids:[i%2?27:35],source:'Letterboxd watchlist',followRelease:i>=500,addedAt:w.Date.now(),runtime:100,availabilitySnapshot:{checkedAt:w.Date.now(),quoteCheckedAt:w.Date.now(),offers:[{kind:'rent',provider:'Apple TV',price:600-i,format:'HD'}]}}));let priceCalls=0;const scaleFetch=w.fetch;w.fetch=async(raw,opts)=>{if(/rewind-prices|watch\/providers/.test(String(raw)))priceCalls++;return scaleFetch(raw,opts);};w.testState.replaceMovies(scaleFilms);w.document.querySelector('[data-watchlist-scope=all]').click();await w.eval('renderWatchlist()');assert.equal(priceCalls,0,'600 fresh films reuse saved availability rather than 600 network checks');assert.equal(w.document.querySelectorAll('#paid-grid>.rental-card').length,24);assert.equal(w.document.querySelector('#paid-grid>.rental-card').dataset.movieId,'100599','Sort the whole 600-film list before rendering the first 24');
 w.document.querySelector('[data-tab="watchlist"]').click();await w.eval('renderWatchlist()');
 const retainedCard=w.document.querySelector('#paid-grid>.rental-card');
 assert.ok(w.watchlistScrollObserver,'The shelf bottom is observed for automatic loading');
 for(const film of scaleFilms)film.availabilitySnapshot.checkedAt-=7*3600000;
 w.watchlistScrollObserver.callback([{isIntersecting:true,target:w.document.getElementById('watchlist-more')}]);await wait();
 assert.equal(w.document.querySelectorAll('#paid-grid>.rental-card').length,48,'Reaching the bottom adds the next saved batch automatically');
 assert.equal(w.document.querySelector('#paid-grid>.rental-card'),retainedCard,'Automatic loading retains existing cards and poster nodes');
 assert.equal(priceCalls,0,'Automatic loading never restarts price or provider requests, even when cached quotes have aged out');
 for(const film of scaleFilms)film.availabilitySnapshot.checkedAt+=7*3600000;

 // Release Watch is an intentional subset, independent of age or Letterboxd membership.
 w.testState.seen().add('scalefilm510|2020');
 const priorTaste=w.testState.hub().taste.slice();
 w.testState.hub().taste.push({id:100520,title:'Scale film 520',rating:4.5});
 w.document.querySelector('[data-watchlist-scope=release]').click();await w.eval('renderWatchlist()');
 assert.match(w.document.getElementById('watchlist-count').textContent,/598 saved releases · 600 total/,'All saved unseen titles participate without changing email settings');
 assert.equal(w.document.querySelectorAll('#tab-watchlist .shelf-group[id^="rw-"] .rental-card').length,12,'Overview previews six cards per populated section');
 assert.equal(w.document.getElementById('rw-coming-count').textContent,'(591)','Section total includes all saved films beyond the first page');
 assert.equal(w.document.querySelector('#rw-available-grid>.rental-card').dataset.movieId,'100599','Release Watch sorts all followed films by price before pagination');
 assert.equal(w.document.querySelector('#rw-available-grid>.rental-card[data-movie-id="100510"]'),null,'Watched titles are excluded');
 assert.equal(w.document.querySelector('#rw-available-grid>.rental-card[data-movie-id="100520"]'),null,'Rated films are excluded');
 w.document.querySelector('#rw-coming-section .section-show-all').click();
 const firstExpanded=w.document.querySelector('#rw-coming-grid .rental-card');
 assert.equal(w.document.querySelectorAll('#rw-coming-grid .rental-card').length,24,'Section expansion renders the first 24 rather than all 591 cards');
 assert.equal(w.document.getElementById('watchlist-more').hidden,false,'Further section pages are available on scroll');
 w.watchlistScrollObserver.callback([{isIntersecting:true,target:w.document.getElementById('watchlist-more')}]);await wait();
 assert.equal(w.document.querySelectorAll('#rw-coming-grid .rental-card').length,48,'Scrolling adds the next section batch');
 assert.equal(w.document.querySelector('#rw-coming-grid .rental-card'),firstExpanded,'Appending does not rebuild visible cards');
 assert.equal(priceCalls,0,'Scrolling through expanded sections does not request new provider data');
 assert.equal(w.document.getElementById('rw-available-section').hidden,true,'Other sections leave the expanded view');
 w.document.querySelector('.watchlist-section-tools button').click();
 w.document.querySelector('[data-watchlist-scope=all]').click();await w.eval('renderWatchlist()');
 assert.match(w.document.getElementById('watchlist-count').textContent,/600 total/);
 assert.equal(w.document.querySelectorAll('#paid-grid>.rental-card').length,24,'All Watchlist is paginated, not truncated');
 assert.equal(priceCalls,0,'Switching views never forces 600 availability requests');
 w.testState.seen().delete('scalefilm510|2020');
 w.testState.hub().taste=priorTaste;
 w.fetch=scaleFetch;w.testState.replaceMovies(oldCollection);await w.eval('renderWatchlist(false,true)');
 const compressedCollection=JSON.stringify(w.testState.movies());w.localStorage.setItem('rewind-watchlist-v1',w.StorageModel.encode(compressedCollection));assert.equal(JSON.stringify(w.eval('loadWatchlist()')),compressedCollection,'App reload reader understands compressed film storage');w.localStorage.setItem('rewind-watchlist-v1',compressedCollection);
 const compressedBase=w.eval('collectSyncData()');w.localStorage.setItem('rewind-sync-base-v1',w.StorageModel.encode(JSON.stringify(compressedBase)));assert.equal(JSON.stringify(w.testState.syncBase()),JSON.stringify(compressedBase),'Cloud merge baseline reader understands compressed storage');
 const trackedBefore=w.testState.movies().length;
 w.document.querySelector('[data-collection=physical]').click();assert.equal(w.document.getElementById('physical-shelf').hidden,false);assert.equal(w.document.getElementById('watchlist-filter-toggle').hidden,true,'Physical shelf has no watchlist filter trigger');assert.equal(w.document.getElementById('watch-now-section').hidden,true);await w.eval('renderWatchlist(false,true)');assert.equal(w.document.getElementById('rw-arrived-section').hidden,true,'Background availability refresh cannot reopen Watchlist shelves inside Physical shelf');assert.equal(w.document.getElementById('watch-now-section').hidden,true);assert.equal(w.testState.movies().length,trackedBefore,'Switching collection never changes films');
 w.document.querySelector('[data-collection=tracked]').click();assert.equal(w.document.querySelector('.watchlist-scope').hidden,false);assert.equal(w.document.getElementById('physical-shelf').hidden,true);
 w.document.querySelector('[data-discover-intent=explore]').click();assert.equal(w.document.getElementById('discovery-stages').hidden,false);
 const newsFetch=w.fetch;w.fetch=async(url,...args)=>String(url).includes('/.netlify/functions/movie-news')?{ok:true,json:async()=>({checkedAt:w.Date.now(),items:[{id:'news-test',headline:'Evil Dead Wrath test-screening rumor',project:'Evil Dead Wrath',source:'Test source',url:'https://example.com/news',status:'rumor',publishedAt:new w.Date().toISOString()}],sources:[]})}:newsFetch(url,...args);
 w.document.querySelector('[data-discover-intent=news]').click();await wait();await wait();
 assert.equal(w.document.getElementById('movie-news-panel').hidden,false);assert.equal(w.document.getElementById('hub-picker').hidden,true);assert.equal(w.document.getElementById('discover-grid').hidden,true);assert.equal(w.document.getElementById('discovery-stages').hidden,true);
 assert.match(w.document.getElementById('movie-news-grid').textContent,/RUMOR/);
 const beforeNews=w.testState.movies().length;w.document.querySelector('#movie-news-grid button').click();await wait();await wait();
 assert.equal(w.testState.hub().newsFollows.length,1);assert.equal(w.testState.movies().length,beforeNews,'Unmatched news is followed without making up a catalog ID');
 w.document.querySelector('#news-followed-list button').click();assert.equal(w.testState.hub().newsFollows.length,0);
 w.document.querySelector('[data-discover-intent=pick]').click();assert.equal(w.document.getElementById('movie-news-panel').hidden,true);assert.equal(w.document.getElementById('hub-picker').hidden,false);
 w.document.querySelector('[data-discover-intent=explore]').click();assert.equal(w.document.getElementById('discover-grid').hidden,false);w.fetch=newsFetch;

 // A stalled GitHub connection must not prevent the first Discover page from painting.
 // Individual catalog detail requests are deliberately left unresolved as well.
 const slowDom=new JSDOM(fs.readFileSync(__dirname+'/../index.html','utf8'),{url:'https://bekind-rewind.netlify.app',runScripts:'outside-only'});
 const slow=slowDom.window;
 slow.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 slow.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 slow.HTMLDialogElement.prototype.close=function(){this.open=false};
 slow.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
 slow.localStorage.setItem('rewind-gh-token','test-slow-sync');
 slow.localStorage.setItem('rewind-watchlist-v1',JSON.stringify([]));
 slow.localStorage.setItem('rewind-coyote-seeded-v1','1');
 let fastCatalogCalls=0,detailCalls=0;
 slow.fetch=async raw=>{
   const url=new URL(raw,'https://bekind-rewind.netlify.app');
   if(url.hostname==='api.github.com')return new Promise(()=>{});
   if(url.pathname==='/watchlist-baseline.json')return {ok:true,json:async()=>({version:'fixture',films:[]})};
   if(url.pathname.includes('/discover/')){fastCatalogCalls++;return {ok:true,json:async()=>({results:Array.from({length:16},(_,i)=>({id:30000+i,title:'Slow network feature '+i,release_date:'2026-08-28',poster_path:null})),total_pages:4})};}
   if(url.pathname.includes('/movie/')){detailCalls++;return new Promise(()=>{});}
   return {ok:false,status:503,json:async()=>({})};
 };
 slow.eval(['startup.js','rewind-model.js','release-model.js','availability-ui.js','counter-model.js','discovery-model.js','taste-model.js','hub-model.js','artwork-model.js','occasion-model.js','oracle.js','storage-model.js','sync-model.js','static-model.js','watchlist-model.js','movie-news-model.js','app.js','hub.js','static-experience.js','flow.js','movie-news.js','watchlist-browser.js','letterboxd-diary.js'].map(file=>fs.readFileSync(__dirname+'/../'+file,'utf8')).join('\n')+'\nwindow.slowState={replaceMovies:m=>watchlist=m};');
 slow.document.querySelector('[data-tab=discover]').click();
 await wait();
 assert.equal(fastCatalogCalls,4,'Discover fills sparse batches across catalog pages without waiting for cloud sync');
 assert.equal(detailCalls,0,'Individual film details do not block the first Discover paint');
 assert.equal(slow.document.querySelectorAll('#discover-grid .rental-card').length,16,'Discover remains usable while GitHub and film details hang');
 // A full saved page must be skipped and More Films must advance beyond the last page.
 slow.slowState.replaceMovies(Array.from({length:20},(_,i)=>({id:40000+i,title:'Saved '+i,followRelease:true})));
 const batches=[];
 slow.fetch=async raw=>{const url=new URL(raw,'https://bekind-rewind.netlify.app');
  if(url.pathname.includes('/discover/')){const page=Number(url.searchParams.get('page'));batches.push(page);return {ok:true,json:async()=>({total_pages:5,results:Array.from({length:20},(_,i)=>({id:40000+(page-1)*20+i,title:'Catalog '+page+' '+i,release_date:'2026-08-28',poster_path:null}))})};}
  return new Promise(()=>{});
 };
 await slow.eval('renderDiscover(false)');
 assert.deepEqual(batches,[1,2]);
 let discoverIds=[...slow.document.querySelectorAll('#discover-grid .rental-card')].map(el=>Number(el.dataset.movieId));
 assert.equal(discoverIds.length,20);assert.ok(discoverIds.every(id=>id>=40020),'Saved titles never fill Explore');
 slow.document.getElementById('discover-more').click();await wait();
 assert.deepEqual(batches,[1,2,3]);
 discoverIds=[...slow.document.querySelectorAll('#discover-grid .rental-card')].map(el=>Number(el.dataset.movieId));
 assert.equal(discoverIds.length,40);assert.equal(new Set(discoverIds).size,40,'More Films adds a useful batch without repeats');
 slowDom.window.close();

 const originalLibraryMovies=w.testState.movies().map(m=>({...m})),originalReceipts=[...w.testState.hub().changeReceipts],libraryTestFetch=w.fetch;
 w.testState.replaceMovies([{id:88001,title:'A useful arrival',followRelease:true,manualNote:'Keep my note',pinned:true,availabilitySnapshot:{checkedAt:w.Date.now()-10000,offers:[]}}]);w.testState.hub().changeReceipts=[];w.testState.hub().receiptsReadAt=0;
 w.localStorage.setItem('rewind-gh-token','fixture-library');
 w.fetch=async(raw,options)=>{assert.match(String(raw),/rewind-library/);const registry=JSON.parse(options.body);assert.equal(registry.movies[0].followRelease,true);return {ok:true,json:async()=>({generatedAt:w.Date.now(),films:[{id:88001,checkedAt:w.Date.now(),offers:[{kind:'subscription',provider:'Peacock',included:false}]}]})};};
 await w.eval('syncBackgroundLibrary()');w.document.querySelector('[data-watchlist-scope=release]').click();
 const arrival=w.testState.movies()[0];assert.equal(arrival.manualNote,'Keep my note');assert.equal(arrival.pinned,true);assert.equal(arrival.availabilitySnapshot.offers[0].included,true,'Server snapshots use current device subscriptions');
 assert.equal(w.testState.hub().changeReceipts.filter(r=>r.type==='included').length,1);
 w.eval('renderChangeStrip()');
 assert.match(w.document.getElementById('since-visit').textContent,/1 newly included/);assert.doesNotMatch(w.document.getElementById('since-visit').textContent,/514/);
 w.document.querySelector('#since-visit button').click();assert.match(w.document.getElementById('rw-arrived-grid').textContent,/A useful arrival/);
 w.testState.replaceMovies(originalLibraryMovies);w.testState.hub().changeReceipts=originalReceipts;w.fetch=libraryTestFetch;w.localStorage.removeItem('rewind-gh-token');

 const calendarFetch=w.fetch,weekRequests=[];
 w.fetch=async raw=>{const u=new URL(raw,'https://bekind-rewind.netlify.app');if(!u.pathname.includes('rewind-cinema')&&u.pathname!='/cinema-snapshot.json')return calendarFetch(raw);const start=u.searchParams.get('week')||'2026-10-05';if(u.pathname.includes('rewind-cinema'))weekRequests.push(start);return {ok:true,json:async()=>({weekStart:start,generatedAt:w.Date.now(),events:{items:[],stale:false,checkedAt:w.Date.now()},local:{items:[{id:'weekly:'+start,title:'Published week '+start,dates:[start],start,end:start,screenings:[]}],stale:false,checkedAt:w.Date.now()}})};};
 w.document.querySelector('[data-tab=upcoming]').click();w.document.querySelector('[data-calendar-source=kalispell]').click();w.document.getElementById('calendar-today').click();await wait();
 w.document.getElementById('calendar-next').click();await wait();
 assert.ok(weekRequests.includes('2026-10-12'),'Next week requests that week from the server');assert.match(w.document.getElementById('calendar-range').textContent,/Oct 12/);assert.match(w.document.getElementById('calendar-mobile').textContent,/Published week 2026-10-12/);
 w.document.getElementById('calendar-next').click();w.document.getElementById('calendar-next').click();await wait();await wait();
 assert.match(w.document.getElementById('calendar-range').textContent,/Oct 26/);assert.match(w.document.getElementById('calendar-mobile').textContent,/Published week 2026-10-26/,'Rapid navigation finishes on the latest selected week');
 const before=weekRequests.length;w.document.getElementById('calendar-prev').click();await wait();w.document.getElementById('calendar-prev').click();await wait();
 assert.match(w.document.getElementById('calendar-mobile').textContent,/Published week 2026-10-12/);const afterReturn=weekRequests.length;w.document.getElementById('calendar-next').click();await wait();w.document.getElementById('calendar-prev').click();await wait();assert.equal(weekRequests.length,afterReturn,'Revisiting loaded weeks uses the session cache');
 w.fetch=calendarFetch;
 console.log('Calendar navigation: requested weeks, rapid next clicks, cached back/forward and dated local rows passed');

 assert.ok(w.document.querySelector('#tonight-grid .rental-card.compact-film-card'),'Tonight uses the shared film-card renderer');
 const consistent=w.renderCard({id:65123,title:'Consistent test film'},{context:'discover'});w.document.body.appendChild(consistent);assert.match(consistent.querySelector('.cost-block').textContent,/VIEWING OPTIONS/);const save=consistent.querySelector('.track-action');assert.equal(save.textContent,'Add to watchlist');save.click();await wait();assert.equal(w.testState.movies().find(m=>m.id===65123).followRelease,false,'Saving does not silently opt into email alerts');assert.equal(save.disabled,true);assert.ok(w.testState.movies().find(m=>m.id===65123),'Saved film remains in the collection');consistent.remove();
 const pendingOriginal=w.testState.hub().watchlistUnmatched;
 w.testState.hub().watchlistUnmatched=[{title:'Phantom of the Paradise',year:'1974',addedDate:'2026-09-01',letterboxdURL:'https://boxd.it/123'}];
 const pendingFilm={id:65126,title:'Phantom of the Paradise',release_date:'1974-10-31',poster_path:'/p.jpg'};
 const pendingCard=w.renderCard(pendingFilm,{context:'discover'});
 assert.equal(pendingCard.querySelector('.track-action').textContent,'On imported watchlist','Unmatched Letterboxd films are never presented as new saves');
 assert.equal(pendingCard.querySelector('.track-action').disabled,true);
 const different=w.renderCard({id:65127,title:'Phantom of the Paradise',release_date:'2011-10-31'},{context:'discover'});
 assert.equal(different.querySelector('.track-action').textContent,'Add to watchlist','Do not conflate a different-year film');
 const oldCount=w.testState.movies().length;
 w.addToWatchlist(pendingFilm);
 assert.equal(w.testState.movies().length,oldCount+1,'An imported entry is resolved exactly once');
 assert.equal(w.testState.movies().find(m=>m.id===65126).letterboxdWatchlist,true,'An imported match remains identified as belonging to Letterboxd');
 assert.equal(w.testState.hub().watchlistUnmatched.length,0,'A resolved title leaves the unmatched import queue');
 w.addToWatchlist(pendingFilm);
 assert.equal(w.testState.movies().length,oldCount+1,'Repeated Add never duplicates the imported title');
 const savedCard=w.renderCard({...pendingFilm,id:65128},{context:'discover'});
 assert.equal(savedCard.querySelector('.track-action').textContent,'Add to watchlist','A different verified TMDb ID is a distinct film even with the same title and year');
 assert.equal(savedCard.querySelector('.track-action').disabled,false);
 w.testState.hub().watchlistUnmatched=pendingOriginal;
 const importLink=w.document.getElementById('discover-import-watchlist');
 assert.ok(importLink,'Discover supplies a route to refresh the stale imported watchlist');
 importLink.click();
 assert.equal(w.document.querySelector('[data-tab=import]').classList.contains('active'),true,'The import shortcut opens Settings');
 assert.ok(w.document.getElementById('import-watchlist'),'Existing CSV importer is preserved');
 w.document.querySelector('[data-tab=discover]').click();
 console.log('Discover membership: imported pending titles are recognized, exact matches are adopted, and duplicates are prevented');
 const dated=w.renderCard({id:65125,title:'Catalog lead',release_date:'2026-09-01'},{context:'discover'});assert.match(dated.querySelector('.cost-block').textContent,/CATALOG DATE/);assert.doesNotMatch(dated.textContent,/NOT CHECKED/);
 const premiumNote=w.renderTrackingNote({id:65125},{offers:[{kind:'rent',provider:'Apple TV',price:19.99}]});assert.match(premiumNote.textContent,/Available to rent now/);assert.doesNotMatch(premiumNote.textContent,/confirmed home release/);
 const releasedNote=w.renderTrackingNote({id:65125,detailsSnapshot:{release_dates:{results:[{iso_3166_1:'US',release_dates:[{type:4,release_date:'2026-09-01'}]}]}}},{offers:[],stale:true});assert.match(releasedNote.textContent,/A home release is listed/);
 assert.ok(!w.document.getElementById('watchlist-import-review').closest('#watchlist-updates'),'Matching is visible outside the collapsed change history');
 const compact=w.renderCard({id:65124,title:'Price test',release_date:'2026-09-01',detailsSnapshot:{release_dates:{results:[{iso_3166_1:'US',release_dates:[{type:4,release_date:'2026-09-20'}]}]}}},{context:'watchlist',status:{offers:[{kind:'rent',provider:'Apple TV',price:19.99}],announcements:[{kind:'subscription',provider:'Shudder',date:'2026-10-20'}]}});const extraNote=w.document.createElement('p');extraNote.className='release-stage-line';extraNote.textContent='Secondary release note';compact.append(extraNote);w.balanceCardUpdates(compact);assert.equal(compact.querySelectorAll('.card-extra-update').length,1,'Secondary updates leave the card face');assert.match(compact.querySelector('.wait-advice').textContent,/Shudder/,'The dated service update stays prominent');
 w.testState.saveFailure();assert.match(w.document.getElementById('save-state').textContent,/device save failed/i,'Sync success never masks a local save failure');w.testState.clearSaveFailure();

 const sourceCard=w.renderCard(releaseFixture,{context:'discover',status:waitingStatus});assert.equal(sourceCard.querySelector('.release-file').querySelectorAll('p').length,1,'Festival/source leads use the same single release summary as other cards');assert.equal(sourceCard.querySelector('.release-file .release-stage'),null,'The source card does not introduce a second status badge beside its price');
 { // A second venue must keep its identity through mixed views, filtering and outages.
 const preRoxyFetch=w.fetch;let roxyOffline=false;
 const roxyRow={id:'roxy:fixture',title:'Roxy fixture',venueId:'roxy',venue:'Roxy Theater',location:'Missoula',dates:['2026-10-05'],ranges:[],start:'2026-10-05',end:'2026-10-05',poster:'https://www.theroxytheater.org/poster.jpg',screenings:[{date:'2026-10-05',time:'4:30pm',startsAt:'2026-10-05T22:30:00Z',url:'https://www.theroxytheater.org/show/fixture/'}],url:'https://www.theroxytheater.org/show/fixture/'};
 w.fetch=async(raw,opts)=>{const u=new URL(raw,'https://bekind-rewind.netlify.app');
  if(u.pathname.includes('roxy-cinema')){if(roxyOffline)throw Error('Roxy offline');return {ok:true,json:async()=>({items:[roxyRow],checkedAt:w.Date.now(),stale:false})};}
  if(u.pathname==='/roxy-snapshot.json')return {ok:true,json:async()=>({items:[roxyRow],checkedAt:w.Date.now()-3600000,stale:false})};
  return preRoxyFetch(raw,opts);
 };
 w.document.getElementById('calendar-today').click();await wait();w.document.getElementById('cinema-refresh').click();await wait();await wait();
 const venue=w.document.getElementById('calendar-venue');w.document.querySelector('[data-calendar-source=local]').click();
 assert.match(w.document.getElementById('calendar-mobile').textContent,/Roxy fixture/);
 assert.ok(w.document.querySelectorAll('#calendar-mobile [data-channel=theater]').length>0,'Combined local view retains Kalispell bookings');
 const roxyCard=w.document.querySelector('#calendar-mobile [data-channel=roxy]');assert.match(roxyCard.querySelector('.release-channel').textContent,/Roxy · Missoula/);
 roxyCard.querySelector('.calendar-film-head').click();assert.match(roxyCard.textContent,/ROXY SHOWTIMES & TICKETS/);assert.doesNotMatch(roxyCard.textContent,/CINEMARK TICKETS/);
 roxyCard.querySelector('.mobile-week-day.listed').click();assert.match(roxyCard.textContent,/4:30pm MT/);
 w.document.querySelector('[data-calendar-source=kalispell]').click();assert.equal(w.document.querySelectorAll('#calendar-mobile [data-channel=roxy]').length,0);
 w.document.querySelector('[data-calendar-source=local]').click();
 const mixed=w.testState.movies()[0];mixed.availabilitySnapshot={...mixed.availabilitySnapshot,announcements:[{kind:'theatrical',date:'2026-10-05'},{kind:'digital',date:'2026-10-05',provider:'Apple TV'}]};
 w.document.querySelector('[data-calendar-source=local]').click();w.testState.changed();
 assert.equal(w.document.querySelector('#calendar-mobile [data-channel=digital]'),null,'Local theater views never contain digital dates');
 assert.equal(w.document.querySelector('#calendar-mobile [data-channel=national]'),null,'Unconfirmed national theatrical dates are not local bookings');
 const onlySaved=w.document.getElementById('calendar-saved-only');onlySaved.click();assert.equal(w.document.querySelector('#calendar-mobile [data-channel=roxy]'),null,'Saved-only excludes an unsaved venue listing');w.document.querySelector('[data-calendar-source=digital]').click();assert.ok(w.document.querySelector('#calendar-mobile [data-channel=digital]'),'Digital saved-only retains the saved film’s date');onlySaved.click();
 w.document.querySelector('[data-calendar-source=digital]').click();assert.equal(venue.closest('label').hidden,true,'Theater selection disappears in Digital');w.document.querySelector('[data-calendar-source=local]').click();assert.equal(venue.closest('label').hidden,true,'There is no competing theater dropdown');
 roxyOffline=true;w.document.getElementById('cinema-refresh').click();await wait();await wait();assert.match(w.document.querySelector('#calendar-mobile [data-channel=roxy]').textContent,/PREVIOUS CHECK/,'Roxy outage retains recent source listings with an honest stale label');
 const digitalCard=w.renderCard({id:99912,title:'Home fixture'},{status:{offers:[{kind:'rent',price:4.99,provider:'Apple TV'}]}});assert.equal(digitalCard.querySelector('.release-channel.digital').textContent,'Digital');
 w.fetch=preRoxyFetch;
 console.log('Roxy UI: venue filters, ticket destination, exact times, digital/national distinction and stale fallback passed');
 }
 const originalPending=w.testState.hub().watchlistUnmatched;
 w.testState.hub().watchlistUnmatched=[{title:'Pending fixture',year:'2001'},{title:'Retry fixture',year:'2001',catalogMatch:{state:'retry',nextAttemptAt:w.Date.now()+60000}},{title:'Review fixture',year:'2001',catalogMatch:{state:'review',reason:'Two distinct film records',candidates:[]}},{title:'Series fixture',year:'2001',catalogMatch:{state:'unsupported',reason:'TV series: film-only checker',series:{id:111,title:'Series fixture'}}}];w.renderImportReview();
 const importPanel=w.document.getElementById('watchlist-import-review');assert.match(importPanel.textContent,/waiting to be identified/);assert.match(importPanel.textContent,/will retry/);assert.match(importPanel.textContent,/series retained/);assert.doesNotMatch(importPanel.textContent,/MATCH NEXT|unmatched titles/i);assert.equal(importPanel.querySelectorAll('.import-review-film').length,2,'Unprocessed and network-failed titles do not become manual-review tasks');
 w.testState.hub().watchlistUnmatched=originalPending;w.renderImportReview();
 w.eval('window.restoreStorageSave=StorageModel.save;StorageModel.save=()=>false;persistData("rewind-device-test",{manualNote:"Keep my note"});StorageModel.save=window.restoreStorageSave;');
 assert.equal(w.document.getElementById('storage-retry').hidden,false);assert.equal(w.document.getElementById('storage-recovery').hidden,false,'Device-save warning is visible at the top');assert.equal(w.document.getElementById('storage-backup').hidden,false,'Backup is immediately available');w.document.getElementById('storage-retry').click();assert.equal(w.document.getElementById('storage-retry').hidden,true);assert.equal(w.document.getElementById('storage-recovery').hidden,true,'Recovered storage warning clears');assert.equal(w.StorageModel.read(w.localStorage,'rewind-device-test').manualNote,'Keep my note','Device retry writes the latest pending data instead of discarding it');
 const archive={schema:'rewind-physical-shelf/1',editions:[{
  id:'custom-test',title:'Fixture VHS edition',format:'VHS',works:['Fixture feature'],
  extras:[{supplement_id:'fixture-extra',title:'Fixture documentary',type:'documentary',disc:'2',curated:true}]
 }]};
 w.indexedDB={open(){
  const request={result:{close(){},transaction(){
   const tx={objectStore(){return {get(){return {result:archive};}};}};
   setTimeout(()=>tx.oncomplete(),0);return tx;
  }}};
  setTimeout(()=>request.onsuccess(),0);return request;
 }};
 w.eval(fs.readFileSync(__dirname+'/../physical-shelf.js','utf8'));
 await wait();
 assert.equal(w.testState.hubInterface.hasPhysicalShelf(),true);
 const caseButton=w.document.querySelector('#edition-grid .bookcase-case');assert.ok(caseButton);caseButton.click();assert.equal(w.document.getElementById('edition-dialog').open,true);assert.match(w.document.getElementById('edition-dialog-body').textContent,/Fixture documentary/);w.document.getElementById('edition-close').click();assert.equal(w.document.getElementById('edition-dialog').open,false);
 assert.match(w.document.querySelector('#tonight-grid').textContent,/Fixture feature/);
 assert.match(w.document.querySelector('#tonight-grid').textContent,/Fixture documentary/);
 w.document.querySelector('[data-find-mode=oracle]').click();
 w.document.getElementById('picker-source').value='physical';
 w.document.getElementById('picker-cost').value='any';
 w.document.getElementById('pick-film').click();
 await wait();await wait();
 assert.match(w.document.querySelector('#picker-results .edition-suggestion').textContent,/Fixture documentary.*Disc 2.*Pull Fixture VHS edition/s);
 assert.equal(w.document.getElementById('feedback-seen').hidden,true);
 w.document.getElementById('pick-again').click();
 await wait();await wait();
 assert.match(w.document.querySelector('#picker-results .edition-suggestion').textContent,/Fixture feature.*Pull Fixture VHS edition/s);
 assert.equal(flowErrors.length,0,'Navigation has no runtime errors');
 console.log('Rewind hub flow: three shelves, source timeline, no vote floor, thresholds persist/sync, real price drops, stale checks, watched undo, inline search passed');
 await wait();await wait();dom.window.close();
})().catch(e=>{console.error(e);process.exit(1)});

assert.ok(fs.readFileSync(__dirname+'/../index.html','utf8').indexOf('id="browse-dismiss-bar"')>fs.readFileSync(__dirname+'/../index.html','utf8').indexOf('id="discover-more"'),'Bulk dismissal follows the browse results');
