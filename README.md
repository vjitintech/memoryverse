# MemoryVerse

A personal 3D universe of memories. Every year is a planet coloured by that year's own photos.
This repository holds Layer A, the browser universe (Phase 1, plus parts of Phases 2 to 4).

## Three independent engines

| File | Engine | Job |
|---|---|---|
| `universe.js` | Experience | Three.js scene: galaxy, planets, threads, portals, memory worlds. Knows nothing about AI or storage. |
| `engine.js` | AI memory and sync | Import, SHA-256 duplicate check, dates and GPS, thumbnails, storage, AI reading queue, search, companion. Knows nothing about 3D. |
| `capsule.js` | Passing on | Memory capsules: a ZIP with `memoryverse.json` and the originals, optionally locked with AES-GCM. |
| `faces.js`, `faces-*.json` | People | Compares faces on the device, only when switched on. Library and models: [@vladmandic/face-api](https://github.com/vladmandic/face-api) 1.7.15, MIT licence; the JSON files are its weights, re-encoded. |
| `voice.js` | Voice | Speaks with the device's own voices (Web Speech API) in English and ten Indian languages. No voice service or key. |
| `game/` | Game | The Last Rememberers. `stage.js` draws, `script.js` holds the dialogue, `game.js` holds rules, controls and joining. Loaded only when somebody plays. |
| `app.js`, `index.html` | Interface | Joins the two. |
| `sample.js` | Sample data | Fictional universe, drawn in code and never saved. |

Rendering never waits for AI: a memory appears as soon as its file is read, pulses while unread, and gains detail later.

## Run it

```
python3 -m http.server 8000
```

Open http://localhost:8000. Outside the Claude artifact host there is no AI: memories are kept in
that browser (IndexedDB) and Ask becomes a plain search. The host services are all reached through
`claude.use(...)` in `engine.js`; that is the seam where FastAPI, PostgreSQL + pgvector and S3 go.

## Details, capture and passing on

- **Own words win.** People, place and occasion come from the owner's
  words (typed or spoken) and are labelled that way. AI text never overwrites them.
- **Capture** takes the description first, then opens the camera or recorder and attaches the words.
- **People** are named once by the owner, then matched on the device in other photos, videos and album pages. Only new faces
  are asked about; doubtful ones are asked as a question. Claude is never asked who someone is. Face patterns are stored in
  the owner's private space, never enter a capsule, and can be erased in Settings.
- **Occasions:** an upload is split by day and time, described once per occasion, and later uploads can reuse an occasion.
- **Own voice:** a recording can be attached to any memory and plays instead of the device voice.
- **Albums:** a picture PDF can be turned into photos that keep its words, occasion and date.
- **Living sky:** comets, meteors, a station, a UFO, lightning and dust; a black hole swallows removed and deleted memories.
  Off with the reduced-motion setting or in Settings.
- **Voice** uses the best voice installed on the device. Voices that send text to the internet are labelled and never
  picked automatically. Claude writes stories and answers in the chosen language where it is available.
- **Remove** takes a memory out of the universe and can be undone; it stays under Removed memories until put back.
- **Delete** erases MemoryVerse's copy for good. On a computer running the plain web version in Chrome or Edge it can also
  delete the original file, after checking its fingerprint. A web page cannot delete from a phone's gallery, so it lists
  what to delete there; that step needs the native app.
- **Pass on** copies memories to any other MemoryVerse. One capsule file opens on any number of devices; everything
  in it is validated on arrival, and duplicates are recognised by file fingerprint.

## The game: The Last Rememberers

Press **Play**. Chapter 1 is five levels (treasure hunt, virus battle, run, Living Board battle, the Hollow), then endless generated levels with a boss every tenth.

- Six original heroes. One to four players take turns on one device; a player alone gets a companion.
- Powers come from answering questions about your own memories. With too few memories, a rune puzzle is used instead.
- The game only reads memories. It never edits or removes one. Turn off "Use this memory in the game" on any memory to keep it out.
- Dialogue is spoken automatically with the device's own voices, with subtitles, in English, Telugu and Hindi. Other languages are translated once by Claude where it is available.
- Several phones can play together only inside Claude, where the page's live `room` is available. The web version needs its own server for this.
- Each hero is about 5 MB and is downloaded the first time it is used.

Credits: bodies from [MakeHuman](https://github.com/makehumancommunity/makehuman) and MPFB assets (CC0). Movements from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), created with funding from NSF EIA-0196217. The hero builder is in `tools/heroes/` and needs those two asset sets downloaded beside it.

## Feature status

IDs refer to the MemoryVerse feature catalogue.

| Area | Working | Partly | Not started |
|---|---|---|---|
| Core (001-008) | 001, 002, 004, 005 | 003 stylised worlds; 007 no VR; 008 no music | 006 |
| Ingestion (009-022, plus in-app capture) | 009-012, 014, 017-019, 021, 022 | 013 PDF and text only; 016 by choosing files; 020 events, not albums | 015 |
| Navigation (023-034) | 023, 024, 026-032, 034 | 025 events shown as threads; 033 set journeys | |
| Realistic experience (035-044) | 037, 043 | 035, 038-042 | 036, 044 |
| Companion (045-056) | 046, 047, 049-051, 056 | 045 no avatar; 048 not recordings; 052; 053 stop only; 054 | 055 |
| Storytelling (057-066) | 060, 063, 065 | 057, 062, 064 | 058, 059, 061, 066 |
| Family (067-074) | | 068, 073 by passing on chosen memories | 067, 069-072, 074 |
| Personalisation (075-085) | 078, 082, 083 | 077; 080 stories and answers, not the interface; 081 captions and keyboard | 075, 076, 079, 084, 085 |
| Privacy (086-096) | 086, 088, 089, 092, 093, 095, 096 | 087 host-managed encryption; 091 by capsule | 090, 094 |
| Continuous universe (097-108) | 097, 100, 101, 103-107 | 098, 099 when files are chosen; 108 | 102 |

## Known limits

- A web page cannot watch a phone's gallery. Automatic background sync needs a native app.
- Photos and documents up to 32 MB; videos and recordings up to 400 MB. Recordings and videos over 32 MB stay in the
  browser where they were added. Recordings are not transcribed.
- Capsules are carried by the person (AirDrop, Quick Share, cable, email). Direct account-to-account delivery needs a backend.
- WebGL only; WebGPU is not used yet.
- Frame rate is adaptive but has not been measured on real phones.
- Semantic search uses the companion, not embeddings.
