# MemoryVerse

A personal 3D universe of memories. Every year is a planet coloured by that year's own photos.
This repository holds Layer A, the browser universe (Phase 1, plus parts of Phases 2 to 4).

## Three independent engines

| File | Engine | Job |
|---|---|---|
| `universe.js` | Experience | Three.js scene: galaxy, planets, threads, portals, memory worlds. Knows nothing about AI or storage. |
| `engine.js` | AI memory and sync | Import, SHA-256 duplicate check, dates and GPS, thumbnails, storage, AI reading queue, search, companion. Knows nothing about 3D. |
| `app.js`, `index.html` | Interface | Joins the two. |
| `sample.js` | Sample data | Fictional universe, drawn in code and never saved. |

Rendering never waits for AI: a memory appears as soon as its file is read, pulses while unread, and gains detail later.

## Run it

```
python3 -m http.server 8000
```

Open http://localhost:8000. Outside the Claude artifact host there is no storage, AI or voice, so
imports last for one visit and Ask becomes a plain search. The host services are all reached through
`claude.use(...)` in `engine.js`; that is the seam where FastAPI, PostgreSQL + pgvector and S3 go.

## Feature status

IDs refer to the MemoryVerse feature catalogue.

| Area | Working | Partly | Not started |
|---|---|---|---|
| Core (001-008) | 001, 002, 004, 005 | 003 stylised worlds; 007 no VR; 008 no music | 006 |
| Ingestion (009-022) | 009-012, 014, 017-019, 021, 022 | 013 PDF and text only; 016 by choosing files; 020 events, not albums | 015 |
| Navigation (023-034) | 023, 024, 026-032, 034 | 025 events shown as threads; 033 set journeys | |
| Realistic experience (035-044) | 037, 043 | 035, 038-042 | 036, 044 |
| Companion (045-056) | 046, 047, 049-051, 056 | 045 no avatar; 048 not recordings; 052; 053 stop only; 054 | 055 |
| Storytelling (057-066) | 060, 063, 065 | 057, 062, 064 | 058, 059, 061, 066 |
| Family (067-074) | | | all |
| Personalisation (075-085) | 082, 083 | 077; 081 captions and keyboard | 075, 076, 078-080, 084, 085 |
| Privacy (086-096) | 086, 088, 092, 093, 095, 096 | 087 host-managed encryption | 089-091, 094 |
| Continuous universe (097-108) | 097, 100, 101, 103-107 | 098, 099 when files are chosen; 108 | 102 |

## Known limits

- A web page cannot watch a phone's gallery. Automatic background sync needs a native app.
- 32 MB per file. Recordings stay in the browser where they were added and are not transcribed.
- WebGL only; WebGPU is not used yet.
- Frame rate is adaptive but has not been measured on real phones.
- Semantic search uses the companion, not embeddings.
