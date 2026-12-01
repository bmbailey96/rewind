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

  async function storedArchive(value) {
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const writing = value !== undefined;
        const tx = db.transaction('archive', writing ? 'readwrite' : 'readonly');
        const store = tx.objectStore('archive');
        const request = writing ? store.put(value, 'current') : store.get('current');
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

  function editionCard(edition) {
    const card = element('article', '', 'edition-card');
    const image = cover(edition);
    if (image) card.append(image);
    card.append(element('h4', edition.title), element('p', formatName(edition), 'offer-note'));
    if (['approximate', 'probable'].includes(edition.cover?.match)) {
      card.append(element('p', edition.cover.match === 'approximate' ? 'Approximate cover' : 'Probable cover match', 'offer-note'));
    }
    const details = element('details');
    const count = edition.extras.length;
    details.append(element('summary', count ? count + (count === 1 ? ' extra' : ' extras') + ' · Edition details' : 'Edition details'));
    details.addEventListener('toggle', () => {
      if (!details.open || details.children.length > 1) return;
      if (edition.detail) details.append(element('p', edition.detail));
      if (edition.works.length > 1) details.append(element('p', 'Contains ' + edition.works.join(' · ')));
      if (!count) details.append(element('p', edition.supplementStatus === 'published_no_supplements' ? 'No extras documented for this edition.' : 'No extras indexed for this edition.', 'offer-note'));
      for (const extra of edition.extras) details.append(extraDetails(extra));
    });
    const query = search.value.trim().toLowerCase();
    if (query && edition.extras.some(extra => extra.title.toLowerCase().includes(query))) details.open = true;
    card.append(details);
    return card;
  }

  function candidates() {
    return editions.flatMap(edition => {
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

  function matchingEditions() {
    const query = search.value.trim().toLowerCase();
    return editions.filter(edition =>
      (!format.value || format.value === formatName(edition)) &&
      (!query || [edition.title, ...edition.works, ...edition.extras.map(extra => extra.title)]
        .some(title => title.toLowerCase().includes(query))));
  }

  function render() {
    const matches = matchingEditions();
    grid.replaceChildren(...matches.slice(0, limit).map(editionCard));
    const extraCount = matches.reduce((count, edition) => count + edition.extras.length, 0);
    get('edition-count').textContent = matches.length + ' editions · ' + extraCount + ' indexed extras';
    more.hidden = matches.length <= limit;
  }

  function showArchive(rows) {
    editions = rows;
    limit = pageSize;
    dealt = new Set();
    format.replaceChildren(new Option('All formats', ''));
    for (const name of [...new Set(rows.map(formatName))].sort()) format.add(new Option(name, name));
    get('edition-content').hidden = false;
    legacy.hidden = false;
    legacy.open = false;
    get('edition-pick-result').replaceChildren();
    pick.disabled = !rows.some(edition => edition.extras.some(extra => extra.curated));
    render();
    window.dispatchEvent(new Event('rewind:physical-archive'));
  }

  for (const input of [search, format]) input.addEventListener(input === search ? 'input' : 'change', () => {
    limit = pageSize;
    render();
  });
  more.addEventListener('click', () => {
    const matches = matchingEditions();
    grid.append(...matches.slice(limit, limit + pageSize).map(editionCard));
    limit += pageSize;
    more.hidden = matches.length <= limit;
  });
  pick.addEventListener('click', () => {
    const picks = editions.flatMap(edition =>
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
      const rows = readArchive(archive);
      await storedArchive(archive);
      showArchive(rows);
      status.textContent = rows.length + ' editions imported with cover art and extras.';
    } catch (error) {
      status.textContent = error.message || 'Could not save the edition archive in this browser.';
    } finally {
      file.value = '';
      file.disabled = false;
    }
  });
  file.disabled = true;
  storedArchive().then(archive => {
    if (archive) showArchive(readArchive(archive));
  }).catch(() => {
    status.textContent = 'Could not open the saved edition archive in this browser.';
  }).finally(() => {
    file.disabled = false;
  });
})();
