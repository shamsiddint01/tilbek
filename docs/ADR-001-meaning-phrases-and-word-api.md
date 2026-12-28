# ADR-001: Meaning phrases and combined word API

**Status:** Proposed
**Date:** 2026-12-25
**Decider:** Shamsiddin

## Context

The database had every table of the BlackPearl diagram except `meaning_phrases`, which the diagram defines with only an `id`. The learner app also had to download whole tables to search or show a word, because `GET /words` has no filter or paging.

## Decisions

1. `meaning_phrases` gets the same columns as `collocations`: `meaning_id`, `value`, `normalized_value`, `notes`, `position`. **This is an assumption**, because the diagram does not say what the table stores.
2. New endpoints `GET /words/search` and `GET /words/:id/details`. The existing endpoints keep their responses, so current screens continue to work.
3. Search matches the start of a word or translation, not the middle.
4. The new endpoints require every permission that the separate endpoints require.

## Options considered

| Choice | Alternative | Why not |
|---|---|---|
| Prefix search with a normal index | Match anywhere with `pg_trgm` | Needs a PostgreSQL extension; can be added later |
| One details endpoint | Filters on each child endpoint | About ten requests for one word page |
| New search endpoint | Paging on `GET /words` | Would break the screens that expect a full array |

## Consequences

- The word page needs one request instead of several full lists.
- The migration gives the `meaning-phrase` permissions to roles that already have the matching `collocation` permissions.
- The learner app's dictionary page uses the two new endpoints. Its other screens still use the old ones.
