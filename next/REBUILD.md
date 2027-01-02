# Rewind: product reset

## Evidence
The original README describes a personal shelf for films missed in theaters, with three questions: what can be watched now, what a rental costs, and what is worth waiting for. The user's iPhone capture on Jan 1, 2027 shows 265 saved titles, 52 included/free, 15 at their price, 177 needing a check, multiple open disclosures, and a 7,325-point vertical watchlist. These are a captured device state, not a current inventory or claim that 177 films are unavailable.

The previous consolidation hid and moved controls but retained a page populated by independent legacy scripts. CSS and JS both control visibility; flow.js moves old panels at runtime; the availability, card rendering, browser-state, recommendation and news systems all mutate the same DOM. A single film is expected to serve many jobs: market availability, pricing, release tracking, taste, physical editions, and TV progress. The screenshot demonstrates that a four-tab navigation alone cannot fix that architecture.

## Product rules
Rewind is a **personal film availability and decision service**, not a media database with a UI attached.
- Tonight: one genuinely actionable pick. A clear, factual explanation rather than an anthropomorphic oracle. Ready to play, known price, or honestly unknown.
- Watchlist: a short, compact title list. Ready, waiting, upcoming, all. The global rental budget is a preference, not a filter nested within another filter. A forthcoming date is distinct from a verified offer. Unchecked and stale titles must not be marketed as available.
- Shelf: editions and contained works, real cover art, special features. Ownership is strong evidence but not a claim to have watched or rated a film.
- Scout: actual findings, deadlines, and receipts, not imagined activity or usage. Do not surface a lead as acquired until verified.
- Source connections, recovery, backups, TV progress, music/games and old project tools remain available in the current app until deliberately migrated, not as daily controls.

## Clean implementation
The opt-in /next/ shell is written independently in native HTML, CSS and JavaScript. No imports of app.js, hub.js, flow.js, media.js, or the legacy CSS; no animation or mutation-observer UI rewriting. Existing small pure data models are reused for storage decoding, typed offer cost policy, date evidence, identity, taste matches and series detection. Navigation is a single renderer and one view state. Film details use one dialog. The watchlist uses compact rows rather than nested cards.
- Read-only same-origin access to existing compressed localStorage and the existing private IndexedDB shelf; authenticated GET only to the existing private shelf and Scout endpoints when those destinations are opened. The existing live app retains every write, alert, sync and refresh path. No migrations, new tokens, background timers, quota, publishing, account changes, or purchases.
- If no local watchlist is present, read the existing public catalog baseline and exact known matches; it has no live price evidence. No pretend available titles.
- Original prices, alerts and source records stay intact. Freshness uses the existing pure-model rules, including separate quote timestamps. A stale provider listing is unknown, never free. Exclude TV from default picks; season-specific access still needs the original TV flow.
- Current version is not yet a safe production replacement. First validate real-device prices against current Rewind, refine the visual layout and decide which existing write operations are necessary. Then extract a headless refresh/sync service, port write/undo/alert behavior one operation at a time, and verify data round-trips and release calendar parity before switching the default route. Never run the old and new checking workers concurrently.
- The preview does not initiate availability refreshes or imports, implement a new live Libib or Letterboxd access route, run full discovery, or offer full historical Scout pagination. For those functions, the current app remains the authoritative path.

## Acceptance
Original shell remains unchanged. Same-origin preview works with existing data. A saved film is shown once; explicit TV never wins a normal film pick. A stale or unknown quote cannot count as ready. A private shelf and Scout require existing auth or previously cached owner data. No user information is written or newly published by this preview. Automated fixture tests cover those facts. The preview remains an experimental route until Brandon approves the product direction.
