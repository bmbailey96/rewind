# Rewind consolidation audit

## Scope and goals

Audit the film interface, startup refresh, collection and watchlist routing, preference controls, recommendation selection, physical inventory, browser storage and network integration boundaries. Preserve film history, price alerts, actual price evidence, release/calendar tracking, imported editions, Scout and other media projects. No migration or deletion of private records.

## Findings and changes

| Area | Finding | Change |
|---|---|---|
| Navigation | Discovery submodes, collection drawer, separate calendar and Scout links competed for the same work. | Four visible film destinations: Tonight, Watchlist, My Shelf, Scout. Calendar is an action on Watchlist. Film discovery/news remain accessible from Tonight. |
| Watchlist | Price limits, price filters, sort, updates, and check progress were nested across multiple controls. | Search and availability directly on Watchlist, contextual calendar, history outside Filters, rental limit in Settings. Existing included/free, at/below budget, higher prices, unreleased, and other verified groups retain their logic. |
| Settings | Local preference, manual import, account recovery, developer source links and service choices were peers. | Three everyday groups (account/sources, streaming/rental limit, notifications) plus one maintenance disclosure. Existing import/export and recovery controls retain original IDs and behavior. |
| Recommendation pool | Fixed source truncation (12 saved, 8 owned, 8 discovery, 4 rewatch) occurred before full selection. Physical archive was five films and five extras drawn randomly. | Prerank the full eligible locally available pool using cached personal evidence and specific interests; shortlist with source diversity before the bounded network checks. All eligible shelf titles/curated extras participate in the local prerank. Exact unique contained-work matches can add positive affinity. |
| Medium | Saved TV series were always appended to the Oracle pool; a title selected as a film could actually be a season/series. | Movie-oriented picker excludes series by default. Explicit TV source preserves series recommendation access. Browse and the Watchlist retain mixed media. |
| Recommendation explanation | The technical evidence report opened by default. | A concise evidence-based reason is shown; score comparison/weather and other receipts remain under Why this pick. No invented mood or availability. |
| Background refresh | Manual deferral exposed an Apply prompt every time new background results arrived even with no meaningful action required. | Coalesce pending repaint jobs and apply automatically after scrolling is idle, preserving visible card offset; wait while a dialog is open. |
| Diary | Focus handler compared a timestamp that was never updated, allowing repeated diary checks after every focus. | Record attempt time; retain the existing 30-minute client focus interval and automatic server refresh. Manual refresh still works. |
| Shelf | Refreshing an unchanged snapshot could redraw/reorder the shelf and reset filtering. | No redraw on unchanged manifest; 15-minute check interval while returning to active view. Explicit refresh still available. Cover image shelf routes directly to existing edition/extra details, archived records opt in. |
| Storage | Multiple legacy localStorage keys and the existing private Gist merge support local/offline persistence and remote changes. | Preserve keys and merge contracts rather than risking destructive migrations; keep data private. |
| API boundaries | Price, availability, release horizon, calendar, diary, Scout, shelf and other media sources have different access, schedules and failure behavior. | No additional scheduler, polling endpoint, service login, token, or database. Reuse endpoints and their separate freshness/provenance requirements. |

## What is not a merger

Rewind does not have a licensed live mirror of the entire Letterboxd watchlist, private diary or Libib catalog. Libib is a dated owner-authenticated snapshot; diary sync is the public incremental feed. Existing authenticated shelf and Scout stores stay private and independent of the public site shell. Price filters still require verified offers; an unknown price is not a free or affordable film. Gist sync and a private shelf snapshot serve different roles and must not be combined by putting large cover archives or credentials in the Gist.

The picker is not an exhaustive worldwide search across any possible streaming/YouTube/physical content. Its inexpensive full-pool local rank feeds a maximum of 32 detailed standard candidates, plus a source-diverse shortlist of up to 24 physical entries using existing local evidence. Candidate quality is still limited by imported data/metadata discovery; no new API spend or TV hydration on normal movie picks. The later rank has the existing capped context heuristic, not a prediction of enjoyment.

## Regression gates

Check navigation and legacy links, hidden-vs-visible settings, release and price bands, stale price checks, per-film alert state, backup controls, media scope, scroll-anchor preservation, source-diverse candidate ranking, archive detail/extra access and snapshot privacy. The existing workflow remains the deployment gate. Do not overwrite the user's private data or silently remove old controls.
