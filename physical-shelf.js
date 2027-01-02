(() => {
  const shelf = document.getElementById('edition-shelf');
  if (!shelf) return;

  const get = id => document.getElementById(id);
  const file = get('edition-import');
  const search = get('edition-search');
  const format = get('edition-format');
  const status = get('edition-status');
  const grid = get('edition-grid');
  const more = get('edition-more');
  const pick = get('edition-extra-pick');
  const legacy = get('edition-legacy');
  const pageSize = 36;
  const formatName = edition => edition.format || 'Format unverified';
  let editions = [];
  let limit = pageSize;
  let dealt = new Set();
  let shuffleOrder = null;
  const dialog = get('edition-dialog');
  let opener = null;
  let localArchive, remoteArchive, syncing, lastCheck=0;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function readArchive(value) {
    if (value?.schema !== 'rewind-physical-shelf/1' || !Array.isArray(value.editions) || !value.editions.length) {
      throw new Error('Choose a Rewind physical shelf JSON file.');
    }
    const ids = new Set();
    for (const edition of value.editions) {
      if (!edition?.id || typeof edition.title !== 'string' || ids.has(edition.id) ||
          !Array.isArray(edition.works) || edition.works.some(title => typeof title !== 'string') ||
          !Array.isArray(edition.extras) || edition.extras.some(extra =>
            !extra?.supplement_id || typeof extra.title !== 'string')) {
        throw new Error('The archive has a missing or duplicate edition record.');
      }
      ids.add(edition.id);
    }
    return value.editions.sort((a, b) => a.title.localeCompare(b.title));
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('rewind-physical-shelf', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('archive');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function storedArchive(value, key = 'current') {
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const writing = value !== undefined;
        const tx = db.transaction('archive', writing ? 'readwrite' : 'readonly');
        const store = tx.objectStore('archive');
        const request = writing ? store.put(value, key) : store.get(key);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  function cover(edition) {
    if (!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(edition.cover?.image || '')) return null;
    const image = element('img');
    image.src = edition.cover.image;
    image.alt = edition.title + ' cover';
    image.loading = 'lazy';
    image.decoding = 'async';
    return image;
  }

  function extraDetails(extra, showReason = false) {
    const row = element('article', '', 'edition-extra');
    row.append(element('strong', extra.title));
    const metadata = [
      extra.type?.replaceAll('_', ' '),
      extra.runtime_minutes ? extra.runtime_minutes + ' min' : '',
      extra.disc ? 'Disc ' + extra.disc : '',
      extra.verification
    ].filter(Boolean);
    row.append(element('p', metadata.join(' · '), 'offer-note'));
    if (showReason && extra.recommendation_reason) row.append(element('p', extra.recommendation_reason));
    if (/^https?:\/\//i.test(extra.source_url || '')) {
      const link = element('a', 'Source');
      link.href = extra.source_url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      row.append(link);
    }
    return row;
  }

  function editionCard(edition, expanded = false) {
    const card = element('article', '', 'edition-card');
    const image = cover(edition);
    if (image) card.append(image);
    card.append(element('h4', edition.title), element('p', formatName(edition), 'offer-note'));
    if (edition.ownershipStatus === 'archive-only') card.append(element('p', 'Archived; not on the current Libib export', 'offer-note'));
    if (['approximate', 'probable'].includes(edition.cover?.match)) {
      card.append(element('p', edition.cover.match === 'approximate' ? 'Approximate cover' : 'Probable cover match', 'offer-note'));
    }
    const details = element('details');
    const count = edition.extras.length;
    details.append(element('summary', count ? count + (count === 1 ? ' extra' : ' extras') + ' · Edition details' : 'Edition details'));
    const populate = () => {
      if (details.children.length > 1) return;
      if (edition.detail) details.append(element('p', edition.detail));
      if (edition.libib?.notes && edition.libib.notes !== edition.detail) details.append(element('p', edition.libib.notes));
      if (edition.works.length > 1) details.append(element('p', 'Contains ' + edition.works.join(' · ')));
      if (!count) details.append(element('p', edition.supplementStatus === 'published_no_supplements' ? 'No extras documented for this edition.' : 'No extras indexed for this edition.', 'offer-note'));
      for (const extra of edition.extras) details.append(extraDetails(extra));
    };
    details.addEventListener('toggle', () => {if(details.open)populate();});
    const query = search.value.trim().toLowerCase();
    if (expanded || (query && edition.extras.some(extra => extra.title.toLowerCase().includes(query)))) {details.open = true;populate();}
    card.append(details);
    return card;
  }

  function candidates() {
    return editions.filter(edition => edition.ownershipStatus !== 'archive-only').flatMap(edition => {
      const offer = { kind: 'physical', format: formatName(edition) };
      const status = { offers: [offer], physical: true, stale: false };
      const works = edition.works.length ? edition.works : [edition.title];
      return [
        ...works.map((title, index) => ({
          id: 'edition:' + edition.id + ':' + index, title,
          archiveEdition: edition, availabilitySnapshot: status
        })),
        ...edition.extras.filter(extra => extra.curated).map(extra => ({
          id: 'extra:' + extra.supplement_id, title: extra.title,
          archiveEdition: edition, archiveExtra: extra, runtime: extra.runtime_minutes,
          overview: extra.recommendation_reason, availabilitySnapshot: status
        }))
      ];
    });
  }

  function suggestionCard(movie) {
    const card = element('article', '', 'edition-card edition-suggestion');
    const edition = movie.archiveEdition;
    const image = cover(edition);
    if (image) card.append(image);
    const body = element('div', '', 'edition-suggestion-body');
    body.append(element('p', movie.archiveExtra ? 'Extra on your shelf' : 'Film on your shelf', 'offer-note'));
    if (movie.archiveExtra) body.append(extraDetails(movie.archiveExtra, true));
    else body.append(element('h4', movie.title));
    body.append(element('p', 'Pull ' + edition.title + ' · ' + formatName(edition), 'offer-note'));
    card.append(body);
    return card;
  }

  window.RewindPhysicalShelf = { candidates, suggestionCard, hasEditions: () => editions.length > 0 };

  function pullEdition(edition, trigger) {
    opener=trigger || document.activeElement;
    dialog.setAttribute('aria-label',edition.title+' edition details');
    get('edition-dialog-body').replaceChildren(editionCard(edition,true));
    if(!dialog.open)dialog.showModal();
    get('edition-close').focus();
  }

  function bookcaseTile(edition) {
    const slot=element('article','','bookcase-slot');
    const button=element('button','','bookcase-case');
    button.type='button';
    button.dataset.format=/VHS/i.test(formatName(edition))?'vhs':/4K/i.test(formatName(edition))?'uhd':/Blu-ray/i.test(formatName(edition))?'bluray':/DVD/i.test(formatName(edition))?'dvd':'other';
    button.setAttribute('aria-label',edition.title+' · '+formatName(edition)+(edition.ownershipStatus==='archive-only'?' · Archived':''));
    button.title=edition.title;
    const title=element('span',edition.title,'bookcase-case-title');
    const image=cover(edition);
    if(image){image.alt='';button.append(image);}else button.append(element('span',edition.title,'bookcase-placeholder'));
    if(image)button.append(title);
    if(edition.ownershipStatus==='archive-only')button.append(element('span','Archived','bookcase-archive-label'));
    button.onclick=()=>pullEdition(edition,button);
    slot.append(button);
    return slot;
  }

  function matchingEditions() {
    const query = search.value.trim().toLowerCase();
    const matches=editions.filter(edition =>
      (get('edition-archived').checked || edition.ownershipStatus!=='archive-only') &&
      (!format.value || format.value === formatName(edition)) &&
      (!query || [edition.title, ...edition.works, ...edition.extras.map(extra => extra.title)]
        .some(title => title.toLowerCase().includes(query))));
    if(shuffleOrder)matches.sort((a,b)=>(shuffleOrder.get(a.id)??Infinity)-(shuffleOrder.get(b.id)??Infinity));
    return matches;
  }

  function render() {
    const matches = matchingEditions();
    grid.replaceChildren(...matches.slice(0, limit).map(bookcaseTile));
    const extraCount = matches.reduce((count, edition) => count + edition.extras.length, 0);
    get('edition-count').textContent = matches.length + ' editions · ' + extraCount + ' indexed extras';
    if(!matches.length)grid.append(element('p','No matching editions.','bookcase-empty'));
    more.hidden = matches.length <= limit;
  }

  function showArchive(rows) {
    editions = rows;
    shuffleOrder = null;get('edition-shuffle').textContent='SHUFFLE';
    limit = pageSize;
    dealt = new Set();
    format.replaceChildren(new Option('All formats', ''));
    for (const name of [...new Set(rows.map(formatName))].sort()) format.add(new Option(name, name));
    get('edition-content').hidden = false;
    legacy.hidden = false;
    legacy.open = false;
    get('edition-pick-result').replaceChildren();
    pick.disabled = !rows.some(edition => edition.ownershipStatus !== 'archive-only' && edition.extras.some(extra => extra.curated));
    render();
    window.dispatchEvent(new Event('rewind:physical-archive'));
  }

  for (const input of [search, format]) input.addEventListener(input === search ? 'input' : 'change', () => {
    limit = pageSize;
    render();
  });
  get('edition-archived').addEventListener('change',()=>{limit=pageSize;render();});
  get('edition-shuffle').addEventListener('click',()=>{
    if(shuffleOrder){shuffleOrder=null;get('edition-shuffle').textContent='SHUFFLE';}
    else{
      const shuffled=editions.map(e=>e.id);
      for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
      shuffleOrder=new Map(shuffled.map((id,i)=>[id,i]));get('edition-shuffle').textContent='A–Z';
    }
    limit=pageSize;render();
  });
  get('edition-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{get('edition-dialog-body').replaceChildren();opener?.focus();});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  more.addEventListener('click', () => {
    const matches = matchingEditions();
    grid.append(...matches.slice(limit, limit + pageSize).map(bookcaseTile));
    limit += pageSize;
    more.hidden = matches.length <= limit;
  });
  pick.addEventListener('click', () => {
    const picks = editions.filter(edition => edition.ownershipStatus !== 'archive-only').flatMap(edition =>
      edition.extras.filter(extra => extra.curated).map(extra => ({ edition, extra })));
    let available = picks.filter(({ extra }) => !dealt.has(extra.supplement_id));
    if (!available.length) {
      dealt.clear();
      available = picks;
    }
    const choice = available[Math.floor(Math.random() * available.length)];
    if (!choice) return;
    dealt.add(choice.extra.supplement_id);
    const result = get('edition-pick-result');
    result.replaceChildren(extraDetails(choice.extra, true), element('p', 'Pull ' + choice.edition.title));
  });
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.disabled = true;
    status.textContent = 'Reading edition archive…';
    try {
      const archive = JSON.parse(await selected.text());
      readArchive(archive);
      await storedArchive(archive);
      localArchive = archive;
      showCombined();
    } catch (error) {
      status.textContent = error.message || 'Could not save the edition archive in this browser.';
    } finally {
      file.value = '';
      file.disabled = false;
    }
  });
  function showCombined() {
    const local=localArchive?readArchive(localArchive):[];
    if(!remoteArchive){
      if(local.length){showArchive(local);status.textContent=local.length+' editions saved on this device.';}
      return;
    }
    const remote=readArchive(remoteArchive);
    const byId=new Map(local.map(e=>[e.id,e]));
    const used=new Set();
    const rows=remote.map(e=>{
      const old=byId.get(e.id);
      if(!old)return e;
      used.add(old.id);
      const extras=new Map(e.extras.map(x=>[x.supplement_id,x]));
      for(const x of old.extras)extras.set(x.supplement_id,x);
      return {...e,...old,title:e.title,libib:e.libib,ownershipStatus:e.ownershipStatus,extras:[...extras.values()],works:[...new Set([...e.works,...old.works])],cover:old.cover?.image?old.cover:e.cover};
    });
    for(const old of local)if(!used.has(old.id))rows.push({...old,ownershipStatus:'archive-only'});
    rows.sort((a,b)=>a.title.localeCompare(b.title));
    showArchive(rows);
    const archived=rows.filter(e=>e.ownershipStatus==='archive-only').length;
    status.textContent=remoteArchive.manifest.confirmed+' Libib editions · snapshot '+remoteArchive.manifest.date+(archived?' · '+archived+' older archive record(s), retained':'');
  }
  const endpoint='/.netlify/functions/shelf-feed';
  async function refresh(force=false){
    if(syncing)return syncing;
    if(!force&&Date.now()-lastCheck<900000)return;
    let token;try{token=localStorage.getItem('rewind-gh-token');}catch{}
    if(!token){if(!remoteArchive&&!localArchive)status.textContent='Connect Rewind in Settings to load your private shelf.';return;}
    lastCheck=Date.now();
    const button=get('edition-sync');
    syncing=(async()=>{
      button.disabled=true;
      try{
        const request=async(url)=>{const r=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store'});if(!r.ok)throw new Error('Shelf connection unavailable ('+r.status+')');return r.json();};
        const manifest=await request(endpoint);
        if(!manifest.snapshot||!Number.isInteger(manifest.parts)||manifest.parts<1||manifest.parts>32)throw new Error('Invalid shelf manifest');
        if(remoteArchive?.manifest?.snapshot===manifest.snapshot){status.textContent=manifest.confirmed+' Libib editions · snapshot '+manifest.date+(editions.some(e=>e.ownershipStatus==='archive-only')?' · older archive records retained':'');return;}
        status.textContent='Loading private shelf…';
        const rows=[];
        for(let i=0;i<manifest.parts;i++){
          const p=await request(endpoint+'?snapshot='+encodeURIComponent(manifest.snapshot)+'&part='+i);
          if(p.snapshot!==manifest.snapshot||p.part!==i||!Array.isArray(p.editions))throw new Error('Shelf changed during download. Try again.');
          rows.push(...p.editions);
        }
        const archive={schema:'rewind-physical-shelf/1',manifest,editions:rows};
        readArchive(archive);
        if(rows.length!==manifest.count||rows.filter(e=>e.ownershipStatus==='confirmed').length!==manifest.confirmed)throw new Error('Incomplete shelf download');
        await storedArchive(archive,'remote');remoteArchive=archive;
        showCombined();
      }catch(error){status.textContent=(remoteArchive?'Saved shelf '+remoteArchive.manifest.date+' · ':localArchive?'Local shelf retained · ':'')+error.message;}
      finally{button.disabled=false;syncing=null;}
    })();
    return syncing;
  }
  file.disabled=true;
  Promise.all([storedArchive(),storedArchive(undefined,'remote')]).then(([local,remote])=>{
    localArchive=local;remoteArchive=remote?.manifest?remote:null;showCombined();
  }).catch(()=>{status.textContent='Could not open the saved edition archive in this browser.';}).finally(()=>{
    file.disabled=false;refresh();
  });
  get('edition-sync').addEventListener('click',()=>refresh(true));
  for(const id of ['gh-connect-btn','gh-sync-now-btn'])get(id)?.addEventListener('click',()=>refresh(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();

