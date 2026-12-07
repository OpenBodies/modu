# Adoption: taking one part of Modu into your own build

This page is for a self-builder: someone who already has a companion setup of their own (their own core, brain, memory
or face) and wants to take one part of Modu without the rest. The interfaces between Modu's parts are the product. A
self-builder keeps their own core (their own web UI, backend and memory) and takes any one part. Modu hosts nothing:
every case here runs on the self-builder's own machine.

Each case says what you keep, what you take from Modu, the exact interface you plug into (the § numbers are sections of
[INTERFACES.md](INTERFACES.md)), what works today, and what does not work yet.

| Case | You take | Today |
|---|---|---|
| 1 | the face, over the body seam | works on the same origin; not across origins |
| 2 | the UI and skins, on your own core | works |
| 3 | the importer and the store, for your own app | works |
| 4 | your own agent as the brain | works for her chat turn; side calls still carry Modu's prompt |
| 5 | memory files, both ways | works |
| 6 | your agent writes his day and books his jobs | works |
| 7 | moving in from an official app | planned |
| 8 | your own brain behind the door | works; no network client for the door yet |

---

## 1. Your own UI and memory; Modu's face

**You keep:** your chat app, your model, your memory.
**You take:** Modu's VRM face (`face/index.html`).
**Interface:** the body-seam events, as JSON:
`{"type":"state","phase":"idle"|"listening"|"thinking"|"speaking"}` and
`{"type":"turn","speaker":"user"|"companion","name":…,"text":…,"emotion":"joy"|"sadness"|"anger"|"surprise"|"relief"|"neutral"}`.
They travel on the browser `BroadcastChannel("modu-body")`, same origin only. The shape is provisional.

**Works today**
- A page of yours on the face's origin drives the face over BroadcastChannel. In practice you serve a copy of
  `face/index.html` beside your app, with `app/vendor/three@0.185.1/` and `app/vendor/@pixiv/three-vrm@3.5.5/` at the same
  relative path (`../app/vendor/`; nothing is loaded from a CDN). Give it a VRM model of your own with `?model=<url>` or
  its file picker: no model file is in this repo.
- `window.moduFace.onEvent(ev)` also takes events directly.
- A body is handed your events unchanged, fields Modu does not know included.

**Not yet**
- A body on another origin cannot hear your app yet. BroadcastChannel never crosses origins, so your app at
  `localhost:5173` cannot move Modu's face at `127.0.0.1:8792`.
- A body that connects outward (an e-badge, for example) has nowhere to subscribe yet.

## 2. Your own core; Modu's UI and skins

**You keep:** your own core: a backend (Python, Node, anything), your own memory, your own model calls.
**You take:** Modu's phone UI (`app/index.html`), `app/words.txt`, and the skins (`app/skins/*.css` over the class names
in INTERFACES.md §4, the skin contract).
**Interface:** `window.ModuCore`, defined by `app/core.js` in the same page. The UI reaches the core only through that
one script tag and that one object, so that is where a core is swapped: you ship an adapter in place of `app/core.js`
that answers for your core. A host may pass its own `fetch` and `prefs` through `setEnv` (§1), or a shell through
`ModuShell` (§42).

A notice rule is told the kind of request being built (`words.kind`, §23); a core of your own that never states it gets
no phone-look notice at all. That is the price of keeping your own core.

**Works today:** with an adapter of the shape below, the Modu page, unchanged, runs on a core it cannot see. It boots on the demo path and on the real path
(contacts, then open his folder), shows your companion's history, and a line typed in Modu's chat box comes back as your
core's reply with its mood sticker. The UI awaits every core member that has to cross to your core.

### The adapter

No adapter is in this repo: you write your own. One that works has this shape.

- **Transport.** `POST /rpc` with `{"method": name, "args": [...]}`. The reply is
  `{"result", "error"?, "store", "contacts", "currentId", "pronouns", "events": [[name, data], …]}`: the result, the
  core's new state, and the events the call raised (`message`, `phase`, `memory`, `loaded`, `contacts`, `avatar`,
  `bridge`, `error`), which the adapter replays to the UI's `M.on` listeners in order. The same messages work over a
  local WebSocket. A core that speaks first (主动, a proactive message) needs a push channel: Server-Sent Events on
  `GET /events`, or the WebSocket.
- **Local members** (answered in the page, because the UI reads them synchronously, or because they are UI matters):
  `EMOTIONS`, `store` (a mirror, updated from every reply), `on`, `contacts`, `currentId`, `ephemeral` (forwarded, fire
  and forget), `current()`, `pronouns()`, `msgDate()`, `canPickFolder()` (always false), `phoneRoot()` (a token meaning
  "the core's own store"), `DEFAULT_SETTINGS`, `loadSettings()`, `saveSettings()`, `currentSettings()` (the page's
  chat settings, which 照片 uses when she picks 和聊天用同一个服务: an adapter answers its remembered ones, or leaves it out
  and photos fall back to `loadSettings()`), `ModuCore.version`.
- **Remote members** (async; arguments and results are JSON): `stageImport`, `saveImport`, `loadStaged`, `loadFromDir`,
  `loadDemo`, `appendToChat`, `loadContacts`, `openContact`, `removeContact`, `canOpenWithoutAsking`, `setAvatar`,
  `setPronouns`, `readMemory`, `deriveMemory`, `addMemory`, `editMemory`, `deleteMemory`, `testConnection`, `send`,
  `bridgeConnect`, and `records.commit` and `myRecords.commit` (§25).
- **Pure copies and state.** `newCard` is carried as a pure copy; `firstRunError`, `cardsRead`, `paramsRead` and
  `defaultsRead` are mirrored as state (each a promise that settles once the calls made so far are answered).
- **Files** cross as `{"$file": name, "type", "b64"}`. Folder and file handles never cross.

**What every `ModuCore` member the UI uses must be.** One of:

1. async, with JSON arguments and a JSON result (it becomes a remote member);
2. a pure function of data, such as text formatting (the adapter carries a copy, or better, it lives in the UI);
3. a synchronous read of state the core already reports (`store` fields, contacts), so the mirror answers it;
4. a member INTERFACES.md lists under "Members a core may leave out" (`plaza`, §39, `report`, "The report", and
   `chatEdit`, "消息操作": on a core without it the chat has no long-press menu), which the UI asks for with `in` before
   every use (`'report' in M ? M.report : null`) and whose absence it draws;
5. a member a core file adds that is built on `ModuCore`'s public face only (its header says so, and it reaches no core
   internals), such as `honors` (§40, `app/core/honor.js`, built on `myRecords` and `now`). The adapter loads Modu's own
   file unchanged, after itself, so the member runs in the page and what it stores crosses to your core through
   `myRecords`. For `honors`, your core answers `myRecords.list`, `get`, `put` and `commit` as §12 and §25 say
   (`commit`: a writer is required; a record that gives `rev` is written only when it is above the stored one, with that
   `rev`; else nothing is written and the stored record comes back). The file must come after `api.js` in
   `app/core/index.json`.

**Not yet, and points to watch**
- On a computer the UI itself opens the folder picker and hands the folder handle to the core. A handle cannot cross to
  another process, so the adapter answers `canPickFolder() = false` and the UI falls back to "the core keeps it"
  (`phoneRoot()`). Where his folder lives is then the core's choice.
- The UI passes its model settings, key included, with every `send()`. With a remote core the key would travel to it.
  Drop `key` in your adapter; the brain's settings belong to whichever side calls the model.
- `deleteMemory(it)` in the core finds the memory by object identity. Across a wire there is no identity, so send the
  item and match it by `file` on your core.

## 3. Only the importer and the store, for your own app

**You keep:** your app, your chat screen, your brain.
**You take:** Modu's 搬家: reading a c.ai or 酒馆 export (card PNG/JSON, chat JSONL, memory notes, 世界书, the
Summarize summary) and writing the companion folder (`card.json`, `card.png`, `chat.jsonl`, `memory/*.md`,
`manifest.json`).
**Interface:** `ModuCore.stageImport(files)` returns the staged import; `buildStoreFiles(staged)` returns the folder as
a map of path to text; `saveImport(staged, folderHandle)` writes it into a File System Access folder handle. The folder
layout is the lasting interface.

**Works today**
- `core.js` loaded without the Modu page reads a card, chat and memory files.
- `core.js` loads in a bare JS runtime (Node, Deno, a worker) and reads no browser global it needs at load. A host
  passes in fetch, the clock, storage and where settings are kept with `ModuCore.setEnv` (§1, "The host"); without
  IndexedDB the device's storage is kept in memory.
- `buildStoreFiles` gives the whole folder as data, with no page, browser storage or prompt.
- `chat.jsonl` stays 酒馆 format: a metadata line, then her messages exactly as exported.
- `card.json` holds exactly the card that was in the export.
- `saveImport` writes into a folder handle your app owns, and every file the manifest lists is there.

**Know this:** `saveImport` also loads the companion and adds him to Modu's contact list in that browser's IndexedDB
(unless `ephemeral` is set). The pure path (`buildStoreFiles`) does neither.

## 4. Your own agent as the brain

**You keep:** your agent (Claude Code, or another agent) with its own persona, its own memory, its own way of building
a prompt.
**You take:** Modu's UI, games and body seam.
**Interface:** the Brain link: `POST {endpoint}/chat/completions`, OpenAI style, called by
`ModuCore.send(text, settings)`. The reply may end in `[emotion: X]`.

**Works today**
- Pointing `settings.endpoint` at your agent works: a companion with no card gets your agent's replies through Modu's
  public `send()`.
- Your mood tag is read; a reply with no tag still shows, as neutral.
- The body seam carries your agent's turns, so the face follows.
- With `settings.assembly: 'none'`, Modu sends your agent the new message and a companion id, with no persona, user name
  or memory of Modu's, and the reply still reaches the UI and the seam.

**Not yet**
- The mood rule (`[emotion: X]`) is still added to the request: the reply format is sent even with `assembly: 'none'`.
- Side calls (the ones Modu makes outside her chat turn) ignore `assembly: 'none'` and still carry Modu's own prompt.
  To keep Modu out of them, use the door (case 8).

## 5. Memory files, both ways

**You keep:** your own app, which reads and writes memory as files.
**You take:** Modu's memory format, or you bring yours: one Markdown file per memory in `memory/`, with front matter
`kind`, `date` (YYYY-MM-DD), `to`, `source`, `confidence`, `voice`.
**Interface:** the files (`memory/*.md`), read by `readMemory` and written by `memoryBody` in core.js (§6). Front
matter written with `---` lines is read by nearly every tool as YAML (Obsidian, static site generators, most memory
tools).

**Works today**
- Every memory Modu writes is one `.md` file with a kind, an ISO date and the text.
- The front matter is YAML that Modu writes and reads; quoted values are read as values, without their quotes.
- An edit in Modu keeps every front-matter key it did not write, in place.
- The format is named, in each file and as `memory_format` in `manifest.json` (§6).
- Modu reads your memory files with or without front matter, with LF or CRLF line ends, and your memories reach the
  prompt.

## 6. Your agent writes his day and books his jobs

**You keep:** your own agent (an LLM loop on your server, a script, a planner), which decides what he does today and
when he should write to her.
**You take:** Modu's phone, his life and the one clock: status, 查手机, the window block, 主动, quiet hours, her limits.
**Interface:** the files and calls only, in their documented shapes: the record header (§25), `job/<id>.json` and
`jobs.add / handle` (§26, §37), `day/<YYYY-MM-DD>.json` and `day.put` (§27). Your agent may write the files straight
into his folder (a plain script, no Modu code at all), or call `ModuCore` from your own JavaScript.

**Works today**
- A day record your agent writes as a plain file drives his status: `personaState()`, the "Right now: …" line of his
  prompt, 查手机, with your busy slot and the slots ahead hidden until their time.
- Modu's life never sketches over a day another writer planned: a day put by another writer (writer not `life`, with
  slots) counts as planned, no sketch call is made, and your slots are kept. Modu still writes her part, his evening
  and the 3-day window around it, and `from` names your writer once life has written her part into it (§27).
- A job your agent books for him as a plain file (`owner: 'core'`, `kind: 'promise'`, `force`, a payload `text`) is run
  by Modu's clock under her limits and becomes his message at its time, one model call.
- From JavaScript: `day.put(record, { writer })` keeps your writer, a stale revision is refused (first writer wins),
  and a job of your own owner runs once when due through `jobs.handle(owner, fn)`.
- Your app reads everything back from disk as plain JSON with the record header.

**Who leads.** Whatever is set, a day another writer planned stays theirs: what he says in chat (a plan, a
`[promise: …]`) goes beside it, in `life/said-<day>.json` (`{ lines: [{ at, line, said_at }] }`), and your slots, writer
and rev are left alone. Your agent reads that file and decides. Her part and his evening are still written into the
record, as above, so a `rev` you send can be refused after those; a write with no `rev` takes the next one.
`settings.lead.day` (read with `ModuCore.lead('day')`) sets it for every day:

| `lead.day` | Modu plans days | Chat plans go | His life's model calls (posts, diary) |
|---|---|---|---|
| `'modu'` (default) | yes, except a day another writer made | into Modu's own days; beside theirs | yes |
| `'theirs'` | never | beside the day | yes (a past day's diary is still caught up) |
| `'off'` | never | nowhere | none: his life writes nothing |

`lead` is a developer setting with no screen in 设置. `settings.lead` is per device; one companion's own is set with
`minds.bind(id, { mind, lead: { day } })` (his record `mind/config.json`) and is read before the device's. A companion with
an outside mind (case 8) reads `'theirs'` unless his record says `'off'`.

**What someone with their own backend can choose today**

| Part | Control | Modu's side when it is theirs |
|---|---|---|
| The brain | `settings.endpoint`, `model` | Modu calls their address |
| Persona and prompt | `settings.assembly: 'none'` | only the reply format and her latest message are sent |
| Memory | `memorySource.use(source)`; knob `memory.daily` off | their recall fills the memory block; Modu's job stops |
| His day | `settings.lead.day` | above |
| 主动 (he writes first) | `saveReach({ on: false })`; 暂停 stops every side call | their jobs still run through `jobs.handle` |
| Style, world, text clean-up | a preset, 世界书, regex beside the card | hers replace Modu's default layer; they do not stack yet |

## 7. Moving in from the official ChatGPT, Claude or DeepSeek app (planned)

**Not yet:** the importer does not read these exports. A `conversations.json` in the ChatGPT shape or the Claude shape
stages nothing through `stageImport`: no companion and no messages.

**You keep:** the months of talk you had with an assistant in an official app, as that app's data export.
**You take:** Modu's phone, his folder, or only the importer (as in case 3).
**Interface:** the importer seam only: `stageImport(files)` → the staged import → `buildStoreFiles` / `saveImport`.
Nothing past the importer may know which app a companion came from, except as the `source` it reports.

**What it must do when it is built**
- Each app's real export goes in and the folder comes out, with `chat.jsonl` in 酒馆 format and her words unchanged.
- An export has many conversations and no character card, so she picks which one and who he is (as the c.ai app's
  `chooseCaiChat` does), and the card is made from what she says, never invented.
- A branched conversation (ChatGPT keeps a tree) comes in as the one line she saw.
- The source survives a reload. Today an unknown source reads back as `c.ai`.
- Nothing is sent to a model or leaves the page during the import.

## 8. Your own brain behind the door

**You keep:** the whole companion. His brain runs somewhere of yours and is his only brain: his words, his day, his
diary, his memory.
**You take:** Modu as his phone. Modu builds no prompt, calls no model and keeps no memory for him; it hands each moment
to his mind through the door and shows what he says. Her limits (暂停, quiet hours, her cap) stay on the phone.
**Interface:** a kind of mind registered with `ModuCore.minds.add(kind, make)` and bound to him with
`minds.bind(id, { mind })` (his record `mind/config.json`). The JSON that crosses is door 0.1: `manifest`, `turn`,
`poke`, `ask` (§38).
**Your own server:** you may stand your own server at the door's address; Modu's template (`server/home/`, §41) is one.

**Works today**
- His manifest is asked once.
- An `ask day` he refuses is kept (`door.asked('day', day)` gives `{ refused, why }`), no slot is made up, the phone says
  it with `door.refused.day`, and it is not asked again that day.
- Each message she writes goes as one `turn`, `from: chat`, `text` her exact words, and his answer is in the chat. Only
  her messages arrive as chat turns, once each, in order.
- A failed turn leaves her message marked unsent with no answer written; the retry on the clock's beat carries the same
  id and body, and one reply lands in the chat.
- A silence trigger sends one `poke`, `reason: tick`, with `cap_left` and `since_last`; "nothing" writes and books
  nothing.
- While 暂停 is on there is no `poke` and no phone-started `ask`; her messages still go as a `turn`. Inside her quiet
  hours there is no `poke` until they end.
- An app moment (代付 in 购物, the shop's own `askPay`) goes as one `turn`, `from: app:shop`, `text` `''`, the phone's
  line in `event.what`.
- He may answer `''` with `later`: her message shows 已读, and at its time one `poke` carries that id in `due`; it does
  not count against her cap.
- `ask diary` answered by him puts the entry in his day record, `writer: 'door'`. The kinds `diary` and `peek` are added
  by the page (`app/scheduler.js`) and by 查手机; the core names no app. Each post of his day is asked under its job's id,
  never the day's.
- No side call leaves the phone except through the door: `calls.list()` holds only door calls and refused ones. Modu's
  memory upkeep is off (no `ageout`, `consistency`, `memory` or `meaning` call, no memory file written). Nothing on the
  never-list crosses.
- A kind he does not list (`likes`) is never sent: `{ unsupported: true }`, the phone says it with `door.unsupported`,
  and the chat goes on.

**Not yet:** the door has no network client, so a server flavour of his mind that answers over MCP (an `input_required`
answer included) is not supported yet.
