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
| `space.js`, `space/` | Look of space | Film-style light and glow, planet surfaces, spacecraft, clouds and the opening flight. |
| `nature.js`, `nature/` | Nature | Eight landscapes with animals and weather, and two of the three opening journeys. |
| `cloud.js` | Cloud providers | One small interface; MemoryVerse cloud and S3-compatible storage today. |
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

## Cloud storage

Every new memory is kept in the browser first. Only what the owner chooses, or a kind they switch on, is copied to the cloud.

- **Save, restore, free up space, take out.** Freeing space reads the cloud copy back and compares its size before the local copy goes.
- **MemoryVerse cloud** works inside the Claude artifact, free during early access. The plain web version has no such backend yet.
- **My own storage** (web version only) talks straight to any S3-compatible bucket: R2, B2, Wasabi, MinIO, Amazon S3. The bucket needs a CORS rule for the site. The key stays in that browser's local storage, so use one limited to a single bucket.
- **Adding a partner:** write one function in `cloud.js` returning `docs, setDoc, delDoc, put, get, del, url, usage`. Nothing else changes. Google Drive, OneDrive and Dropbox each need a registered app first.
- No billing exists. `PLAN` in `cloud.js` is only the label shown.
- Files are not end-to-end encrypted by the app.

## Nature and hard memories

The opening rotates between galaxies, a living Earth (sea, ice, forest, dinosaurs) and storms (storm, tsunami, volcano, snowstorm). Step inside uses the same landscapes, matched to the memory or chosen by hand. A memory the owner marks as hard moves to the Stormy days planet; the app never decides that itself, and hard memories stay out of On this day and yearly recaps. Everything in `nature/` is generated by `tools/nature/`.

## Space imagery

One opening is a 19-second flight between galaxies, into one spiral, through its clouds and home to the planets. Skip it, replay it, or turn it off in Settings. It does not play when the device asks for reduced motion.

- Galaxies, sky, clouds and planet maps are generated by `tools/space/gen.c`. The saucer and asteroids are built in Blender by `tools/space/ufo.py`.
- The International Space Station, Hubble, James Webb and Voyager models come from [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), simplified for phones by `tools/space/opt.py`. NASA does not endorse this app.
- About 14 MB in all, fetched as needed. Slow devices get lower resolution automatically.

## Games

**Play** opens [Dhamaal](https://dhamaal.playdhamaal.workers.dev/), a separate party-games app for adults (18+). It opens outside MemoryVerse and receives no memories. To change the address, edit `GAMES` in `app.js`.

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
