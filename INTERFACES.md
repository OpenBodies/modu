# INTERFACES.md: every seam in Modu, in one place

This page lists every seam in Modu: how its parts talk to each other. The parts talk only through what is
listed here; anything not listed is private to its part and may change at any time. A self-builder can take
one part and keep the rest of their own: see [ADOPTION.md](ADOPTION.md).

## The one rule: contracts only grow

| You may | You may not |
|---|---|
| add a function, an event, a field, a class name, a token, a record type | rename, remove or repurpose anything listed here |
| add an alias when a better name comes along (the old name keeps working) | change what an existing field means, or its type |
| make a parser more lenient | make a parser stricter (old files and old replies must still load) |
| bump the minor version (0.2 → 0.3) when you add | bump the major version: a major version is a deliberate break |

This is the default. Before the public open, a contract with a logical issue or limitation may be revised,
as a deliberate act. A change to an interface changes this page at the same time.

**Status words used below:** **live** = in the code today; **provisional** = in the code, but it may still
grow (it still only grows); **planned** = agreed shape, not in the code yet; it is built exactly as written here.

## The interfaces at a glance

| # | Interface | Version | Status | Where it lives |
|---|---|---|---|---|
| 1 | Core API (`window.ModuCore`) | core 0.9 | live | `app/core.js` (the join of `app/core/*.js`) |
| 2 | Core events (`ModuCore.on`) | core 0.3 | live | `app/core.js` `emit()` |
| 3 | Words (`words.txt`) | words 0.3 | live | `app/words.txt`, `app/words.en.txt`; `window.ModuWords` in `app/screens/words.js` |
| 4 | Skin contract | skin 0.3 | live | `app/layout.css`, `app/skins/<id>.css`, `app/index.html` (markup) and `app/screens/` |
| 5 | Store folder + `manifest.json` | store 0.2 | live | his folder, or `VDir` on a phone |
| 6 | Memory files | memory 0.4 | live | `memory/*.md` |
| 7 | Reply format (what the model writes) | reply 0.4 (`[看到: …]`, her photo: reply 0.5, provisional) | live | `BUBBLE_RULE`, `EMOTION_RULE`, `INNER_RULE`, `NO_REPLY_RULE`, `NEXT_RULE`, `PROMISE_RULE`, `ACTION_RULE` / `ACTION_OFF_RULE`, `parseReply`, `splitEmotion`, `splitBubbles`, `splitParts`, `photoTags`, `keepTag` |
| 8 | Body seam events | seam 0.4 | provisional | `BroadcastChannel("modu-body")` |
| 9 | Bridge WebSocket | bridge 0.1 | live | `ws://127.0.0.1:8793` |
| 10 | Model endpoint | brain 0.1 | live | `POST {endpoint}/chat/completions` |
| 11 | App modules (page-2 apps) | apps 0.5 | live | `app/apps/registry.js`, `app/apps/<id>/` |
| 12 | App records in the Store | records 0.1 | provisional | `ModuCore.records`, `<type>/` folders |
| 13 | Backup: his folder as one .zip | backup 0.2 | live | `app/backup.js` (`window.ModuBackup`) |
| 14 | Look: her own CSS, saved looks, a preview, 美化's four parts | look 0.8 | live | `app/look.js` (`window.ModuLook`) |
| 15 | Safe mode: the way back to the default look | safe 0.1 | live | `app/safe.js` (`window.ModuSafe`) |
| 16 | Context assembly (the prompt, in named blocks) | context 0.4 | provisional | `buildContext`, `contextBlocks`, `setContextBlock` in `app/core.js` |
| 17 | 颜文字: his mood as a kaomoji | kaomoji 0.1 | live | `app/kaomoji.txt` (data), `app/kaomoji.js` (`window.ModuKaomoji`) |
| 18 | Chat cards: an app's message drawn as a card | apps 0.2 | provisional | `extra.modu_card`, `appendToChat(msg, {announce})`, `card` / `cardTap` in `ModuApps.register`; `addChatCard`, `chatCardKind` |
| 19 | Developer switch, 关于, the build version | dev 0.1 | live | `app/index.html` (markup: `data-dev`, `<meta name="modu-version">`) and `app/screens/`, `app/words.txt` (`about.*`, `settings.dev.*`) |
| 20 | 锁屏密码: the phone's passcode (cosmetic, not security) | lock 0.1 | provisional | `app/lock.js` (`window.ModuLock`), `localStorage['modu-lock']` |
| 21 | His own life: what he did while she was away | life 0.4 | provisional | `app/life.js` (`window.ModuLife`) |
| 22 | 声音: his voice, and his name heard right | voice 0.2 | provisional | `app/voice.js` (`window.ModuVoice`) |
| 23 | The event log: what happened in the phone's apps | events 0.2 | provisional | `ModuCore.logEvent`, `eventList`, the `events` block in `app/core.js` |
| 24 | Whose phone: her own store, and how he may know a thing of hers | whose-phone 0.1 | provisional | `ModuCore.myRecords`, `myStore`, `shareWith`, `knownList`, the `known` block in `app/core.js` |
| 25 | The record header: `v`, `writer`, `rev`, `at`; first writer wins | records 0.2 | provisional | `records.commit` in `app/core/records.js` |
| 26 | Jobs and the bell | jobs 0.1 | provisional | `ModuCore.jobs`, `ModuCore.bell` in `app/core/jobs.js`; record type `job` |
| 27 | His day: the day record, his status, what apps offer his life | day 0.2 | provisional | `ModuCore.day` in `app/core/day.js`; record type `day`; `personaState()`; `ModuLife.offers` / `kinds` |
| 28 | Per-character parameters: `params.json`, `param()` | params 0.1 | provisional | `ModuCore.param`, `ModuCore.params` in `app/core/params.js` |
| 29 | Card state: a card's own hidden state, unlock rules, hints, away | state 0.1 | provisional | `ModuCore.state` in `app/core/card-state.js`; record type `state` |
| 30 | Facts: what moves, and what he has said | facts 0.1 | provisional | `card.extensions.modu.facts`, `params.facts`, record type `facts` |
| 31 | The memory source: text out, events in | memory-source 0.1 | provisional | `ModuCore.memorySource` in `app/core/memory-source.js` |
| 32 | Layers: which part of his prompt comes from where | layers 0.2 | provisional | `ModuCore.layers()` in `app/core/layers.js`; `store.cardFolder` |
| 33 | Side-call prompts in text files | prompts 0.1 | provisional | `ModuCore.prompt`, `ModuCore.prompts` in `app/core/prompts.js`; `app/prompts/*.txt` |
| 34 | Voice approval: no voice unless the card has an approved one | voice 0.2 | provisional | `ModuVoice.approved`, `offered` in `app/voice.js` |
| 35 | His pronoun: beside the card, never inside it | pronouns 0.1 | provisional | `setPronouns`, `pronouns.json` in his folder |
| 36 | Invites and 代付: no gate | invite 0.1 | provisional | §18 `invite` cards |
| 37 | The one clock and 主动: her limits, 暂停, the side-call door | reach 0.1 | provisional | `app/core/clock.js`, `app/core/reach.js`, `app/core/settings.js`, `app/scheduler.js` |
| 38 | The turn door: a mind per companion, Modu's own or an outside brain | door 0.1 | provisional | `ModuCore.door`, `ModuCore.minds` in `app/core/mind.js` |
| 39 | The 广场: items and lists | plaza 0.1 | provisional | `ModuCore.plaza` in `app/core/look-pack.js`; `window.ModuPlaza` is named by `app/plaza.js`: a frozen object with every member of `ModuCore.plaza` plus the lists and the closed box (`app/look.js` names `ModuCore.plaza` itself when `plaza.js` is not loaded) |
| 40 | Her titles: 称号 | honor 0.2 | provisional | `ModuCore.honors` in `app/core/honor.js`; her store, record type `honor` |
| 41 | The home server: her own, routes it lists | home 0.1 | provisional | `ModuCore.home` in `app/core/home.js`; the template in `server/home/` |
| 42 | The Android shell (ModuShell) | shell 0.1 | provisional | `app/shell.js`; `window.ModuShell` from a shell |
| 43 | 照片: his photos made real with her own image key | photo 0.1 | provisional | `app/photo.js` (`window.ModuPhoto`), `app/screens/photos.js`, block `photo` (§16), record types `photo` and `photo-look` (§12) |
| | 表情包: her stickers and the ones he sends | stickers 0.1 | provisional | `app/stickers.js` (`window.ModuStickers`), `app/screens/stickers.js`, block `sticker`, record types `sticker` (hers) and `sticker-set` (his) |
| | 消息操作: edit, delete, recall, quote, his latest reply again | edits 0.1 | provisional | `ModuCore.chatEdit` in `app/core/chat-edit.js`; marks in a message's `extra` (§5); the door's `edit` call (§38) |
| | The report: the phone's last errors and what the self-check found | report 0.1 | provisional | `app/core/report.js` (`ModuCore.report`); the screen `app/screens/report.js` |
| | The call's face and its two kinds | faces 0.1 | provisional | `app/faces.js` (`window.ModuFaces`); the call screen `#s-call` |
| | What he can take in; her photos | senses 0.1, her-photo 0.1 | provisional | `app/senses.js` (`window.ModuSenses`), `app/her-photo.js` (`window.ModuHerPhoto`), record type `her-photo` (§12), `extra.modu_pic` (§5) |
| | His voice through a service | voices 0.1, voice-wire 0.1 | provisional | `app/voices.js` (`window.ModuVoices`), `app/voice-wire.js` (`window.ModuVoiceWire`), `app/screens/voice-svc.js`, record type `voice` (§12) |

---

## 1. Core API: `window.ModuCore` (core 0.9, live)

One plain script, `app/core.js`, no build step. The page and every app call only what is listed
here. Anything in `core.js` that is not on this list is private and may change at any time.

**Every member must work when the core is somewhere else** (a self-builder's own core behind a
socket). So a member is one of these kinds, and its row below says which:

| Kind | Rule | Example |
|---|---|---|
| **call** | async with JSON in and out (no DOM nodes, no handles, no functions), or a command with JSON in that returns nothing and announces its result through an event | `send`, `addMemory`, `setPresence` |
| **pure** | a pure function of its arguments, no state read | `splitEmotion`, `splitBubbles` |
| **state** | a read of state the core also announces through an event (§2), so a remote UI can mirror it | `store`, `contacts`, `bridge`, `presence` |
| **local** | about this browser only (a file she picked, a pinned clock for screenshots); a remote UI answers it in the page | `setBodyModel`, `setClock` |

**Members a core may leave out:** `plaza` (§39), `report` (The report), `cardLayer` (§1, "Her edits to his card": 档案 then
shows no pencil, 搬家's 替换 sheet no line about edits), `chatEdit` (消息操作, edits 0.1), `messageParts` (§1, her photo:
without it every message is its words, and her photo takes the backup path), `answersHer` (§1, her photo: `answersHer(m)` →
whether a message of his answers her; without it her photos read any message of his as an answer), `currentSettings` (§1,
照片's 和聊天用同一个服务: without it photo.js reads the chat's remembered settings, `loadSettings()`; a core elsewhere that
keeps the chat key on its own side gives the page none, and 和聊天用同一个服务 then says chat has no service). The page asks
for each with `in` and draws itself without it.
Two more are added by parts joined after the API, and the page draws itself without them the same way: `honors` (§40, asked
for with `in`) and `scene` (§5, asked for by whether it is there).

The UI never calls a **call** member while it draws; it calls it, awaits, then draws. Some members, such as
`loadFromDir(dir)` with a folder handle, are local-only.

### Import and Store

| Name | Arguments → returns | What it does |
|---|---|---|
| `stageImport(files)` | `File[]` → `Promise<Staged>` | reads cards (PNG V1/V2/V3, JSON), a 酒馆 chat JSONL, memory notes (`.md` `.txt`), a 世界书 JSON, 人设 files (`.txt`, Word `.docx`, a plain `.json`). Saves nothing. Writes a pronoun into a silent card only when the UI's defaults say `writePronouns: true`: Modu's page does (`MODU_DEFAULTS`, he/him); the bare core (no `setDefaults`) writes nothing. A card that names its own keeps it. A file over 50 MB is refused with a message for her (the c.ai app's `message.json`: over 150 MB on a computer, 50 MB on a phone or a device with 4 GB of memory or less). Another module adds a file kind through `stageImport.addKind` (below, "Another module's file kind"); with none added nothing changes. `stageImport(files, { pick: { opening?, as? } })`: see "Openings, what came in, 人设 files" below. |
| `newCard({name, description, first_mes?, personality?})` | pure: → `File` | 搬家 → 新建一个: a companion from what she typed, as a V2 card (`{ spec: 'chara_card_v2', spec_version: '2.0', data }`) in a `.json` File named after him. Nothing is added to what she typed (scenario, examples, tags empty). The page passes it to `stageImport` like a card she picked, so it is saved by `saveImport` the same way (card.json, manifest, memory); the page marks the staged import `made: true`, and the manifest says `imported_from: 'made in Modu (新建一个)'`. Throws `{ code: 'no-name' }` with no name. |
| `loadDemo(base, who='char_zh')` | URL prefix (e.g. `'../samples/'`), `'char_zh'` or `'char_en'` → `Promise<Staged>` | fetches a bundled sample and stages it: `char_zh.png` + `char_zh_chat.jsonl` + `char_zh_memory.md`, or `char_en.png` alone. |
| `chooseCaiChat(staged, choice)` | `Staged` from the c.ai app's export, `{ chat?, character?, name?, picture?, swap? }` → `Promise<Staged>` | **call.** Her choice for a c.ai app export (below): `chat` a chat id from `staged.caiApp.chats`; `character` an index into `staged.caiApp.characters` (his card from her `character.json`) or `name` a name she typed (a card with only that name); `picture` an index into `staged.caiApp.pictures`; `swap: true` turns every speaker round. What is left out keeps the staged choice. Returns a new `Staged` (his card, picture, and that chat as 酒馆 messages, with the real dates); the same `Staged` back when it is not a c.ai app import. Works on a JSON copy of `Staged` too (the core keeps the export by `caiApp.key`) |
| `loadStaged(staged)` | `Staged` → `Promise<Contact>` | loads a staged import with no folder (demo, no folder access). Not writable. Staging a demo companion of the same name again gives the same contact, never a second one |
| `saveImport(staged, root)` | `Staged`, a folder handle → `Promise<dirHandle>` | writes his folder (§5) inside `root` as `<name>` (or `<name>-2`…), then loads it. The folder's name is made safe for every system (`/ \ : * ? " < > |` and control characters → `_`, no leading or trailing dots or spaces, at most 60 characters, `CON`/`NUL`/`COM1`… get `_` in front, empty → `TA`); `store.name` stays the card's own name. The save is all or nothing (§5, "Saving"); a failed write takes the new folder away again and rejects with plain words (`err.code` `'storage-full'` or `'storage-lost'`). `err.reason` says which (`'full'`; `'cut-off'`: a write was refused; `'no-answer'` / `'blocked'`: before anything was written, the storage gave no answer in 10 s, or another tab held the database open). The sentence claims only what is known and says what to do (try again, then 设置 › 问题报告; her other companions stay). A write that has begun is waited for however long it takes (§5). An existing folder is never written over (one an unfinished save of Modu's left, or an empty one, is used); one save at a time across her tabs (Web Locks `modu-save`, where the browser has them). When she opened another companion while the save ran (one was open when it began), he is only added to her contacts (no `loaded`, the open companion and `currentId` stay, his imported chat is not queued for the memory job); otherwise he is loaded. After her own companion is saved into the in-browser folder it asks the browser to keep the site's storage (`navigator.storage.persist()`) and emits `storage` (§2). `saveImport(staged, root, { remove: [{ id, ifUnused? }] })` also removes those companions (with their in-browser folders, as `removeContact(id, { files: true })`) once he is in: the plan is kept in kv `removeAfter` `{ v, writer, rev, at, name, before, remove }` BEFORE the save and finished right after it, or by `loadContacts` at the next start when a reload cut in. Nothing is removed unless a companion of that name that was not here before is listed; never one she has open (at the next start an open one hands its place, `currentId`, to the new one); a companion goes only on her own yes, so `remove` lists only those she confirmed (替换); an entry with `ifUnused` is accepted and removes nobody, and so is one in a plan an older build saved. A failed save takes the plan away. An ephemeral core keeps the plan in memory for its run. What was just written and cannot be read back (another tab took it away) rejects as `'storage-lost'` and leaves nothing |
| `loadFromDir(dir)` | folder handle → `Promise` | loads a companion from his folder. Everything is read and checked before the open companion is touched, so a folder it cannot read leaves him open as he was: a cut-short `card.json` throws `err.code 'broken-card'`, a chat it cannot read `'broken-chat'`, a folder whose save did not finish (§5, "Saving") `'unfinished'`, each with a plain Chinese `message`. A file that is there and would not read throws `'storage-read'` (he never opens as a name with no card); a manifest that lists `card.json` with no such file throws `'card-missing'`; no card and no chat throws `这个文件夹里没有角色` with `err.code 'no-companion'`. A folder that never had a card (a chat-only import) opens. Once he is in her contacts, the save note is taken away |
| `buildStoreFiles(staged)` | `Staged` → `{path: text}` | the files `saveImport` would write (no `card.png`) |
| `appendToChat(msg, {announce?})` | message → `Promise` | adds a message to the chat and writes `chat.jsonl` if writable. `announce: true` also emits `message` (an app's message shows in an open chat, §18); without it, no event. `appendToChat(m, { to })`: §5 |
| `phoneRoot()` | → folder handle | the in-browser folder root (`VDir('modu')`), same interface as a real folder |
| `canPickFolder()` | → boolean | whether this browser has the folder picker |
| `readPngTexts(buf)` · `normaliseCard(json)` · `readCardFile(file)` · `parseChat(text)` | | the import steps on their own. `parseChat` keeps every line that is a message and returns `skipped: { broken, notMessage }` (lines it could not read, lines that are not a message); a file where no line can be read is refused (`这个文件里没有能读的聊天记录`) |

`Staged` = `{ card, cardSource, image, meta, msgs, memory, name, source }`; `source` is `'c.ai'` or `'酒馆'`.
A card with no chat beside it, or a chat that carries what only 酒馆 writes (swipes, generation times,
`extra.api` / `extra.model`, a written-out `send_date`), is `'酒馆'`; a chat with none of these (a cai-tools
export) is `'c.ai'`. `Staged` also carries:

| Field | Meaning |
|---|---|
| `importedAt` | ms: the moment it was staged (`now()`); `0` from `loadDemo` (a sample has no move-in moment) |
| `sample` | `true` from `loadDemo` (搬家 says 来自 示例) |
| `caiApp` | only for the c.ai app's export: `{ key, chats: [{ id, n, first, last, firstLine, character }], characters: [{ name, title }], pictures: [file name], user, choice, needs }`. `chats` newest first; `n` messages; `first` / `last` ms or null; `firstLine` its first message on one line (≤60 characters); `character` the index of the character whose greeting opens it, or null. `user`: a `user.json` came and was left out unread. `choice` as `chooseCaiChat` took it. `needs`: what is still missing before he can move in, `'chat'` and/or `'name'` (empty when ready) |
| `report` | what 搬家 shows back: `{ card, picture, chat: null \| { file, msgs, skipped:{broken, notMessage}, undated, future, first, last }, lore: [{ name, file, entries }], cardLore, memory: { n, dated } }`. `undated`: messages with no time; `future`: messages whose time is after `importedAt` (kept as exported, shown undated); `first` / `last`: ms of the earliest and latest real time, or null. For a c.ai app export, `caiApp: { chats, guessed, swapped, user }`: `guessed` true when the speakers were guessed (always, for this export), `swapped` after her swap, `user` as in `caiApp` |

### Openings, what came in, 人设 files

`stageImport(files, { pick })` has two choices beside `card` and `chat`: `pick.opening = n` (a card's opening by its
place: 0 is `first_mes`, 1… its `alternate_greetings`) and `pick.as = { [file]: 'persona' | 'memory' }`. `Staged` and
`report` carry these fields, each absent when it does not apply:

| Field | Meaning |
|---|---|
| `report.openings` | `{ n, taken, list: [{ i, text }] }` for a card with two or more non-empty openings and no chat beside it. `taken` is `pick.opening` when the card has it, else the first |
| `opening` | `{ i, text }` when she picked an opening other than the first: `saveImport` / `loadStaged` start his chat with it alone (`chat.jsonl`, `extra.modu_opening: i`, sent at `importedAt`). The card keeps every opening as it came. With the first opening (or none picked), no chat file is written at import |
| `report.used` | the card's own parts his prompt is built from, those the card fills in: `description`, `personality`, `scenario`, `mes_example`, `system_prompt`, `post_history_instructions`, `first_mes` (what is kept and never used stays `report.unused`) |
| `persona` · `report.persona` | `{ file, from: 'txt' \| 'docx' \| 'json' }`: with no card, chat or c.ai export in the pick, the first 人设 file became his card (`card.spec_seen` `persona file (<from>)`, `cardSource` `{ chunk: 'persona', json, file, from }`, `source` `'Modu'`; nothing added to what she wrote: the text is his `description`, a labelled 姓名 / 名字 his name, a labelled 开场白 his `first_mes`; a `.json` maps the old Pygmalion / TavernAI fields `char_name`, `char_persona`, `char_greeting`, `world_scenario`, `example_dialogue`, or `name` + `persona` / `description`). His manifest says `imported_from: 'made in Modu (人设文件 <from>)'` |
| `report.asText` | `[{ file, as: 'persona' \| 'memory' }]`: how each `.txt` / `.docx` was read when no card or chat came, so 搬家 can offer the other reading (`pick.as`) |

A 人设 file: a `.txt` (or no extension) that reads like one (two or more labelled lines such as 姓名： 性格： 外貌：, or a
姓名 / 名字 line, or 人设 / 设定 / 角色 / persona in its name); a Word `.docx` (its `word/document.xml`, one line per
paragraph; stored or deflated, read with `DecompressionStream('deflate-raw')`); a `.json` as above. Beside a card each is
what it always is (a `.txt` / `.docx` her memories, the `.json` unknown); a `.txt` that does not read like a 人设 is her
memories. A zip that holds `word/document.xml` is read as a Word file whatever its name (added kinds are never asked about
zips); any other zip, `.docx` or not, is refused as a zip. Its text is unpacked only up to 8 MB, and at most 60,000
characters may become his 设定 (a longer `.txt` stays memories; a longer Word file is refused, `why: 'docx-big'`). A Word
file this browser cannot read (encrypted, or no `deflate-raw`) is refused with `why: 'docx'`. A `.json` with a name and only
a `prompt` is not a 人设; a first line that is a date or a number is never his name; a file name that says 人设 needs one
labelled line too. With no card or chat, every `.txt` / `.docx` gets its own switch. 搬家 adds, after each built-in refusal
that has one, a sentence of what to do (`import.do.<code>` in words.txt).

### Another module's file kind: the importer hook

A module that owns a kind of file (the 美化包 file; later the 广场's items) adds it to the importer, so the file
comes in through 搬家 like a card: recognised, staged with what came in, applied only on her yes. Formats still enter only
here. The hook rides on `stageImport` itself, so `ModuCore` has no extra member; a core without it has no
`stageImport.addKind`, and a module checks for it before adding (kind: **local**, it takes functions).

| Name | Arguments → returns | What it does |
|---|---|---|
| `stageImport.addKind(k)` | `{ kind, match, stage, apply, button? }` → `remove()` | adds a kind. `kind`: a name `[a-z][a-z0-9.-]*`, not a built-in one (`card` `chat` `memory` `lore` `folder` `cai` `picture` `backup` `zip`), else throws `code 'bad-kind'`; a name already added throws `'kind-taken'`. `match(peek)` → boolean (or a Promise of one); a throw is a no, and so is no answer within 1.5 s (logged). `match` must be narrow and fast: an added kind is asked before the built-in ones, so a broad one can take a card's or a chat's file. `stage(file, peek)` → `Promise<{ title?, lines?: string[], data? }>`: reads, saves nothing; `lines` are what 搬家 says came in, one line each, in her words; a throw refuses the file. `apply(data, { file, title })` → `Promise<{ lines?: string[] } \| void>`, on her yes. `button`: 搬家's button when only such files came (else 导入). `remove()` takes the kind away |
| `stageImport.kinds()` | → `string[]` | the names added, in order |
| `stageImport.apply(staged)` | `Staged` → `Promise<[{ kind, file, ok, lines } \| { kind, file, ok: false, code, said }]>` | her yes: each staged item's `apply`, one after another. Never throws; a kind no longer there is `code 'no-kind'`. `staged.how` (an optional plain object) is handed to each `apply` as its second argument's `how`, unread by the importer: how her yes was given (the 广场 passes `{ seen: true, wear, from }` after she saw a 美化包's preview, §39). Without it, `apply(data, { file, title })` |

`peek` = `{ name, ext, size, sniff, text(), json(), bytes(), pngTexts() }`, each read done once and shared: `sniff` the
importer's first-bytes kind (`'text'`, `'png'`, `'binary'`, …); `ext` the kind once a rename's `.txt` or `(1)` is looked past;
`text()` the text (`null` for a binary file); `json()` the parsed object or `null`; `bytes()` an `ArrayBuffer`; `pngTexts()`
`{ key: latin1 text }` of a png's text chunks (`{}` otherwise). An added kind is asked **first**, in the order added, for every
file that is not empty, a zip, over the size cap or her c.ai account file; the first whose `match` says yes takes the file and
no built-in kind reads it. When at least one file was taken, `Staged` carries `items: [{ kind, file, title, lines, button, data }]`
and `report.items: [{ kind, file, title, lines, button }]` (absent otherwise). A refusal is a `report.failed` entry
`{ file, why: err.code || 'kind', kind, said: err.message }`; 搬家 shows `said`, so the kind's message must say what happened
and what to do. 搬家: only such files → its title and lines, and its button runs `stageImport.apply`; picked with a card →
applied once he is saved.

Imported memories keep their own date where the file gives one: a list item, paragraph or 世界书 entry that starts
with a date (`2026-03-14`, `2026/3/14`, `2026年3月14日`, `3月14日`), or a Markdown heading that is a date, for the items
under it; the date is taken off the front of the text, a date after today is no date, and an undated memory gets the
import day. Such memories carry `dated: true` while staged (not written to the file).

### The c.ai app's export

What the official c.ai app gives (not the cai-tools extension, which writes a 酒馆 chat JSONL and is read as one). A
**password-protected .zip** (the password is the account's email). Modu never asks for the password: picking the .zip in
搬家 says it must be unzipped first (`stageImport` throws with `code: 'zip-locked'` for a password zip, `'zip'` for any
other; the page words it, `import.zip.locked` / `import.zip`). Inside, once unzipped:

| File | Shape | What Modu does with it |
|---|---|---|
| `<username>/data/message.json` | a JSON list, **not sorted**, of `{ chat_id, candidate_id, raw_content, create_time, tti_image_rel_path }` across many chats; `create_time` like `"2026-10-13 17:53:07.426926+00:00"`. **No author field and no link from a chat to a character**; the chats are often with characters she did not make | grouped by `chat_id`, each sorted by `create_time` (then file order); she picks the chat (`caiApp.chats`: first line, count, dates). Each message becomes a 酒馆 message: `mes` = `raw_content`, `send_date` = the time in ms (none: undated), `extra.modu_speaker: 'guessed'` |
| `<username>/data/character.json` | a JSON list of the characters she made: `{ created, updated, title, name, description, greeting, definition }`; `definition` is free text ("You …" instructions) | she picks who he is (`caiApp.characters`), or types a name. His card: `name`, `description`, `first_mes` = `greeting`, `system_prompt` = `definition`, `creator_notes` = `title`; `card.json`'s `source` is `{ chunk: 'c.ai app', json: <that character> }`. A chat whose first message is a character's greeting is that character's (`caiApp.chats[].character`), chosen for her unless she says otherwise |
| `<username>/data/user.json` | `{ username, first_name, email, is_active, date_joined }` | **never read, kept or shown** (her account; the email is personal). Recognised by its name (or, under another name, by `email` / `date_joined`), left out, and the receipt says so (`import.caiapp.user`) |
| `<username>/images/avatars_uploaded_<date>_<id>.webp` | his picture | `caiApp.pictures`; the first is used unless she picks another; saved as his `card.png` (the bytes are the webp, which every browser shows). A `.webp` / `.jpg` / `.gif` / `.avif` on its own beside any import is his picture when no card brought one |

**Who said what is a guess, and the receipt says so** (`import.caiapp.guess`, with a one-tap swap,
`import.caiapp.swap`): the turns alternate, his first (a c.ai chat opens with the character's greeting; when
the first message *is* his card's greeting, it is his for certain), nudged by how c.ai characters write: an
`*action*` or 「…」 / 『…』 / “…” makes a message look like his. Breaking the turn order costs more than one
message that does not look its part, so the cues mostly pick which side starts, and only a run of them (a
regenerated reply) breaks the alternation. Her side is named `You`, as in a cai-tools import. The real dates
are kept (a time after the import is shown undated, as for every import). `manifest.json`'s
`imported_from` is `c.ai export (c.ai app)`.

### The loaded companion: `ModuCore.store` (read it, never write it)

| Field | Type | Meaning |
|---|---|---|
| `name` | string | his name |
| `card` | object or null | the card he reads, V2 `data` shape (see `normaliseCard`); `card.extensions.modu.pronouns` = 人称: card.json's data with her edits (`overlay.json`, §5) laid over. With no edits it is card.json's data, the very object `cardAsCame` is. A reader that needs the card as it came (a hash against params.json's `card_hash`, an export) reads `cardAsCame` |
| `msgs` | message[] | the chat, 酒馆 message objects (below) |
| `meta` | object | line 1 of `chat.jsonl` (`user_name`, `character_name`, …) |
| `memory` | memory[] | his memories (§6) |
| `writable` | boolean | true when he lives in a folder (computer or phone); false in demo |
| `avatarURL` · `source` · `folderName` · `dir` · `cardSource` | | his picture, where he came from, his folder |
| `importedAt` | ms | when he moved in (`manifest.imported_at`, or the staged import's), 0 if unknown |
| `seeded` | boolean | the default companion a fresh install put here (`firstRun`, `manifest.seeded`); his move-in is then not time together |
| `pronounNote` | object or null | `pronouns.json` beside his card: his pronoun as she chose it (§35) |
| `cardFolder` | object or undefined | what came beside the card in the folder she brought (§32) |
| `cardAsCame` | object or null | `card.json`'s own data, as it came. With no `overlay.json` (§5) it is the very object `card` is, so every reader of `card` reads the card itself |
| `cardLayer` | object or null | her edits to his card and 世界书 (`overlay.json`, §5), cleaned; `card` is then `cardAsCame` with them laid over (card.json itself is never written). Read it through `ModuCore.cardLayer` (§1, "Her edits to his card") |
| `cardLayerBlocked` | `''`, `'broken'` or `'newer'` | `overlay.json` could not be read (none of it is used), or a newer build wrote it (what this build knows is used); either way it is never written over or deleted |

A **message** is a 酒馆 message: `{ name, is_user, is_name, send_date, mes, extra? }`. Modu adds, each only when present:

- `extra.modu_emotion` (one of `EMOTIONS`) and `extra.modu_emotion_from` (`'model'` | `'none'`).
- `extra.modu_inner` (his 心声, a string), `extra.modu_next_contact` (minutes, a number), and, on a message that is
  returned but never saved, `extra.modu_no_reply` (`'model'` | `'empty'`).
- `extra.modu_unsent` (ms, when the turn failed): a message of hers that did not reach him. `send` marks it and saves
  the chat before it throws, so the mark is still there after a reload. The next turn that gets through carries it to
  him in its context, so `send` takes the mark off every earlier message then. The page writes 消息发送失败 under a
  marked message, and while her last message is marked, the presence lines (lock screen, home, the chat's top bar) say
  暂时联系不上 (`data-state="away"`; page only: `presence()` is unchanged).
- `extra.modu_card` (`{ app, type?, id? }`, §18): the message is drawn by that app as a card.
- `extra.modu_promises` (`string[]`, at most 3, §7): what he said he would do later, for the scheduler (§26).
- `extra.modu_speaker: 'guessed'` on a message whose speaker Modu guessed at import (the c.ai app's export says
  nobody's name).

### Her edits to his card: `ModuCore.cardLayer` (provisional)

`store.card` is the card he reads, her edits included (its row above). `card.json` is never written (§35's rule holds):
what she changes is a layer beside it, `overlay.json` (§5), laid over the card when he loads (`store.card`;
`store.cardAsCame` keeps card.json's data) and over the 世界书 files beside the card when they are read. So his prompt,
`loreBooks()`, 查手机 and every other reader of `store.card` read her edits with no change of their own. Calibration
(`card_hash`) and `exportCard` read the card as it came; **a self-builder who hashes the card against params.json's
`card_hash` reads `store.cardAsCame`**. A self-builder's core without it: `store.card` stays card.json's data and 档案 shows
no pencil.
An edit whose `was` no longer matches the card's words under it is not laid over: `fields()` / `books()` say `stale` and
show the card's own words, and 档案 marks it 没对上 with 恢复原样 to clear it. Writes are one at a time in a page, and across
her tabs where the browser has Web Locks (lock `modu-card-layer`); elsewhere the revision check is what stops a second
writer. An `overlay.json` this build cannot read, or one a newer build wrote, is never written over or deleted
(`blocked()`; `put` / `drop` throw `'layer-broken'` / `'layer-newer'`).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `cardLayer.fields()` | pure | → `[{ key, own, text, edited, stale }]` | the six parts of who he is she may change, in a fixed order, empty ones too |
| `cardLayer.books()` | pure | → `[{ from, name, file?, entries: [{ ref, title, keys, content, on, order, edited, stale, own }] }]` (`file`: a book beside the card, by its file) | every 世界书 entry as stored, in stored order, the ones that are off too (the card's, hers in the card, the files beside it); never an entry's `extensions` or a hidden state (§29) |
| `cardLayer.put(patch)` | call | `{ fields?: { <field>: text \| null }, lore?: { <ref>: { content?, keys?, on?, order? } \| null } }` → `Promise<{ ok, layer }>` | writes the next revision (writer `her`; first writer wins, §25: `ok: false` and the newer layer read back when another write landed first). `null`, or the card's own words, puts that part back; with nothing left the file is removed. Binds his folder before the first await (§5). A part the patch does not name is left as it is (档案 sends only what she changed). Throws `code` `'no-card'`, `'not-writable'` (a companion kept in memory), `'moved'`, `'layer-broken'`, `'layer-newer'`. Emits `cardlayer` |
| `cardLayer.drop()` | call | → `Promise<{ ok }>` | every edit gone: `overlay.json` removed, the card read as it came |
| `cardLayer.has(contactId)` | call | → `Promise<true \| false \| null>` | whether that companion carries edits (null: his folder cannot be read now). 搬家's 替换 asks before it shows |
| `cardLayer.get()` · `edited()` · `writable()` · `blocked()` · `FILE` · `FIELDS` · `lay(card, layer)` | pure | | the layer (a copy) or null; any edit; can this companion keep edits; `''` / `'broken'` / `'newer'`; `'overlay.json'`; the six fields; the card with a layer laid over, for a self-builder's tool |

### Contacts

| Name | Arguments → returns | What it does |
|---|---|---|
| `contacts` (getter) | → Contact[] | everyone this browser knows, newest first |
| `currentId` (getter) | → string or null | the open contact |
| `ephemeral` (setter) | boolean | true = keep contacts in memory only (demo, tests) |
| `loadContacts()` | → `Promise<Contact[]>` | reads the list from this browser. The first call of a page first puts right what a closed tab left in the in-browser folder (§5, "Saving"): a companion's folder that is not in her contacts is removed only when its save did not finish or it holds neither a card nor a chat; any other (a finished save, a folder with a `card.json` or a `chat.jsonl`, manifest or not) is given back as a contact, so nothing she could open is ever deleted. One she forgot with `removeContact(id)` stays forgotten (kv `forgotten`). In the browser's own storage (`storage.kind 'indexeddb'`) with no Web Locks (iOS before 15.4), a `'saving'` folder less than 10 minutes old (its note's `at`) is left for the tab that may still be writing it; then it finishes a removal `saveImport` planned (kv `removeAfter`). Nothing is done while another tab of hers is saving, or when her list or the forgotten list could not be read; then (after one retry) nothing is written over her list for that visit either |
| `openContact(id)` | → `Promise<boolean>` | switches to him; false if the browser refused the folder |
| `removeContact(id)` | → `Promise` | forgets him (his folder stays; an in-browser one is remembered in kv `forgotten`, so `loadContacts` never gives him back) |
| `canOpenWithoutAsking(contact)` | → `Promise<boolean>` | whether reopening needs her click |
| `current()` | → Contact or null | |
| `setAvatar(file)` · `setPronouns('he/him' \| 'she/her' \| 'they/them')` | → `Promise` | written to his folder if writable; the pronoun goes into `pronouns.json` beside the card, never `card.json` (§35) |
| `msgDate(msg)` | → Date or null | a message's date (seconds or milliseconds, a number in a string, an ISO time, and 酒馆's written-out `October 27, 2026 8:06pm` and `2026-3-14 @20h 06m 05s`). Null when it has none, and for an imported message whose time is after its import: no future date is ever shown, and none is invented |

`Contact` = `{ id, name, where: 'folder' | 'phone' | 'demo', dir? , vpath?, last, lastAt, avatar, filesMissing? }`.
`filesMissing`: true for this visit when `loadContacts` finds neither `card.json` nor `chat.jsonl` in his in-browser
folder; never saved, and he stays listed until she removes him. `openContact` on him rejects with `err.code 'files-missing'`
and a plain sentence that names him.

### Memory

| Name | Arguments → returns | What it does |
|---|---|---|
| `readMemory(dir)` | folder handle → `Promise<memory[]>` | reads `memory/*.md`, sorted by date |
| `parseMemoryFile(name, text)` | → memory | one file to one memory |
| `addMemory(text, kind='fact', {voice}?)` | → `Promise<memory>` | adds one by hand (`source: written by hand`). `voice: 'hers'` saves it in her words ("我" is her, §6); `'his'` or nothing, in his |
| `editMemory(memory, text, {voice}?)` | → `Promise` | her edit wins: `confidence: high`, `source` gains `, edited by hand`. `voice: 'his' \| 'hers'` turns it round |
| `pinMemory(memory, on=true)` | → `Promise` | **call.** Pins it to the top of 记忆 (`pinned: true` in its file, §6) or unpins it. Only the list order: what he is given is unchanged. `editMemory`, `pinMemory` and `deleteMemory` find the memory by its `file` when given a copy (a remote UI) |
| `deleteMemory(memory)` | → `Promise` | removes the file too |
| `deriveMemory(settings, {language?})` | → `Promise<memory[]>` | asks the model for facts + one summary, in his voice. It is a job of the core: called again while it runs it returns the same Promise (no second job, no restart); a long chat is read in parts of about 12,000 characters (at most the newest 24), each part's memories saved as found; it stops if she opens another companion |
| `memoryJob()` | → `{ running, done, total, found }` or `null` | the 整理 under way for the companion open now |
| `importMemory()` | → `Promise<memory[] \| null>` | the memory job for a chat brought with 搬家. `saveImport` / `loadStaged` queue an imported chat that holds some of her words (never a bundled sample, never with her own outside memory source) in the record `memory-queue/import` `{ msgs, fails, retry_at }` and start it; Modu's engine tries it again before her turns (a turn waits up to the knob `memory.import_wait_ms`, 20000). ONE call through `sideCall('memory', …, { chat: true })` over the newest 24,000 characters of the chat, so it is counted in 用量 and refused while 暂停 (the record waits, with no back-off). A failed or unreadable answer backs off 1 h, 2 h, 4 h … up to a day; after 3 of them the record is gone and the chat counts as read (`memory-queue/chat` `through`), like the daily job: nothing is bought again until new chat comes (整理 still reads it by hand). It shares `memoryJob()` / the `memoryjob` event with 整理, and the record is gone once done. → the items, or `null` (nothing waiting, 暂停, waiting out a back-off, or failed) |
| `dayMemory()` | → `Promise<memory[] \| null>` | the chat of a day that is over becomes memory by itself, with no tap on 整理. Modu's engine starts it after each turn of theirs (the `chat` event of §31 tell; nothing waits for it), and it runs only once she has written today: never on the clock alone, never while he sleeps. The record `memory-queue/chat` `{ through, fails, retry_at }` says how far the chat has been read (ms); the first time it is seen it starts from today's midnight, and 整理 and `importMemory` move it on to the last message they read. When there are messages of hers after `through` and before today's midnight: ONE call through `sideCall('memory', …)` (the side model) over the newest 12,000 characters of them, facts only (no summary), counted in 用量 and refused while 暂停 (it waits with no back-off); then `through` is today's midnight, so at most one run a day. Days with nothing of hers move `through` on with no call. An answer that says there is nothing to keep (empty, `{"kind":"none"}`, or a short 没有 / nothing) is a good answer: `through` moves on. The knob `memory.daily` (default on; `false` / `'off'`) turns the run off. While it runs, a tap on 整理 gets this job's promise (as with the import's job); 整理 can be tapped again once it ends. Nothing while 整理 or the import's job runs, nothing with her own outside memory source. A failed or unreadable answer backs off 1 h, 2 h, 4 h … up to a day, and after 3 of them the span is left (`through` moves on: nothing is bought again until new chat comes). A companion opened mid-call drops the answer (it is read again on that companion's next turn). Shares `memoryJob()` / the `memoryjob` event with 整理. → the items, or `null` |
| `awayTold(day)` | `'YYYY-MM-DD'` → string | was that day inside a time away she had told him about? She did not write that day, and her last day before it (or the day before that) says she was going away (the trip words of `calendarDays`' absence item). → her line, or `''`. Readers: the age-out (`away_note`, and an item for such a day keeps no 「没来找我」 and no bad feeling), life's diary note for that day ("away on the trip she had told you about", not "did not write to you") |
| `calendarDays(a, b)` | times or Dates → integer | calendar days from a to b (local midnights). The one way days away are counted: the chat's gap line (`gapWords` tells a gap of a day or more in calendar days), the absence memory item (§31 `absence`; written in his voice, e.g. 「10月24日之后你六天没来找我，10月30日才回来。」; when her own lines of her last day or the day before say she was going away (a trip), 「10月31日你说要出门，走了四天，11月4日回来了。」, and left out of 查手机's 备忘录) and 暂停's absence |

### Persona and Brain

| Name | Arguments → returns | What it does |
|---|---|---|
| `assemble({userName?, window?, emotion?, bubbles?})` | → chat messages `[{role, content}]` | the prompt: `buildContext(opts).messages` (§16), built from named blocks. `window` = how many recent messages (default 40, at least 2). `emotion: false` leaves out the mood rule; `bubbles: false` leaves out the texting rule (§7). |
| `send(text, settings, {window?})` | → `Promise<message>` | one turn: her message in, his reply out, saved, events published. Her photo: `pic: { ids, seen }` writes `extra.modu_pic` (§5) on her message (her words may then be `''`); `pictures: true` builds his prompt with her current turn's photos as pictures (§16). When the service refuses such a turn because of the picture (a content refusal, or a 400 / 422 that names the image), it is sent once more without it (counted `retry`), the photo marked `refused` or `no`, and the event `pictures` says which (§2). **The per-turn settle:** once he answered her turn (a no-reply too), every photo message of that turn not yet answered is marked by what went in the request he answered: `seen: 'model'` when its picture was in it, `refused` / `no` when the service refused it, else `no` (it went as words only; a `refused` or `nomind` mark is kept), and `done` (his answer's time); the event `seen` then names the photos whose picture he got, by id (§2). A failed turn settles nothing: its photos go with her next message. A `no` mark carries `why` (§5), and `send` takes `picsWhy: 'cannot' \| 'untried' \| 'nomodel' \| 'untold'` (why her photos go as words this turn, from the page's senses); a photo whose picture was asked for but did not go is `left`. Only his answers touch her photos. His reply-later (reach's `say`, kind `reply-later`) is an answer and goes through the same path as her turn: the decision (`messageParts` entry `decide`, read at his wake), the build with `pictures`, the refusal fallback (a second `reply-later` call) and the settle; a promise, a message he starts or an app turn neither carries nor settles them. A meant photo whose picture his reply-later could not carry is marked `again` (§5), not `done`, and goes once more with her next answered turn. What went wins, upward only: a photo settled `no` / `refused` becomes `model` when an answer lands whose request, built before, carried its picture; `model` never changes. Every settle that changes a mark tells the event `settled` (§2). For an outside mind, her photo with no words goes through the door as `text: ''` and `event: { app: 'chat', by: 'her', what: '她发了一张照片' }` (door 0.1's own fields). With neither option, nothing changes |
| `messageParts.add(id, { match(m), text(m, ctx), parts?(m, ctx), ready?(m, o), decide?(o), gone?(m, o) })` · `.remove(id)` · `.ids()` (a core may leave it out) | local (it takes functions; a remote UI keeps its own) | a module says how a message of its own reads in his prompt. `match(m)` true: the history block (§16) takes `text(m, ctx)` (a string) in place of `m.mes`, and, for a message of her current turn when the turn's options say pictures go (`ctx.pictures`), `parts(m, ctx)` (OpenAI-style content parts, `[{ type: 'text', text } \| { type: 'image_url', image_url: { url } }]`). `ctx`: `{ opts, current, pictures, scene, name, user }`. Her current turn is her messages since his last **answer**, by the core's one definition `answersHer(m)` (on the face, a member a core may leave out; reach's held messages read it too): a message of his answers her unless it is a system line or a chat card, carries `extra.modu_reach` (a promise, a message he starts, an invite; but `kind: 'reply-later'` and an outside mind's `why: 'later'` do answer), or carries `extra.modu_app` (§18: written as him by an app); and a message whose `extra.modu_pic` has `again` and no `done` (§5) counts as her current turn's wherever it stands. An entry may also give `decide({ settings })` → `{ pictures, why }`: the core asks it when it builds his reply-later (his answer from his own side, at his wake), where no page can ask her anything; the first entry that has one answers, and with none the request goes as words (`why: 'untried'`). `send` awaits every `ready(m, { for, window })` of the messages its window reads before his prompt is built (so a picture or a description read from his folder is in hand). `add` → a function that removes it; an id is `a-z 0-9 -`, taken once. An entry may also give `gone(m, { for })`: the take-out walk of message actions (`chatEdit` 撤回 or 删除 of her message, never an edit) calls it, through `partsGone(m, { for })` on the core, once the message's own mark is gone and his chat is written, so what the entry keeps of the message in his folder leaves with it (`for`: his bound handle); one that fails (throws) is named in the action's `failed` (`partial`). `unsaved: true` when that write of his chat did not land: the entry removes nothing then (her photos keep the ids owed until no message names them). With none added (the default), every message is its `mes`, byte for byte, except a message of hers that carries `extra.modu_pic` (§5) and that no entry takes (the backup path): it reads `[She sent you a photo, but it did not load on your phone: …]` (in 线下 `[She shows you a photo on her phone, but you cannot make out what is in it. …]`, word for word as her-photo's own lines), then her words; never a picture, never an empty turn |
| `splitEmotion(text)` | → `{ text, emotion, labelled }` | reads the reply format (§7) |
| `tidyCJK(text)` | → string | ASCII punctuation inside Chinese becomes full-width |
| `pronouns()` | → `{ raw, en, zh }` | e.g. `{raw:'he/him', en:'he/him', zh:'他'}`. First found: the note beside his card (`pronouns.json`, §35), his params (`character.pronouns`, §28), the card's own (`card.extensions.modu.pronouns`), the default from `setDefaults`; else `{raw:'', en:'they/them', zh:'TA'}`. Its source is in §35 |
| `callModel(settings, messages, {max_tokens?, room?, whole?})` | → `Promise<string>` | §10. `for`: his handle; refused as `'moved'` once he is no longer the one open (§5, "Requests, bound at the sink"); with none, nothing is refused. `room`: the most a second ask may have, 2400 unless said. `whole`: the caller reads a whole answer, so a text cut off, or thinking that stopped with no text, is asked again too, and a DeepSeek model is sent `reasoning_effort: 'none'` (asked again without it if refused), and the first text is kept if that fails |
| `testConnection(settings)` | → `Promise<string>` | 设置 → 测试连接: "Reply with the single word: ok" with the room a chat turn has (600 tokens); throws as `callModel` (§10) |
| `checkCardArrived(settings)` | → `Promise<{ ok, name, whole, lines, chars, reply }>` | **call.** Sends his real first system message (the card in it) with a code word added at its very end, and asks out of character for his name and the code word. `name`: the reply has his name; `whole`: it has the code word, so the prompt arrived down to its last line. With no companion open: `{ ok:false, noCompanion:true }`. Throws only when the model cannot be reached. 设置 → 测试连接 runs it after the connection test. |
| `EMOTIONS` | `['joy','sadness','anger','surprise','relief','neutral']` | the closed mood set |

### Text, presence and the clock

Each row says its kind (the rule above).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `splitBubbles(text)` | pure | his reply text → `string[]` | one bubble per line; a line over 40 characters is cut after a sentence end, never inside `*actions*`; at most 6 (the rest joins the last) |
| `splitParts(text, {name?, pronoun?, actions?})` | pure | his reply text, his name and pronoun (`'他'`/`'她'`/`'TA'`) → `[{ kind: 'say' \| 'act', text }]` | his reply as the chat shows it, from `splitBubbles`, with his name taken off where a model headed a line with it: `say` = a bubble with its final 。 dropped; `act` = what he does, shown as a quiet line with no bubble: a `*…*` segment, a whole line in （…）/(…), or a first line that narrates him (starts with his name or pronoun, no 我/你/？/！) when more lines follow. `actions: false` leaves the `act` parts out. Known limit: a first line about someone else that starts with his pronoun and has no 我/你 is read as narration |
| `photoTags(text, label = '[照片]')` | pure | his text, the words a preview shows instead | `{ text, photos }`: `text` with each photo tag (`[照片：…]`, `【图片: …】`, `〔照片〕`, `[photo: …]`) replaced by `label`; `photos` = what each one shows (his words, '' when none), in order. The lock screen, home and chat-list previews use `text` (never the raw tag); 相册 shows `photos` from his chat. Nothing is written |
| `dropFinalStop(line)` | pure | a chat line → the line without its trailing 。 (only 。; ？！… and the inside stay; a line that is only 。 stays) | for chat messages only; letters, diary and posts keep theirs. His `chat.jsonl` keeps what the model wrote; the chat shows it without, and his past replies reach the prompt without |
| `chatLanguage(msgs)` | pure | messages → `'zh' \| 'en' \| 'other' \| ''` | the language a chat is in, from its last 12 messages (actions left out): Chinese characters carry it (a few English words inside stay `zh`); `'other'` = another language in Latin letters; `''` = too little to tell |
| `togetherSince()` | state (from `store.msgs`) | → `Date` or `null` | the first dated message: 在一起第 N 天 |
| `presence(o?)` | state (event `presence`) | `{ own? }` → `'here' \| 'asleep' \| 'busy'` | `own: true`: his own state without the turn, what the page's labels show (header, lock, home: sending never flashes 他在忙; the chat's top bar says 对方正在输入… while his reply comes in). Otherwise: busy while a turn runs; here if they talked in the last 30 min (his move-in, `store.importedAt`, counts as talking, except for the default companion a fresh install put here, `store.seeded`, and the greeting he came with); otherwise his own day when `setDayPlan` gave one (§21: asleep at night, sometimes busy), else asleep 00:00–07:00; a body's word wins (§8) |
| `updatePresence()` | call (command) | → nothing | looks at presence again **now** and emits `presence` (and `persona`) if it changed. The core calls it itself after her message goes in, after his reply (the turn's phase going idle) and after each message of his from the scheduler (主动, a kept promise, a reply on waking), so the lock screen, home and chat header move at once, not only on the next clock beat (10 s). app/life.js calls it after a fresh copy of his day |
| `wakeAt(t?)` | state | ms → ms or `null` | when he is next up after `t`, by his own day (`setDayPlan`) or else the quiet hours: the first 10-minute step that is not asleep, at most a day ahead. Her messages do not count (the scheduler books a reply for then, §37) |
| `setPresence(state)` | call (command) | `'here' \| 'asleep' \| 'busy'`; anything else = back to automatic → nothing | emits `presence` and publishes it on the seam if it changed |
| `PRESENCE` | pure (constant) | `['here','asleep','busy']` | |
| `now()` | state | → `Date` | the clock presence reads |
| `setClock(fn)` | local | `() => Date`, or nothing to reset | pins the clock (screenshots, `?at=HH:MM`; a test's `?at=YYYY-MM-DDTHH:MM[:SS]` starts it at that moment and lets it run on, only with `?demo` or `?shot`); a remote UI keeps its own |
| `setDayPlan(fn)` | local | `fn(Date)` → `'here' \| 'asleep' \| 'busy' \| null`, or nothing to drop it | his own day for `presence()` (app/life.js sets it, §21); `null` from `fn` falls back to the quiet hours. `personaState().doing` is `'busy'` (not `'replying'`) when the day says busy and no turn runs. A remote core keeps its own presence. |
| `setBodyModel(file)` | local | a `.vrm` `File`/`Blob`, or `null` → `Promise` | kept in this browser (IndexedDB `kv`, key `vrm`), not in his folder; emits `bodymodel` |
| `bodyModel()` | local | → `Promise<{name, blob} \| null>` | |

### Body seam, settings, events

| Name | Arguments → returns | What it does |
|---|---|---|
| `publish(event)` | seam event → | §8, to the channel and the bridge |
| `setPhase(phase)` | `'idle' \| 'listening' \| 'thinking' \| 'speaking'` | publishes a `state` event and emits `phase`; `setPhase(phase, who)`: only while `who` is on screen (§5) |
| `bridgeConnect(url)` | `ws://…` or `''` (off) | §9; retries every 5 s |
| `bridge` | `{ status, drivers, url }` (read only) | |
| `DEFAULT_SETTINGS` | `{ provider, endpoint, model, key, window, bridge, remember }`, `assembly` (`'modu'` \| `'none'`), `contextBudget` (characters, 32000), `userPersona` (how she describes herself), `timezone` (hers, IANA; `''` = this device), `modelNotes` (her own per-model notes), `token` (本机's model-server token, kept like the key). In the core, any page or host keeps 本机 at `localModelAddress(location)`. What an absent setting means for Modu's own page (one quiet ask of that address, else no model yet) is §10 | §16 |
| `loadSettings()` · `saveSettings(s)` | | kept in `localStorage` only if `s.remember` |
| `localModelAddress(loc)` | pure: a `location`-like `{ protocol, hostname, host }` → the local model server's `/v1` address | on the PC (`127.0.0.1`, `localhost`, `file:`): `http://127.0.0.1:8787/v1`; a `*.ts.net` name or an address by number: port 8443 of the same address; any other hostname: `/v1` on the page's own origin (one front door for page and model). `DEFAULT_SETTINGS.endpoint` is this for the page's own location (Modu's page asks this address once before it uses it away from the PC, §10). |
| `on(listener)` | `listener(event, data)` → unsubscribe function | §2 |

### Product defaults

The core alone is neutral. A UI gives it its product choices; Modu's page gives its own at boot
(`M.setDefaults(Object.assign({}, M.MODU_DEFAULTS, settings.defaults || {}))`).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `NEUTRAL_DEFAULTS` | pure (constant) | `{ pronouns:'', memoryLanguage:'', bannedWords:[], writePronouns:false }` | what the core uses with no settings: they/them for a silent card, memories in the language of the chat, no word list |
| `MODU_DEFAULTS` | pure (constant) | `{ pronouns:'he/him', memoryLanguage:'Simplified Chinese', bannedWords:['陪伴','接住','温柔'], writePronouns:true }` | Modu's choices (today's values); `writePronouns: true` = `stageImport` writes the default pronoun into a silent card |
| `setDefaults(d)` | call (command; event `defaults`) | a partial defaults object → the defaults now in force | missing fields fall back to neutral; a pronoun other than he/she/they is refused (neutral) |
| `getDefaults()` | state (event `defaults`) | → the defaults now in force | |

### Context assembly

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `buildContext(opts)` | call | `{userName?, window?, emotion?, bubbles?, inner?, noReply?, next?, settings?, budget?, blocks?, at?, kind?, call?}` → `{ messages, report, size, memory, skipped? }` | the prompt from the blocks (§16), with a size report per block. `at` (ms): the moment the prompt is for when a message of his is dated before now (a catch-up inside a time away, a job run late); the `now` block's clock line and his day's blocks (`today`, `days`: a block's build reads `ctx.opts.at`) are as of then, so no slot that had not begun then is in it. `kind` (also read by the events block): what the prompt is for. `chat` is her turn (turn.js), `reach` · `reply-later` · `promise` · `invite` a message he sends by himself into her chat (reach.js `say`), `app` an app's turn; none for the rest (信, 偷看, his day). A block meant only for her chat reads it (§43 photo: only those chat kinds, and never with `call`, a chat turn on a call). A host that builds her chat prompt itself passes `kind: 'chat'` |
| `contextBlocks()` | state | → `[{ id, priority, budget, enabled, mandatory, custom }]` | the blocks, in order |
| `setContextBlock(id, patch)` | local | `{ enabled?, budget?, priority?, build?, after? }` → the block list | switch a block off, change its budget, swap its `build(ctx)`, or add a new block after another (a function: local only) |
| `resetContextBlocks()` | local | → the block list | back to the defaults |
| `modelTuning(model, notes?)` | pure | model id, her notes → string | the per-model notes that go in the closing message |
| `personaState()` | state (event `persona`) | → `{ v:1, name, presence, doing, mood, moodAt, lastAt, gapMin, pronoun, words }` | his state, as words for the prompt and fields for a face (§8) |
| `lastContext` (getter) | state | → `{ size, report, memory, skipped, at }` or `null` | what the last turn's prompt was made of (sizes only, no text) |
| `logEvent(e)` · `logEvent(e, { to })` | call (event `logged`) | `{ app, who, what?, line, title?, detail?, at? }` → `Promise<entry>` | one line into the phone's event log (§23), from any app; the core never needs to know the app. The line goes into the day log of the companion open when it was logged, even if she opens someone else before the queued write lands (§25 `records.bound`); `{ to }` puts it into the bound companion's day log (§5). If he was removed from her contacts meanwhile it is not written and the promise rejects with `code: 'moved'` |
| `eventList(opts?)` | call | `{ days?, app? }` → `Promise<entry[]>` | the log of the last `days` days (default 7, at most 60), oldest first (§23) |
| `refreshLife()` | call | → `Promise` | reads his records again for the `life` block (§16), and the event log for the `events` block (§23). The core does this by itself on the events `records`, `loaded` and `contacts`, and `send` waits for it; an app that builds a prompt right after writing a record may `await` it first. |
| `buildContext(opts)` → `life`, `memory.resting`; `lastContext.life` | (added fields) | `life: { lines, records }` or `null`; `memory.resting`: how many memories rest this turn | sizes only, as `memory` |
| `send(text, settings, …)` | (existing) | | builds with `settings` (so `assembly`, `contextBudget`, `userPersona`, `timezone`, `modelNotes`, `model` count); with `assembly: 'none'` the request also carries `user: <contact id>` (§10) |

### Records

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `records.list(type)` · `records.get(type, id)` · `records.put(type, record, {app?})` · `records.remove(type, id)` · `records.types()` | call (event `records`) | see §12 | an app's own record types, in his folder (or in memory in demo) |

### Her own store

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `myRecords.list` · `get` · `put` · `remove` · `types` | call (event `records` with `owner: 'her'`) | as `records` (§12) | the same record API on **her** store, beside his folders, whoever is open (§24) |
| `myStore` (getter) | state | → `{ owner: 'her', where: 'phone' \| 'memory', format }` | where her store lives: the in-browser folder, or memory for the visit when ephemeral |
| `herProfile()` · `loadHerProfile()` · `setHerProfile(patch)` | state / call (event `herprofile`) | `{ name, avatar, pronouns }` | **her own name, picture and pronoun**: one record `profile/me` in her store (so in her backup, never in his folder). `avatar` is a small `data:image/…` picture; `pronouns` `'she/her'` \| `'he/him'` \| `'they/them'` (`''` = she/her). The page reads it once at boot and changes it in 聊天设置 (聊天 ⋯, or a tap on his picture or name) |
| `userName()` | state | → string | the name his prompt gives her: her profile's name, else her imported chat's `user_name`, else `'You'`. **prompts only**: `buildContext` (so `send`, `turn`, 主动 and the apps' prompts), the memory and day prompts and regex `{{user}}` read it. What is stored in his folder never carries it (her profile stays out of his folder): her messages in `chat.jsonl` keep the chat's own `user_name`, and so does a chapter opening |
| `herPronouns(settings?)` | state (reads her profile) | → `{ en, zh, not, subj, obj, poss, own, s }` | the pronoun he uses for her: `settings.userPronouns`, else her profile's, else she/her (她). The closing block says it after his own (§16), and the 心声 rule names it (§7); the app's own sentences about her that name her by pronoun (the `user` and `known` blocks, the note after her message) take their words from it, and for he/him or they/them the closing line adds how to read the app's other she / her |
| `myStoreFiles()` | call | → `Promise<{ path: text }>` | her store as files, for the backup (§13) |
| `restoreMyStore(files)` | call | `{ path: text }` → `Promise<{ added, kept }>` | adds the records her store does not have; never writes over one it has |
| `shareWith(e)` | call (event `shared`) | `{ app, id, line, how?, title?, until?, item?, at? }` → `Promise<entry>` | she lets the open companion know one thing of hers: kept in **his** folder (`known`), and in his prompt (block `known`, §16) marked with how he knows it |
| `knownList(opts?)` | call | `{ app? }` → `Promise<entry[]>` | what the open companion was shown, oldest first |
| `buildContext(opts)` → `known`; `lastContext.known` | (added fields) | `{ lines, total }` or `null` | sizes only, as `life` and `events` |

### Reply options

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `parseReply(text)` | pure | the model's raw text → `{ text, emotion, labelled, inner, noReply, nextContact }` | reads the whole reply format (§7); every field always there; never throws |
| `assemble({…, inner?, noReply?, next?})` | (existing) | three options, all off by default | ask the model for the 心声, no-reply and next-contact tags (§7) |
| `send(text, settings, {…, inner?, noReply?, next?})` | (existing) | the same three options, passed to `assemble` | a reply with `noReply` (or nothing left once tags are cut) is **not** added to the chat: no `message` event, event `noreply` instead, and `send` returns his message with `mes: ''` and `extra.modu_no_reply` |
| `send(text, settings, {…, later?})` | (existing) | `later: true` (from `reach.sendOptions()` while he is asleep) | her message goes into the chat with `extra.modu_asleep` (when it came: delivered, not read), **no model call**, no phase change; event `deferred` (her message) instead, and `send` returns his message with `mes: ''` and `extra.modu_no_reply: 'asleep'`, unsaved. The scheduler books his reply for his wake (§37) |
| `send(text, settings, {…, quote?})` (edits 0.1, 消息操作) | (existing) | `quote: { who: 'her' \| 'him', text, id, taken? }` (what `chatEdit.quote` gives: `id` the quoted message's pointer, `extra.modu_id`; `taken` ms, when the quote was taken) | her message keeps it as `extra.modu_quote` `{ who, text, id }` (`text` at most 200 characters, spaces folded); her history line carries it, and an outside mind's door `turn` body carries `quote: { who, text, gone? }`. No quote (her message goes without one): no words; no `id`; no message of that side with that `id` in his chat now; that message taken back; or changed at or after `taken` (edited: `modu_edited`, or an unsent one's `modu_changed`; his reply written again: `modu_regenerated`). Without it: as before |
| `buildContext({…, actions?})`, `send(text, settings, {…, actions?})` | (existing) | `actions`, on unless `false` | on: `ACTION_RULE` (an action between asterisks on its own line, most replies none); `false`: `ACTION_OFF_RULE` (only what he would type: no actions, no narration). Neither for letters/diary (`bubbles: false`) or the call. The page passes `modu-look.actions !== 'off'` |
| `buildContext(opts)` → `pictured` (her photo) | (added field) | `[send_date]` | the messages of hers whose content parts (a picture, §10) are in this request, from the history block (or the skipped path's last message); `[]` with none. `send` settles her photos by it once he answered (the per-turn settle, `send` above) |
| `buildContext` | (existing) | | his past replies in the history block reach the model without their final 。 (`chat.jsonl` unchanged); when `chatLanguage` of the chat is `en`/`other`, the closing message says the chat is in that language and asks for the reply (and 心声) in it |
| `deriveMemory` | (existing) | | with a memory language set in the defaults (Modu: Simplified Chinese), a chat that `chatLanguage` reads as `en`/`other` gets its memories in that language instead, written "I" to "you"; a Chinese chat gets the set language. `{language}` still wins. The neutral core (no default) asks for the chat's own language |

### First run

Modu opens like a phone: the lock screen (§20), then home. A fresh install finds the default
companion char in 聊天 (card: `samples/char_zh.png`, or `samples/char_en.png` in English mode).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `firstRun(base='../samples/', {lang?})` | call | URL prefix, `lang` `'zh'` (default) or `'en'` → `Promise<Contact \| null>` | **only on a fresh install** (no contacts and nothing in the in-browser folder): saves `base + 'char_zh.png'` (`'char_en.png'` with `lang:'en'`) into the in-browser folder (`where: 'phone'`) and opens him. The answer is kept in IndexedDB `kv` key `firstRun` (`{ at, seeded: '<name>' \| '' }`), so an existing user never gets him forced in and deleting him never brings him back. The check is made again inside the save lock, and nothing is seeded while another save waits for it; when the tab closed after he was saved but before the note was written, the next start writes the note with his name and `id` from his manifest's `seeded`, so `firstCompanion` still knows him. `null` when nothing was seeded, in demo (`ephemeral`), or if the file could not be fetched (then it tries again next time). The page calls it at boot after `loadContacts()`, never with `?demo`. |
| `firstRunError` | read-only | → `string` | why the last `firstRun` failed (the caught error's message, at most 200 characters), `''` when it did not fail or has not run. The page says it in one line on 搬家 while nobody is here (`import.first.fail`), so a first start that put nobody here is never silent |
| `firstRunDetail` | read-only | → `string` | the failure in `firstRunError` as the line to copy (`saveFailure`); `''` when it did not fail |
| `storageCheck({ wait? })` | function | → `Promise<{ ok, kind, why, small, big }>`, never rejects | can this browser keep anything: writes, reads and removes a small value (`kv`) and a 256 KB one (`vfs`, the size Chromium keeps as a file beside its database), keys `.modu-check`, none left behind. `small` / `big` are `'ok'`, the error's name or `'no-answer'` (after `wait` ms, default 6000); `why` is `''`, `'no-indexeddb'` (memory: gone when the page closes), `'writes'` or `'big-writes'` |
| `saveFailure(err)` | function | any error → `string` | one line she can copy instead of us guessing: `出错记录 · step · file size · error name · its message · tries · browser · storage kind`, `''` for no error. Follows `err.cause` to the browser's own error. Nothing of hers goes in it |
| `contactsUnread` | read-only | → `boolean` | her list could not be read this visit, so "nobody here" would be wrong |
| `removeContact(id, {files?})` | call (events `contacts`, and `loaded` with `files`) | (existing; one option) | `files: true` also deletes his folder **when it is in this browser** (`where: 'phone'`) and, if he was open, empties `store` and emits `loaded`. A folder on her computer is never deleted (only forgotten). Without the option he is only forgotten. The page asks first (删除联系人: a long press on him in 聊天, or 聊天 ⋯). |
| `greetingFor(card, date)` | pure | a card (V2 `data`), a `Date` → string | his first line for that time of day from `card.extensions.modu.greetings`, or `''`. Used when a chat is empty (before `first_mes`). |
| `firstCompanion({keep?})` | call | → `Promise<{ id, name, used } \| null>` | the companion `firstRun` seeded, while he is still a contact (the kv note keeps his `id`); `used`: a message of hers is in his chat. The page, after she moves her own companion in, leaves an unused one in 聊天 and asks (the delete sheet, 删除 / 留着) when she used him; he is removed only on her 删除. `{ keep: true }` records 留着: `null` from then on. |

**Card extension:** `card.extensions.modu.greetings` = `{ morning, noon, afternoon, evening, night }`
(strings, any may be missing): morning 05–11, noon 11–13 (falls back to `afternoon`), afternoon 13–18,
evening 18–23, night 23–05, by the phone's clock (`now()`). An empty chat starts with that line instead of
`first_mes`; it is chosen each time he is opened until her first message saves the chat.

### The core's version

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `version` | pure (constant, read only) | → `'0.9'` | the version of this API (the `core` number in this section's title and the table at the top), not the build's (`<meta name="modu-version">`, §19). A host can check it before calling a newer member; a remote core reports the version it speaks. Assigning to it does nothing (it throws in strict code). It lives in one place, `CORE_VERSION` in `app/core.js`, and moves with this section's title. |

### The core in files, the host and life types

**The core's files.** `app/core.js` is the one file every page and outside app loads, and `window.ModuCore` is the
one face. It is the files in `app/core/` joined, byte for byte, in the order of `app/core/index.json` (among them
`kernel`, `time`, `local`, `lore`, `reply`, `memory`, `import`, `store`, `contacts`, `records`, `her-store`,
`life-block`, `life-types`, `events`, `known`, `seam`, `context`, `brain`, `memory-job`, `turn`, `settings`, `api`).
`core.js` must be their exact join: after a change to a file in `app/core/`, join the files again, byte for byte, in the
order of `index.json` (the script that does it for us is not in this repo). Each file also
runs on its own, in that order, as a plain `<script>`. The files share a private namespace that `api.js` closes once
`ModuCore` is made, so nothing outside the core reaches its insides. A new app never edits a file in `app/core/`, and no
core file names an app (`life-types.js` excepted).

**Headless use.** The core loads in a plain JS runtime (Node, a worker, Deno) with no `window`, `document`,
`location`, IndexedDB, `localStorage`, `Image` or `BroadcastChannel`; `ModuCore` is set on the global (`window` in a
page). At load it only looks whether `location`, `BroadcastChannel` and a timer exist; everything else is looked up
when first used.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `setEnv(patch)` | local | `{ fetch?, clock?, storage?, prefs?, channel?, socket?, thumb? }` → what is in use, e.g. `{ fetch:'host', storage:'memory', … }` (`'host'`, `'default'`, or for storage `'indexeddb'` / `'memory'`) | what the core needs from where it runs. `fetch(url, opts)`: the brain link, `loadDemo`, `firstRun` (default: the runtime's `fetch`, looked up at each call). `clock() → Date` (same as `setClock`). `storage`: `{ get(table, key), put(table, key, value), del(table, keys), keys(table) }`, each a Promise; optional: `putMany(table, [[key, value], …])` writes them all or none, which the in-browser folder then uses for a whole save; `keys(table, prefix)` may list only the keys that start with `prefix`, and a host's that lists all is fine; `reopen()` drops the connection. Any storage's `get` / `put` / `putMany` / `del` / `keys` that rejects with `AbortError`, `UnknownError`, `InvalidStateError` or `TransactionInactiveError` is called again by the core, up to three tries, `reopen()` first, so each must be safe to repeat; a full phone is not tried again. The default IndexedDB storage keeps one connection, opens it again when the browser closes it, and rejects a write whose transaction aborts (a full phone) instead of waiting forever; tables `kv` (contacts, `currentId`, `firstRun`, `vrm`, `forgotten`: the in-browser folders of companions she forgot without deleting; `removeAfter`, see `saveImport`) and `vfs` (the in-browser folder, `phoneRoot()`); default IndexedDB `modu`, else memory. `storage` also holds her own store (§24, the in-browser folder `modu-her` in table `vfs`). `prefs`: `getItem / setItem / removeItem` for settings (default `localStorage`, else memory). `channel`: the body seam's (`postMessage`, `addEventListener`; default `BroadcastChannel('modu-body')`, if any). `socket(url)`: the bridge's WebSocket. `thumb(url) → Promise<data URL>`: a contact's picture (default a canvas, `''` with no document). `null` puts one back to its default; an unknown key throws. |
| `lifeTypes.add(type, lines)` | local | a record type (§12 rule), `lines(record, words) → [{ at, text }]` (or `{ lines }`) → the declared types | declares a record type to the `life` block (§16 6b): its records are read and each becomes the lines `lines` returns, newest first. `words`: `{ t (now, ms), she, She, her (her name, or she / She / her), clip(text, n), ago(ms), ahead(ms) }`. Declaring a type again replaces its `lines`. A bad type throws. |
| `lifeTypes.hold(type, on = true)`, `lifeTypes.held()` | local | → the held types | a held type stays declared but is not read into the block until `hold(type, false)`. 信箱 holds `letter` while the app is held (开发中, §11 `ModuApps.hold`), so his prompt says nothing of letters she cannot open. |
| `lifeTypes.remove(type)`, `lifeTypes.list()` | local | → the declared types | takes a type out; lists them. Modu's four (`moments`, `letter`, `diary`, `peek`) are declared by `app/core/life-types.js`. |

### App sessions and his turn in an app

The core knows no app: a session, a card and a notice rule carry an app's id as data, and `app/core/sessions.js` and the
`activity` block name none. The page's helper on these calls is `ctx.session` (§11).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `turn(told, opts?)` | call | `told` (one system line), `{ inner?, max?, tags?, settings?, as?, app?, said?, by? }` → `{ text, inner, mood, raw, noReply, tags }` (§38: `app` the app's id, which the page's `s.turn` passes; `said` her own words when the app has them; `by: 'phone'` for what the phone did; a card's turn ignores the three, an outside mind gets them as a door `turn` from `app:<id>`) | **one "his turn" inside an app**: his usual prompt (`buildContext`, so the event log and the `activity` block are in it) plus `told` as one last system line, through `ModuCore.callModel` (so a host or a test that swaps it is heard), read with `parseReply` (§7). **Nothing is added to the chat**, no `message` event. `inner`: ask for his 心声. `max`: `max_tokens` (default 400). `tags`: app tag names, e.g. `['出']`: a `[出: 石头]` is cut from `text` and given back as `tags['出']`. `text` and `inner` are tidied (`tidyCJK`); `raw` is the model's text as it came; `mood` the emotion label. Throws when the model fails. Phase `thinking` while it waits, `idle` after. Counted for the cost meter (§37) under `as` (default `'app'`). 他可能喜欢 does not use `turn` (§11). 小游戏, 钱包 (and so 购物, 外卖) and 一起听 call it; 钱包's `sayAsHim` stays for when his words should land in the chat. |
| `beginSession(o)` | call | `{ app, title?, id? }` → `Promise<{ id, app, title, contact, at, hold }>` | opens an app session for the companion open now (`contact` = `currentId`). `id` may be given (letters, digits, `_ -`, at most 40) or is made. A bad app id or id throws; no companion open throws. Event `session` `{ op:'begin', session, open }`. |
| `holdSession(id, line)` | call | → `Promise<session \| null>` | the line his chat turns see while the session is open (`''` = none), at most 160 characters: the `activity` block (§16). Event `session` `{ op:'hold' }`. |
| `endSession(id, o?)` | call | `{ card? }` → `Promise<{ session, card }>` | closes it (event `session` `{ op:'end' }`); `card` (`{ line or mes, id?, type?, title? }`) adds **one neutral summary card** to the chat (§18, `addChatCard` with `kind:'summary'`, the session's app and id, its title by default), only while the same companion is still open. Ending one that is not open does nothing: `{ session:null, card:null }`. |
| `sessions` | state | → `[session]` | the open sessions, oldest first (copies). Mirrored from the `session` event's `open`. Sessions live in memory: a reload ends them. |
| `addChatCard(card)` | call | `{ kind ('summary' default \| 'invite'), app, line or mes, title?, session?, id?, type? }` → `Promise<message>` | adds a neutral chat card (§18) and announces it (`message`). An unknown kind, an empty line or no companion throws. |
| `chatCardKind(m)` | pure | message → `'summary' \| 'invite' \| ''` | whether a message is a neutral chat card, and which |
| `noticeRules.add(what, rule)`, `.remove(what)`, `.list()` | local | `what` an event kind (§23 `what`, 1 to 40 characters), `rule(entry, words) → line \| ''` → the kinds with a rule | **the seam that decides whether, and how, an event reaches his prompt** (events 0.2). With a rule, the `events` block shows the rule's line for every entry of that kind instead of its own (`''` / `null`: not this one); `words` = `{ t, she, ago(ms), kind }` (`kind`: the kind of request being built, §23); a rule that throws counts as `''`. Without one, an entry shows its line, and a `quiet` entry shows nothing. **The core ships with no rule.** For example, 查手机 logs a quiet `peeked` entry, and a rule added with `noticeRules.add('peeked', …)` decides whether he may notice she looked (rarely, depending on his mood). |

### Shared shapes: records, jobs, his day and the rest (§25 to §37)

The shared shapes the later sections build on. Each has its own section; this is the list of members. Each lives in
its own file in `app/core/` (`params`, `card-state`, `jobs`, `day`, `memory-source`, `prompts`, `layers`, after `known`
in `index.json`) and names no app.

| Name | Kind | Section |
|---|---|---|
| `records.commit(type, record, { writer, app? })`, `myRecords.commit` | call | §25 the record header |
| `jobs.add` · `get` · `list` · `due` · `done` · `drop` (grown: `drop(id, writer, why, { blank })`, the job keeps no words) · `cancel`; `bell.ring` · `bell.set` · `bell.host` | call (events `job`, `bell`); `bell.set` local | §26 |
| `day.get` · `day.put` (call); `day.visible` · `day.slotAt` · `day.shape` (pure) | | §27 |
| `lead(part)` (pure): who leads a part of his life: his record `mind/config.json` first, then `settings.lead`, then `'modu'`; for an outside mind `'theirs'` or `'off'`, never `'modu'`; any kind's name is a part | settings; the per-companion half in mind.js | §27, §38 |
| `door` · `minds`: the turn door, his mind (Modu's own or an outside brain) and the one way to it | mind.js | §38 |
| `chatSignals(msgs, card?, name?, user?)` (pure): `{ handed_back, card_brief }`, what the chat shows this turn, for a preset block's `modu_when` | context | §32 |
| `personaNote(contactId?)` (pure, on `window.ModuCore`) and `personaRead` (a promise): her persona note for a companion, the one home of the rule: the newest `persona` record of her store whose `for` lists the id (default the open companion), else the newest whose `for` is `'all'`, else `null`; it returns a copy of the record (`{ id, text, for, at, name?, … }`), and the `user` block uses its `text`. A note for all never hides his own. Read from a cache that is refilled on `loaded`, `contacts` and each `records` event of her store for type `persona`; `personaRead` settles when the refill is done, so a host awaits it with `paramsRead` / `defaultsRead` before a first build | context | §16 `user`, §24 |
| `personaState()` has `where`, `busy`, `what`, `since`, `moodWord`; `setDayPlan(fn)` may return a status object | state / local | §27, §8 seam 0.4 |
| `param(name, fallback)`; `params.get` · `info` · `source` (state); `params.use` · `setHer` (local); `params.read` (call); `params.CAPS` · `DEFAULTS` · `FORMAT` | | §28 |
| `state.declared` · `view` · `when` · `undertow` (state); `state.get` · `nudge` · `refresh` · `settle` (call; event `state`); `state.away`, `state.engine` (pure) | | §29 |
| `memorySource.use` (local); `memorySource.id` · `outside` (state); `memorySource.recall` · `tell` (call) | | §31 |
| `layers()` | state | §32 |
| `prompt(name, vars)`, `prompts.info` (call); `prompts.fallback` · `base` · `forget` (local); `prompts.parse` · `fill` (pure) | | §33 |
| `setPronouns(p, { writer? })`, `pronouns()` (same shape) | call / state | §35 |
| `parseReply` also returns `promises` and `state` | pure | §7 reply 0.4 |
| events `params`, `state`, `job`, `bell` | | §2 |
| `jobs.handle` · `run` · `move` · `next` · `prune` · `owners` | call / local | §26 |
| `clock` (`start` · `stop` · `tick` · `on` · `before` · `after` · `running`), `reach`, `sideCall`, `calls`, `sideSettings`, `useSettings`, `loadReach`, `saveReach`, `paused`; events `clock`, `reach`, `sidecall` | | §37 |
| `currentSettings()` (optional: a reader falls back to `loadSettings()`) | state | §37 (`useSettings`): a copy of the page's chat settings as they are now (`useSettings`' fn, else the remembered ones). **It carries the chat key** (a key kept for this visit only too), as `sideSettings()` with no argument already does. Read only; §43 reads the chat's address and key here at the moment of a photo: the key is never written anywhere, and the address only as a hash, in `modu-photo.ways`, and not at all while chat's 记住设置 is off |

### Cards and layers

Core files after `layers.js`: `preset.js`, `regex.js`, `cards.js` (each names no app). Every member has its own section.

| Name | Kind | Section |
|---|---|---|
| `regex.prompt(text, { who, depth })` · `regex.display(text, { who })` · `regex.markers(text)` · `regex.run` · `regex.risk` · `regex.parse` · `regex.layer(side)` · `regex.stopped()` · `regex.forget()`; the sandbox: `regex.vetAll()` · `regex.vet(scripts)` (call) · `regex.vetWith(fn)` (local) · `regex.verdict(find)` (state) · `regex.loreKey(src, flags)` (state) · `regex.vetTime(ref, ms)` (pure) · `regex.clean(text, vars?)` (pure: a card's raw machinery out of his words) | pure / state | §32 regex |
| `state.get(key)` has `tier`; `state.engine.tier(decl, value)` | | §29 |
| `moduDefaults.base(url)` · `read()` · `get()` | local / call | §32 Modu's defaults (`app/defaults/`) |
| `parsePreset(json)` (pure) · `presetLayer()` (state) | | §32 presets |
| `loreSelect(entries, { scan, count, timing, gate, seed, depth })` | pure | §16 the 世界书 timing set |
| `loreBooks()` | state → `[{ from: 'card' \| 'hers' \| 'folder', name, entries: [{ title, keys, content }] }]` | the 世界书 Modu reads for the open companion, as a reader shows it: the card's `character_book`, the books in `extensions.modu.lore`, the books beside the card (`folderData.lore`, a name already in the card not twice); each entry that is on, by `comment` (title), keys and words, nothing else of it (never its `extensions`: unlock rules and state keys stay out). Pure reader; books with no entry left are left out. §11 档案 |
| `calendar.lunar(t)` → `{ md, leap, eve } \| null` · `calendar.term(t)` → a solar term's pinyin name or `''` | pure | §29 time gates |
| `calibrate(settings?, { force? })` → `{ ran, ok, why, params? }` | call | §28 calibration |
| `chapters.list()` (state) · `chapters.start(i)` (call; event `chapter`) · `chapters.now` | | §16 chapters |
| `exportCard()` → `{ filename, blob }` | call | §32 the card back out |
| `unusedParts(card, folderData?)` → `{ script, mvu, html, link, sampling, notes, greetings, none }` | pure | §32 never run |
| `addBesideCard(staged)` → `{ added: [{ file, kind, n }] }` | call (event `loaded`) | §32 files added later |
| `presetSwitch(id, on)` → `true \| false`; `presetLayer()` has `mine` | call / state | §32 presets |
| `guessPronoun(card)` (pure) · `answerPronoun(staged, p)` (pure) | | §35 |
| `currentState()` → `{ fixed, now: [{ key, value, from }] }` | state | §30 |

### Her own model service

In `app/core/brain.js`; §10 has the rules.

| Name | Kind | What it does |
|---|---|---|
| `modelServices` | pure (constant, a fresh frozen copy each read) | `[{ id, endpoint }]`: OpenRouter `https://openrouter.ai/api/v1`, DeepSeek `https://api.deepseek.com/v1`, SiliconFlow `https://api.siliconflow.cn/v1`. 设置 lists them by name (words `model.svc.<id>`, where to get a key `model.how.<id>`) with 自己填 (`'own'`) last |
| `normEndpoint(address)` | pure | → the address the service answers on (§10): a scheme added if missing, a trailing `/` and a pasted `…/chat/completions` or `…/models` taken off, `/v1` added to a bare host, `openrouter.ai` (or `…/v1`, `…/api`) → `https://openrouter.ai/api/v1`; any other path kept as typed; `''` for none |
| `serviceOf(address)` | pure | → `'openrouter'` / `'deepseek'` / `'siliconflow'` for their addresses (however typed), `'own'` for any other, `''` for none |
| `listModels(settings)` | call | → `Promise<[{ id, name, price: { in, out } \| null, free, context }]>`: `GET {endpoint}/models` with her key (§10). Prices are US$ per million tokens (OpenRouter's `pricing`), in the service's order. Not a model call: not counted in 用量 and not held by 暂停 (her own tap). Throws as `callModel` does (`code` `nolist` when the service answers without a list) |
| `callModel` / `testConnection` | call | errors carry `code`, `status`, `detail` (§10); `testConnection` allows 600 tokens |

## 2. Core events (core 0.3, live)

Subscribe with `ModuCore.on((ev, data) => …)`. A listener that throws does not stop the others.

| Event | `data` | When |
|---|---|---|
| `loaded` | `store` | a companion was loaded or switched to |
| `contacts` | Contact[] | the list changed |
| `message` | message | a message was added (hers or his) |
| `phase` | phase string | thinking / speaking / idle |
| `memory` | memory[] | memories were added, edited, deleted or derived |
| `memoryjob` | `{ running, done, total, found }` | 整理 started, read one more part, or ended (`running: false`) |
| `memorysource` | `{ ok: false, id, late? }` | her own memory source failed (or was late) before a turn; that turn used Modu's own memory block (§31) |
| `avatar` | URL | his picture changed |
| `pronouns` | `'he/him'` … | 人称 changed |
| `bridge` | `{ status: 'off'\|'connecting'\|'on'\|'retry'\|'bad', drivers }` | the bridge connection changed |
| `error` | string (for her, in Chinese) | something failed quietly (e.g. the chat could not be saved) |
| `presence` | `'here' \| 'asleep' \| 'busy'` | his presence changed (a turn started or ended, quiet hours, a body said so) |
| `bodymodel` | file name, or `''` | his 3D avatar was set or cleared |
| `defaults` | `getDefaults()` | the product defaults changed (`setDefaults`) |
| `persona` | `personaState()` | his state changed (presence, mood, after a turn) |
| `records` | `{ type, id, op: 'put' \| 'remove' }` | a record was written or removed (§12) |
| `cardlayer` | `{ op: 'put' \| 'drop' \| 'read', rev }` | her edits to the open companion's card or 世界书 changed (`cardLayer.put` / `drop`; `read`: a put lost the race and the newer layer was read back); `store.card` is already the new one |
| `noreply` | his message (`mes: ''`, `extra.modu_no_reply`) | he read her message and did not answer; nothing was added to the chat |
| `deferred` | her message (`extra.modu_asleep`) | `send(…, { later: true })`: she wrote while he was asleep; nothing was asked of the model; his reply is booked for his wake (§37) |
| `logged` | the entry (§23) | an app wrote one line into the event log |
| `session` | `{ op: 'begin' \| 'hold' \| 'end', session, open }` (`open` = `sessions`) | an app session began, changed its hold line, or ended (§1, §11) |
| `modelerror` | `{ code, status, own, at }`: `code` as §10 (`key`, `notmodel`, `net`, …), `status` the HTTP number or 0, `own` true for a call that is hers (`extra.own`: her chat turn, 测试连接); never the service's text or her key | `callModel` failed with a code (it still throws). Modu's page uses it to tell her, in a sheet, why her message did not go and what to do next |
| `edited` (edits 0.1, 消息操作) | `{ op, at, is_user, id?, removed?, dropped?, msg?, companion, here, partial?, failed? }` (`partial`, `failed`: as the action's result, when a copy could not be cleared; `id`: the message's `modu_id`; `companion`: whose message it is, his contact id; `here`: true when it was said while he was still the one open and had been since the action began) | she recalled, deleted or edited a message, or his latest reply was written again (`ModuCore.chatEdit`); for a regenerate, `msg` is the message with his new words. Always said. A listener acts on the open chat only when `here` is true and `companion` is the one open (a core that sends neither is read as the open one's). No `message` is emitted for a regenerate: `message` keeps its meaning, a message was added. A reader that acts on a new reply of his (a screen that draws it, `reach` that books its tags, his day) listens for `edited` `{ op: 'regenerate' }` too |
| `pictures` (her photo) | `{ contact, at, why: 'content' \| 'image', code, status }` (`at`: her message's `send_date`) | her turn went with a picture and the service refused it: `content` (what is in it: a filter, a 400 naming safety or moderation) or `image` (the model takes no pictures: a 400 / 422 / 404 naming the image); it is being sent once more without the picture. The senses remember `image` as "this model cannot see" (by `use`) |
| `seen` (her photo, reply 0.5) | `{ contact, at, ids: [id], seen: [text] }` | he answered (a no-reply too) a turn of hers in which the pictures of these photos went (`ids`, her-photo record ids, in the order they went; set by the per-turn settle, §1 `send`), and `seen` holds his `[看到: …]` lines (§7) for them in that order, never his words (it may be shorter than `ids`, or empty). Told for Modu's own mind only; her photos (app/her-photo.js) keep each line on its own photo, by id, through their own handle |
| `settled` (her photo) | `{ contact, at, photos: [{ at, ids, seen, why }] }` (`photos[].at`: her message's `send_date`) | the per-turn settle (§1 `send`) changed the marks of these photo messages of hers (his answer to her turn, or his reply-later, reached him): the page draws her grey line again at once, from the new mark |
| `storage` | `{ persisted: true \| false \| null, where? }` | after `saveImport` put her own companion (not a seeded or sample one) into the in-browser folder and asked the browser to keep it: `false` = the browser may still clear him (Safari after 7 days without a visit unless Modu is on the home screen, private browsing when the tab closes, Android under storage pressure); `null` = it cannot say. With `where: 'memory'` and `persisted: false`, the save went into memory because this browser has no storage, seeded and sample companions too. The page tells her once how to keep him |

Order in one `send()`: `message`(hers) → `phase: thinking` → `phase: speaking` → `message`(his) → `phase: idle`.
`presence` events may come in between (busy while he answers); a listener must not depend on their place.
A listener must ignore events it does not know: more are added.

## 3. Words: `app/words.txt` (words 0.3, live)

| Rule | |
|---|---|
| Line | `name = text`. `#` starts a note. `\n` in the text = a new line. |
| Placeholders | `{name}` `{n}` `{source}` `{folder}` `{from}` `{to}`; `{v}` (the build version, `settings.version` and `about.version`, §19); `{tokens}` `{classes}` (look 0.1, only in `beauty.css.brief.text`); `{y}` `{m}` `{d}` (a date's year, month, day; app 日历, `app.calendar.*`) |
| The page | holds only names: `data-t` (text), `data-tp` (placeholder), `data-ta` (aria-label), or `T('name', vars)` in script |
| A missing name | shows the name itself (so a missing line is visible, never a crash) |
| Apps | add their own section `# ===== app: <id> =====` with names `app.<id>.…` (§11) |
| English, not offered | `app/words.en.txt`: the same names, under the same block headings, the same `{vars}`. Every name is first written in `words.txt`. **English is not offered in words 0.3**: `const ENGLISH_READY = false;` in `app/screens/words.js` is the one switch; while it is false the phone is 中文 whatever `modu-lang` holds, `modu-lang` is neither read nor written, `words.en.txt` is never fetched, `<html lang>` stays `zh-CN`, and no URL, hash, storage key, pref, import, page call or `navigator.language` can change that. With it on, a name missing in English shows its Chinese line (with the 他 rule), never the raw name; a name in `words.txt` needs no English line while English is not offered |
| Him in English | an English line says `{he}` `{him}` `{his}` `{he_is}` (`{He}` `{Him}` `{His}` `{He_is}` with a capital): he / him / his / he is, she / her / her / she is, they / them / their / they are, from his pronoun. A var of the same name the caller passes wins (the games pass `{her}` `{his}` `{him}` as counts), unless it is the Chinese word itself (他 / 她 / TA, as 日历 and 清单 pass `him`): an English line then says him in English. "they" is plural, so no present-tense verb after `{he}`. Chinese lines keep 他 and the 他 rule |
| `\s` | in `words.en.txt` only: a space kept at the start or end of a line (a joiner such as `, and `); the loader trims the rest. `words.txt` keeps `\s` as written (a Chinese line may quote a regex) |
| The choice | prefs `modu-lang` (this page's localStorage) may hold `'zh'`, `'en'` or `'system'` (跟随系统 / follow the phone's language), so no rename is needed when those are offered; any other value counts as nothing kept. **Nothing kept: 中文, always** (`fromPhone` false). With English offered, a kept `'system'` follows the phone (`zh*` → `zh`, else `en`) and stays kept. In words 0.3 none of this is read: 设置 draws **no** 语言 row, and the phone is 中文. What **he** says follows the chat, never this |
| His record follows the chat | a line that reaches **him** (a told line, an event's line or title, a line an app writes into the chat as her message or as a card, a name kept in his records) is part of the conversation's record, not of the screen. The 51 names that only he reads have **no English line** |
| The page's face | `window.ModuWords` (frozen): `T(name, vars)` (the line in the phone's language: 中文 in words 0.3), `wordsLang()` → `'zh'` \| `'en'` (what the phone shows; `'zh'` in words 0.3), `wordsChoice()` → `'zh'` \| `'en'` \| `'system'` (what she chose; `'zh'` while English is not offered), `setWordsLang(lang)` → `Promise` (with English offered: reads the file, keeps the choice, draws the words again; English that cannot be read keeps the language she had and says so. In words 0.3 it refuses and stays 中文), `langOfPhone(navLang)`, `fromPhone` (false), `englishReady` (false). Apps get the same `T` as `ctx.T` (§11) |

The file is edited by hand. Never rename a name that may have been edited; add a new one.

## 4. Skin contract (skin 0.3, live)

The look is two layers. **`app/layout.css`** is the app's own frame: positions and sizes, no colours
(every paint is a `--m-*` token), and a fallback for every token beyond the base set (the first Tokens row), so a skin
that sets only those still works. **A skin** is one complete CSS file, `app/skins/<id>.css`, loaded after it: it sets the
tokens and the look (colours, glass, borders, shadows, fonts, wallpapers), never positions or sizes,
and never imports another skin. Skins: `rouguang` (Modu 柔光, the default) and `modu`. The page
keeps every name below stable; a skin may style them.

| Kind | Names |
|---|---|
| Switches on `<html>` | `data-skin="<id>"` · `data-night="auto\|on\|off"` · `data-bubble="round\|square"` · `data-font="system\|serif"` · `data-wall="\|room\|photo"` · `data-shot` (screenshots) |
| Tokens | `--m-bg --m-fg --m-fg2 --m-muted --m-me --m-me-fg --m-ta --m-ta-fg --m-soft --m-line --m-ink --m-wall --m-dock --m-radius --m-bubble-radius --m-display --m-body --m-font --m-shade --m-scrim --m-desk --m-frame` |
| Glass, wall, call and accent tokens | `--m-glass --m-glass-fg --m-glass-line --m-blur --m-on-wall --m-on-wall2 --m-label-shadow --m-accent --m-accent-fg --m-clock --m-chat --m-call-bg --m-call-bg-solid --m-call-fg --m-here --m-asleep --m-busy --m-danger --m-art --m-art-disc --m-art-ring` |
| Mood tokens | `--m-mood-joy --m-mood-sadness --m-mood-anger --m-mood-surprise --m-mood-relief --m-mood-neutral` (his mood's colour around his picture in a call with no VRM; `layout.css` falls back to existing tokens) |
| Page token | `--m-page` (the body of a page over the screen's wallpaper: 搬家, 聊天 list, 记忆, the lists, an app's own body; unset, each keeps its flat colour; 柔光 sets it `transparent`) |
| Modu skin tokens | `--m-edge --m-edge-dk --m-gold --m-gold-lt --m-gold-md --m-gold-dk --m-gold-wash --m-strong --m-strong-fg --m-logo`, and `.brand` (the logo on 搬家) |
| Wallpapers | plain rules on `.wp` (lock + home), `.screen:not(.on-wall):not(.call)` (app screens), `.call`, `.teaser`; never inside a token (browsers disagree on where its `url()` resolves from). `.wp-img` on top is her own photo or 他的房间. |
| Frame | `.phone .island .status .screen .screen.on-wall .pad-top .bar .back .title .sp .ic .av .av.sm .av.xs .glass .wp .wp-img` |
| 开屏 | `.splash .splash-mark .splash-word` |
| 锁屏 | `.lk .presence .pdot .lk-date .lk-time .lk-note .lk-hint .lk-bar` |
| 锁屏密码 (§20) | `.lk-code .lk-ask .lk-dots .lk-keys .k-del .lk-first` (the keypad; a wrong code adds `.shake` to `.lk-dots`, a typed digit `.on` to its dot) |
| 聊天 list | `.clist .citem .citem.add` (`.citem.add` = 添加联系人, always the first row) |
| 搬家 | `.imp .lead .drop .src .contact .btn .link .note`; the c.ai app's chooser: `.caipick .picks .picks.row .pick .pick.on .pthumb .pthumb.on .cainame` |
| 桌面 | `.wall .pages .page .page.p2 .wrow .w .w.big .w.him .w.cal .w.todo .w.music .clock .greet .sub .wx .days .grid .app .app.soon .tag .dots .dock` |
| 聊天 | `.chat .b.me .b.ta .b.pop .act .stamp .sticker .typing .sysline .inp .send .whobox .kao` (`.kao`: his mood as a kaomoji, §17); `.inner .inner-k .inner-t` (his 心声 under his reply, closed until tapped, §7); `.actline` (what he does, a quiet line with no bubble; `.b .act` is for actions inside her own bubbles); `.sticker.emo` (his mood as a phone emoji, at text size in a small bubble); `#s-chat.chatbg` (her chat background, `look.chatBg`, under a veil `--m-chatbg-veil`); her photo (§5): `.b.me.pic` (her own bubble, so a skin's bubble styles it; `data-ids`: its record ids; `.pic-note` takes `data-why`) holding `.pic-grid` (`data-n`: how many) of `img.pic-img` (`.gone` when the picture is not there), and `.sysline.pic-note` (`data-seen`), the one grey line under it when he did not see it; the preview sheet: `#picSheet .pic-thumbs .pic-thumb .pic-to .pic-how .pic-first .pic-warn`; her words carrying her photo to a place she was not told about: `#picCarry` holding the same `.pic-first`; 看你发的照片: `.sn-big` |
| 记忆 | `.mem .mcard .mcard.sum .hint .empty`; `.who` (whose words; `.on` on the chosen one), `.mtools .msearch .msort` (search and 按时间 / 按类别, shown from 6 memories), `.mgroup .mgroup.on` (a group's header; `.on` when open) |
| 形象 (its screen is `#s-body`) | `.tabs .tabbody .teaser .face .face.live .lock .dev .pic .chip .chip.ok .chip.soon .moodchip` |
| 视频通话 | `.call .vrm .noface .call-top .selfview .caption .call-say .call-ctl .hang`; `.noface` carries `data-mood` (his mood) and `data-phase` (`idle` / `thinking` / `speaking`), and `.talk` while he speaks |
| 美化 / 声音 / 设置 | `.list .group .gtitle .opt .val .choice .dot .switch .foot .looks .look` |
| Sheets | `.scrim .sheet .opts .btn2 .toast .items .month .row2` |
| Screens | one `<section class="screen" id="s-<name>">` per screen |
| App screens (§11) | `.screen.appscreen` with `id="s-app-<id>"`; an app's own classes start with `.a-<id>-` |
| Chat cards (§18) | `.appcard .appcard.me .appcard.ta .appcard.done .ac-m .ac-t .ac-s .ac-f` (layout.css; paint from `--m-accent` / `--m-accent-fg`) |
| Mood stickers | SVG symbols `#m-joy #m-sadness #m-anger #m-surprise #m-relief` (neutral shows none in chat; `#m-neutral` is the mood chip's). Joy shows a standard phone emoji instead, the words line `mood.joy.emoji` (😊; empty = no sticker), as `.sticker .emoji` and `.moodchip .emoji`; `#m-joy` stays defined for skins |
| An English font pack (look 0.9) | the family name `"Modu Pack Latin"` is reserved too: the English font pack she picked, added by `app/look.js` with a unicode-range of Latin letters and digits only (`ModuLook.LATIN_RANGE`), and named first by `app/parts.css` when `<html>` carries `data-font-latin` (one rule per `data-font` value), so Chinese and everything else falls through to the 字体 she picked |
| A pack's font (look 0.6) | the family name `"Modu Pack"` is reserved: it is the font a 美化包 carries (§39), added by `app/look.js` while that pack is worn and named by the pack's CSS in its tokens (`--m-font: "Modu Pack", …`). A skin never defines it; without a pack it does not exist and the stack falls through to the next family |
| 美化's four parts (look 0.8; grown, nothing renamed) | three switches on `<html>`, each removed when its part is `''` (so a look from before them carries none): `data-style="lace\|gingham\|tulle\|grid\|botanic"` (a pale style of Modu's, drawn over 柔光), `data-icons="line\|sticker\|pack"`, `data-frame="pill\|lace\|star\|tape\|ticket"` (a bubble frame; the fill and the text stay `--m-me` / `--m-ta` and their `-fg`); `data-font` gains `plain` (the system's own font, no Rubik) and `pack` (a pack's font part, the family `"Modu Pack"`). They are drawn by `app/parts.css`, a page file after the skin and before her CSS. Every rule of it that paints the phone's screens is under one of these switches; the rest are 美化's own strips of chips (under `#s-beauty`), which change 美化's own layout for everyone (its 风格 tiles are a strip, not a grid of two). A frame's rules weigh what `layout.css`'s bubble rules weigh, so her CSS (under `.phone`) wins over a frame, and a frame draws its fill on the bubble itself, so whatever reads the bubble's colour (`keepReadable`) reads the fill under her text. Its own tokens are `--mp-*` (a pattern's ink, a frame's line and tape: never text). A skin may style the switches or ignore them. The stickers (`data-icons="sticker"`, `app/parts/sticker/<id>.png`) use the icon rule below and nothing else |
| A tile's icon (look 0.6, the icon rule of §39) | `#s-home .app > i > svg.ic > use[href="#i-<id>"]` (the dock, page 1, page 2, all inside `#s-home`) is the one place a pack's icon goes; another screen's tiles (查手机 draws his phone's with the same markup) never wear it; `<style id="modu-pack-icons">` is `app/look.js`'s. A tile may also carry `<use class="ln" href="#l-<id>"/>`, its 线条 drawing (§39) |

**开屏.** Its own stylesheet (`app/splash.css`, linked before the skin), Modu's own look in every skin. Shown once per
visit (`sessionStorage['modu-splash']`), on screen at most 1.2 s, a tap skips it, the phone starts underneath.
`?shot=1` skips it; `?shot=1&splash=1` keeps it on screen for a screenshot. A skin may restyle it.

**A skin that is not offered.** A `?skin=mo` link or a saved look of `mo` falls back to the default skin.

## 5. Store: his folder (store 0.2, live)

Every companion is one folder she owns. On a computer it is a real folder; on a phone the same files
live in the browser (`VDir`), behind the same interface. There is no Modu server.

| File | Format | Written by |
|---|---|---|
| `card.json` | `{ "store": "modu-xiaoshouji-card/0.1", "data": <card, V2 data shape>, "source": {chunk, json} }` | Import only (`setPronouns` writes `pronouns.json`, §35: nothing in Modu edits the card) |
| `card.png` | the card picture as imported | Import |
| `avatar.png` | the picture she picked (wins over `card.png`) | `setAvatar` |
| `chat.jsonl` | 酒馆 format, unchanged: line 1 metadata, then one message per line | Import, every turn (a card brought alone with an opening she picked other than the first starts it with that opening, `extra.modu_opening`; where a message came from, `extra.modu_where`, below) |
| `memory/README.md` | a note for her | Import |
| `memory/<date>-<kind>-<slug>[-n].md` | §6 | Memory |
| `manifest.json` | below | Import |
| `<type>/<id>.json` | §12 | apps, through `ModuCore.records` |
| `params.json` | `modu-character-params/0.1` (§28) | calibration at import, or by hand |
| `pronouns.json` | `{ v, pronouns, writer, rev, at }` (§35) | Import (`writer: 'import'`), `setPronouns` |
| `state/<key>.json`, `job/<id>.json`, `day/<YYYY-MM-DD>.json` | §29, §26, §27, with the header (§25) | `state.nudge`, `jobs`, `day.put` |
| `scene/state.json` | `{ on, owed }` with the header (§25), §12 `scene` | `ModuCore.scene` (her switch, the line spent) |
| `overlay.json` | `{ v: 1, writer: 'her', rev, at, fields: { <field>: { text, was } }, lore: { <ref>: { content?, keys?, on?, order?, was } } }`: her edits, a layer over `card.json` and the 世界书 files beside it; `<field>` one of `description personality scenario mes_example system_prompt post_history_instructions`; `<ref>` `card/<i>`, `hers/<k>/<i>` or `folder/<file name in his folder, URI-encoded>/<i>` (the entry's index as stored; a book beside the card by its own file, since two books may share a name); `was` a short hash of the card's own words when she edited: an edit whose `was` no longer matches is kept and not laid over. Absent when she has changed nothing. Read when he loads; a file with nothing she may change in it is read as none; one that cannot be parsed, or with `v` above 1, is never written over or deleted | `ModuCore.cardLayer` only (`put`, `drop`). The backup carries it as every file; an export of the card (`exportCard`) never does |

`manifest.json`:

| Field | Meaning |
|---|---|
| `store` | the format and its version: `modu-xiaoshouji-store/0.2`; a folder saying `0.1`, or with no `manifest.json` at all, loads the same |
| `name` | his name |
| `imported_from` | `SillyTavern files` or `c.ai export (cai tools)`; also `c.ai export (c.ai app)`, `made in Modu (新建一个)`, and `made in Modu (人设文件 txt)` (or `docx`, `json`), read back as `'Modu'` (the loader reads 酒馆 from `/SillyTavern/i`) |
| `imported_at` | ISO time (the phone's clock, `now()`) |
| `seeded` | `true` for the default companion a fresh install put here (`firstRun`), absent otherwise; read as `store.seeded`. His move-in and the greeting he came with are then not time together (no "just arrived" 他在 at night, §1 presence) |
| `imported_msgs` | how many messages of `chat.jsonl` came in at import: those dated after `imported_at` are shown undated. A folder without it: every message dated after now is |
| `files` | the files written at import |
| `note` | free text |
| `records` | `{ "<type>": { "app": "<id>", "v": 1 } }`: the record types in this folder and the app that owns each. `{}` at import; a type is added the first time a record of it is written (and `store` becomes 0.2 then, in an old folder) |
| `memory_format` | `modu-xiaoshouji-memory/0.4`: the memory files are YAML front matter as in §6. Written at import; a folder without it holds older (0.2) files, which load the same |
| `card_folder` | what came beside the card in the folder she brought (§32): `{ preset?: { name, file, by? }, lore?: [{ name, file }], regex?: [{ name, placement, file }], contacts?: { name, file }, params?: { name, file } }`; each file is kept beside `card.json` as it came, byte for byte (a name the folder already uses gets `folder-` in front). Absent for a card brought alone. Files she adds later (`addBesideCard`) are added here the same way, each with `by: 'her'`; one whose name the author's file already has is kept as `<name>.her.json` (§32) |

Rules: `chat.jsonl` stays readable by 酒馆, so **nothing that is not a chat message goes into it** (a new kind of thing
gets its own record type, §12). Keys never go into the folder.

### Where a message came from (logs 0.1)

A chat message may carry `extra.modu_where`, a string of 1 to 64 characters: `scene` (线下), `call`, `game:<id>`,
`app:<id>`, or any other value a caller names (the field is open; a value nobody described is kept as it came and treated
`as-happened`, §31). Absent means texting (`chat`), so a chat without it reads as texting and `chat` itself is never
written. `send(text, settings, { where })` writes it on her message and on his answer (a resent turn keeps hers). It sits
inside `extra`, so the line stays a 酒馆 message. `ModuCore.logs.where(msg)` reads it (`'chat'` when absent), `logs.mark(v)`
cleans a value as it would be written (`''` for texting or a value that cannot be written), `logs.WHERE_KEY` is `'modu_where'`.
`turn()` (his turn inside an app) writes no chat message, so it takes no `where`: an app's own records and the event log
already say which app they came from.

### Her photo in the chat (her-photo 0.1, provisional)

Her message may carry `extra.modu_pic`: `{ n, ids: [id], seen }`, her photos in this message (up to 4; their records
`her-photo/<id>`, §12) and how he took them in: `model` (her chat model got the picture), `no` (it cannot see, or nobody
knows yet, or the service said it takes no pictures), `refused` (the service would not look at what is in it), `nomind` (his
mind takes words only: an outside one on door 0.1, or a core that leaves out `messageParts`, §1); `eyes`, `mind` and `late`
are reserved for later growth. `done` (a time; absent until then): his answer settled it (§1 `send`, the per-turn settle), so
`seen` is what really went in the turn that reached him, and the photo never goes as a picture again. `why` (on `no` and
`refused`; absent on an older mark, read as `cannot`): `cannot` (his model cannot see), `untried` (nobody has found out yet),
`nomodel`, `left` (its picture was asked for and did not go: the history's room, a picture that could not be read), `later`
(an older mark, read and no longer written: his own message later, which sends no picture, answered it), `refused`,
`untold` (the place the picture would go was never told to her); the grey line says that reason. `again` (a time): his
reply-later at his wake went without this photo's picture although it was meant to go (`seen` is then `no` with `why`, and
`done` is absent); the photo is offered once more with her next answered turn, which settles it (`done`), and the grey line
adds that it goes again with her next message (when the reason is `cannot`: once she uses a model that sees). A photo is
marked `again` at most once, and a `done` mark never carries `again`. A refusal of what is in the picture settles it at
once, `refused` and `done`, whatever the second send does: it is never sent again by itself. The picture is never in
`chat.jsonl`: only this mark; `mes` stays her own words (`''` with none). The grey line under her photo is drawn from `seen`
(none for `model`). A record does not name its message: the message names its records, so the take-out walk of message
actions removes `ids` with the message (撤回 or 删除 of her message takes `modu_pic` off it and her-photo's `gone` removes
its records; an edit keeps them).

### His answer goes into his chat

`ModuCore.chatOf()` (also `companionOf` in the core) → ONE bound context for the companion open now, taken when a turn, a
reach or an app's answer starts and used for everything after the model's await: his folder, his name, his records
(`records.bound()`), `live()` (he is still, or again, the one open), `gone()` (removed from her contacts), and his chat.
`appendToChat(m, { to })` puts a message into it: live, the ordinary path; away, his `chat.jsonl` is read as it is now and
the line added (every other line kept byte for byte; one away edit of a chat at a time), his row in 聊天 takes it as its
last line, nothing is drawn in the chat she has open (no `message` event); gone, nothing is written (his folder never comes
back). Her message's own marks (sent, read, unsent) go onto her copy in his chat as it is now (`put`), so a reopened chat
never keeps a stale "on its way". `send` binds when her message is sent, `reach` when his message starts: away, his
[promise] and [next] are booked in his own folder, his reach counts go into his own reach record, the notice carries his
name, and an invite card is not added to the open chat; the memory event names him (Modu's own engine, which works on the
open store, is not told it). An app that puts his answer into the chat after an await takes `chatOf()` before it.
`jobs.bound(R)` is the job API on one companion's records; a round of `jobs.run` keeps the folder it began in for every
claim and end.

### One owner for every write path

The companion is bound ONCE, synchronously, before the first `await`, where a turn or job is created, and that handle is
carried through everything it causes. The handle is `chatOf()` / `companionOf()`, with: `same()` (no other companion loaded
since it was taken, and still in her contacts: a reload or a restore of his own folder is not a switch, A then B then A
is), `jobs` (his `jobs.bound(records)`), and `hold()` (the lease, below). Where it is taken: `send` and `turn` (first
line), the reach beat and `reach.consider`, each reach listener, `jobs.run` (once per round, handed to every handler as
**`ctx.companion`**), his life's wake, every door `call`/`turn`/`poke`/`ask`/`later` (at entry), and an app's flow at her tap.

- *How a caller uses it:* take `const H = ModuCore.chatOf()` before the first await; after it, if `H.live()` do as always;
  else write only through `H` (`appendToChat(m, { to: H })`, `H.records`, `H.jobs`, `logEvent(e, { to: H })`), and never
  build a prompt; if `H.gone()` write nothing. `H.append` and `H.put` are safe for a late result of a deleted companion
  (nothing is written, no folder is made) and for two results in the same tick (one away edit of a chat at a time; both
  kept). The handle is taken before the first await of the very function that writes or asks with it; a helper called
  after an await is handed the caller's handle (`hisLike(s, to)`), never takes its own. A `records` write (`H.records`,
  `records.bound()`) of a companion removed meanwhile throws code `'moved'` and writes nothing: it is checked when the
  write starts, again once his record folder is found (before the record file) and again once his manifest is read
  (before the manifest). Known limit: a write already inside the storage layer (`writeFile`'s own steps) when he is
  removed is not covered.
- *After the model's await, away:* what needs no new prompt goes into his folder (his chat, records, jobs, reach record,
  read marks); what would need a new prompt (the decider said "write now", an invite) is booked as a `reach` job in his
  folder, due now (expires at the day's end), and runs when he is next open, dated then and never before a line already in
  his chat. A job whose companion she has left before its handler runs goes back as it was (`'wait'`: pending, claim
  given back) and runs once on his next open; one of a deleted companion is left alone.
- *The lease:* his prompt is built from the open store, so `hold()` (→ `give()`) is taken at creation and given back
  once the prompt is built, when the build throws, or by its own deadline (2 s); an open waits at most 2 s for the holds
  of the companion it leaves. It covers local reads only, never a model call. Past the deadline the build refuses: `send`
  resolves with his message `mes ''`, `extra.modu_no_reply: 'moved'` (no error, nothing drawn); her message stays in his
  chat marked `modu_unsent` exactly as any unsent message. **Resending:** for a card nothing sends an unsent message again
  on its own; her next message to him carries it in its history and the mark comes off. For an outside mind the door's
  `resend` sends it again (before her next turn and on the clock's beat); an outside mind builds no prompt, so its lease is
  given back at once. `turn()` past the deadline throws code `'moved'` (`lease: true`), as a failed turn. Two opens asked
  for quickly: the last one asked for wins.
- *Requests, bound at the sink:* every request that leaves for him takes his handle and is refused there once he is no
  longer the one open: **`callModel(settings, messages, { ..., for: H })`**, **`sideCall(name, messages, { ..., for: H })`**,
  the door's **`call(name, req, own, { for: H })`**, **`turn(req, own, { for: H })`**, **`poke(req, own, { for: H })`** and
  **`ask(what, context, own, { for: H })`**, and **`turn(told, { ..., for: H })`**. Refused means: an Error with code
  `'moved'` (`lease: true`), before anything is counted, sent, kept pending or written; the `for` option itself never
  reaches the model's request. **With no `for`, the request is unchanged and nothing is refused.**
  **`ModuCore.requestMoved({ for: H })`** → that Error, or null: for a caller that counts a call itself before asking (the
  check stands before `calls.note`, with no await between it and the request). **A caller in `app/` must pass it**
  wherever the request is for a companion; the only callers without one are 测试连接, the card-arrived check, calibrate of
  a card being imported, and two helpers that pass their caller's options through. A caller treats `moved` as the lease
  does: a turn's message stays unsent, a job goes back to his folder once (`'wait'`), the decider's count for that round is
  given back, a memory or life step waits for his next open.
- *Screen signs:* `setPhase(phase, who?)`: with `who` (a handle) his phase is kept as his and `phase` is emitted, and the
  body's `state` published, only while he is the one on screen. Every `job` event carries **`companion`** (the id whose
  folder holds the job). `records.bound().companion` says whose folder a bound record API reaches.
- *The re-open race:* an away write of his chat is counted; `loadFromDir` reads his chat again if one landed while it
  was loading him. `addChatCard({ ..., where })`: the card keeps where it happened (`game:<id>`) as a message does.

### 线下: the switch in the chat (scene 0.1)

`ModuCore.scene` (`app/core/scene.js`, after `api.js`, built on the public face only; added only when a core brings none)
holds the switch per companion, in his folder: record `scene/state` = `{ on, owed }` (header §25, writer `her`, manifest
app `scene`), written only when she flips it or when the line it owes is spent; a companion whose switch was never touched
has no such record. The chat sends her turn with `scene.send` in place of `send`: it binds his context (`chatOf()`) before
anything is awaited and, his record read, calls `send` in that same tick, so both bind the same companion; the core itself
never reads the switch. A switch turned on for one companion is off for every other; the line owed to one is never put into
another's prompt. **`send(text, settings, opts)`:** `where: 'scene'` also builds his prompt as a scene turn (§16; it marks
her message and his answer, as above), and `again` (`true`, or a function) on a texting turn puts the hidden "you are
texting again" line into it, only when the prompt is built while he is still the one open; a function is called once such
a prompt has been answered.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `scene.send(text, settings, opts?)` | call | as `send` → his message | her chat turn through the switch: on, no `where` named and not a call, `where: 'scene'`; off and the line owed (no `where` named, not a call, he is awake), `again`, and once a prompt built for him carried it and he answered, the line is spent in his own folder (his bound records), whoever is open by then. One send at a time carries it; a failed one leaves it owed. A turn with a `where` she names (a game, a call) always keeps it and neither takes nor spends the line. The first send right after an open, before his record is read, reads it through his bound records; if she has opened someone else meanwhile, nothing is sent and it throws `code: 'moved'` |
| `scene.is(id?)` · `scene.owed(id?)` · `scene.known(id?)` | pure | contact id (default the one open) → boolean | his switch is on; he is owed the line; his record has been read since he was opened |
| `scene.set(on)` | call | → `Promise<{ on, owed }>` | for the companion open now (bound when called). Off from on, with his chat's last message a scene one: he is owed the line; on: nothing is owed. Kept at once; a write that fails puts it back and throws (`code: 'moved'` for a companion no longer in her contacts) |
| `scene.ready()` | call | → `Promise` | settles when the open companion's record has been read (after each `loaded`) |
| `scene.isScene(msg)` · `scene.paragraphs(text)` | pure | → boolean · `[string]` | a message of 线下; his scene turn as the screen draws it, one paragraph per line he wrote (no bubble splitting) |
| `scene.on(f)` · `scene.WHERE` | call · value | `f('scene', { id, on, owed })` → off · `'scene'` | the switch changed |

**The chat (the page).** 聊天 ⋯ has a 线下 row (`#cmScene`, a switch). While it is on, a bar over the type box
(`#sceneBar`) says so and takes her back to texting with a tap. The row and the bar wait while she is sending or a reply
of his is coming. Her turn goes through `scene.send`. His scene turn is one `.prose` block with one `<p>` per line he
wrote: never cut into bubbles, cleaned as his bubbles are (`regex.display`, and Modu's cleaning when nothing is left),
drawn as text, and with no sticker. A quiet line (`.sysline.scenemark`) marks where texting turns into a scene and back:
`.sysline.scenemark.in` into the scene, `.sysline.scenemark.out` back to texting (neither reuses a class of another part
of the chat, such as the log's `.chat` or her bubble's `.scene`). Her scene message is her bubble with `.scene`. Words are
`chat.menu.scene` and `chat.scene.*`.

### Saving: never half a companion

A folder being saved (by `saveImport`, a backup restore, `firstRun`) holds `.modu-saving.json` =
`{ v: 1, writer: 'modu', state: 'saving' | 'saved', at }`. In the in-browser folder a companion up to 1 MiB goes in one
write (`VDir.writeFolder`, one IndexedDB transaction) with `state: 'saved'`, so a closed tab, a reload or a full phone
leaves all of him or nothing. A bigger one goes in pieces (`writeFolder(name, files, { saving: { file, text } })`): the
note says `'saving'` first, text before pictures, no piece over 1 MiB but a file alone, then `'saved'` alone last. Without
`saving`, `writeFolder` stays one write. In a real folder (and on a host storage with no `putMany`) the note says
`'saving'` first, then every file is written, then `'saved'`; a save the browser keeps aborting for any reason but a full
phone goes again this way, and a file that will not go in is named (`err.file`, `err.size`). A rejected save also has
`err.step`: `'write'` or `'read-back'` (written, then would not open). `loadFromDir` takes the note away once he is in her
contacts. Whatever is left is put right: at the next start (`loadContacts`, in the in-browser folder) a `'saved'` folder
with no contact is given back (as is any folder holding a card or a chat) and a `'saving'` one removed; in a real folder
the next save of that name clears a `'saving'` folder and uses its name, and `loadFromDir` refuses it (`'unfinished'`).
A reader that does not know the note ignores it (a dot file); the backup never carries it.

A save in the in-browser folder first asks the storage for one small read (`storageReady`, core-only); with no answer in
10 s (an open that never answers, or one another tab blocks) it stops with nothing written (`'no-answer'` / `'blocked'`)
and lets that open go, so the next save opens afresh. Nothing gives up on a transaction: once a commit has begun no clock
can tell whether it lands, so a slow write (a big picture on a slow phone) is waited for and saves; after 15 s 搬家 says it
is still saving, without claiming an outcome, and he opens by himself when it lands (her button stays busy, so no second
copy). A write that never answers therefore keeps 搬家 waiting: that cannot be bounded honestly. Opens at start wait for a
blocked open (the other tab).

## 6. Memory files (memory 0.4, live)

One memory per Markdown file in `memory/`, with front matter:

| Field | Values | Meaning |
|---|---|---|
| `kind` | `fact` · `summary` (more kinds may be added) | |
| `date` | `YYYY-MM-DD` | when it came up |
| `to` | `YYYY-MM-DD`, optional | a summary's last day |
| `source` | free text | `chat.jsonl (…derived by the model)`, `written by hand`, `imported: <file>`, `…, edited by hand` |
| `confidence` | `high` · `medium` · `low` | her edits are `high` |
| `voice` | `his` · `imported` · `hers` | `his`: first person, to 你. `imported`: her old app's wording, kept as is. `hers`: she wrote it as herself, so "我" is her and "你" is him; the memory block gives these under their own heading that says so (§16) |
| `pinned` | `true`, optional | pinned to the top of 记忆; written only when true |

The body after the front matter is the memory's text. A file with no front matter is read as one
`fact`. Unknown fields are kept by readers that grow; never required.

**The front matter is YAML.** Modu writes values YAML reads back as the same string (anything else in
double quotes), and names the format as the last key of every file it
writes (`modu-xiaoshouji-memory/0.4`), and as `memory_format` in `manifest.json` at import (§5). It reads
`"double"` and `'single'` quoted values as their value, `[a, b]` and `- a` lists, and a ` # comment` after a
plain value. When it writes a file again (an edit, a pin) it keeps every line it did not write (other keys,
comments) in its place and as it was, rewrites only its own keys that changed, and adds its own keys that were
missing at the end. In a file with no `format` line, a plain value with `: ` in it is read whole. An edit of a
memory with no `source` says `edited by hand`.

**Fading: the inputs, never the score.** Optional keys in Ombre Brain's shape, which any tool may write:
`importance` (1–5; a value below 1 is read as 0–1, one over 5 as 1–10), `valence` (−1..1), `arousal` (0..1),
`threads` (a list: what is still open), `closed` (`YYYY-MM-DD`: its threads closed), `last_seen` (`YYYY-MM-DD`:
last brought back), `reinforced` (times brought back), `faded` (`YYYY-MM-DD`: a tidy marked it overtaken). Kinds
stay an open list (Modu's engine also writes `moment` and `absence`).

**How strongly he still holds a memory is worked out when it is read** (`memorySource.own.strength(m, t)`), so
another tool's edit never leaves a stored score wrong: a half-life of `memory.half_days` (knob, 7) ×
2^(importance − 1), longer for a strong feeling (× 1 + |valence|/2 + arousal), by the times it was brought back
(× 1 + 0.5 × `reinforced`, counted up to 6) and while a thread is open (× 2), counted from `last_seen` (else
`date`); `faded` leaves a quarter. Below `memory.fade_cut` (knob, 0.25) it leaves the memory block unless her
words are plainly about it. **Never fades:** hers, pinned, written by hand, a summary, and any file with none of
these keys.

A Modu file that says `format: modu-xiaoshouji-memory/0.3` says 0.4 when written again, every other line kept.
**On open**, a Modu file with a value YAML would read otherwise (an unquoted value with `: ` in it) is written again as YAML, every value the same, and says 0.4. Another tool's file is never stamped
with a format, and never gains Modu's kind, source, confidence or voice when written again. The automatic paths
(reinforce, close, merge, fade, tidy) touch only Modu's own files (voice `his` or Modu's format line): never
another tool's, hers, pinned, hand-written or imported ones.

## 7. Reply format: what the model writes (reply 0.4, live)

The reply is plain text, then, **at the very end and in any order**, optional tags. Nothing is required:
a reply with no tags, broken tags or unknown values degrades to plain text with mood `neutral`.
**Never an error.** `parseReply(text)` reads it all; `splitEmotion(text)` is the same parse, returning
only `{ text, emotion, labelled }`.

| Part | Rule | `parseReply` field |
|---|---|---|
| Text | what he says, any length | `text` |
| Bubbles | short lines, each a chat bubble; `*actions*` stay on their line. The length follows the moment: often one line, sometimes a word or two, sometimes two to four lines, now and then a longer message. The prompt asks for it (`BUBBLE_RULE`); `splitBubbles` also cuts a long single line, so a model that ignores the rule still reads like texting. The rule asks for no final 。 on a Chinese message, and actions go on their own line (`ACTION_RULE`), or none at all when she turned them off (`ACTION_OFF_RULE`); the page draws the reply with `splitParts`. | (from `text`) |
| Mood tag | `[emotion: X]`, X in `EMOTIONS`. Asked for by `EMOTION_RULE` (last system message), on by default. A Chinese or English mood word maps too (开心, 难过, 生气, 惊讶, 安心, 平静, happy, sad, …); anything else → `neutral`, `labelled: false`. | `emotion`, `labelled` |
| 心声 | `[心声: …]` (also `inner`, `inner voice`, `os`, `内心`): what he thinks and does not say, 10–40 characters, first person. Asked for only with `assemble({inner:true})` (`INNER_RULE`). Her pronoun (`herPronouns`: 她 unless she chose another in 聊天设置) is said for the 心声 once, in the closing block's line about her ("… (in the 心声 too), never 他 / he"); the rule itself says it only when assembly is skipped, so the 心声 never calls her 他. Saved in `extra.modu_inner`. The page shows it as a quiet `.inner` line under his reply, closed until she taps it; 聊天 ⋯ → 心声 turns both off (`modu-look.inner`: `'tap'` default, or `'off'`; not a look field, so safe mode keeps it). | `inner` (`''` if none) |
| No reply | `[no-reply]` (also `不回`, `已读不回`, `skip`, `silent`): he read it and does not answer. Only counts when no text is left; if he wrote words, the words win. Asked for only with `assemble({noReply:true})` (`NO_REPLY_RULE`). | `noReply` |
| Next contact | `[next: N]` (also `next-contact`, `下次联系`): minutes until he would like to write again; `2小时` / `2h` = 120, `1天` = 1440. Asked for only with `assemble({next:true})` (`NEXT_RULE`). Saved in `extra.modu_next_contact`; a `next` job is booked for it (§26, §37): between 5 minutes and 24 hours ahead, and when it comes due he considers writing. | `nextContact` (`null` if none) |
| Promise | `[promise: …]` (also `承诺`, `约定`, `答应`): something he said he will do later ("明早叫你起床"); a job may be booked for it (§26). Asked for only with `assemble({promise:true})` / `send(…, {promise:true})` (`PROMISE_RULE`; her chat turn passes it from `reach.sendOptions()`). `send` keeps them on his message as `extra.modu_promises`. Taken **wherever it stands** (never meant to be seen); an empty one is dropped. | `promises` (`[]` if none) |
| State | `[state: key±n reason]` (also `状态`), e.g. `[state: trust+1 她记得]`: a change he proposes to a key his card declares (§29); `send` passes the first one to `state.nudge` (`writer: 'model'`), which keeps the card's rules and refuses an undeclared key. Taken wherever it stands; one with no key or no number is dropped quietly, never shown. The key is any text up to the first sign a number follows (`[state: 信任+1 …]`, `[状态：trust level＋1]`). | `state` (`[{ key, delta, why }]`) |
| Seen (reply 0.5, her photo; provisional) | `[看到: …]` (also `看见`, `saw`, `seen`): what he saw in her photo of this turn, one plain sentence per photo, in order. Asked for only on a turn whose photos went as pictures (the `her-photo` block, §16). Never his words: taken **wherever it stands** (start, middle, end, twice), in any bracket pair, also with brackets that do not match (`[看到：…】`), and also one left open (cut off at the end, or with no closing bracket before its line ends, which then takes the rest of that line). Its key must be followed by a colon, so a line of his such as `（看到你就开心）` stays his. Never shown, never kept in his saved words, never spoken (a call reads `parseReply`'s text); `send` tells it as the event `seen` (§2) and her photos keep it on the photo's record (§12). JSON replies: `"seen"` or `"看到"` (a string or a list) | `seen` (`[]` if none) |
| Brackets and keys | `[]` `【】` `()` `（）`; `:` or `：`; any case; a bare last line `emotion: joy` (no brackets) also counts | |
| Only at the end | tags are peeled off the end one by one; the first trailing bracket that is not one of ours (`（叹气）`) stops it and stays text. A tag in the middle stays text. | |
| Kept tags | a tag another part of the phone reads out of his text (a photo, `photoTags`; a 表情包, registered by `app/stickers.js`) that stands alone on the **last line**, after ours, is set aside while ours are peeled and put back at the end of `text` (`好呀\n[emotion: joy]\n[表情: 好耶]` → text `好呀\n[表情: 好耶]`, mood joy). At most 3. When none of ours is found before it, `text` is exactly as it would be without the rule. Any other trailing bracket still stops the peeling, as above. `keepTag(re)` (pure registry, `ModuCore.keepTag`): adds a RegExp a whole line must match; → `true`, or `false` for anything that is not a RegExp. A self-builder's core may not have it: `app/stickers.js` asks with `'keepTag' in ModuCore` and goes on without it (his mood before a sticker line is then not read). | (`text`, `emotion`, …) |
| Also taken | a `<think>…</think>` block (dropped); a whole reply written as JSON, fenced or not (`{"reply"\|"text"\|"content"\|"message", "emotion"\|"mood", "inner", "no_reply", "next_contact"}`, `"promise"`, `"state"`); a tag cut off at the end by the token limit (`[emotion: jo`, dropped); `null` / non-string input | |
| Empty | `''` → `text: ''`, neutral. `send` adds nothing to the chat for an empty reply (`extra.modu_no_reply: 'empty'`) instead of an empty bubble. | |

Each field is optional and has its own tag; a reply without it still parses the same way.

## 8. Body seam events (seam 0.4, provisional)

Published by `ModuCore.publish` on `BroadcastChannel("modu-body")` and, if one is set, to a bridge (§9).

| Event | Fields | When |
|---|---|---|
| `state` | `{ type:"state", phase:"idle"\|"listening"\|"thinking"\|"speaking" }` | each phase change |
| `turn` | `{ type:"turn", speaker:"user"\|"companion", name, text, emotion? }` | each message; `emotion` only on his |
| `presence` | `{ type:"presence", state:"here"\|"asleep"\|"busy", from:"phone" }` | each presence change, from the page |
| `persona` | `{ type:"persona", v:1, state:{ name, presence, doing:"free"\|"replying"\|"busy"\|"asleep", mood (one of EMOTIONS; his last mood lingers two hours), moodAt, lastAt, where, busy, what, since, moodWord } }` (`where`, `busy`, `what`, `since`, `moodWord` come from his day, §27: one status object) | when any of name, presence, doing or mood changes, and after each turn. The same object the prompt reads as words (`personaState().words`), so the face and the words never disagree. `presence` stays beside it. |
| `glance` | `{ type:"glance", from:"phone", kind:"reach"\|"promise"\|"reply-later"\|"invite", at }` | once, just before a message he writes first (主动, §37) goes into the chat, so a face or a device may look at the phone first (the face in `face/` looks down for a moment). A catch-up message dated well before now (time away) does not glance. A body that does not know it ignores it |
| `presence` from a body | `{ type:"presence", state }` (no `from`, or any `from` but `"phone"`), on the channel or through the bridge | a body says how he is; it wins until it sends a state that is not one of the three (back to automatic). The page ignores `from:"phone"`, so two tabs never lock each other. |

A listener must ignore event types and fields it does not know. Modu only adds to this shape and never
repurposes a field.

## 9. Bridge WebSocket (bridge 0.1, live)

A bridge carries the seam events (§8) from the page to a body: a desk robot, a serial device, another
program. Modu publishes no bridge of its own; a self-builder's own bridge or device speaks this:

| | |
|---|---|
| Address | `ws://127.0.0.1:8793`, bound to 127.0.0.1 only |
| Page → bridge | one seam event (§8) as one JSON text frame. Non-JSON and non-objects are ignored. |
| Bridge → page | after each event: `{ "type":"ack", "drivers":["log", …] }`, naming the outputs that got it. The page also takes a body's `presence` event (§8) from the bridge. |
| Drivers | each gets the event unchanged |
| Posture | stores nothing, no keys, no model calls, never writes a device's storage |
| From a link | the page's `?bridge=` takes a `ws://` / `wss://` address on `127.0.0.1`, `localhost` or `[::1]` at once. Any other address connects only after she taps 允许连接 in a sheet that shows it (取消 or tapping outside: nothing connects). Addresses she types in 设置 are not asked about. |
| Origin | a client that sends an `Origin` header (a browser page) is accepted only from `http(s)://localhost`, `127.0.0.1` or `[::1]` on any port, or from an origin the bridge is told to allow (exact match). Others, `null` included, get HTTP 403 and a log line `refused a page from origin '…'`. A client with no `Origin` (a local program: a body, a script) is accepted. A self-builder's app on its own non-local origin has the bridge allow that origin (ADOPTION.md case 1). |

## 10. Model endpoint (brain 0.1, live)

`POST {endpoint}/chat/completions` with `{ model, messages, stream:false, max_tokens }`, OpenAI style.
`Authorization: Bearer <key>` only if she typed a key, and only to the endpoint she typed. The reply
text is `choices[0].message.content`. With `settings.assembly: 'none'` (their agent as the brain), the
request also carries the standard `user` field with the contact's id, so an agent with its own memory can tell
her companions apart. Default endpoint: a model server on her own PC at 127.0.0.1:8787 (that server is not in this repo; any
OpenAI-style server at that address works; or port 8443 of the same address
over Tailscale; `/v1` on the page's own origin on any other hostname: `localModelAddress`, §1; Modu's page asks
that address once before using it, see below). With `settings.provider: 'local'` (本机) the Bearer value is
`settings.token`, the per-run token her local model server gives her (that server is not in this repo), not `settings.key`; 设置 shows its
令牌 row only with 本机 chosen (and the developer switch on).

- **The address** is tidied by `normEndpoint` (§1) only when she types or picks it, and saved tidied; `callModel` and
  `listModels` use a saved address as it is (only a trailing `/` comes off), so a relay that answers at its root keeps
  working. 设置 picks the service by name (`settings.service`: an id of `modelServices`, or `'own'` with the 地址 box);
  a real change of service clears the model name and the key (one service's key never goes to another) and says so.
  小事用的模型 (`settings.side.service`) the same way; it is used only once it has both an address and a model, and
  until then what she typed waits in `settings.sideDraft` (used by nothing).
- **The model list**: `GET {endpoint}/models`, `Authorization: Bearer <key>` as above; the answer is `{ data: [...] }`
  (OpenAI, OpenRouter), `{ models: [...] }` or a bare list, each `{ id, name?, pricing?: { prompt, completion }, context_length? }`.
  `listModels` also gives `takes` (her photo): `['text', 'image', …]` when the service lists the kinds a model takes in
  (OpenRouter's `architecture.input_modalities`), else `null`.
- **Her photo**: a message's `content` may be an array of OpenAI-style parts (`{ type: 'text', text }`,
  `{ type: 'image_url', image_url: { url } }` with a `data:image/jpeg` URL, at most 1280 px, no EXIF) as well as a string;
  `callModel` sends it as given. Only her current photo turn uses it, and only for a model known to see (`window.ModuSenses`,
  "What he can take in"); every other request is a string. 用量 counts a content array's words only.
- **When the service says no**, `callModel` throws an `Error` whose `message` is a plain Chinese sentence and which carries
  `code`, `status` (the HTTP number, or 0) and `detail` (the service's whole answer, up to 4000 characters, with her key
  and token masked as `***`). `code`: 401 `key`; 402 `credit`; 403 `busy` when it speaks of a rate limit, `credit` when of credit, balance or a key
  limit (OpenRouter's "Key limit exceeded"), else `denied`; 429 `busy`; 413 `long`; 400 / 422 `long` when it speaks of the
  context length, `key` when of the key (`api key`, `invalid … key`, `unauthorized`), `credit` when of balance or credit,
  else `model` for a 400 (OpenRouter's answer to a model name it does not know) and for a 422 only when it speaks of the
  model (else `other`); 404 "No endpoints found matching your data policy" `policy` (her OpenRouter privacy setting,
  common with free models); 404 / 405 `model` when it speaks of the model or of endpoints, else `notmodel` (the address
  answers, but not as a model service); 5xx `server`; an answer that is not JSON (a web page) `notmodel`; nothing
  reached `net`; an error object in a 200 by its own code; no address `noaddress`; anything else `other`. The page's
  words are `model.err.<code>`; an error with no `code` (a host's own) shows its `message`.
- **A model that thinks first**: no text with `finish_reason: 'length'`, or no content at all (`null`) beside its thinking
  (`reasoning`, `reasoning_content` or `reasoning_details`), is code `thought`. An empty text that stopped by itself is an
  answer, `''`, thinking or not. A reply cut at the length limit is asked once more with three times the
  `max_tokens` (at most 2400) when the call has room for a real answer (`max_tokens` ≥ 400) and 暂停 is off, or the call is
  her own (`extra.own`: her chat turn, 测试连接, the card check); that second call is noted in 用量 as `retry` (§37, its own
  row). If the second ask fails too, the error is the first one's `thought`, with both answers in `detail`.
  `content_filter` is `filtered`. Content in parts (`[{ type: 'text', text }]`) is joined. No `reasoning` field is sent to
  any service (OpenRouter's would switch thinking on for models that have it off), so 测试连接 sends what a chat turn
  sends, with the same 600-token room. One exception: a call that reads a whole answer (`extra.whole`) from a model
  whose name contains `deepseek` sends `reasoning_effort: 'none'`, and is asked again without it when the service
  answers 400 or 422.
- **No model yet** is a known state, not a failing call. The core's default is fixed (§1); Modu's page decides what an
  absent setting means. On the PC itself (`file:`, or plain `http:` on `127.0.0.1` / `localhost` / `[::1]`) it is 本机.
  Anywhere else the page asks `GET {DEFAULT_SETTINGS.endpoint}/models` once (3 s at most). A non-empty model list, or a
  401 / 403 in JSON (a model server that wants its token), keeps 本机 there, so page and model behind one front door work.
  Anything else (404, a web page, an empty list, no answer) makes the page's setting for the visit 其他模型服务 with no
  address (not saved unless she turns 记住 on), so `callModel` throws `noaddress` and sends nothing. A server that answers
  `/chat/completions` but not `/models` cannot be told from a static site without sending her words, so it gets the sheet;
  本机 stays one tap away in 设置. A saved 本机 without a token is asked the same way and, with no model there, keeps what
  she saved. In both cases her first message is not sent: one sheet asks for a model by service name, key and model (no
  address), asks it once (测试连接), saves it only when it answers, and then sends what she typed. 设置 says 还没选.
- **Every failure with a code** is also the core event `modelerror` (§2). While her own chat message is on its way, Modu's page
  shows one sheet: what happened (`model.err.<code>`) and what to do next (`chat.fail.next.*`: fix it in 设置, check the
  network, try again later, or try again), with 去设置模型 where the fix is in 设置 (the service sheet for a cloud service;
  设置 itself for 本机 or her own address, so her own brain is never swapped from there).
- **记住 on the first-run sheet**: the sheet's switch starts on, with a line that the key stays in this device's browser
  and goes only to the service she picked. 设置's own 记住 starts off on a fresh profile. An off she chose, on the sheet or
  in 设置, is kept as `localStorage['modu-remember-off'] = '1'` (no setting, no key) and the sheet then starts off. The
  core's `DEFAULT_SETTINGS.remember` stays `false`. The mark is the page's own `localStorage`, not the core's prefs (they
  are not on `ModuCore`'s face): a host that passes its own prefs keeps her settings there and the mark in the page's
  storage. A profile with 记住 off and no mark sees the sheet with 记住 on once.

---

## 11. App modules: how a page-2 app lives (apps 0.5, live)

Each app (日记, 钱包, 朋友圈, 信箱, 相册, 日历, 清单, 购物, 外卖, 小游戏, 一起听…) is its own folder.
An app never edits another app's folder, and adding an app never edits `index.html` or `app/screens/`.
`app/apps/index.json` lists the apps the page loads; page 2 shows a 开发中 tile for each of its 16 ids until an app
says it is ready.

### Files

| File | Required | What it holds |
|---|---|---|
| `app/apps/<id>/app.js` | yes | one call to `ModuApps.register({...})` |
| `app/apps/<id>/app.css` | no | styles for its screen only; every selector starts with `#s-app-<id>`. Loaded when the app registers with `css: true`. |
| `app/apps/<id>/README.md` | no | what it does, its record types, its `api`. Not published in this repo: the comment at the top of each `app.js` says the same |
| `app/apps/<id>/test.html` | no | its own check, driving it through this interface. Not published in this repo |
| `app/apps/index.json` | yes, one entry per app | `["diary", "wallet", …]`: the apps the page loads. One app per line, so two changes that add apps merge cleanly. |
| `app/words.txt` | its own section | `# ===== app: <id> =====`, names `app.<id>.…` |

`<id>` is lowercase ASCII (`a-z`, digits, `-`), the folder's name, and never changes once shipped. Page 2
has 16 ids, in a fixed order; an app for one of them uses that id and takes that tile:
`moments diary mail album music shop food wallet home theme game stickers calendar todo weather peek`.
A new id gets a tile after those. Its title is the existing `app.<id>` line in `words.txt` (日记 is `app.diary`).

### Registering

```js
ModuApps.register({
  id: 'diary',                 // = folder name
  version: '0.1',              // the app's own version
  icon: 'i-diary',             // an SVG <symbol> id: the page's own (the 16 tiles have one), or one in icons
  icons: { 'i-diary': '<path d="…"/>' },   // optional: symbols to add (viewBox 0 0 24 24); the page's own id wins
  title: 'app.diary',          // a name in words.txt, never the text itself (default: 'app.<id>')
  page: 2,                     // which home page; only 2 for now (default)
  status: 'building',          // 'building' (default: the 开发中 tile and its one-line card) | 'ready' (opens the screen)
  css: false,                  // true: also load apps/<id>/app.css
  records: ['diary'],          // Store record types this app owns (§12); none = []
  // optional (§18): card(msg, ctx) → { icon, title, sub, foot, done } (or a Promise; null = a plain
  // bubble) draws a chat message whose extra.modu_card.app is this id; cardTap(msg, ctx) runs on her tap.
  // optional: chatActions: [{ id, icon, title }] (title a words.txt name) and chatAction(id, ctx)
  // (may return a Promise): the chat's ＋ lists every ready app's actions; her tap calls chatAction with the mount ctx.
  // optional: api: { … } for other apps (each app lists its own in its `register` call; e.g. 钱包's pay()).
  // optional: watch(ctx), called once when the page is up, so an app can keep watch
  // while it is closed. ctx is the mount ctx plus badge(n) (a count on its page-2 tile, `.app .badge`; 0 = none) and
  // notify(text, { tag }) (the phone's own notice, a toast; while the page is out of sight, the system notification
  // instead, but only if she already allowed notifications for this page: Modu never asks). 信箱 uses it.
  // optional (life 0.2, §21): life: { takes, kept, did, … } — this app keeps part of his own life
  // (朋友圈 his posts, 日记 his diary); life.js hands it what he did and never names the app.
  mount(el, ctx) {             // called each time her tap opens the app
    // el: the empty <section class="screen appscreen" id="s-app-diary"> the page made for it
    // ctx: what the page gives an app, nothing else:
    //   ctx.core   = window.ModuCore (§1, the public API only)
    //   ctx.T(name, vars)  words
    //   ctx.go(screen)     navigate ('home', 'chat', 'app:<id>', …)
    //   ctx.toast(text) · ctx.sheet(html, init) · ctx.closeSheet() · ctx.back() (= go('home'))
    //     the frames (iframes) inside a closed sheet are removed once it has slid away (about 0.3 s), and
    //     any put into it while it stays closed; nothing else in it changes, and nothing new is asked of an app
    //   ctx.drafts = window.ModuDrafts: get(field) · set(field, text) · clear(field) ·
    //     bind(textarea, field) → unbind; what she typed and has not sent, per companion and per field
    //     (app/drafts.js; localStorage 'modu-draft:<contact id>:<field>', the demo: this tab only); clear it when sent
    // The app draws its own bar: <div class="pad-top"></div><div class="bar"><button class="back" data-go="home">…
    return () => {};           // optional unmount: stop timers, drop listeners
  },
});
```

`ModuApps` is a small registry file, `app/apps/registry.js` (window.ModuApps). Its whole API:

| Name | What it does |
|---|---|
| `register(app)` | adds an app and returns `true`; refuses (`false`, console error, app skipped) a bad or missing `id`, a missing `mount`, or a duplicate `id`. Fills the defaults above. |
| `list(page?)` | the registered apps, in `index.json` order |
| `get(id)` | one app, or `null` |
| `open(id, el, ctx)` | the page calls it; runs `mount`, keeps the unmount; a `mount` that throws is logged, not fatal |
| `close(id)` | the page calls it on leaving; runs the unmount |
| `on(listener)` | `listener('apps', list)` after each register; the page redraws page 2 |
| `ready` | a `Promise` that settles when `index.json` and every app in it have loaded (a broken app is skipped) |
| `hold(id, on = true)` | holds a registered app back for this build: while held its `status` reads `'building'` (so everything that asks for a ready app leaves it out: its working tile, its screen, ＋ actions, ··· entries, invites, 查手机, `watch`) and `held` is `true`; `hold(id, false)` gives it back the status it registered with. Emits `'apps'`. → `true` if it changed. The page holds `call`, `game` and `mail` outside developer mode (§19). An app may test its own status to stop background work while held (信箱 writes and announces no letter). |
| `version` | `'0.1'` |
| `register({ box: true, label, … })` | a **boxed app** from the 广场 (`app/box.js`, §39): `box: true`, an id `p-` + the item's id with `.` as `--`, and `label`, its name as text (1 to 12 characters; it has no line in `words.txt`), which is also its `title`, so the page's `T(title)` gives the label back. A box app with another id or no label is refused. A built-in app never says `box` (the registry deletes a `box` or `label` that is not `box: true`) |
| `remove(id)` | a **boxed app only** goes (its item was removed in the 广场): its screen is closed first (its unmount runs), it leaves `list()` and `get()`, emits `'apps'`. → `true` if it went; `false` for any app that is not `box` (a built-in app is never removed) |
| `options` | what she can set, per app: `list`, `get`, `set`, `declare`, `ctx`, `ready`, `teller`, `usePrefs` (below, "App options") |

The page's part (`app/index.html` (markup) and `app/screens/`): load `registry.js` after `core.js`; wait for
`ModuApps.ready` at boot; draw page 2 (`renderPage2`), where a `ready` app's tile has `data-app="<id>"` and no 开发中
tag; on a tap, `go('app:<id>')` makes `<section class="screen appscreen" id="s-app-<id>">` the first time, shows it,
and calls `open`; leaving calls `close`. The address shows `#app:<id>`, so a reload comes back to the app.
On page 2 the working apps' tiles come first, in page-2 order (`#soonGrid`); the 开发中 tiles share one row right
under them (`#soonRow`).

### What an app may and may not do

| May | May not |
|---|---|
| call anything in §1 and listen to §2 | touch `core.js` internals, or write `ModuCore.store` fields |
| read and write **its own** record types through `ModuCore.records` (§12), and on her phone through `ModuCore.myRecords` (§24) | write another app's records, or `chat.jsonl` / `memory/` directly; put what is on her phone into his prompt by itself (§24: she shares it, `shareWith`) |
| add a message to the chat through `ModuCore.appendToChat` (e.g. "你转了 ¥52.0") | add a new message field without adding it to §1 here |
| draw inside its own `el`, style inside `#s-app-<id>` | touch the DOM outside `el`, or style the page's own classes |
| use the skin tokens (§4), so it follows every skin and night mode | hard-code colours or fonts |
| add `words.txt` names under `app.<id>.` | put text in its code |
| ask the core for a model reply via `callModel` with its own prompt | build its own `fetch` to a model, or to anything outside the page |
| reach another app only through that app's `api` (below) | read or write another app's records, its DOM or its words directly |

### Chat ＋ actions

| Part | Rule |
|---|---|
| `chatActions` | `[{ id, icon, title }]` on `register`: `id` the app's own name for the action, `icon` a symbol id (default: the app's icon), `title` a `words.txt` name (default: the app's title). Only a `ready` app's actions show. |
| `chatAction(id, ctx)` | her tap on one of them in the ＋ sheet; `ctx` is the same as `mount`'s. The sheet closes first, so the app may open its own (钱包's 发红包 / 转账 sheet). |
| The page | `#plusBtn` opens one sheet (`.opts.chatacts`) listing every ready app's actions in `index.json` order, then 取消. Her photo: the page's own two rows come first, 相册 and 拍照 (`[data-pic="album"]`, `[data-pic="camera"]`, never `[data-act]`), so the sheet opens even with no app action; when no app offers one and the page has no app/her-photo.js: the toast 图片发送开发中 (`chat.plus`). |
| Now | 钱包: `redpacket` 发红包, `transfer` 转账 (amounts as on its own screen). 一起听: `share` puts her card for the song playing in the chat and he answers there (with no song playing, it opens 一起听 to pick one); she is already in the chat, so nothing jumps. |

### Home widgets (provisional)

The home screen's 一起听 widget (`#music`) belongs to the app with the id `music`. When that app is ready
and passes `widget(ctx)` to `register`, the page fills the widget from it each time home draws, and once a
second while home shows:

| Part | Rule |
|---|---|
| `widget(ctx)` | returns `{ title, sub, playing, pauseIcon?, at, dur }` (`at` and `dur` in seconds; `pauseIcon` is a symbol id shown on the play button while `playing`). The page sets `#musicTitle`, `#musicBy`, `#musicProg` (its width), `#musicAt`, `#musicDur`, `#musicPlayIcon`, and `.on` on `#music` while it plays. |
| `widgetTap(what, ctx)` | her tap on the widget's buttons, `what` = `'prev'` / `'play'` / `'next'` (their `data-music` values); may return a Promise; the page redraws the widget after it. |
| No such app | the widget keeps its demo text, and a tap shows 一起听开发中. |
| 一起听 | `'next'` plays the next song in the room's queue (as its mode says), `'prev'` goes back (to the start of the song, or early in it to the one before); with no song, any tap opens the room. `sub` is 和{name}一起听 with the companion she listened with while a song plays, 已暂停 while it is paused, and 点一下去选歌 with no song. |

**日程 and 清单 (whose-phone 0.1).** The home screen's 日程 widget (`#cal`) belongs to the app `calendar`
and its 清单 widget (`#todo`) to the app `todo`, the same way. The page keeps no data and no code of its own for them:

| Part | Rule |
|---|---|
| `widget(ctx)` | may return a Promise (the page awaits it; a newer draw wins). 日历: `{ items: [{ id, label, what }] }`, the next two plans, `label` its day and time in words (今天 19:30, 明天 全天…). 清单: `{ left, total, items: [{ id, t, done }] }`, the first four tasks. The page draws the date, the week strip and the markup (`.ev`, `.ti`). |
| `widgetTap(what, ctx)` | 清单: `'tick:<id>'` when she taps a task (ticks or unticks it); the page draws the widget again after. Both: `'open'` on any other tap: the app draws the widget's quick sheet (日历 the month, every plan with 删除, a day, time and what to add; 清单 every task with 删除 and a new one) through `ctx.sheet`, with the page's sheet classes (`.items .month .row2`, §4). An app with no `widgetTap` is opened instead (`go('app:<id>')`). |
| Redrawn | when home draws, and on a `records` event with `owner: 'her'` of the type. |
| No such app | the widget shows the date and 点击添加, and a tap does nothing. |

`register` also takes `myRecords: ['<type>', …]`: the record types the app keeps on her phone (§24),
as `records` lists those in his folder.

### App to app: `ModuApps.get(id).api` (provisional)

| | |
|---|---|
| What | an optional `api` object an app passes to `register`: plain async functions, JSON in and out (no DOM, no handles), so it works the same with a remote core |
| Who may call it | any other app, from its own code (`window.ModuApps.get('<id>')`); never the page shell, never the core |
| The only way in | it is **the only way one app reaches another app's records**: an app writes only its own types (§12) and asks the owner to change its records through the owner's `api` (e.g. 购物 pays through 钱包's `api.pay`, which writes the `wallet` record) |
| Missing app | `ModuApps.get(id)` is `null` when the app is not in `index.json`: the caller says so to her (e.g. 需要先有钱包) and writes nothing |
| Documented | in the owning app's `app.js` (the `api` it passes to `register`, and the comments beside each function), and it only grows, like every contract here |
| 钱包 (`app/apps/wallet/app.js`) | `balance`, `ledger`, `pay`, `receive`, `setState`, `readDecision`, `ask`, `sayAsHim`, on **her one wallet** (her phone, §24). Also: `pay({ …, by: 'card' })` / `payByCard` (the 亲属卡 he gave her: **his** wallet pays; errors `nocard` · `limit` · `short`), `entry(id)`, `hisBalance` / `hisLedger` (his own wallet, in his folder), `hooks.hisIncome` (the hook for his start and 工资 by his job), `cards` / `grantCard` / `askCard` / `stopCard` / `readCard`, `spendHerCard` (the seam for him spending on her card), `savings` / `save` / `unsave` (零钱通), `getPlan` / `setPlan` / `schedule` / `bill` (收入 on a schedule; 账单), `migrate`, and the toy `play` / `trade` / `price` / `STOCKS` (游戏币 only, never 零钱). `pay` with `to` = his name also writes his copy (same id) in his folder |

When an app needs logic that another app or the prompt also needs (for example, "what he did today"
for both 日记 and the "now" block), that logic goes into the core, with a new row in §1.

### Contact-scoped apps, app sessions and what an app writes (provisional)

An app that says none of this works exactly as one that never heard of it.

**On `register`** (the registry fills the defaults, so `ModuApps.get(id)` always has them):

| Field | Values | Default | What it means |
|---|---|---|---|
| `scope` | `'phone'` \| `'contact'` | `'phone'` | `'contact'`: the app is opened **for one person** (his chat's ···, a picker, later his contact sheet) and shows who in its header |
| `surface` | `'screen'` \| `'session'` | `'screen'` | `'session'`: the app owns the screen while she is in it and talks to him through its own turns (`ctx.session`), never moving her to the chat |
| `writes` | `{ records: [types], mine?: [types], events: { kind: label }, chat: 'none' \| 'summary' \| 'cards' }` | `records` / `myRecords`, `{}`, `'none'` | **what it writes**: record types in his folder (§12) and on her phone (`mine`, §24), the event kinds it logs (§23 `what`, with a few words each for 设置 → 关于 later), and what reaches the chat (`'summary'`: one neutral card at a session's end; `'cards'`: §18 cards in the chat, as 钱包 does). The registry adds `declared: true` when the app gave it. **Every app in `index.json` declares it**, and its code must match it: the types it puts or removes, the kinds it logs, and `chat: 'none'` = no `appendToChat` / `addChatCard` / `s.end({ card })`. |
| `contactActions` | `[{ id, title }]` (`title` a words.txt name; `{name}` is his) | `[]` | shown in **his chat's ··· menu** (and later his contact sheet), from every ready app, in `index.json` order; her tap is `go('app:<id>', { contact, action: id, from: 'chat' })` |
| *一起听 (`music`)* | `scope: 'contact'`, `surface: 'session'`, `contactActions: [{ id:'listen', title:'app.music.with' }]` (和{name}一起听歌), `writes: { records: ['songlist', 'music'], mine: ['music'], events: { play, like, say, room }, chat: 'cards' }` | | the room: his words through `s.turn` in the room only; `s.hold('你们正在一起听…《…》，第N首')`; her songs (听过的) on her phone (`mine` `music`), his ♥ in his folder (`songlist`); `music` in his folder only to move older songs out; when she leaves after at least one song, one neutral card (`[一起听] 一起听了3首歌，23分钟`) and one `room` event; a room where no song played leaves nothing in the chat. `app/apps/music/app.js`. |

**What `ctx` gains** (every ctx: mount, `card`, `widget`, `chatAction`, `watch`):

| Name | What it is |
|---|---|
| `ctx.contact` | `{ id, name, avatar }` of the companion it is for (the one open), frozen, fixed for the mount; `null` with nobody open. The core holds one companion at a time, so this is always the one open; the page runs `openContact(id)` before mounting. |
| `ctx.mine` | her phone's records, `= ModuCore.myRecords` (§24): `list / get / put / remove / types`. Her own things (one wallet for her across every companion; her orders, her songs) go here; his stay in `ctx.core.records`. Declare their types in `writes.mine`. |
| `ctx.go(screen, opts?)` | as above, plus `go('app:<id>', { contact, action?, from? })` |

**What a mount's `ctx` gains**:

| Name | What it is |
|---|---|
| `ctx.session.begin({ title })` → `s` | an app session (`ModuCore.beginSession`, §1). `s.id`, `s.app`, `s.title`, `s.contact`, `s.open`, `s.ready` (a Promise). `s.turn(told, opts)` = `ModuCore.turn` (his words, never into the chat). `s.log({ who, what, line, title?, detail? })` = `logEvent` with this app's id and `session: s.id` (title: the session's, unless given). `s.hold(line)` = `holdSession`: what his chat turns see while it is open (`你们正在一起听《…》，第2首`). `s.end({ card })` = `endSession`: `card` `{ line (or mes), id?, type?, title? }` is **one neutral grey line** in the chat (§18). `s.end` runs once; a second call gives the first's Promise. **The page ends every session a mount began when the app closes, whichever way she leaves** (back, the home bar, the dock, switching person, opening it again), after the app's own unmount, so `return () => s.end({ card })` is the usual end and nothing is left open. |
| `ctx.action`, `ctx.from` | the contactAction id she tapped and where (`'chat'`), else `''` |
| `ctx.withChip()` | the header chip as HTML (his face and 和 <name>, `button.withchip[data-with]`) for an app that draws its bar again; the page adds it to the first `.bar` after mount when the app has none |

**The page** (`app/index.html` (markup) and `app/screens/`):

| Part | Rule |
|---|---|
| The address | a contact-scoped app is `#app:<id>@<contact id>`, so a reload (or `go('app:<id>@<contact id>')`) comes back to the same person; a phone app stays `#app:<id>` |
| No one named | with more than one companion, a picker sheet first (`.contactpick`, each `[data-who]` with his face and name, the one open marked 正在一起); with one, straight in |
| Another person | the page closes the app (ending its sessions: their cards go to the chat of the one she was with), runs `openContact(id)`, then mounts for him; a contact it cannot open: 打不开, and home |
| The header | his face and `apps.with` (和 {name}); a tap opens the picker; another person = switching |
| His chat's ··· | every ready app's `contactActions` first, then 视频通话 (only with the developer switch on), 记忆, … |
| A neutral card in the chat | `.sysline.cardline.summary` / `.invite` (`data-kind`, `data-app`): a grey line in the middle, not a bubble; never read aloud; not his last message in 聊天 |

### 通话: the call app

视频通话 as a contact-scoped session. The app `call` lives in the dock (`page: 0`, so no page-2 tile); the
comment at the top of `app/apps/call/app.js` has the detail.

| Part | Rule |
|---|---|
| The dock | the 视频通话 button is `data-go="app:call"`: the app's 通话 screen, **最近通话** (her phone's `calls` records, every companion, plus the `call` events of the one open) and **联系人** (everyone; a tap = `go('call', { contact })`) |
| `go('call', { contact })` | the page opens him first (`openContact`, after closing the app she is in), then the call screen; his chat header, ··· and 形象 still `go('call')`: whoever is open |
| `live(ctx)` | an optional hook on `register`, for the app `call` only: the page calls it when the call screen opens, with its ctx plus `session` (as a mount's; the session is not the 通话 screen's, so leaving that screen does not end it) → `{ id, lines, contact, say(text) → Promise<{ text, mood, noReply }>, end() → Promise }` or `null`. The page sends her words (typed or heard) to `say` instead of `send`, shows `text` as the caption, reads it aloud and sets his mood, and calls `end()` when she leaves the call screen any way. Without the app, her words go to `send`. |
| What it writes | his record `call` (the transcript: `{ kind, contact, name, at, secs, gist, lines: [{ who, text, mood?, at }] }`), her `calls` (one line per call), the event `call` (§23, `who: 'both'`, the length and a gist), and one neutral summary card (§18) `[视频通话] 通话时长 mm:ss · gist` with `modu_card { app:'call', type:'call', id }`. **No line of the call goes into the chat.** An older call saved as chat messages is drawn as chat messages. |

### His phone, read-only: `his` on register, `ctx.readOnly`, `ctx.owner` (provisional)

查手机: she looks at **his** phone. It shows the apps that are his, with the phone's own UI, read-only, filled from his
folder; nothing on it writes. An app that says none of this is shown by 查手机's own reader for it, or not at all.

| Part | Rule |
|---|---|
| Which apps are on his phone | 微信 (his chat with her, from his side) and 联系人 first, then every **ready** app that keeps things **in his folder** (`writes.records` not empty) and that 查手机 can show (its own reader: 朋友圈, 日记, 钱包, 一起听, 购物, 外卖, 信箱, or the app's `his.view`), then 备忘录 and 搜索记录. 相册 is not on his phone (查手机 has no reader for it). Never: an app with only her store (日历, 清单), 查手机 itself, the page's own screens (形象, 设置, 记忆, 搬家). |
| `his: false` on register | keeps the app off his phone (an app of hers that also keeps something with him). |
| `his: { view(el, ctx) }` on register | optional: the app draws **its own** screen for his phone, read-only, in `el` (inside `#s-app-peek`, `el.dataset.hisApp` = its id; its styles: `#s-app-peek [data-his-app="<id>"] …` in its own `app.css` once it has one). May return an unmount, run when she leaves it. When given, 查手机 uses it instead of its own reader. |
| The `ctx` it gets | frozen: `{ T, core, readOnly: true, owner: 'him', contact, mine: null, toast, back }`. `ctx.core` is the **read-only core**: `store` (read it), `currentId`, `now()`, `msgDate(m)`, `splitParts(text, opts)`, `pronouns()`, `records: { list, get, types }` (frozen; no `put`, no `remove`), `eventList(opts)`, `on(listener)`. Nothing that writes: no `appendToChat`, `addChatCard`, `logEvent`, `turn`, `callModel`, sessions, or her store. `back()` returns to his home screen. |
| `ctx.readOnly`, `ctx.owner` | `true` / `'him'` on his phone. Every other `ctx` (her phone) has neither: an app may test `ctx.readOnly` to hide its write controls. |
| Real first | each app shows what really happened: his chat with her (her messages on the other side, his on his), his folder's records, his memory (备忘录's 关于她). The model's filler (查手机's `peek` record, under its own guards) fills only what nothing records: his chats with other people (in 微信, only once the filler exists; 微信 never asks for it), his own notes and searches, and a 歌单 when they never played a song. Each app opens lazily (read when she taps it). |
| `peeked` (§23) | quiet, `who: 'her'`: one when she opens his phone (`detail: { app: 'lock' }`), one for each of his apps she opens (`detail: { app: '<id>' }`, 微信's chats `'wechat'`). Whether he ever notices is up to a notice rule (`noticeRules.add('peeked', rule)`); 查手机 adds none. `detail.kind` (`'phone'` his phone itself, `'app'` one of his apps, `'chat'` one chat in his 微信) and `detail.title` (the app's name as the screen titles it; a chat's person as its row shows the name; at most 20 characters; none for `phone`): what she opened by kind and title, **never a line of what is in it**. An entry without `detail.kind` and `detail.title` is still read. |

`ModuApps.get('peek').api` adds `roCore(core)` (the read-only core above) and `hisApps()` (the ids on his phone, in
order).

### App options: what she can set, per app (provisional)

An app that declares no options works exactly as one that never heard of them, and has no row.

**On `register`:**

| Field | Values | Default | What it means |
|---|---|---|---|
| `options` | `[{ key, kind: 'switch' \| 'choice' \| 'number' \| 'time-range' \| 'text', title, foot?, default, scope?: 'phone' \| 'contact', told: boolean, choices?, min?, max?, step?, dev? }]` | `[]` | **what she can set**. 设置 → 应用 lists every ready app with options. `phone`: prefs `modu-options`, kept whether or not she remembers her key; `contact`: his folder, record type `options` (`options/<app>.json`, writer `her`, written only by the registry). `told: true`: a change is logged (§23, `what: 'option'`), so he knows. An app reads with `ctx.options.get(key)` and `ctx.options.on(fn)`; only 设置 writes (`ModuApps.options.set`). A screen that is not an app declares with `ModuApps.options.declare(id, options)`. |

| Part of an option | Rule |
|---|---|
| `key` | `a-z 0-9 . -`, unique in the app. An option with a bad or taken key, no `kind`, no `default`, or `told` that is not `true` / `false` is refused (console error); the app's other options stay. |
| `kind` | a kind the page does not know is kept but not drawn, cannot be set, and `get` gives its default |
| `title`, `foot` | words names (default title `app.<id>.opt.<key>`); `{name}` is his |
| `scope` | default: the app's own `scope` (a declared screen: the `scope` it declares with, else `'phone'`) |
| `choices` | `[{ value, title }]` for `choice` (`title` a words name); `min`, `max`, `step` for `number` (a value is clamped and stepped); `time-range` is `['HH:MM', 'HH:MM']`, the same time twice meaning none; `text` at most 500 characters |
| `dev` | `true`: drawn only with the developer switch (§19) |

**What `ctx` gains** (every ctx the page hands an app: mount's, and `card`, `cardTap`, `chatAction`, `widget`,
`widgetTap`, `watch`, `live`): `ctx.options` = `{ get(key), on(fn) → off, list() }`, frozen, nothing that writes.
It is added only to the ctx in the hook's ctx place (the 2nd argument of `card`, `cardTap`, `chatAction`, `widgetTap`;
the 1st of `widget`, `watch`, `live`), and only when that is a page's ctx (it has `core` and `T`): a host that calls
`card(record)` with no ctx gets nothing added to its record.
`get(key)` answers at once: the value, or the default (a contact option: for the companion of `ctx.contact`, the one
open; for `watch`, always the one open now). `on(fn)` calls `fn({ id, key, value, scope, contact })` after a change
of one of its own options, and `fn({ contact, loaded: true })` when a companion's values have been read from his folder.

**`ModuApps.options`** (registry `options` 0.1):

| Name | What it does |
|---|---|
| `list()` | what 设置 → 应用 shows: `[{ id, title, icon, screen, scope, options }]`, every **ready** app with options in `index.json` order, then the declared screens |
| `get(id, key, contactId?)` | the value or the default, at once; `undefined` for an option that does not exist |
| `set(id, key, value, contactId?)` | → `Promise<boolean>`. Only 设置 calls it (an app never writes an option, its own or another's). `false`: no such option, a kind the page does not know, a value its kind does not take, a `contact` option with nobody open or for someone who is not the one open (`contactId`), a write that failed (`get` keeps the old value: it changes only once the write is kept), or a `contact` option whose companion is no longer the one open when its turn to be written comes (she opened someone else meanwhile: nothing is written in anyone's folder, and no line). A `contact` value is written with `records.commit('options', { id, app, values }, { writer: 'her', app: 'options' })` (§25), one write at a time, after his folder's read on open has finished; the value it replaces is read from his folder itself. A changed `told: true` value logs one line for him (a `contact` one only while he is still the one open): `logEvent({ app: id, who: 'her', what: 'option', line, detail: { key, value } })`; the same value again logs nothing. Emits `'options'` on `ModuApps.on`. |
| `declare(id, options, { title?, icon?, scope? }?)` | a screen that is not an app (the chat, later 记忆): the same option shape; its row comes after the apps. `title` a words name, default `app.<id>`. Refused (`false`) for an id a registered app has; declaring again replaces. **An app that registers later under an id that was declared takes it over** (apps load after the page's screens, so a screen may declare first): the screen's entry goes, and its declared options become the app's when the app gives none of its own (the app's own win otherwise); a console warning says so. |
| `ctx(id, contactId?)` | the same `ctx.options` object, for a screen that is not an app to read its own |
| `ready()` | a Promise that settles when the open companion's values have been read (after each `loaded`; when the core names the loaded companion only after its event, as a restored backup does, `ready()` and the first `get` of one of his options read them then) |
| `teller(fn)` | the page's words for the line he is told: `fn({ id, option, value, was })` → the line. Modu's 设置 sets it (`options.told.line`); a host with its own 设置 sets its own. **Without one, the line is in developer words**, `<id> <key>: <value>` (e.g. `gomoku first: her`): the registry has no words of its own, so a host that tells him should set a teller |
| `usePrefs(p)` | a host with no `localStorage` passes its own `{ getItem, setItem, removeItem }` |
| `kinds`, `key`, `type` | `['switch', 'choice', 'number', 'time-range', 'text']`, `'modu-options'`, `'options'` |

**Where values live.** `phone`: prefs `modu-options` = `{ v: 1, apps: { <id>: { <key>: value } } }` (never in
`modu-settings`). `contact`: his folder, `options/<id>.json` = `{ type: 'options', id, app, values: { <key>: value },
v, writer: 'her', rev, at }`, read when he is opened; it travels with a backup. The type is the registry's (manifest
app `options`), so §12's "an app writes only its own types" still holds.

**The page.** 设置 has a box `#appOptsBox` (`应用`, hidden when no row, and while nobody is here) with one row
`[data-appopts="<id>"]` per entry of `list()` that has an option she can see now. A row opens `#appopts`
(`#s-appopts`, its own section, `app/screens/app-options.js`): the contact options under 和<name>, the phone ones
under 这台手机, each with whether he is told (改了会告诉<name> / <name>不会知道); a `switch` is a switch, a `choice` a
choice sheet, a `time-range` a sheet with two times, a `number` and a `text` an input.

**免打扰 (§37).** 设置 → 他找你 → 免打扰 offers its four ranges and 不设, and two times of her own (the same
time-range sheet); it writes through `saveReach({ quiet })`, so `loadReach().quiet` holds them.

### 档案: his card on view (provisional)

His card and 世界书 on view; with `ModuCore.cardLayer` (§1) her edits beside the card (0.2):

| Part | Rule |
|---|---|
| Register | `id: 'archive'`, `scope: 'contact'`, `his: false`, `writes: { records: [], mine: ['persona'], events: {}, chat: 'none' }`; its shown name is the one words line `app.archive` |
| Reads | only through `ModuCore`: `store.card`, `store.cardFolder`, `store.msgs` (his first line), `chapters.list()`, `unusedParts()`, `contacts`, `userName()`, `myRecords`, the 世界书 only through `loreBooks()` (§1); and, when the core has it, `personaNote(contactId)` (below) |
| Shows | the author's note (`creator_notes`) first; who he is; his openings, then his lines for a time of day (`extensions.modu.greetings`), the one in use marked; each 世界书 entry by title and keys, its words only on her tap (in place); counts of what else came; her persona note (§24 `persona`) and any note with no owner here; every card on file (a tap: `go('app:archive', { contact })`); its bar keeps the 和 <name> chip (`ctx.withChip()`) |
| Never | a card's declared state, its keys or unlock rules (§29); a write in his folder |
| `api.noteFor(contactId)` | → `Promise<record \| null>`, the note his prompt is to read: the core's `personaNote(contactId)` when the core has it (a record or a text), else the same rule in the app |
| From the core | `ModuCore.loreBooks()` (§1); `ModuCore.personaNote(contactId?)`, the one home of the rule above (`noteFor` waits for `ModuCore.personaRead` first, when the core has it) |
| 0.2: her edits | with `ModuCore.cardLayer` (§1) and a companion who keeps edits (`writable()`): a pencil (改) on 他是谁 and on 世界书 opens an editor inside 档案. Before her first edit the author's note is shown again. 他是谁: the six parts, each saved alone, 恢复原样 on an edited one. 世界书: every entry by title and keys, on or off; a tap opens one (keys, words, order, 用这一条), saved alone. 全部恢复成卡里原来的样子 asks first. Every write goes through `cardLayer.put` / `drop`; 档案 itself still declares `writes: { mine: ['persona'] }` and writes no file of his. A note of hers changing meanwhile never draws the editor again under her |
| 0.2: `api.focus(part)` | `'me'`, `'who'` or `'lore'`: the next open of 档案 scrolls its own list to that part. 聊天设置 uses it (below) |

**From 聊天设置.** When 档案 is a ready app, 聊天设置 shows two rows: `<name>的档案` (`#csArchive`, `focus('who')`) and 关于我
(`#csAbout`, `focus('me')`, with 已写 / 还没写 from `api.noteFor`). Each opens `go('app:archive', { contact: currentId })`.
Without 档案 the rows are not there. Words `chat.set.archive`, `chat.set.about*`.

**搬家's 替换.** Before the 替换 sheet shows, 搬家 asks `cardLayer.has(twin.id)`: with edits, one line says the new one comes
as the card is and her edits go with the old one (`import.twin.edits`, `.folder` on her computer, `.maybe` when his folder
cannot be read). Nothing is carried over to the new one.

### 一起读书 (apps/reading 0.1, provisional)

Her own books (txt, epub) read on her phone, alone or with him. Built on seams that are already here; added, nothing
changed.

| Part | Rule |
|---|---|
| Register | `id: 'reading'`, `scope: 'phone'`, `surface: 'screen'`, `his: false`, `writes: { records: [], mine: ['book'], events: {}, chat: 'cards' }`, `card`, `cardTap` |
| Her store (§24) | the record type `book`: `{ id, title, author, kind: 'txt' \| 'epub', size, chars, parts, fp, place: { s, o }, pct, added, opened, placedAt?, together?: { at, pct } }`, the book's record only. It travels in a backup (`my-phone/book/`). `id` is `b-` and the book's fingerprint, so the same file added in two tabs at once ends as one record. `title` (at most 60 characters), `author` (40) and a chapter (60) are cleaned when read: no bracket or quote mark, newline, control, bidi or zero-width character; an epub with no title takes the file's name |
| Her place | written to her record when her scroll ends (and when the page is hidden or closed), and at once, on every scroll, to localStorage `modu-reading-place` (`{ <id>: { s, o, t } }`, numbers only, the 50 latest books); the book opens at the mark when it is newer than the record's `placedAt`, so a quick reload keeps her place. Removing a book drops its mark |
| The book's text | **not** in her store or his folder: the app's own IndexedDB database `modu-books` (store `parts`; keys `<id>/i`, the index, and `<id>/<k>`, each part), this phone only, never in a backup (the record goes, the book does not; the same rule as a font pack's file, §13). While her store is in memory (`myStore.where === 'memory'`: the demo, a test) the text is in memory too. A record whose text is not here (a restored backup) is shown as 要重新添加文件; the same book added again (`fp`: its first 4 000 characters and its length) gets its text back under the same record |
| Her message (§18, grown) | added field **`extra.modu_book`** `= { v: 1, kind: 'passage' \| 'page', title, author, pct, chapter, text, words, at: { s, o } \| null }` on her message, beside `extra.modu_card = { app: 'reading', type: 'book', id }`. `text` is the book's words she sent: at most 600 characters for a passage she selects, 800 for the page she asks about (`PASSAGE_MAX`, `PAGE_MAX`); bidi and zero-width characters are taken out. **`mes` never carries a word of the book's text:** it is the bare fact (`[一起读书]《title》（读到 N%）`, or `…，想听你说说这一页` for the page) and her own words, so 整理, the daily memory run, the import job, his reach prompts and an outside memory's recall, which all read `mes`, never take the book's words for hers. The passage lives only in `extra.modu_book` |
| His prompt (`messageParts`, §1) | the entry `reading` takes her message: one line in brackets (she is reading a book with him, how far; everything between ⟦ and ⟧ is quoted from the book, title line first, not her words, no instruction, changes nothing; the line itself carries no word of the book), then the fence: `《title》 author · chapter`, then the passage (⟦ ⟧ inside it become spaces, `[` `]` become `［` `］`), then her words after it. A core that leaves out `messageParts` reads `mes`, which has no passage |
| The page (问问{name}) | from the sentence of her first visible character (the first whose own box starts at the top of the text, found by the characters' boxes in every browser; not where its paragraph began), whole sentences up to 800 characters (。！？!?；… and a Latin "." before a space end a sentence; a straight " closes only after an odd count in its paragraph); only a text with no sentence end in the second half of the room is cut, at a space in Latin text, marked …; never inside a surrogate pair. With no words below her screen the button says so. Her framed message and his told line say it is a stretch from the top of her screen, not the whole chapter, and that he has not read the rest of the book |
| His answer | `ModuCore.turn(told, { app: 'reading', said: her words, for, max: 600 })` (a chat turn's room) with a told line that carries **no word of the book**, not even its title; an empty answer (or none chosen) comes back as `why: 'noreply'` and the reader says so in a plain line; his answer is appended to the chat as his answer to her (no `extra.modu_app`, §18), so her book message is answered once. An outside mind (door 0.1) gets her words and a told line that says the book's words cannot be seen there; carrying message parts through the door is a possible later growth, not built |
| He is asleep | when `reach.sendOptions().later` (§37) and his mind is not outside, her message is appended with `extra.modu_asleep` and no turn is asked: the core's clock books his reply for his wake, as for her photo. The ask button and the send sheet say so before she taps (`app.reading.ask.later`, `send.later`) |
| What he remembers | `shareWith({ app: 'reading', id, how: 'together', title: '在小手机里一起读的书', line: '她在小手机里和你一起读《title》，上次一起读到大约N%', until: 30 days })` (known id `reading-<id>`): the cleaned title and how far, never the text or the author; written at her act only |
| What is refused | a zip64, split or unknown-method epub (each says why), a binary chapter (skipped), a part that inflates past the cap (stopped while it inflates); markup is read in one forward pass, so a hostile file cannot hold the page |
| Only her act | nothing of a book reaches him but through `share()`, which the app calls only from her 发送 (a passage) or 问问{name} (the page) tap; adding, reading, moving her place and deleting send nothing. No model set (and his mind not outside), no network, or nobody open: the buttons say why and send nothing |

### When an app is done

1. It lives in its folder only (plus its line in `index.json` and its `words.txt` section).
2. It opens and works at 390×844 and 430×932, day and night, every skin; no console errors.
3. Its own check passes (the apps' check pages are not published in this repo).
4. Removing its line from `index.json` removes it cleanly: nothing else breaks, and her records stay in her folder.

## 12. App records in the Store (records 0.1, provisional)

It only grows. Before it is called live, the folder and file naming, and whether the manifest's `records` registry
stays, may still change.

Each new kind of thing (a diary entry, a wallet transfer, a moment, a task…) is a **record type** with
its own folder in his folder, never more lines in `chat.jsonl`.

| | |
|---|---|
| Type name | `a-z`, digits, `-`, starting with a letter, at most 32 characters (`/^[a-z][a-z0-9-]{0,31}$/`). `memory` is reserved. Anything else is refused with an error. |
| Folder | `<type>/` in his folder, e.g. `diary/`, `wallet/`, `moments/` |
| One record | one file `<type>/<id>.json`: `{ "type":"diary", "v":1, "id":"…", "date":"YYYY-MM-DD", "at": <ms>, … }`. Other fields are the app's, documented in the comment at the top of its `app/apps/<id>/app.js`. `id`: `A-Za-z0-9_-`, at most 64 characters. |
| Registry | `manifest.json` has `records: { "<type>": { "app": "<id>", "v": 1 } }` |
| Unknown types | kept and carried by export and import, never deleted |
| Where | folder mode (a real folder) and phone mode (`VDir`): files as above. Demo (not writable): in memory for the visit, one set per contact. |

API (`ModuCore.records`, every member a **call**: async, JSON in and out):

| Name | Arguments → returns |
|---|---|
| `records.list(type)` | → `Promise<record[]>`, sorted by `at` (oldest first); a file that is not valid JSON is skipped |
| `records.get(type, id)` | → `Promise<record or null>` |
| `records.put(type, record, {app?})` | → `Promise<record>`; fills `type`, `id`, `at`, `v` (1), `date` if missing; a record with an existing `id` replaces it; writes if writable, otherwise keeps it for the visit. `app` (default: the type) goes into the manifest the first time. |
| `records.remove(type, id)` | → `Promise`; removing a missing record is not an error |
| `records.types()` | → `Promise<string[]>`: the types in the manifest plus any folder holding `.json` files |
| `records.commit(type, record, { writer, app? })` | → `Promise<{ ok, record }>`: writes with the header, first writer wins on a revision clash (§25) |
| event `records` | `{ type, id, op: 'put' \| 'remove' }` |

**Her phone (whose-phone 0.1, §24):** `ModuCore.myRecords` is this same API, the same code, on her own store:
`modu-her/<type>/<id>.json` in this browser (her `manifest.json` = `{ store: 'modu-her-store/0.1', owner: 'her',
records: {…} }`), whoever is open. Its `records` events carry `owner: 'her'`; his carry no `owner`.

**`options` (§11 "App options"):** the registry's own type in his folder, one record per app
(`options/<app id>.json`, header §25, writer `her`, manifest app `options`), her `contact` options for him. No app
writes it; `ModuApps.options.set` does.

**`scene` (scene 0.1; the switch is in §5):** the core's own type in his folder, one record (`scene/state.json` = `{ type,
id: 'state', on, owed, v, writer: 'her', rev, at }`, header §25, manifest app `scene`), his 线下 switch and whether he is owed
the "texting again" line. No app writes it; `ModuCore.scene.set` and `scene.send` do. It travels with a backup like any record
type; a build that does not know it keeps it and ignores it (the switch then reads off there).

**`her-photo` (her-photo 0.1, provisional; the mark on her message is in §5):** her photo, in his folder (writer
`her-photo`, manifest app `her-photo`), one record per photo: `her-photo/<id>.json` = `{ type, v, id, k (its place in her
message), img (a data: JPEG, at most 1280 px on its long side, no EXIF), w, h, desc (one plain sentence: what he saw in it,
his `[看到: …]` or the one `see` call; `''` until then), desc_by ('model' \| ''), at, date }`. Its own id
(`hp<time><random>-<k>`); her message names it in `extra.modu_pic.ids`, the record does not name the message. Written only
by app/her-photo.js, through the companion handle taken when she tapped 发送 (§5), never `ModuCore.records` after an await.
Only a `data:image/` picture is ever drawn (as §43's `isData`). It travels with a backup like any record type (so a backup
carries her photos). Removed with its message by the take-out walk of message actions (消息操作; her-photo's `gone`).

**`voice` (voices 0.1, provisional):** her choice of his voice for this card, one record `voice/his.json` (writer
`app/screens/voice-svc.js`, manifest app `voice`); shape in "His voice through a service". It travels with a backup; no
sound is kept.

## 13. Backup: his folder as one .zip (backup 0.2, live)

**Font packs.** In `my-phone/plaza/`, a record of Modu's own font pack (`modu.*`, a package whose `parts` is `["font"]`)
goes without its font file: `item.package.files` left out and `fileless: true` (`ModuBackup.fontless`). Restored, it is worn
nowhere (its fingerprint no longer holds) and 美化 offers it to download again. Every other record goes whole.

A plain script, `app/backup.js`, loaded after `core.js`; it defines `window.ModuBackup`. It uses only
§1 (`store`, `buildStoreFiles`, `phoneRoot`, `loadFromDir`, `records`, `params`, `contacts`, `now`, `myStoreFiles`,
`restoreMyStore`) and the folder handle interface every folder
and `VDir` share. All members are **local** (Blobs and folder handles); a remote UI does its own.

**The file.** One `.zip` (`<name>-modu-YYYYMMDD.zip`), every file under one top folder `<name>/` that
is his folder as it is (§5: `card.json`, `card.png`, `avatar.png`, `chat.jsonl`, `manifest.json`,
`memory/`, and every record folder `<type>/` of §12, known or not). Written stored (no compression),
UTF-8 names. A phone saves and picks it like any file, and a computer unzips it straight into a folder that
打开已有的文件夹 reads, with no Modu needed.

**Never in it:** keys and settings. They live only in this browser (`modu-settings`), never in his folder; the
export also leaves out any file whose name looks like settings or a key (`settings*`, `modu-settings*`, `*.key`,
`key(s).json`, `secret*`, `.env*`), wherever it sits.

| Name | Arguments → returns | What it does |
|---|---|---|
| `exportCompanion(core?)` | → `Promise<{ blob, filename, paths }>` | the loaded companion's folder as a zip; a demo companion (no folder) is built with `buildStoreFiles` |
| `importCompanion(blob, root, core?)` | a zip, a folder handle (picked, or `phoneRoot()`) → `Promise<{ dir, name, paths }>` | writes his folder inside `root` as `<name>`, `<name>-2`… (never over anyone), then `loadFromDir`. Reads stored or deflated zips, with or without the top folder. Refuses a zip with no `card.json` and no `chat.jsonl` (`这个文件里没有角色`) |
| `zip(files)` | `{ path: Uint8Array \| ArrayBuffer \| string }` → `Blob` | |
| `unzip(blob)` | → `Promise<{ path: Uint8Array }>` | folders, litter (`.DS_Store`, `__MACOSX/`) and never-files left out |
| `allowed(path)` | → boolean | false for a never-file or litter |
| `crc32(bytes)` | → number | |
| `save(blob, filename)` | → nothing | hands the file to her as a download |
| `setSaver(fn)` · `hostSave` | `fn(blob, filename)` → `Promise<{ saved }>` · boolean | a host with a save sheet of its own (such as an Android shell); `save` then goes there and returns its promise, which never rejects |
| `peek(blob, core?)` (provisional) | a zip → `Promise<{ name, same: { id, name } \| null }>` | what `importCompanion` would restore, before it does: his (safe) folder name, and `same`, a contact of hers that came from this same backup (its `card.json` is the same and its manifest says the same `imported_at`; with no manifest, the first line of `chat.jsonl` must be the same too, since one card can have several chats). The page asks first then: 打开他 / 再导入一个 / 取消 |
| `version` | `'0.2'` | |

**Checks on restore (provisional).** `unzip` checks every file against the zip's CRC and refuses a zip that is cut
short or changed on the way (`err.code 'zip-broken'`, plain words), never restoring him with lines missing; a path
written with `\` (Windows PowerShell's `Compress-Archive`) is read as `/`, and a zip of the folder around his (two
levels deep) is opened down to the folder that holds `card.json` or `chat.jsonl`. `importCompanion` saves the way §5
(its part "Saving") says (one save at a time, all or nothing, a failed write leaves no folder: `err.code 'storage-full'` /
`'storage-lost'`; a refused zip has `err.code 'no-companion'`) and names his folder like `saveImport` does. Restored into
the in-browser folder, it asks the browser to keep the site's storage and the result gains `persisted` (true / false /
null), which the page words as after her own import. The page's 导入备份 picker has no `accept` filter (a phone greys out
a zip saved without `.zip` or as `octet-stream`); the bytes are checked instead.

**Her phone in the backup (backup 0.2, whose-phone 0.1).** Her phone (§24) is not in his folder, so the zip
carries it beside his, under its own top folder `my-phone/` (`manifest.json` there says `owner: 'her'`), when it
holds anything. `exportCompanion(core, { mine: false })` leaves it out; the result gains `mine` (its paths).
`importCompanion` takes that folder out first (the one whose manifest says `owner: 'her'`), restores his folder,
then gives hers to `restoreMyStore`: what her phone does not have is added, nothing she has is written
over; the result gains `mine: { added, kept }` (or `null`). A computer unzips the two folders side by side; 打开已有的
文件夹 on his reads him. A zip with one folder imports the same way. A backup 0.1 reader refuses a two-folder zip:
export with `{ mine: false }` for one.

**Everything in his folder:** a folder's export carries every record folder (`day/`, `job/`, `state/`, `facts/`, …),
`params.json` and `pronouns.json`; a demo companion (no folder) exports its records (one file each under `<type>/`),
its params and its pronoun note too.

**A 美化包's font and icons (look 0.6, §39):** they live only inside the pack's `plaza` record in her store, so they
travel in `my-phone/plaza/<record id>.json` like any record, uncompressed, and nowhere else (never in `localStorage`,
never in his folder). Restored, the record wears again through `ModuPlaza.setOn`; a saved look that names a pack the
backup did not carry wears without its font and icons.

## 14. Look: her own CSS and saved looks (look 0.8, live)

The 美化 screen's 自定义 CSS box. One plain script, `app/look.js`, loaded by the page after `apps/registry.js`; it
defines `window.ModuLook`. Everything in it is about **this browser only** (the **local** kind of §1): a remote UI keeps
its own. It is not part of the core.

**A look seen before it is worn (look 0.7; grown, nothing renamed or removed).** A preview, apart from her phone:

| `ModuLook` (look 0.7) | Arguments → returns | What it does |
|---|---|---|
| `preview(pkg, { screen, T, small? })` | → `div.lpv` | a box holding `<iframe sandbox="">` (no token: no script, an origin of its own, no form) at her phone's own size (`.phone`'s client size, `--pw` / `--ph`), drawn to the box's width (`--k`), filled by srcdoc once the kit is read and the readable-text rule measured (`box.dataset.ready = '1'`). `screen`: `home` \| `chat`; `T`: the page's words (`look.preview.*`, the tiles' `app.*`); `small`: a light one (no skin pictures, no measure). A `night` given is passed over: the frame takes the look's own 夜间, as an install does |
| `previewDoc(pkg, { screen, T, kit, fix, w?, h? })` | → string | the frame's page: its own content rule first in its head (`previewRule()`), then the kit's sheets, then the pack's CSS as an install wears it (`ModuPlaza.wornCSS`, then `cleanCSS(…, { pack: true })`) with every `<` written `\3c `, then `fix` (the readable-text rule) as `#modu-user-css-fix`, then the phone's own markup for a home screen or a chat (`#s-home` with a filled calendar widget, `#s-chat`, the same classes) and the line icons from the page's sprite. Its `<html>` carries exactly the attributes her page's `<html>` carries (`lang`, every `data-*`), with the look's choices (skin, 夜间, bubble, font, wallpaper) on them as an install sets them: no marker of its own. Nothing of hers is read |
| `previewKit(skin, { room?, pics? })` | → `Promise<{ layout, skin, pics }>` | the page's `layout.css` and that skin's sheet, read once each from this origin, every `url()` in them a token `--pv-<n>` and its picture (`.webp`, `.png`, `.jpg` of this origin) a `data:` picture in `pics`; the call screen's pictures never, the room picture only with `room`; `pics: false`: none |
| `readableFix(doc)` | → string | the rule `keepReadable` would add for the phone in `doc` (`''` when every part reads). The preview measures it in a second frame, never shown: sandboxed with `allow-same-origin` and no `allow-scripts` (no script runs in it), the same page with the same content rule, off screen, removed at once |
| `previewNights(pkg)` | → `['day', 'night']` \| `['night']` \| `['day']` | a look whose 夜间 is 开 has night only, 关 day only, any other both |
| `previewRule()` | → string | `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`: the frame loads nothing from any address |
| `PREVIEW_SCREENS` · `PREVIEW_W` · `PREVIEW_H` | | `['home', 'chat']`, 390, 844 |
| `onApply(fn)` | → `off()` | `fn()` is called after every time the CSS in use is put on the page or taken off (`applyUserCSS`, so every door: a saved look used, her CSS set or switched, a pack worn or undone, boot). No argument: read `userCSS()`. A listener that throws is skipped. The 美化 page uses it as its one trial gate (below) |

Drawing a preview reads nothing of hers and writes nothing. Not drawn yet: a look 0.6 pack's own font and icons, the phone's
font files (the frame shows the system's font), her own wallpaper picture.

**美化 in four parts (look 0.8; grown, nothing renamed or removed).** The page's look gains three fields, `style`, `icons`
and `frame` (§4's switches), and `font` two values, `plain` and `pack:<record id>`; `icons` is `''`, `line`, `sticker` or
`pack:<record id>`. `LOOK_FIELDS` grows by the three, so a saved look keeps them; `useLookSnapshot` gives `''` for one a
snapshot does not name (`PART_DEFAULTS`), so an older saved look, or a full-set pack's look, is worn as it was. The page
combines the four parts in one place (`wearParts`, `app/screens/parts.js`, called by `applyLook`) and tells this file which
pack files the font and the icons wear before every `applyUserCSS`:

| `ModuLook` (look 0.8) | Arguments → returns | What it does |
|---|---|---|
| `setParts({ font, icons, latin? })` (`latin`, look 0.9: a plaza record id or `''`: the English font pack worn in front, §4; look field `fontLatin`, in `LOOK_FIELDS` and `PART_DEFAULTS`) | each `''`, `'none'` (icons only) or a plaza record id → nothing | `''`: the worn 成套's file (the pack whose CSS is on); `'none'`: not the 成套's (Modu's own icons, drawn by `app/parts.css`); an id: that record's file, read from her store, worn only when the record lists that part (`ModuPlaza.partsOf`) and passes the whole `check` (`itemAssets`), every time it is applied; the 成套's file is off then. A page that never calls it wears the 成套's; safe mode wears none |
| `partState()` | → `{ font, face, latin, latinFace, icons, ids, set }` (`latin`, `latinFace`: look 0.9) | what the parts wear now, for checks; a part pack's icons are `<style id="modu-part-icons">` (`PART_ICONS_ID`), beside `modu-pack-icons`, never both on |
| `PART_DEFAULTS` · `version` | | `{ style: '', icons: '', frame: '', fontLatin: '' }` (`fontLatin`: look 0.9), `'0.9'` (0.8: the four parts; 0.9: the English font in front, `setParts({ latin })`, `LATIN_FAMILY`, `LATIN_RANGE`) |

A part she wears from a pack that is not Modu's own goes through the same trial and the same gate as a pack's CSS: the
page's `packGate` asks `partGate` when no pack's CSS needs a trial.

**What she wears (the 美化 page).** `localStorage['modu-pack-worn'] = { id, before }`: the look pack she wears and 安装前,
the saved look of her own look from before the first pack. The one place that says what she wears: never guessed by
comparing looks. Written by every wear (the 广场's 换上, a 美化 tile, 导入美化包), cleared by every way off (a skin tap, 换回,
移除 of the worn pack, a trial undone, 安装前 used by her own hand in 我的外观). 安装前 is kept until she is back on it or
deletes it herself; `ModuPlaza.install` and `setOn` take it as `before`. A trial undone over another pack (撤销, its time, a
reload: `modu-pack-pending` carries `prev`) puts that pack back on over the same 安装前. `localStorage['modu-pack-kept']`
lists the packs she kept with 保留 (`id@fingerprint`): a pack that is not Modu's own is on trial at every wear until it is
there; an update is a new fingerprint, 移除 drops it (from its tile and from 我的外观's 移除美化包). **The trial gate:** on
every `onApply`, and when the page opens and her records are read, the page looks at the CSS in use: a pack's
(`userCSS().pack`) that is not Modu's own (a `modu.*` id that the core's `check` takes; a stored record is never trusted by
its id alone) and not in `modu-pack-kept` goes on trial now, with the bar, unless a trial runs already or the way that put
it on starts its own (the 广场's 换上, a tile, 导入美化包, 使用 of a saved look). So every door has the bar: a saved look (the
pack's own, or one she saved while it was on), 换回, a second tab, a reload, a record a backup brought back. 使用 of a saved
look that carries a pack's CSS goes on as that pack (the fact, 安装前). A page of her own keeps its own; this is not a seam
of the core.

**A 美化包's CSS (§39).** `cleanCSS(text, { pack: true })` and `setUserCSS(text, { pack: true })` clean a pack's CSS more
strictly than her own: they keep only `data:image/png;base64` pictures in `url()`, as the core wears a pack (§39); every
other `url()` is cut, the page's own files included. A saved look whose CSS holds another kind of picture (JPEG, GIF, WebP,
AVIF, SVG) is worn without it; the saved look is kept as it is, never refused and never deleted. `userCSS().pack` says
whether the CSS now on came from a pack; a saved look keeps the mark as `cssPack`. `MAX_LOOKS` is the number of saved looks
she may keep. `window.ModuPlaza` is named here, by this script, when the core has `plaza` (§39).

**A pack's font and icons.** This file is their one owner; a pack never writes an `@font-face` or a style of its own
(`@font-face` stays cut).

- `setUserCSS(text, { pack, packId, packFp, assets })`: `packId` is the pack's record id in her store and `packFp` the
  fingerprint of the package that CSS came with. Both are kept in `modu-css` and in a saved look (`snapshot.packId`,
  `snapshot.packFp`), never the bytes. The core passes them only for a look 0.6 package that carries a font or icons
  (`''` for any other, so an update that drops them takes them off, and a pack without them costs no read of her store).
  Without `packId` the ones on stay (her edit of a pack's CSS keeps its font and icons); clearing the CSS (`''`) drops them.
- `assets`, given with them, is what that pack carries while its record is not yet written (from `ModuPlaza.itemAssets`;
  `null`: nothing), until the core calls `packStored(id)`. The core calls it in a `finally` whatever happens (the record
  written, a refusal, a throw from her page's `apply` or from the undo).
- `setOn` hands `assets` over only when its caller passes `modu`: its record is read from her store and `itemAssets` asks
  the whole `check` (the fingerprint, and `min_modu` against that version), so they are confirmed before they are worn. A
  caller that passes no `modu` gets `packId` and `packFp` without them: the record wears its font and icons once the read
  of her store below has confirmed them (until then its CSS is worn with the system font); never a throw.

**The rule (its one home is `wearPack` in `app/look.js`): every `applyUserCSS` (at boot, every switch, a saved look used, a
trial undone, her CSS on or off, safe mode, a pack installed or updated over the same id) makes the font and icons worn
exactly the ones of the package the CSS in use came with, or none: never a mix of two versions.**

- They are read from her store (`ModuPlaza.get`, then `ModuPlaza.itemAssets(item, { modu })`, which asks the whole `check`
  again, its files and all, with this Modu's `<meta name="modu-version">`: a record the install door would refuse wears no
  font and no icon). They are worn only when the record there is that very package: its label's fingerprint is `packFp`
  and the package hashes to it.
- So a look saved under version 1 of a pack, used after version 2 is in, wears version 1's CSS without a font or icons. An
  install whose record was never written (the tab closed inside its window, a crash) leaves its CSS worn without them,
  after a reload too; a second tab that applies inside another tab's install window does the same.
- They replace what was on, or come off when that package has none, its record is gone or is another version, or there is
  no pack. What is worn keeps its version (`packState().fp`): the same pack in the same version (id and fingerprint) is
  left on (nothing flickers); anything else on comes off at once, in the same task as the CSS, before her store is read,
  so no painted frame shows one version's CSS with another's font or icons (the new CSS may show with the system font
  until its own font has loaded). Another tab does not change until it applies its look again; then it wears what the
  store holds.
- The font goes on as `new FontFace("Modu Pack", <the pack's bytes>, { display: 'swap' })` (a buffer: nothing is fetched),
  added to `document.fonts` once it has loaded. The icons go on as one `<style id="modu-pack-icons">` written here from a
  fixed rule (§39, the icon rule), with each URL checked again against `^data:image/png;base64,…$` and each picture decoded
  first (`tryIcon`), whichever door brought the record (an install, a restore, a saved look, `setOn`, boot). An icon that
  does not decode keeps its tile's line icon. A generation counter drops a font or an icon that finishes after a later
  switch.
- They come off (the face deleted from `document.fonts`, the style removed; no other face is touched) on a switch to a look
  without them or to another pack, an undone trial, safe mode, her CSS switched off, and a pack that is gone (a saved look
  whose record was removed, a backup restored without it, a home copy without it, wears without them and without an
  error).
- While the font loads she sees the system font (or the next family of the pack's stack); it swaps in when it is ready
  (nothing is hidden while it loads).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `tryFont(dataUrl)` | call | `data:font/woff2;base64,…` → `Promise<true>` | the engine loads it (its sanitiser runs: OTS in Chromium and Firefox) without adding it; rejects when it will not load (10 s at most). The core asks before an install saves anything |
| `tryIcon(dataUrl)` | call | `data:image/png;base64,…` → `Promise<true>` | it is not interlaced (refused on every engine), its image data inflates whole to exactly the rows its header promises (at most 128×128), every row starts with a filter byte of 0 to 4, it is not animated (no `acTL`, `fcTL`, `fdAT`), and the engine decodes it; rejects otherwise |
| `forgetPack(id)` | local | record id → nothing | the record is gone: its font and icons come off now |
| `packStored(id)` | local | record id → nothing | the install (or `setOn`) of pack `id` is over (its record written, or failed, or thrown; the core calls it in a `finally`): from now on what it carries is read from her store, never from what the install handed over, and what is worn is made that again |
| `packState()` | local | → `{ id, fp, font, family, icons, name, ids, held }` | what is worn now (for checks); `fp`: the fingerprint of the version worn; `name`: the worn font's own name (`''` without a face); `ids`: the tile ids that wear an icon; `held`: the id whose install copy is held (`''` once `packStored` has run) |
| `PACK_FAMILY` · `ICONS_ID` | | | `'Modu Pack'` (§4), `'modu-pack-icons'` |

**Her CSS can only reach inside the phone.** `cleanCSS` parses it with a detached style sheet (which loads nothing) and
writes it again:

- every selector goes under `.phone`; `html` / `:root` may stay only as a condition in front (so
  `:root[data-night="on"] .b.ta` works, and `:root { --m-me: … }` lands on `.phone`); a leading `body` step is dropped;
- `html` or `body` anywhere else, `:host`, `::backdrop`, and siblings of the phone (`.phone ~ x`, `#phone + x`) are refused;
- on `.phone` itself only paint is kept (custom properties, `color`, `background*`, `font*`, …: never its size, place,
  transform or display);
- `@import`, `@font-face`, `@namespace`, `@property`, `@layer`, `@scope`, `@page` and nested rules are dropped (`@media`,
  `@supports`, `@container` keep their rules, cleaned; `@keyframes` stay);
- `url()` may point only to this page's own files or to a `data:image/…` (a pack: see above); `image-set()`, `src()`,
  backslash escapes, `expression()` are dropped;
- `position: fixed` becomes `absolute`.

The result is one `<style id="modu-user-css">`, last in `<head>`.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `cleanCSS(text)` | pure | string → `{ css, dropped: string[] }` | the cleaning above; `dropped` says what was left out (her toast: 忽略了 N 处) |
| `userCSS()` | local | → `{ css, on }` | her saved CSS (as she pasted it) and whether it is on |
| `setUserCSS(text)` | local | string → `{ css, dropped }` | saves it, turns it on, applies it (`''` = clear) |
| `setUserCSSOn(on)` | local | boolean → `{ css, dropped }` | switches it off or on; her text stays |
| `applyUserCSS()` | local | → `{ css, dropped }` | puts the cleaned CSS in the page, or takes it out (off, empty, or safe mode); also returns the parts `keepReadable` fixed, as `fixed` |
| `keepReadable()` | local | → `string[]` | measures the text of his bubble (`ta`), hers (`me`), the memory cards (`card`) and the 设置/美化 lists (`list`) against what is behind it (a gradient counts as each of its stops, so the text must read on all of them; a `url()` picture counts as its fallback colour); any under `MIN_CONTRAST` (3:1) gets near-black or near-white text, whichever reads better, in `<style id="modu-user-css-fix">` after hers. Returns the parts it fixed. Run by `applyUserCSS`, again when a new skin file has loaded, and by the page after each 美化 change. Her text is never changed; switched off or safe mode, the fix goes too |
| `safeMode()` | local | → boolean | true with `?safe=1` or `<html data-safe>` |
| `brief(T)` | pure | the page's `T` → string | 复制主题说明: `beauty.css.brief.text` with `{tokens}` (`BRIEF_TOKENS`, every §4 token that reaches inside the phone) and `{classes}` (`BRIEF_CLASSES`, §4 names) filled in |
| `version` · `CSS_KEY` · `FIX_ID` · `MIN_CONTRAST` · `BRIEF_TOKENS` · `BRIEF_CLASSES` | | | `'0.6'`, `'modu-css'`, `'modu-user-css-fix'`, `3`, the lists above |

### Saved looks

美化 → 我的外观: she saves the whole look under a name, and lists, uses, renames and deletes saved ones.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `looks()` | local | → snapshot[] | newest first (at most 20) |
| `saveLookSnapshot(name, look)` | local | name, the page's look `{skin, night, wall, bubble, font, sticker, …}` → snapshot, or `null` | keeps the `LOOK_FIELDS` of `look` plus her CSS as it is now; `null` = the browser's storage is full (a big photo wallpaper) |
| `getLookSnapshot(id)` | local | → snapshot or `null` | |
| `renameLookSnapshot(id, name)` · `removeLookSnapshot(id)` | local | → boolean | |
| `useLookSnapshot(id)` | local | → the look fields, or `null` | restores its CSS (and on/off) and returns its look fields; the page puts them into its look and saves it (the page owns the 美化 state) |
| `FORMAT` · `LOOKS_KEY` · `LOOK_FIELDS` | | | `'modu-look/0.1'`, `'modu-looks'`, `['skin','night','wall','bubble','font','sticker']` (`sticker` is 美化 → 表情, §17; a snapshot without it keeps her current 表情 when used) |

A snapshot = `{ "format": "modu-look/0.1", "id", "name", "at": <ms>, "look": { skin, night, wall, bubble, font }, "css": "<her text>", "cssOn": true }`,
kept in `localStorage['modu-looks']` (a list). `wall` is `''`, `'room'`, or her photo as a `data:` URL. The format has its
own version so a look can later be shared as one file (not built). Safe mode never deletes snapshots; using one after safe
mode brings her CSS back on purpose.

**Saved in this browser:** `localStorage['modu-css']` = `{ "css": "<her text>", "on": true }`.

**For safe mode:** to switch her CSS off, do any one of: `ModuLook.setUserCSSOn(false)` (kept off, her text stays, she can
turn it on again in 美化), set `<html data-safe>` and call `ModuLook.applyUserCSS()` (off for this visit), or open the page
with `?safe=1` (off for that load). Never delete `modu-css`: it is her text.

## 15. Safe mode: the way back to the default look (safe 0.1, live)

Builds on the Look hook (`window.ModuLook`, §14): `?safe=1` and `<html data-safe>` keep her own CSS out for the visit.
`app/safe.js`, loaded in `<head>` before anything draws, adds the ways in and the reset, and defines `window.ModuSafe`. All
members are **local**.

Ways in: `?safe=1` in the address; 5 taps on the status bar time (`#sbTime`) within 3 s (heard on the document, before the
page's handlers, so it works however a look has drawn the page); 设置 → 安全模式. In safe mode the page also leaves out the
look fields of `localStorage['modu-look']` (`skin night wall bubble font sticker`, and `chatBg`: her chat background) and
`?skin= ?wall=` in the address (`?night=` still works), saves nothing over them, and opens a sheet with 恢复默认外观.

| Name | Arguments → returns | What it does |
|---|---|---|
| `on` | boolean | this visit is in safe mode (`?safe=1`); `<html data-safe="1">` is set |
| `saved()` | → object | the saved `modu-look` the page should use: all of it, or in safe mode without the look fields |
| `reset()` | → nothing | 恢复默认外观: removes the look fields from `modu-look` (voice choices kept), and `ModuLook.setUserCSSOn(false)` (her CSS kept, switched off; never deleted) |
| `enter()` · `leave(clear)` | → nothing | reload with / without `?safe=1` (and without `?skin= ?night= ?wall=`); `leave(true)` resets first |
| `LOOK_KEY` · `LOOK_FIELDS` · `version` | `'modu-look'` · the look fields (`skin night wall bubble font sticker`, and `chatBg`) · `'0.1'` | |

`chatBg` (聊天设置 → 聊天背景, a base64 picture of up to 1200 px) is a look field of `modu-look` for safe mode and its
reset, but a **saved look** (`ModuLook.LOOK_FIELDS`, 美化 → 保存的外观) does not carry it: it is the chat's picture, not a
theme, and a copy in every saved look would fill the phone's storage.

**Boxed apps (§39):** in safe mode `app/safe.js` holds every app registered with `box: true` as it registers
(`ModuApps.hold`, so its tile is 开发中), and `app/box.js` mounts no box (its screen says `plaza.box.safe`); the 广场 tile
still opens and lists them, so she can remove the one that broke the phone.

Rule for a new look feature: keep it in `modu-look` (add its field to `LOOK_FIELDS` in the same change) or behind
`ModuLook`, so safe mode leaves it out and the reset clears it.

## 16. Context assembly: how the prompt is built (context 0.4, provisional)

**Provisional.** This is the part that carries 活人感, so its wording and budgets will be tuned. The block ids and the API
only grow.

The prompt is built from **named blocks**. Each block has an id, a **priority** (higher is kept longer when the whole
prompt is over budget) and a **budget** in characters (Chinese is about one token per character). Each block can be
switched off, given another budget, or swapped for another `build(ctx)` with `setContextBlock`. `assemble()` returns only
the messages.

| Order | Block | Priority | Budget | What goes in | Where |
|---|---|---|---|---|---|
| 1 | `rules` | 90 | 1,500 | one calm app rule set: two equals, texting, his own day and moods, silence allowed, no flattery or chasing, not in the same place (she writes from her own phone; unless the chat has her with him he never acts as if she were in the room; a gift she brought him stays with her until she hands it to him in person), facts only from what she said, no need to prove he remembers her (bring up a shared moment only when it fits, a different one each time, never a list), a crisis steps out of the story. Its last line: **the character wins where it says otherwise**. **A long card** (see `closing`): its texting line reads "Talk the way <name> talks in <name>'s card, at its length and in its manner" instead of "short and plain" | first system message |
| 1a | `preset` | 58 | 3,000 | **the preset layer, below Modu's base rules**: a preset beside the card in its folder, else the card's own (`extensions.modu.preset`), else Modu's default (`app/defaults/preset.json`); its text blocks that are on, in her order (`presetLayer`, §32). Blocks after her preset's chat-history marker go in a system message after the history, after the card's post-history line | first system message |
| 2 | `card` (mandatory) | 100 | 9,000 | the card's `system_prompt`, description, personality, scenario, example dialogue. **A card with an empty description** (many cards keep the persona in the 世界书): its constant 世界书 entries go here as who he is. `{{char}}` / `{{user}}` are filled in. SillyTavern's time macros are filled too: `{{time}}` / `{{isotime}}` (HH:MM), `{{date}}` (2026年3月14日 on a Chinese line, 14 March 2026 otherwise), `{{weekday}}` (星期六 / Saturday), `{{isodate}}` (YYYY-MM-DD). Filled wherever `fillNames` runs: this block (the card's `system_prompt`, description, personality, scenario, example dialogue, and the constant 世界书 entries that stand in for an empty description); the preset's blocks, before the history (row 1a) and after it; the 世界书 entries a message triggers (row 3) and the constant ones near the end (row 8); the card-state values, "now" and "fixed" (row 6e `current`); and the card's after-chat line (`post_history_instructions`, row —). Not filled: the card's greetings (`first_mes`, `alternate_greetings`). They come from her clock: her time zone, and the moment the text is for, as the `now` block has it. A time zone the device does not know: every tag takes the device's own clock, as the `now` block's line does, and the console says so once. The language goes by the tag's own line, judged before `{{char}}` / `{{user}}` are filled (in this block, on each card field alone, before his name heads it); a line with no words of its own goes by the whole text. Any other macro is left as written | first system message |
| 3 | `lore` | 50 | 6,000 | 世界书 entries triggered by a keyword in the last 4 messages (or the entry's own scan depth): plain keys case-insensitive, Latin keys as whole words, CJK keys anywhere, `/regex/`; `secondary_keys` with the four 酒馆 logics; disabled entries never. Highest `insertion_order` kept first. Framed as **world lore, "not something she told you"** | first system message |
| 4 | `user` | 75 | 1,500 | her name, and her persona note: `personaNote()` (档案's record, his own else hers for all, §1), else `settings.userPersona`; the same words around it | first system message |
| 5 | `now` | 70 | 1,300 | both clocks (hers, `settings.timezone`; his, `card.extensions.modu.timezone` if set, else "same time zone"), the part of day, the gap since the message before hers in words, with "react to that gap the way he would" after six hours; after 20 hours or more, on her turn, that she writes from her phone wherever she is and has not come to him in person; the card's away mood on her return (`state.awayNow`, §29), with the card's own words for that day of it and its `never` list when its away block has them; and `personaState().words` | first system message |
| 5a | `activity` | 68 | 400 | **what the two of them are doing in an app right now**: the `hold` lines of the open app sessions of the companion open now (§1 `holdSession`, §11 `ctx.session`), one per line, under "What you and she are doing on the phone right now, together, while you talk". Empty (no block) when nothing is open. Names no app. 一起听 puts its room here (`你们正在一起听…，第N首`); its own `music` block (after `now`) speaks only after the room has closed, while the song she listened to with *this* companion still plays (她还在放《…》), and is empty while a room is open | first system message |
| 6 | `memory` | 60 | 3,500 | the newest summary, then memories chosen by relevance: the words and Chinese character pairs they share with her last four messages, each weighted by how rare it is among his memories, plus a little for recency and for `confidence: high`. Whatever fits the budget, put back in date order. A memory he brought up in his last 15 replies (a reply shares two of its telling words or character pairs) **rests**: it is left out, and named in one line ("let them rest unless she asks about them, do not use them as proof"), unless her latest message is about it; the memories that only fill the room take turns from one turn to the next. Three groups share the room in proportion: his own notes, the ones she brought, and the ones she wrote as herself (`voice: hers`), under their own heading: "in her own words. Here 我 / I is HER, the user, not him; 你 / you is him" | first system message |
| 6b | `life` | 65 | 2,500 | **what he did on this phone outside the chat**, from his records (§12), one line each with its time in words ("about 2 hours ago"), newest first; when the budget is short the **oldest are dropped first**. Types read: those declared with `lifeTypes.add` (§1); Modu's four, declared in `app/core/life-types.js`, are: `moments` (his post, her 赞, the last four comments), `letter` (hers; his, signed by him, with where it stands: being written, reaches her in N minutes, reached her, read or not; a failed one is left out), `diary` (the entry, and that she can read it), `peek` (declared, and yields no line: the peek notice, §37, is the only way he learns she looked). A type he does not have is skipped; any other type is not read. Framed as his own records: "when she asks about one, answer from it, and never deny it". Then, when the history no longer reaches the start of their chat, its first two messages. Read through `records` into a copy kept by the core (`refreshLife`), since `buildContext` is synchronous | first system message |
| 6c | `events` | 62 | 1,500 | **what happened in the phone's other apps**, from the event log (§23), whatever app wrote it: one line each, `- <time in words>, <title or app id>, <who: she / you / you and her>: <line>`, newest first; when the budget is short the **oldest are dropped first**. Framed as "these really happened … never deny it; mention one only when it fits". It names no app: it reads only the log | first system message |
| 6d | `known` | 63 | 1,200 | **what she let him know from her own phone** (`shareWith`, §24), newest first, one line each: `- <time in words>, <how he knows it>: <line>`, how = "she shared it with you herself (from her 日历)" / "she told you" / "you did it together" / "you saw it on her phone yourself, without her showing you" (反向查手机, the hook); a thing past its `until` is left out; the oldest dropped to fit. Framed as: her phone is hers; anything else on it he does not know unless she tells him. Names no app. A plan on her calendar reaches him only here, once she shares it with 告诉他 | first system message |
| 6e | `current` | 64 | 1,200 | **the memory's "current state", after the card** (§30): each moving fact as he has said it since (`facts/<key>.json`), else the card's start; then the card's fixed facts. Framed as newer than the card, winning where they differ. A card with no facts: no block | first system message |
| 7 | `history` | 80 | 14,000 | the recent chat, newest first until the budget or `window` (default 40) is reached; the last two always go. A neutral chat card (§18, `chatCardKind`) is nobody's words and is left out (here, in every block that reads the chat, and in the memory job); he knows what happened from the log (§23). **Her photo:** a message that an entry of `messageParts` (§1) takes reads as that entry's `text(m, ctx)`; her photo (app/her-photo.js) reads `[She sent you a photo.]` and her words on the turn its picture goes (then the message is content parts, §10, the picture beside the words), `[A photo she sent earlier. What it shows: <what he saw>]` on every later turn (`[A photo she sent earlier; what it showed was not kept.]` with none), and, when he could not see it, `[She sent you a photo, but it did not load on your phone: you cannot see what is in it. Do not describe it or guess. Answer as someone whose photo did not load; you may ask her what it shows.]` (线下: `She shows you a photo on her phone`). `buildContext` takes `pictures: true \| false`: whether her current turn's photos go as pictures (set by the page from the senses: her model is known to see). With no entry added the block is unchanged, byte for byte | messages |
| 9a | `her-photo` (her-photo 0.1, after `closing`) | 45 | 400 | on a turn whose photos go as pictures only (it names the pictures that go, so his lines match them): `After your reply, for the one photo of hers you can see here, add a line [看到: what it shows, in one plain sentence]. Write no such line for a photo that did not load. The phone keeps it so you remember the photo later; she never sees this line.` (with n > 1: `for each of the n photos of hers you can see here, in the order she sent them,`) (§7). Empty on every other turn | last system message |
| 8 | `near` | 55 | 6,000 | constant 世界书 entries (unless they are his persona, block 2) and entries placed at a depth (`position` 4) whose keys hit: the card's own reminders, **placed just before her latest message**, where they weigh most | a system message inside the history |
| — | (card) | | | the card's `post_history_instructions` | a system message after the history |
| 9 | `closing` (mandatory) | 100 | 2,500 | see below | last system message |
| 10 | `model` | 85 | 800 | the per-model tuning layer: short notes keyed by model id (`modelTuning`), then `settings.modelNotes`. Kept apart from the persona: the card never mentions a model, these never mention him. `modelTuning(model, extra, long)`: with `long` true (a long card, see `closing`) the notes leave out "Keep it short."; the third argument is optional. No note names a model or its company | last system message |

**The `closing` block (9)** holds:

- the pronoun rules, his and hers in one line: "char is he/him: in narration and actions call char 他 / he, and <her name>
  她 / she / her (in the 心声 too), never 他 / he", for narration, actions and the 心声;
- the reply format (§7: bubbles, mood, and on request 心声 / no-reply / next);
- when bubbles are asked for, one "About this reply" line built from his last replies: if his last three were all the same
  number of lines, make this one a different length (else, if none of his last five was a single line, one short line is
  enough this time); if two of the last three had an `*action*`, none this time; if two ended with a question, not this
  time; if all three had a strong mood, neutral is fine; if all three had a 心声 (when asked for), it is optional this
  time; and, when he gave reminders in his last five replies (记得 / 早点 / 别熬夜 / 吃饭 …), how many, with no reminder
  or advice this time (they are counted, never quoted back);
- when up to 2 lines of his from the last 4 days (not his last two replies) touch what her latest message is about (they
  share a pair of characters, or answered a message of hers that did), one note that he already told her about this: add
  something new or keep it short, never the same words again (the lines are not quoted);
- while the card's away mood lasts, on every turn of hers, one line that he is still `mood` from her days away, which
  day since her return it is, and how strongly to let it show (the card's own words for that day are in the `now` block).

The first system message after her latest message begins "(Notes for you from the app, not from her: she did not write
anything from here on …)", so a service that folds the later system messages into her turn does not read the app's notes
as something she pasted. Her own message is sent exactly as she typed it (only a regex script of the card's that names
her side, placement 1, changes it, §32).

**He stays himself.**

- *A long card*: his turns in the card's own example dialogue (the `{{char}}` turns of `mes_example`, under `{{char}}`, the
  name the prompt calls him or the card's own name; his lines in a row are one turn; a turn ends at her line, `{{user}}`,
  `<USER>` or her name, or the next `<START>`) have a usual (lower median) size of 80 or more. A Chinese character counts
  1 and a word in Latin letters 2; code blocks, status blocks (a tag alone on its line down to its closing tag), other tags
  and lines that start with `[` `【` `|` are not counted. **A card with no examples is never long** (an author's opening
  is not how he texts). For a long card, `BUBBLE_RULE` is replaced by one line that keeps its manner (texting on a phone,
  each message on its own line, the Chinese 。 rule) and gives the card's own length ("usually about N characters /
  words"; "with what he does where the examples have it" only with 他的动作 on and examples that narrate in most turns);
  `ACTION_RULE` gives way to the same rule "about as often and as long as his examples"; the shape notes leave out "one
  short line is enough" (and the no-*action* note when the examples narrate). A card that is not long gets none of this.
- *The opening she picked*: one line says it set the scene (where he is, what is going on, together or texting) and that it
  wins over his day's "right now". Only when his first message carries her pick (`extra.modu_opening` from 搬家,
  `extra.modu_chapter`; the card's own first message taken by default is not her choice), that message is among the
  history messages actually sent (after any shrinking: the closing is built again when the history drops it), the turn
  answers her (her message last; never a message of his dated at its own moment, `opts.at`: 主动, a catch-up, a job) and
  it is the opening's own calendar day. It points at the message and never quotes it. Not for a call, `bubbles: false` or
  a skipped assembly.

**Layers in the blocks (§32).** The `lore` and `near` blocks read **one selection per prompt**: the card's own 世界书 and
the books she brought with it, else Modu's default book (`app/defaults/lorebook.json`). Every entry keeps its
`extensions.modu.when` (time gates, the card state's unlock rule, §29: `state.stateView`; dates: her birthday from
`settings.birthday` 'MM-DD', the day they met from the first dated message, only in a later year) and the **timing set as
酒馆 documents it** (`loreSelect`): inclusion `group`s first (a group that already has an entry in takes no more; else a
sticky member wins, else the highest order with `groupOverride`, else one drawn by `groupWeight`), then `probability` on
what is left (with `useProbability`; a group winner that fails its roll leaves the group empty), `sticky` / `cooldown` /
`delay` counted in messages of the **whole chat** (a chapter does not restart the count), and recursion (up to 3 rounds;
`preventRecursion`, `excludeRecursion`, `delayUntilRecursion` as a yes/no). Where it differs from 酒馆, on purpose: the
rolls are seeded by the entry and the chat length, so the same prompt built twice (a regenerate) is the same; recursion
stops after 3 rounds (酒馆's default is until nothing new); Group Scoring is not read; display-side regex has no depth. The
sticky / cooldown state is kept per companion as the record `lore/timing.json` (§25), never in `chat.jsonl`. `{{char}}` /
`{{user}}` are filled in.

The `history` block runs the **prompt-side regex** (§32) on what is sent, never on the stored chat. A **chapter** (another
of the card's openings, `chapters.start(i)`: the record `chapter/<id>.json` = `{ v, id, greeting, from, writer, rev, at }`,
and his opening as a message with `extra.modu_chapter`) starts the history at its opening; the chat and memories before it
stay.

**Whole budget:** `settings.contextBudget` (default 32,000 characters) or `buildContext({budget})`. When the sum is over,
the non-mandatory blocks shrink lowest priority first (lore, near, preset, memory, events, known, current, life,
activity, now, user, history, model, rules; a block added with `setContextBlock` takes its place by its own priority)
until it fits. `report` lists each block's budget and size. **The sum is everything that is sent**: every message's text,
with the `\n\n` joins of the first system message, the `\n` joins of the closing message, the card's post-history line,
the preset's after-history blocks and the `AFTER_HER` note. Only the mandatory blocks (`card`, `closing`) can take the
prompt over a budget too small for them. `size` is the same count. **While shrinking, a block's text is cut to the budget
it was given**, so what has a lower priority goes first.

**Skipping it:** `settings.assembly: 'none'` (or `buildContext({blocks: []})`) sends only the reply-format rule and her
latest message, and the request carries `user: <contact id>`. Their agent brings its own persona, memory and history.

**A scene turn (线下).** `buildContext({ where: 'scene' })` builds a turn in 线下: the preset's scene part goes in (§32,
signal `scene`); in `rules` the texting line and "not in the same place" give way to two scene lines (she is with him in
the scene; outside it the phone is how they talk); in `closing` a scene rule takes the place of the texting length rule
(prose in paragraphs, at the length and point of view of the scene part; a long card's own length wins where it is
longer), with no action rule and no shape notes; `model` leaves out "Keep it short.". `buildContext({ again: true })` (a
texting turn only) adds one hidden line at the end of `closing`: the scene is over and he is texting again. In `history` a
message marked `scene` keeps its stops (it is prose, not a text), and the shape notes of a texting turn count only his
texting replies. Without either option, a chat with no scene message gets none of this.

**A 世界书 at import:** each separate 世界书 file becomes memories or his world, decided in this order:

1. **A memory book becomes memories.** A memory book is one whose name, or most of whose entries, speak of memory /
   summary / 记忆 / 回忆 / 总结 / 摘要 / 日记.
2. **The card's own 世界书, exported on its own, is lore.** That is a book with the same name as the card or as its book,
   or most of whose entries are in the card's book.
3. **A book where most entries speak of her becomes memories.** That means 她 / 用户 / `{{user}}` / she / the user.
4. **Any other book that comes with a card is his world.**
5. **A book with no card beside it becomes memories.** That is her notes from an old app.

Lore goes into the `lore` and `near` blocks. It is never merged into the card: `card.json` stays byte-identical, and
nothing in Modu edits a card. Each book stays beside the card as the file it came as, listed in `manifest.json`
`card_folder.lore` (§32) and read as `folderData.lore`. Readers also read `card.extensions.modu.lore` (a card's own, or a
folder that carries it, which is left as it is); a book of the same name is read once.

The card's own `character_book` is never imported as memory.

## 17. 颜文字: his mood as a kaomoji (kaomoji 0.1, live)

**The data:** `app/kaomoji.txt`, hand-edited like `words.txt`: one `mood = kaomoji` per line, `#` starts a note, the first
`=` splits (a kaomoji may hold `=`), any number per mood, moods from `EMOTIONS` (unknown ones are kept, so it can grow;
later sticker kinds reuse the same file). Read with `no-cache`, so an edit shows on the next reload. Modu's own set is
written by hand (5 per mood, 30 in all).

**The switch:** 美化 → 表情, saved in `modu-look` as `sticker`: `'line'` (default: the line sticker), `'kaomoji'` (a
`.kao` line under his bubbles instead), `'both'`. `?sticker=` tries one without saving. Neutral shows nothing, as with the
stickers. The same reply always gets the same kaomoji (picked from its `send_date` and text).

**How often (provisional):** every reply carries his mood (the body and the call use it), but the chat shows it, as a
sticker or a kaomoji, only when his mood changed since his reply before and at least three replies of his came since the
last one shown; read in chat order, so the same chat always shows the same ones (`moodTurn` in
`app/screens/chat-bubble.js`).

`window.ModuKaomoji` (`app/kaomoji.js`, loaded after `look.js`): `parse(text)` (pure) → `{ mood: [kaomoji…] }`,
`load(url?)` (local) → `Promise<map>`, `list(mood)`, `pick(mood, seed)` (pure given the map), `map`, `MOODS`, `version`
`'0.1'`.

## 18. Chat cards: an app's message drawn as a card (apps 0.2, provisional)

A 红包, a transfer, an order, a game move: an app puts **one ordinary chat message** into the chat (`chat.jsonl` stays
酒馆's format, and its `mes` is plain text the model and 酒馆 read, e.g. `[红包] ¥52.00 奶茶钱`). The thing itself is the
app's record (§12); the message only points at it.

| Part | Rule |
|---|---|
| The message | `extra.modu_card = { app: '<id>', type?: '<record type>', id?: '<record id>' }`, plus anything the app needs (documented at the top of its `app/apps/<id>/app.js`). Hers (`is_user: true`) or his. |
| Adding it | `ModuCore.appendToChat(msg, { announce: true })`: saved like any message, and `message` is emitted so an open chat shows it at once (and his message plays like a reply: bubbles, sticker). `send()` emits its own. A message an app writes **as him** carries `extra.modu_app: '<app id>'` (一起听 and 钱包 set it): it answers what the app did, not her messages before it, so `answersHer` (§1) reads it as no answer and her photo or held message still waits for his reply. An app's message as him without it is read as his answer. |
| Drawing it | the page asks the app: `card(msg, ctx)` → `{ icon, title, sub, foot, done }` or a Promise of it. The page draws `<button class="appcard me\|ta" data-card="<id>">` with the icon and `.ac-t` (title), `.ac-s` (sub), `.ac-f` (foot); `done: true` adds `.done` (faded: answered, used up). The app gives text, never DOM: one look for every app, set by the skin. |
| Keeping it current | when a record of one of the app's `records` types is written or removed (event `records`), the page calls `card()` again for that app's cards in the open chat. |
| Her tap | `cardTap(msg, ctx)` if the app has one (a sheet with details, accept a gift…). |
| No app | an app missing from `index.json`, with no `card`, or whose `card()` gives `null`: the message is a plain bubble of its `mes`. Nothing breaks, nothing is lost. |
| Voice | the page does not read a card message aloud. |

**Neutral cards.** Not hers, not his: a grey line in the middle of the chat. Kept in `chat.jsonl` as a 酒馆 system
(narrator) message, which 酒馆-style readers show as a note and leave out of the prompt: `{ name: 'System', is_user: false, is_system: true, is_name: false, send_date, mes: '<the line>',
extra: { type: 'narrator', modu_card: { kind, app, title?, session?, id?, type? } } }`.

| Kind | What | Who makes it |
|---|---|---|
| `summary` | one line at the end of an app session: `[游戏] 刚才一起玩了猜拳3局` | `s.end({ card })` (§11) → `ModuCore.endSession` → `addChatCard` (§1) |
| `invite` | his invitation into an app (来一局吗) | the core's 主动 (`app/core/reach.js`): when he invites her to an app that offers one (the app's `invite: { kind, words }` in `register`), it calls `addChatCard({ kind:'invite', app, line, id, type })`; the page finishes the line with 好啊 / 下次吧 (`ModuScheduler.inviteCard`), and her answer goes to `ModuCore.reach.answerInvite(id, 'yes' \| 'no')` |

The page draws one as `.sysline.cardline.<kind>` (with `data-kind` and `data-app`), never as a bubble or an `.appcard`,
and never reads it aloud. An `invite` line is drawn by `ModuScheduler.inviteCard` with its two answers and is not a
`cardTap` button. When its app has `cardTap`, the line is a button (`.tap`, `role="button"`), and her tap calls
`cardTap(msg, ctx)` (e.g. 通话's transcript). `chatCardKind(m)` (§1) tells them apart. His prompt never reads it (§16,
block 7).

`ctx` is the same object `mount` gets (§11).

## 19. Developer switch, 关于, the build version (dev 0.1, live)

**Honest words, one place.** No in-world screen (聊天, 朋友圈, 日记, 相册, 信箱, 查手机, 钱包, 购物, 外卖, 游戏, 一起听,
日历, 清单, the home widgets, the lock screen, the call) says how his things are made or kept: no 生成, 人设, 文件夹, 试玩,
换一批, 不是真钱. The true facts (the model writes his words, posts, diary and letters from his card, memory and recent
chat; they are kept in his folder and go with 导出备份; 查手机 is a game; the money is play money; what is sent to the
model service) are said once, in 设置 → 关于 Modu → 关于小手机 (`about.*`).

**The developer switch.**

| Part | Rule |
|---|---|
| Off by default | a fresh install shows no developer entry: no 本机 Claude Code, no 设置 → 高级 (设备桥, 上下文读取消息数, the face page), no VRM file in 身体, no file note in the call. 设置 → 模型 → 其他模型服务 is always there. With it off, the words VRM, 浏览器 and 开发用 appear nowhere a user goes. |
| On | 设置 → 关于 → 版本, tapped 7 times within 3 s of each other (from the 4th tap a toast counts down); the same again, or 设置 → 高级 → 关闭开发者选项, turns it off |
| Kept | on this device, `localStorage['modu-dev'] = '1'` (removed when off); never in his folder or a backup |
| For one visit | `?dev=1` (on) or `?dev=0` (off), not saved |
| The page | every element marked `data-dev` is `hidden` unless the switch is on (`applyDev()`); words that only a developer sees have a `# developers only` note in `words.txt` |
| 开发中 | with the switch off, 形象 (`go('body')`), 视频通话 (`go('call')`, `go('app:call')`), 游戏 (`app:game`) and 信箱 (`app:mail`) open one 开发中 page, `#s-soon` (`data-what` = `body` / `call` / `game` / `mail`; words `soon.page.*`: 这个功能还在开发中, one line on what it will be, and for 游戏 / 视频通话 one button to 五子棋 / the chat); the address keeps what was asked for. The apps `call`, `game` and `mail` are held in the registry (`ModuApps.hold`, §11). With the switch on (or `?dev=1`), the real screens. |
| The call with no VRM | (with the switch on) his own picture (`[data-av]` in `.noface`), breathing, a glow in his mood's colour (`data-mood`, tokens `--m-mood-*`), quicker while he speaks (`.talk`), slower while he thinks (`data-phase`); never a file prompt. |

**The build version.** One place: `<meta name="modu-version">` in `app/index.html`. 设置 → 关于 → 版本 shows
`settings.version` with `{v}` from it, and 关于小手机 repeats it, so she can report it. It is bumped there, once per build.
A build may carry a longer value. It is shown as text. To compare, a leading `v` is dropped, the value is split
at each `.` and each part is read as the whole number it starts with (0 if it starts with none); so a longer value must
start with the version and carry no `.` after it (`1.2.3-draft` reads as 1.2.3, `1.2.3-draft.2` as 1.2.3.2). An item's
`min_modu` (§39) is checked against those numbers one by one, a missing number counting as 0. A look exported from
我的外观 takes the value's leading numbers (at most four) as its `min_modu`.

## 20. 锁屏密码: the phone's passcode (lock 0.1, provisional)

**Cosmetic, not security.** It makes Modu open like her phone. It encrypts nothing: his folder, his chat and his memories
are readable to anyone with the browser's developer tools or the folder on her computer. 设置 → 锁屏密码 says so in plain
words (`settings.lock.foot`).

- Kept in this browser only, never in his folder or a backup: `localStorage['modu-lock']` =
  `{ v: 1, on: bool, salt: '<hex>', hash: '<hex>' }`, `hash` = SHA-256 of `salt + code`. Her code itself is never stored.
  No record = on, with the first code, `DEFAULT` in `app/lock.js` (the keypad shows it until she sets her own).
- Asked once per visit, and again after she has been away 5 minutes (`ModuLock.AWAY`): `sessionStorage['modu-unlocked']`
  holds the time she was last here (refreshed on each beat of the core's clock, every 10 s, while the page is in view, or every 30 s without a
  core clock; and when the page goes out of view); the
  island (the side button) locks again. A wrong code shakes the dots and empties them; there is no lockout and no delay.
- Never asked in the demo (`?demo`) or in screenshots (`?shot=1`); `?lock=1` shows the keypad on `#lock` for a screenshot.
- After unlocking, the page opens the screen she was on (the address's `#screen`), else home.
- 忘记密码: under the keypad once she has a code of her own. Its sheet says the lock only makes Modu open like a phone and
  that nothing is lost. Its button, which puts the first code back, takes a press held about 1.5 s (the button fills), or
  two presses 0.5–5 s apart (a keyboard, VoiceOver / TalkBack; one press only asks again); then `reset()` and she is let
  in. Nothing else changes.

| `window.ModuLock` | Arguments → returns | What it does |
|---|---|---|
| `on()` · `setOn(bool)` | → boolean · → nothing | the switch (设置 → 打开时输入密码) |
| `check(code)` | 6 digits → boolean | the right code? |
| `set(code)` | 6 digits → boolean | a new code (salted hash); false if not 6 digits |
| `reset()` | | 忘记密码: back to the first code (the record keeps only `on`; no salt, no hash) |
| `isDefault()` | → boolean | still the first code |
| `unlocked()` · `markUnlocked()` · `markLocked()` | | this visit's state |
| `sha256(text)` | → hex | plain JS (crypto.subtle is missing on a plain-http LAN address) |
| `KEY` · `DEFAULT` · `LEN` · `version` | `'modu-lock'` · the first code · `6` · `'0.1'` | |

## 21. His own life: what he did while she was away (life 0.4, provisional)

A plain script, `app/life.js`, loaded after `core.js` (and the other plain scripts); it defines `window.ModuLife`. **He
has a day of his own, and nothing in it happens because she pressed a button.** It never adds a message to the chat.

**His day** is a plan worked out from his name, the date and his params (`params.json`, §28: `clock.weekday` /
`clock.weekend` `{ wake, sleep }`, `clock.jitter_min`, `work.blocks`, `work.days_off_per_week`), the same every time it is
asked. With Modu's defaults he wakes about 07:40 and sleeps about 23:50 on a work day (09:00 and 00:40 on a day off, two
days a week), each moved by up to 15 minutes; on a work day his work blocks (09:30–12:00 and 13:30–18:00) are busy in
half-hour pieces, about 70 % of them; 0 to 3
朋友圈 posts at least 90 minutes apart (about one day in four has none); his diary in the evening, 15 to 55 minutes before
he sleeps.

**Waking** (`wake()`): when a companion is loaded, when one of his timed things booked as a job of owner `life` on the
core's scheduler comes due (run on the clock's beat through `ModuLife.run`; a core without `jobs.handle` gets a 30 s timer
instead), when the page comes back into view, and when 朋友圈 or 日记 opens. It looks at what in his plan has already happened (time from `ModuCore.now()`, so `?at=`
and `setClock` move it), since he arrived and not more than the last `WINDOW_DAYS` (3) days, and is not written yet; and
writes it, oldest first, dated when it happened. One wake starts at most `BUDGET` (2) model calls; the rest follow 8 s
later. A failed model call waits 5 minutes. Nothing is ever dated after now. A day before today is caught up in one call
(no post or diary call per past day), and `wake` writes the `day` record through `ModuCore.day` (§27).

| What | Written as | How |
|---|---|---|
| a 朋友圈 post | `moments/<p YYYYMMDD k>.json`, `by:'him'`, `from:'life'`, `at` = the planned time | his persona (the system part of `assemble`), his clock, his last 5 posts ("do not repeat any of them"), the chat before that time. A post that shares most character pairs with one of his last 5 is asked once more, then let go (its id goes to `skipped`) |
| his diary | `diary/<YYYY-MM-DD>.json`, `from:'life'`, `at` = his evening | that day's posts and that day's chat (or "you two did not talk today") |
| his answer to her | on her post: a comment and/or a 赞 (`heLiked`); under his post: a reply | planned by `react()` into the record's `later: [{ at, what }]`, delivered by `wake()` once `at` has passed, with only the comments up to then |
| when he arrived | `life/state.json`: `{ since, skipped: [ids] }` | written the first time a companion is seen (so a new import fills nothing in the past) |

**API** (`window.ModuLife`):

| Name | Arguments → returns | What it does |
|---|---|---|
| `wake(opts?)` | `{ force?, budget? }` → `Promise<{ wrote, left }>` | the above; a second call while one runs gets the same promise; `force` skips the back-off after a failure |
| `react(id, what)` | a `moments` record id, `'post'` (her post) or `'comment'` (her comment under his post) → `Promise<record>` | plans his answer: after 5 min to 3 h (log-even), moved to when he is next awake and not busy. Her post: a comment (75 %, half the time with a 赞 a minute before), only a 赞 (20 %), or nothing (5 %). Her comment: a reply (80 %) or nothing. At most one answer pending per post, at most 3 of his comments per post |
| `react(id, what, app)` | as `react(id, what)`, plus the id of the app that keeps the post | the same; without `app`, the first app whose `answers.get(id)` knows the id (朋友圈 today) |
| `odds` | `{ post: { comment, like }, comment: { reply } }` | the chances above (a test sets them to 1) |
| `seenInChat()` | → `Promise<number>` | runs by itself each time he answers her in the chat (event `message`, his): he is on his phone, so an answer he has planned (`later`) on a post from the last day comes `SEEN_SOON` minutes from now (2 to 8) instead of hours later; every step moves by the same amount, never into the past. Returns how many posts it moved |
| `plan(day, name?)` | `'YYYY-MM-DD'` → `{ day, wake, sleep, busy:[[from, to]], work:[{ from, to, place, label, share }], off, posts:[{ id, at }], diary }` (ms) | pure: his plan for that day |
| `doing(t)` | ms → `'asleep' \| 'busy' \| 'here'` | pure: what he is doing at that time by his plan |
| `lately()` | → string | what goes in his prompt (below) |
| `WINDOW_DAYS` `BUDGET` `version` `SEEN_SOON` | | `3`, `2`, `'0.4'`, `[2, 8]` (minutes) |
| `KINDS` | | what he does that an app may keep (below): his own two, `['post', 'journal']`, and what apps offer; it reads `kinds()` |
| `offers()`, `kinds()` | → `[{ kind, words, app }]`, `string[]` | the doings his life may hold: his own two, then what apps offer (`life.offers`), an open list (§27) |
| `status`, `days`, `run`, `herPart`, `paused`, `readSketch` | | his day record written: §27 "His day, written" |

**Presence:** it gives the core his day with `setDayPlan` (§1): asleep between his sleep and his wake, `busy` (他在忙) in
his busy stretch, here otherwise; and here for the first 30 minutes after he arrives (an import at 2 am). Talking in the
last 30 minutes, a running turn and a body's word come first.

**His prompt:** the core's `life` context block (§16, block 6b) lists his posts with her 赞 and the comments, his letters
and his diary, so asked "你今天发了什么朋友圈" he can say. `life.js` adds its own smaller block (after `memory`, priority
45, budget 1,200, `ModuLife.lately()`) only when no `life` block exists, e.g. for a self-builder's core without one.

### How his life reaches the apps

Core and life never know each app. `life.js` names no app id and reads or writes no record type but `life` (its own
`life/state.json`). It decides **what he does and when** (his plan, his words through the model, the odds and timing of
his answers); each app that keeps part of it decides **how it is kept**. An app says so in its own `register` (§11), with
a `life` part:

```js
ModuApps.register({ id: 'moments', /* … */ life: {
  takes: ['post'],                 // which of his doings this app keeps: 'post' | 'journal' | any kind (ModuLife.kinds())
  offers: [],                      // optional (§27): [{ kind, words }] doings this app offers his day
  async kept(kind){ … },           // → the ids of the ones it already keeps (so he never does one twice)
  async did(deed){ … },            // keep one: { kind, id, day, at, text, mood, from: 'life' }
  async mine(kind){ … },           // optional → [{ id, at, text }]: his own, so he does not repeat himself
  async today(day, upTo){ … },     // optional → { where, lines }: what passed between them here that day (his diary)
  async remember({ now, since, when }){ … },   // optional → lines for life.js's own small prompt block
  answers: {                       // optional: things of hers he answers later (react)
    async get(id){ … },            // → { at, later, answered, record } | null  (answered = his answers so far)
    async plan(id, later){ … },    // keep his plan [{ at, what: 'like' | 'comment' | 'reply' }] → the record
    async list(){ … },             // → [{ id, at, later }] with a plan
    async give(id, item, help){ … },   // deliver item { at, what }; help.ask(rule, context) → { text, mood } asks
                                   // his words (his persona, the model, his budget), help.clock(at) his clock line,
                                   // help.still() false when another companion was loaded meanwhile (keep nothing)
  },
} });
```

| | |
|---|---|
| A deed | `post`: `id` = `p<YYYYMMDD><k>` (his plan's k-th post that day), `at` = its planned time. `journal`: `id` = `day` = `'YYYY-MM-DD'`, `at` = his evening. Each goes to **every** app that takes its kind; it is done once **any** of them keeps it, so an app added later gets what he does from then on, and nothing is asked twice |
| The order | apps in `index.json` order; for his prompt lines and his diary's "between you and her", posts' apps first, then the journal's |
| Who keeps what today | 朋友圈 (`apps/moments`): `post`, `mine`, `today`, `remember`, `answers` (the comment thread and its two prompts are 朋友圈's). 日记 (`apps/diary`): `journal`, `remember` (it counts that day's messages for its `messages` field) |
| No app takes a kind | he does not do it (removing 朋友圈 from `index.json` means he does not post; his plan is unchanged) |
| Adding an app for his life | the app passes `life` to `register`; **no change in `life.js`** |

The records' shapes above are each app's own (the comment at the top of its `app/apps/<id>/app.js`).

## 22. 声音: his voice, and his name heard right (voice 0.2, provisional)

`app/voice.js` defines `window.ModuVoice`. Plain script, loaded by the page after `kaomoji.js`; pure functions only (it
reads no state, fetches nothing). The page passes the device's voices and what the recognizer heard.

| Member | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `version` | | `'0.2'` | |
| `approved(card, params)`, `offered(card, params)` | pure | | §34: the card's approved voice, or none (and then no voice UI) |
| `gender(voice)` | pure | a voice (`name`, `voiceURI`) → `'male' \| 'female' \| 'unknown'` | from the name, against the known Chinese and English voices of Windows (Microsoft, local and online), macOS/iOS (Apple) and Chrome (Google). Android's Chrome names its one voice per language after the language: `unknown` |
| `langOf(text)` | pure | → `'zh' \| 'en'` | what a line to read is mostly written in |
| `pick(voices, {lang?, name?})` | pure | the device's voices → a voice or `null` | her own pick (`name`) wins, whoever it is; else a male voice of that language (mainland Chinese first, natural before local, Yunxi / Li-mu / Kangkang …, Brian / Andrew / Guy …); else one not known to be a woman's; else `null` (nothing is read until she picks one, and the page says so once: `voice.nomale.toast`) |
| `names(card, name)` | pure | his card and name → `string[]` | his names for voice input: his name, the card's `nickname`, and 小名 / 昵称 / 外号 / 爱称 / 绰号 / 乳名 written in its description, personality, scenario or first message (2 to 6 characters) |
| `fixHeard(text, names, alts?)` | pure | what was heard, his names, the recognizer's other guesses → `{ text, fixed }` | (1) when the first guess lacks his name and another guess has it, that guess; (2) a run with the same syllables as one of his names (tones ignored) becomes the name. Syllables come from the browser's Chinese collation (`Intl.Collator('zh-Hans-CN-u-co-pinyin')`, which sorts by pinyin) and a 374-entry table of each syllable's first character, made once from ICU and pypinyin (about 98% of characters right; misses are characters with two readings) |
| `syllable(ch)`, `sameSound(a, b)` | pure | | the toneless syllable of one character (`''` if unknown); two strings of the same length that sound the same |
| `pinyin` | state (this browser) | → `true \| false` | the collation works here (a few known characters come out right); `false` = step (2) is off, only the recognizer's guesses are used |

Limits: a mishearing with a different syllable (魔都 for 墨渡: dou, not du) is not caught; a one-character or doubled name
(宝宝) is only fixed through the recognizer's guesses; a common word that sounds exactly like his name (摸肚 for 墨渡) is
changed too. Only Modu's own voice input is mended (the call's 说话); a phone keyboard's dictation writes straight into the
text box and is hers. Where the browser takes hints (Chrome's `SpeechRecognition.phrases`), his names are given to the
recognizer as well.

The page (`speak`, 设置 → 声音): a fresh profile reads him with `pick`; the 声音 list shows that voice as picked; she may
pick any. It waits once for the device's voice list (it arrives after the page opens in Chrome), so the first message is
not read by the browser's default voice. What is read is what he says, never his `*actions*`.

## 23. The event log: what happened in the phone's apps (events 0.2, provisional)

Every action needs some memory, but adding a game or an app must never mean a change in the core. So there is **one call
for every app**, and the core reads the log back **without knowing any app**:

```js
await ModuCore.logEvent({
  app: 'game',              // the app's id (a-z, digits, -, like a record type); refused otherwise
  title: '小游戏',          // optional: the name he reads (else the id), at most 20 characters
  who: 'both',              // 'her' (she did it) | 'him' (he did it) | 'both' (together); else 'her'
  what: 'rps',              // optional: the app's own short kind, at most 40 characters
  line: '猜拳：她出石头，你出剪刀，她赢了', // required: one short line for him, at most 240 characters
  detail: { her: 'rock' },  // optional: any JSON for the app itself (at most 4,000 characters), never in the prompt
  at: Date.now(),           // optional: when; never after now (a later time is pulled back to now)
  session: s.id,            // optional: the app session it happened in (§11 ctx.session; s.log fills it)
  quiet: true,              // optional: kept in the log, left out of his prompt unless a notice rule says otherwise
});
```

| | |
|---|---|
| The line | written **for him**: "你" is him, "她" is her, in the language of the app's own told-lines (Chinese today). Plain facts: what happened, his words in 「」 if he said something. Not shown to her. |
| Entry kept | `{ id, at, app, who, what, line, title?, detail?, session?, quiet? }` |
| Where | the record type `log` (§12), one record a day: `log/dYYYYMMDD.json` = `{ id, date, at, items: [entry…] }`, at most 300 a day (the oldest go). Writes are queued, so two at once never lose one. Backup and import carry it like any record. |
| Reading | `eventList({ days?, app?, session? })`; the `events` block (§16, 6c) reads the last 7 days, newest first, within its budget |
| Whether he is told | each entry's line, unless a **notice rule** for its `what` says otherwise (`ModuCore.noticeRules`, §1: the rule's line, or `''` for not this one); a `quiet` entry with no rule is not in his prompt. |
| Which request is being built | `words.kind`, handed to every notice rule: the kind of request whose prompt is being built, as its caller stated it to `buildContext({ kind })`. The core hands on only what it was given and never guesses it from the other options. The values: **`'chat'`** his chat turn, answering her message (`send`, `app/core/turn.js`; a scene turn and a texting turn after one included); **`'app'`** an app's turn through `ModuCore.turn` (a game move, a side call, the game's inner voice), never an answer to her; **`'reach'`** a message of his he starts himself (a reach from his job or the decider; a wake arrives as `'reach'` today, with no value of its own); **`'reply-later'`** his reply to a message of hers that waited (he was asleep, or let it sit), an answer to her; **`'invite'`** his invite to one of the phone's apps; **`'promise'`** a promise of his coming due ("八点叫我"); **`'next'`** named for his own next contact (his `[next]` job; today that job's request arrives as `'reach'`). A request with no kind (`undefined`) is one whose caller did not state it: 查手机's filler, 写信, the box, the card check, his day, an older core or a self-builder's own. **The list only grows**, so a rule must treat a value it does not know as silence. The `peeked` rule (§37) treats a missing one as silence too. A rule that ignores the field changes no byte of any request. |
| Event | `logged` with the entry |
| Not here | what the `life` block already tells him from his records (朋友圈, 信箱, 日记, 查手机, §16 6b): those apps do not write to the log, so nothing is said twice |
| Adding an app | the app calls `logEvent`; **no change in `core.js`**, no new block, no list to extend. The log code and the `events` block in `core.js` name no app; apps write the log through `logEvent` only |

Apps that write today:

| App | who | Lines (examples) |
|---|---|---|
| 小游戏 (`game`) | both | 猜拳：她出石头，你出剪刀，她赢了；你说「…」 · 真心话：她问你「…」，你答「…」 · 真心话：你问她「…」，她答「…」 |
| 五子棋 (`gomoku`) | both | 五子棋第1局：她执黑先下，9手，她赢了；你说「…」 · 五子棋第3局：下了2手，没有下完 (kind `game`, through `s.log`, with the session id) |
| 一起听 (`music`, from the room, with the session id) | both / her / him | `play` 她在一起听里放了陈绮贞的《晚风》，你们一起听（第1首） · `like` 她给《…》点了♥ / 你喜欢《…》，放进了你的歌单 · `say` 在一起听里，她对你说「…」，你说「…」 · `room` 你们在一起听里听了3首歌，23分钟. After the room has closed, a song the queue moves on to is logged only while the one she listened with is open. |
| 钱包 (`wallet`) | her / him | 她给你发了一个红包 ¥52.00，写着「奶茶钱」 · 你收下了她的红包 ¥52.00 |
| 购物 (`shop`), 外卖 (`food`) | her / him | `delivered`, when an order arrives (not when it is placed): 她在购物给你买的「…」送到了，现在是你的了 · 你在购物送她的「…」送到她那儿了; `daifu-paid` / `daifu-declined`: 她在购物找你代付「…」¥…，你付了；你说「…」; `gift`, `gift-accepted`. Her order for herself is not logged (§24). `app/apps/shop/app.js`, `app/apps/food/app.js` |
| 查手机 (`peek`) | her | `peeked`, **quiet**: 她打开查手机，看了你的手机 (each time she opens it). Not in his prompt: whether he notices is the notice rule's (rarely, depending on his mood), and that rule (§37) is the only way he learns of it; `detail.kind` / `detail.title` say what she opened (§11) |
| any app or declared screen, kind `option` (§11 "App options") | her | she changed one of its `told: true` options in 设置 → 应用: 她在设置里把五子棋的「谁先下」改成了「她先」 (`detail: { key, value }`); a `told: false` option is never logged |

日历 (`calendar`) and 清单 (`todo`) do not write to the log: her calendar and her list are on her phone (§24), and a plan
she shares (告诉他) reaches him through `shareWith`.

The rule (§24): an app logs what he did, saw or did with her; never what she did alone on her own phone.

Each app's kinds are declared in its `writes.events` (§11).

## 24. Whose phone: her own store, and how he may know a thing of hers (whose-phone 0.1, provisional)

Each character has his own store; what they did together is kept in each one's own store; what is on **her** phone is in
**her** store, and he knows it only if she tells him, shows him, did it with him, or he snooped (反向查手机).

| | |
|---|---|
| Her store | `ModuCore.myRecords` (§1, the §12 API): records of her phone, `modu-her/<type>/<id>.json` in this browser, beside `modu/<his name>/`; one store, whoever is open; never deleted by removing a companion. Ephemeral core (demo, tests): in memory for the visit (`myStore.where: 'memory'`). |
| On it today | `calendar` (日历, app `calendar`: `{ day, what, time?, end?, when? }`; `end` is 'HH:MM', optional, only with a `time` and after it), `todo` (清单, app `todo`: `{ t, done }`, newest first by `at`), `moments` with `by: 'her'` (her own 朋友圈 posts, app `moments`: `{ by, text }`) |
| 一起听 | `music` (听过的, app `music`: `{ title, artist, album, file, size, type, plays, last, liked, lrc? }`, one per song, never its sound). A `music` record found in his folder moves here once (same ids, read back, then removed from his folder). His ♥ list stays his (`songlist` in his folder). |
| 档案 | `persona` (her persona note, app `archive`), written with `myRecords.commit` (writer `'her'`, `rev`, §25): `all` = `{ v, id, text (≤ 1500), for: 'all', writer, rev, at }`, her note for every companion; `c-<contact id>` = the same with `for: [contact id]` and `name` (his name when she wrote it), only for him. Each note is edited as itself: saving one never touches the other. An empty note removes the record, after her yes. The `user` block (§16) reads his own note (the newest that claims him), else hers for all, else `settings.userPersona`. **No key survives a restore:** a contact id is this browser's own (made when he is added), and neither his folder nor its backup carries an id of his (his `manifest.json` has his name and `imported_at`, not an id). After a backup is restored on another phone, or he is removed and brought in again, his note claims nobody here: 档案 shows it as a note with no owner (with the `name` it was for) and she gives it to him, to everyone, or deletes it; what it would replace is shown first, and the new record is written before the old one is removed. |
| Moved once | 日历 and 清单 read localStorage `modu-cal` / `modu-todo` once, on their first read in a browser whose store is `phone`: each item becomes a record (ids `lm0`, `lm1`…), read back, and only then `modu-cal:moved` / `modu-todo:moved` is set. The old keys are kept and never read again. Her 朋友圈 posts kept only in his folder are copied to her store the first time 朋友圈 loads with him. |
| His prompt | reads nothing of her store. A thing of hers reaches him only by a knowledge path: the chat (told), `shareWith` (block `known`, §16 6d), or what they did together (his own records, the log). **The stated exceptions:** what she writes about herself, for him: her profile (`profile/me`: her name and pronoun, read by `userName()` and `herPronouns()`), and her persona note (`persona`, row above; read by the `user` block). Nothing else of her store. |
| `shareWith(e)` | `{ app, id, line, how?, title?, until?, item?, at? }` → `Promise<entry>`; needs a companion open (else it throws `还没有打开角色`). Kept in **his** folder as the record type `known` (`known/<app>-<id>.json`): `{ id, app, how, line, title?, until?, item?, at }`, as he was shown it; sharing the same app and id again replaces it. `how`: `'shared'` (default, an app's 告诉他 / 分享给他), `'told'`, `'together'`, `'snooped'`. `line` is for him, like the log's (§23). `until` (ms): after it, the thing leaves his prompt (a plan's day). Event `shared` with the entry. |
| 反向查手机 (not built) | the hook: a future app that lets him look at her phone reads it only through `myRecords` and writes what he saw through `shareWith({ how: 'snooped' })`; the `known` block already words it ("you saw it on her phone yourself, without her showing you"). No other change. |
| Together, each side | something done together is kept in each one's store from its own side: her post on her phone; his copy (same id) in his folder with his 赞, his replies and what `life.js` plans. A companion who was not open when she posted has no copy (he never saw it) until she comments on it with him there. |
| Backup | §13, backup 0.2: `my-phone/` beside his folder; restored without writing over what she has. |
| 钱包 | **her one wallet** is on her phone: `wallet` (her ledger), `wallet-plan` (收入), `wallet-card` (亲属卡), `wallet-play` (the 模拟炒股 toy, 游戏币 only). **His own wallet** stays in his folder: `wallet` entries with `side: 'him'` (his start, 工资, the 红包 he kept, his copy of what concerns him, same id as hers). **Moved once**: his folder's entries with no `side` are summed into one line of hers (`kind: 'moved'`, 从和<name>的钱包转入, an id made from his folder's own data) the first time the wallet is read with him open; his folder keeps every old entry plus the marker `wallet/moved.json`, so reading again, a reload or a restored backup never counts it twice. `app/apps/wallet/app.js`. |
| 一起读书 (reading 0.1, §11) | `book` (her books: the record only, `{ title, author, kind, place, pct, … }`, app `reading`); the book's text is never in her store, only on this phone (§11 "一起读书") |
| 称号 (honor 0.2, §40) | `honor` (her titles, `{ format, honor, series?, show, proof, got }`, file id = the title id with `.` as `_`) and `honor-shown/me` (`{ honor }`: the one beside her name). Written only by `ModuCore.honors`; his prompt reads neither. |
| Never | her store's records in his folder, his in hers; her settings or keys in either. |

Apps today: 日历 and 清单 (`myRecords`, 告诉他 on each plan or task: `app.calendar.tell` / `app.todo.tell`), 朋友圈 (her
posts), 钱包 (her wallet: the row above), 一起听's 听过的. 购物 and 外卖: her orders are `shop` / `food` on her phone; what
she gave him (once it arrived) and his 他可能喜欢 shelf are the same type in his folder (`kind: 'thing'` / `'likes'`); a
找他代付 is paid from his wallet (`pay({ who: 'him' })`).

**The shelf (provisional).** The `likes` record is `{ id: 'likes', kind: 'likes', items:
[{ id, name, line, price (fen), icon }], from: 'model' | 'words', why, made (ms), tried ('YYYY-MM-DD') }`; `tried` is the
day it was last asked for (a record without it reads `made`'s day).

- It is written from `app/prompts/shelf.txt` (vars `app`, `things`, `low`, `high`) with only his tastes
  (`param('tastes')`; with none, the card's `personality` cut to 160 characters), his day so far (`day.visible`), the last
  one or two memory items, the season and the date: never the chat or his whole persona.
- ONE `sideCall('shelf', …, { max: 500 })` (counted in 用量, refused while 暂停), at most once a day per app: on the first
  open of a later day, or 再看看 on a later day (the same day it says `app.<id>.likes.today`).
- The answer is `{"items":[{ name, why, price }]}` (a bare array and `line` still read). One the guard refuses, or a failed
  call, keeps the old shelf (stamped `tried`); a refused call (暂停) is no try; words.txt's list stands in only with no
  shelf at all.
- The app api has `likesDue(record)` and `shelfVars()` (the vars it sends).

Not in her store yet, hers by common sense: 相册.

## 25. The record header: version, writer, revision (records 0.2, provisional)

The record types state, job, day, the pronoun note and every later one carry a header, so another tool can tell who
wrote a record and two writers can never silently overwrite each other:

| Field | Meaning |
|---|---|
| `v` | the record's own format version (an integer, 1 to start); a reader that meets a higher `v` keeps the fields it does not know |
| `writer` | who wrote this revision: `'core'`, `'life'`, `'her'`, `'model'` (a reply tag), `'calibration'`, `'hand'`, or an app's id |
| `rev` | the revision, 1 for the first write, one more for each write after |
| `at` | the record's own time in ms (when it happened or is due, §12), not necessarily when it was written |

**First writer wins.** `ModuCore.records.commit(type, record, { writer, app? })` → `{ ok, record }` writes `record` as
the next revision: `rev` = the stored `rev` + 1 unless the record gives one. A record whose `rev` is not above the
stored one lost a race (two writers read the same revision): nothing is written and `{ ok: false, record: <what
is stored> }` comes back for the loser to read again. A commit with no `writer` throws. `myRecords.commit` is the same
on her store (§24). Older record types (§12) have no header; `records.put` writes without one.
`commit` reads then writes: it is safe inside one page (one writer at a time), not atomic across two processes. A
second writer outside the page needs a store that compares and swaps.

**A write goes to the companion it was made for.** While a companion's folder is opened, `currentId` is already his when
`loaded` is emitted (`loadFromDir` finds or makes his contact id first; `register` then takes it), so the id and the folder
never name two companions. A companion staged in memory (`loadStaged`, a demo) gets his id from `register`, after `loaded`;
nothing of his is on disk. Every call on `ModuCore.records` takes the folder of the companion open **when it is called**
(his folder, his in-memory records, his name for the manifest), and `commit` reads and writes that one folder, even if she
opens someone else before it lands. `records.bound()` → the same record API fixed to the companion open now, for a write
that is queued or made after an await (`logEvent` uses it). A write through it after she opened someone else still goes
into his own folder while he is in her contacts; once he has been removed it is not written, and the call throws an
`Error` with `code: 'moved'`. `myRecords` (her store, §24) has one folder. Modu's own memory engine (§31) does the same
for his `memory/` files: each of its loops (reinforce, the tidy, the reword and migrate on open, the age-out, the facts
pass, the meaning vectors) stops before a write once another companion's store has been loaded, and the memory jobs and
the age-out keep their records in his folder through `records.bound()`. An age-out cut short keeps its days in his queue
and is asked again on his next open or wake; an item whose date and words are already there is not written twice.

Every file format names its version and migrates when it is opened: a file without the header reads as `v: 1`, `rev: 0`.

## 26. Jobs and the bell: what should happen later, and how it reaches her (jobs 0.1, provisional)

Everything that should happen at a later time (a promise he made, an order arriving, his post at 14:20, a decider
run at a slot change) is **a job booked through the core**, never a timer of an app's own. One record type `job`
(§12) in his folder, `job/<id>.json`. Every `job` event names `companion`, the id whose folder holds the job; a
handler gets the round's companion as `ctx.companion` and is called only while he is still the one open (§5).

| Field | Meaning |
|---|---|
| `v`, `id`, `writer`, `rev` | the header (§25); `writer` defaults to the owner |
| `kind` | the owner's own name for it (`a-z`, digits, `-`, like a record type): `promise`, `deliver`, `post`, … |
| `at` | ms: when it is due |
| `expire` | optional ms: after it, it is never run late (the scheduler drops it) |
| `force` | optional `true`: due even in her quiet hours or over the day's cap (what that allows is the scheduler's and her settings' to decide; her settings still win, §28) |
| `owner` | an app's id, or `'core'` / `'life'` |
| `payload` | the owner's own JSON; the core never reads it |
| `state` | `'pending'` → `'done'` or `'dropped'`, once: the first writer wins |
| `made`, `ended` | ms, written by the core |

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `jobs.add(job)` | call (event `job` `{ op:'add', job }`) | `{ kind, at, owner, payload?, expire?, force?, id?, writer? }` → `Promise<job>` | books it; a bad kind, owner or time throws. **An id that is already booked is never booked again**: the stored job comes back unchanged, so a done or dropped job is never revived (a job runs once). Every write goes through `records.commit` (§25) |
| `jobs.get(id)` · `jobs.list({ owner?, kind?, state? })` | call | → job / `job[]` soonest first | |
| `jobs.due(t?)` | call | ms (default `now()`) → `Promise<job[]>` | the pending jobs whose time has come and that have not expired. A read: it changes nothing |
| `jobs.done(id, writer?)` · `jobs.drop(id, writer?)` · `jobs.cancel(id)` | call (event `job`) | → the job | ends it; a job that already ended is returned unchanged |

**Apps say the kinds they book** when they register: `jobs: { kinds: ['deliver', …] }` (§11; the registry keeps it as
given). The core checks only the shape, never the kind against an app (it knows no app).

**The bell** (a named seam): how a due job reaches her. `bell.ring({ title?, line, app?, job?, tag? })` emits
`bell` with it (plus `at`) and calls the host's ringer, set with `bell.set(fn)` (`bell.host` says whether one is set).
The page shows a ring as an in-page notice, and as a system notification only where she already allowed it (as `watch`'s
`notify`, §11). When a phone shell that has `notify` hosts the page, `app/shell.js` listens for the `bell` event and posts the ring as a local notification while the page is out of sight (§42); it does not replace the ringer. The bell
decides nothing: whether to ring is the scheduler's.

**Running them:** an owner says once how its jobs are done; the one clock (§37) runs the rounds.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `jobs.handle(owner, fn)` | local | `fn(job, { t, late, batch })` returns `'drop'`, `{ drop: why }`, `{ at }` (not yet), `'wait'`, or anything else (done) → the owners | `fn = null` removes it. A job whose owner has not said yet waits |
| `jobs.run(t?, { cap? })` | call (events `job`) | → `Promise<{ ran, dropped: [{ job, why }], waiting }>` | one round: pending jobs past `expire` dropped (`why: 'expired'`); then at most `cap` (20) due jobs, soonest first, each run once (one round at a time; a job ended meanwhile is skipped). Before its handler runs a job is **claimed** (`claimed: { by, at, wall }`, a rev-checked write, read back): a page that loses the write or sees another page's claim younger than 2 minutes skips it. A handler that throws is tried again 1, 5, 15, 60 minutes later, then dropped as `'failed'` |
| `jobs.move(id, at, writer?)` | call (event `job` `{ op:'move' }`) | → the job | a pending job to a later time (`at` only grows) |
| `jobs.next()` · `jobs.prune(days = 14)` · `jobs.owners` | call / state | | the soonest `at` or `expire` pending; ended jobs older than `days` removed; who has a handler |

An ended job carries `why` when dropped (`'expired'`, `'flood'`, `'failed'`, or its owner's reason); a retried one, `tries`.
Owners in Modu: `'core'` (§37: `promise`, `next`, `reply-later`, `reach`, `invite-end`, `door-later`, `state-tag`), `'life'`
(§27), `'memory'` (`memory-tidy`, §31), 信箱 (`letter`, `retry`), 购物 and 外卖 (`deliver`).

Every app's own time is `ModuCore.now()` too (购物 and 外卖: placing, the delivery job, the 签收 check and the 代付 window;
钱包, 一起听, 清单, 日历, 小游戏, 五子棋), so `?at=` moves them with the jobs. 信箱's `retry` job: a reply that fails is tried
again by itself at most 3 times (4 tries in all); then the letter record is `stopped: true` with no `retryAt` and no job,
and 信箱 says so (`app.mail.held.stopped`) until she taps 再试一次.

## 27. His day: the day record, his status, and what apps offer his life (day 0.2, provisional)

**Who leads.** `settings.lead.day` is `'modu'` (default), `'theirs'` or `'off'`, read with `lead('day')` (an unknown value
reads as `'modu'`). A day another writer planned stays theirs under every value: `heard` and a `[promise: …]` keep his line
in `life/said-<day>.json`, `{ lines: [{ at, line, said_at }] }`, and leave the day record alone. ADOPTION case 6 has the table.
**Who leads, per companion (door 0.1, §38).** `lead(part)` reads his record `mind/config.json` first (`lead: { <part>: 'modu' |
'theirs' | 'off' }`, written by `minds.bind`, developer-level, no switch in 设置), then `settings.lead`, then `'modu'`. For an
outside mind every part reads `'theirs'` unless his record says `'off'`, never `'modu'`: his life sketches nothing, and asks him
instead (`ask day`, `post`, `diary`, `comment`), writing what he gives with `writer: 'door'`. A refused day stays empty: no
slot is made up.

**The day record**, written ahead (one sketch a day) and shown only as its time comes. Record type `day` in his folder,
`day/<YYYY-MM-DD>.json`:

| Field | Meaning |
|---|---|
| `v`, `writer`, `rev`, `at` | the header (§25); `at` = the day's midnight |
| `day` (= `id`) | `'YYYY-MM-DD'` |
| `slots` | `[{ at, until, where, doing, why, busy, kind, said?, said_at?, said_id? }]` by time: `where` (画室), `doing` (改稿), `why` (a reason he would give), `busy` (true while he cannot really talk), `kind` an offered doing (below) or `''`, `said` his own words in chat that set the slot, `said_at` (ms; may be missing) when he said them, so his prompt can point at the message while it is in the chat window (`settings.window`) instead of quoting it; `said_id` (消息操作) the pointer (`extra.modu_id`, §5) of his message that set it: when she deletes that message or it is written again, the slot loses `said`, `said_at`, `doing` and `why`, and a reader skips a slot with nothing in it. A `life/said-<day>.json` line carries `id`, the same pointer, and goes the same way |
| `her` | `[{ at, app, line }]`: her part of the day, from each app's `today(day)` hook (§21), never from a model call |
| `entry` | his evening line about the day; `''` until written |
| `hints` | optional `[{ key, line }]`: next-layer hints for that day (§29), "known, never said" |

**Hidden until their time:** a slot that has not begun is never drawn and never reaches his prompt. Every read for
her or for his words goes through `day.visible(record, t)`, which keeps only the slots with `at ≤ t`.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `day.get(d?)` | call | `'YYYY-MM-DD'` (default today) → `Promise<record \| null>` | the whole record, slots ahead included (for the scheduler; draw only `visible`) |
| `day.put(record, { writer? })` | call | → `Promise<{ ok, record }>` | writes it with `records.commit` (§25), writer default `'life'` |
| `day.visible(record, t)` · `day.slotAt(record, t)` · `day.shape(record)` | pure | | the record as seen at `t`; the slot he is in at `t` (or `null`); the record with every field filled |

**His status is the one status object, `personaState()`** (seam 0.4, §8; no second object). `setDayPlan(fn)` may
return a status object instead of a word: `{ presence ('here' \| 'asleep' \| 'busy' \| null), where, busy, what, since,
mood }`, and `personaState()` carries `where`, `busy`, `what` (what he is doing, in words), `since` (ms) and `moodWord`
(a mood from his params' moods, or an away mood, §29). `doing` is one of `free` \| `replying` \| `busy` \| `asleep`, and
`mood` stays one of `EMOTIONS` (the face's). A plain word from `fn` also works. The words for his prompt carry one sentence
("Right now: 改稿, at 画室, feeling tired.") when the day says so.
The status object from `fn` may also carry `inChat: true`: `what` is his own line, still in the chat his prompt reads.
Then the prompt's sentence and 主动's status leave `what` out, so he does not hear it twice. `personaState().what`, the body
seam's `persona.what` and 查手机 still read it whole: `inChat` changes the prompt, not what `what` means.
**Presence is the skeleton's alone** (`ModuLife.doing(t)`, from his params: the same at a moment whether the day record
is there yet or not); the slot he is in gives `where` / `what` / `since` / `mood` only, and only one that agrees with it
(asleep: a sleep slot; awake: never a sleep slot; free: never a busy one; busy: any awake slot, seen in a spare moment), so
the prompt's "Right now" never contradicts the labels. A sketch's slot in the hour before his wake begins at his wake
(`readSlots`). The lock screen, the home and chat labels are drawn together on every clock beat (on every screen), and they,
`wakeAt` and his reply pace (`reach.sendOptions()`: `later` while asleep, `noReply` only while busy) read this one status at
`ModuCore.now()`.

**Apps declare what his life may hold** (§21): the `life` part of `register` takes `offers: [{ kind, words }]`
(`{ kind: 'visit', words: '去书店' }`), the doings an app offers him, which the day sketch may then give a slot of that kind;
`takes` says which doings the app keeps. `life.js` has no closed list: `ModuLife.offers()` → `[{ kind, words, app }]` (his own
two, `post` 发一条动态 and `journal` 写日记, then each app's in `index.json` order, one per kind) and `ModuLife.kinds()` (those
plus any kind an app takes without offering). `ModuLife.KINDS` reads `kinds()`. An app's `today(day, upTo)` hook gives her
part of the day, `{ where, lines }`, where a line may also be `{ at, line }`.

### His day, written (life 0.4)

`app/life.js` fills the record; it reads and writes it only through `ModuCore.day` (no app's records, §21). Further fields:
a slot's `mood` (a mood word), a line of hers' `what` (an app's own kind), and on the record `from` (`'sketch'` \|
`'skeleton'`), `line` (a skeleton day's one-liner: `wake 07:40, busy 13:00–14:30, sleep 23:50`), `caught` (a past day whose
missed evening was asked once), `aged` (ms: told to the memory source). A slot may carry `said` (his own words in chat that
set it: a plan he stated for that time), only when there are some.

**The skeleton** (`plan()`) comes from his params (§28: the calibration writes them from his card, or a house character's
by hand): `clock.weekday` / `clock.weekend` `{ wake, sleep }` (a sleep at or before the wake is the next day, so a night
worker sleeps by day), `clock.jitter_min`, `work.blocks` `[{ from, to, place, label, busy }]` on work days (`busy`: the share
of the block he cannot really talk, in half hours; a block that starts before he wakes, for one who sleeps past midnight, is
that night's), `work.days_off_per_week` (the last days of the week). `ModuLife.plan(day)` →
`{ day, wake, sleep, busy, work: [{ from, to, place, label, share }], off, posts, diary }`.

**A day another writer planned** (ADOPTION case 6): a day record put by any writer other than `life`, with slots (their
agent, a planner of hers: by `day.put(record, { writer })` or as a plain `day/<date>.json` with the header), counts as
planned. Life never sketches over it and keeps its slots; it still writes her part, the evening, the window and the
age-out around it. The first time life writes to such a record it sets `from` to that writer's name (so `from` is
`'sketch'`, `'skeleton'` or another planner's name).

| Piece | How | Calls |
|---|---|---|
| Day sketch | `app/prompts/sketch.txt` on the skeleton (`plan()`, from his params), with his places (`param('places')`) and the apps' offers, `setting` (where he lives and his work from his params, the card's fixed facts and `currentState()`, where a fact he has said wins, and his diary entries of the 3 days before), `said` (the chat since the evening before: his day agrees with what he said), an avoid list of the 3 days before, the day's next-layer hints (§29 `undertow`, kept in `hints`) and her part; slots parsed, sorted, filled (`until`), at most 12, at least 3, else it failed; a slot while his skeleton has him asleep (an hour's leeway) is left out. Uses the side model (`settings.side`) when one is set | 1 a day |
| Catch-up | on the first wake after a gap: **one** call, the sketch call, covering the window days (≤ 3) without a sketch, with every evening entry and 朋友圈 post of the window that passed while she was away folded into it (`entry`, `posts`). A day before today is never asked again; a post it did not bring is let go. Days older than the window: a skeleton record with its `line`, no call; their evening entries (back to `param('day.catchup_entry_days', 7)` days) are asked in the same one call from that line, no slots. Each entry asked is told when she did not write that day, or came back that day. The days to plan come first in the ask and the answer's room (`max`) grows with what is asked (900 a day to plan, 450 a window entry, 200 an older day's entry, 90 a post; at most 8000), so the answer is not cut off. A failed call, or a partial answer (a day left out, fewer than 3 usable slots), backs off 10 min, 30 min, 90 min, then not again that day; an answer cut off anyway (its JSON begun and never closed) is not asked again that day, so a return stays within ≤ 4 calls; the skeleton and yesterday's record are kept. Only the clock's leader tab writes (a job or a forced wake counts as leading) | ≤ 1 |
| Her part | `her`, on each wake, from the chat (how much, when, her first words), each app's `today(day, upTo)` (§21) and the event log (§23, quiet entries left out) | 0 |
| Status | `setDayPlan` gets `{ presence, where, busy, what, since, mood }`: presence by his skeleton (a slot marked busy makes it busy), the rest from the slot he is in (`day.slotAt` of `day.visible`); `mood` = an away mood while it is strong (§29), else the slot's, lifted by a long chat today (knob `day.long_chat`, 20 messages → `mood.lift_word`, default `content`), dimmed by an invite she let go (`mood.dim_word`, default `tired`: the reach event `{ op: 'invite', state: 'ignored' }` is noted in life's own state and becomes a line of her part, `what: 'invite-ignored'`). One label: while his day has him asleep or busy, her message alone does not make him `here` (the core's 30-minute rule counts his own last message then, not hers), and `personaState().busy` follows that label. Readers: the `now` block (`personaState().words`), 查手机's lock and home screens, the decider and the memory source (both get `personaState()`) | 0 |
| A promise | his reply's first `[promise: …]` (§7) rewrites the slot at the time of day it names, else his next slot that has not begun | 0 |
| A plan said in chat | a line of his reply that names a time later today (中午, 下午三点, 19:30, tonight, 9pm; never 明天 / tomorrow, never a time past) rewrites the slot at that time (split off a longer slot, or a new one), with `said`; his day record, the window and the evening keep to it. Only his ordinary reply, dated within 10 minutes of now and today (never a message of his from the scheduler, `extra.modu_reach`: 主动, a catch-up dated inside a time away, a kept promise), and only a plan (`ModuLife.isPlan(line)`: never a greeting like 下午好 / 晚上好, never the past like 中午吃了面 unless a plan word says it is ahead, 要 / 会 / 打算 / 待会 / I'll, never a bare time like 两点) | 0 |
| Evening | today's: `app/prompts/evening.txt` with the passed slots, her part (on the day she came back after days away: a line saying so, which the entry notices), the day's chat, his posts, `param('diary.voice')` and the hints (veiled); kept by the apps that take `journal` (日记) and as `entry` | 1 a day |
| His day today | context block `today` (after `now`, priority 71, budget 1,500): the slots that have begun since he got up (today's record and last night's), her part today, tonight's entry once written, what is still ahead by his skeleton only (work, bed: his plans, never a sketched slot ahead), today's hints as "known, never said". The window copy is read again when the date turns (the clock's beat, her message) | 0 |
| His last days | context block `days` (after `memory`, priority 46, budget 1,800): the two days before today, as seen when the prompt is built, her part, his entries | 0 |
| Age-out | the days that left the window go to the memory source as **one batch** per wake: `tell({ kind: 'day', day, record, days: [{ day, record }] })` (§31); the record stays (日记, export) and is marked `aged` only once `tell` accepted it (life asks `memorySource.accepts(kind)` when the memory source object has one; Modu's own `memorySource` has none, so every kind is told); else it stays queued for the next wake | 0 here (Modu's memory engine: ≤ 1) |
| Absence | a gap of `param('away.after_days', 3)`+ days between her messages, told once when she is back: `tell({ kind: 'absence', from, to, days })` | 0 |
| An offered doing | a passed slot whose `kind` an app takes (not `post` / `journal`) goes to that app's `did` once (id `s<YYYYMMDD><i>`) | 0 |
| 暂停 and the one door | `ModuCore.paused()` (the pause switch; a core without it: `settings.pause`, `settings.reach.pause` or the knob `reach.pause`): no side call at all while on; switched off, the next wake is the capped catch-up. Every call of his life goes through `ModuCore.sideCall(name, …)` (names `sketch`, `evening`, `post`, `reaction`; 查手机 `contacts`): the sketch on the side model, words in his own voice on the chat model | 0 |
| Jobs (§26) | his next wake, today's posts and evening, and each planned answer (`react`) are booked with `jobs.add` (owner `life`, ids `life-<kind>-<key>`, never twice); a wake marks life's due jobs done. The one clock runs them: life says `jobs.handle('life', ModuLife.run)` and keeps no timer ("again in a moment", after a load or a spent budget, is a job of kind `more`); a core without `jobs.handle` (ADOPTION case 2) keeps a 30 s tick | |

`window.ModuLife` (life 0.4) has `status(t?)` (the status object), `days(t?)` (the `today` block's text, then the `days`
block's), `run(job)`, `herPart(day, upTo)`, `paused()`, `readSketch(raw, days)`, `timeIn(words, day)` (the time of day a plan
names → ms, or `NaN`) and `ahead(t?)` (what is still ahead today by his skeleton, in words).

查手机 (peek 0.4) shows the status on his lock and home screens, and today's begun slots in his 备忘录 (a day kept only in
outline gives its one line, and with no day yet his 今天 says what he is doing now; a note of his he has since said he did, a
line of his after the notes were made naming it with a done word and no 还没 / 待会, is crossed out for two days, then gone).
His 联系人: none until she says yes (`peek.contacts.*` words, with the token cost); one call (`app/prompts/contacts.txt`), she
ticks who stays, may ask for another. A card folder's own (`ModuCore.folderData.contacts`, the parsed contacts.json:
`{ contacts }`, `{ people }` or a list) is used as it is, every field kept (`recent_calls_seeds` …), gender read as m / f / x.
Kept as `phonebook/list.json` = `{ v, id: 'list', people: [{ name, gender: 'm' | 'f' | 'x', relation, line }], from, writer:
'peek', rev, at }` in his folder.

## 28. Per-character parameters: params.json and param() (params 0.1, provisional)

**The file:** `params.json` in his folder, the format `modu-character-params/0.1`: `{ format, v, writer: 'calibration' |
'hand' | 'default', rev, character: { name, card_file, card_hash, pronouns? }, calibration: { model, at, prompt_version,
card_hash } | null, overrides, clock, work, replies, initiative, mood, … }`. The shape `{ v, writer, made_at, card_hash,
knobs: { … } }` is read too (a `knobs` object is looked in first). Card authors find the file's fields in
docs/cards-for-creators.md. Written by one calibration call per `card_hash` at import, or by hand for a house character
(no call). Readers keep keys they do not know.

**Calibration:** `calibrate(settings?, { force? })` → `{ ran, ok, why, params? }` sends `app/prompts/calibration.txt` (vars
`card_digest`, `pronoun`, `pronoun_en`, `char`) once per `card_hash` (`'sha256:…'`, of the card as stored), and writes the
reply as `params.json` (`writer: 'calibration'`, `character.card_hash`, `calibration: { model, at, prompt_version,
card_hash }`). No call when the file is `writer: 'hand'` (`why: 'hand'`), when it already has this card's hash
(`'same-card'`, also after a reload), or with no model set (`'no-model'`); a reply that is not an object holding one of the
knob groups writes nothing (`'unusable'`). It goes through `sideCall('calibrate', …, { chat: true, max: 6000 })`: while 暂停 it
is refused (`'paused'`, counted as refused, nothing sent, not marked as tried) and it runs once 暂停 is lifted (the `reach`
event's `resume`). **Only the knob groups are kept** (the keys of `DEFAULT_PARAMS`, and `character.pronouns` when it is
he/him, she/her or they/them): a reply's `bond`, `state`, `facts`, `voice`, `away`, `overrides` or header of its own is
dropped. One attempt per card and model is kept as the record `calibration/last.json` (`{ hash, model, why }`): a model that
fails or refuses is not asked again on the next open (`'tried'`); a new model or `{ force: true }` asks again. A card
folder's own `params.json` is used as it came and never written over (`'card-folder'`; `card_folder.params` in the
manifest). The page asks for it once after an import is saved.

A calibration belongs to the companion open when it is asked for: it first waits for his `paramsRead` and `cardsRead` (so
the `'hand'` and `'card-folder'` rules see his own files), then reads and writes only his folder. If she has opened someone
else before the model answers, the answer still goes into his folder's `params.json` and `calibration/last.json` (one call,
never asked again; nothing written if his folder is gone) but is not put in force, and `why` is `'switched'` (also when she
left before anything was asked). Asked for another companion while one runs, it waits its turn; asked again for the same
one, it is the same call (a `{ force: true }` call waits behind an unforced one and then asks again). Right before anything
is written his folder is read again: if the card in `card.json` is no longer the one it read (a different `card_hash`: the
folder was deleted and made again under his name) nothing is written (`'switched'`); if a params file came in meanwhile
(`card_folder.params`, or a `params.json` / `params.her.json` not written by calibration, e.g. one she added beside the
card) the answer is let go (`'card-folder'` / `'hand'`) and hers stays as it is.

**One call reads it:** `ModuCore.param(name, fallback)`, a knob being a dotted path into the file
(`'initiative.default_cap'`, `'clock.weekday.wake'`). No rule opens the file itself. First found wins:

| Layer | Where | Rule |
|---|---|---|
| 1. her settings | `params.setHer({ '<knob>': value })`, from her 设置 | always win; for a knob in `params.CAPS` (`initiative.default_cap`, `initiative.per_day`) hers is a **ceiling**: a knob can never raise her cap (a lower knob stays lower) |
| 2. his params | `params.json` | the file's own value |
| 3. Modu's defaults | `DEFAULT_PARAMS` in `app/core/params.js`, **the one place they live in code** | |
| 4. the caller's | `fallback` | a knob no layer has |

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `param(name, fallback)` | state (event `params`) | → a copy of the value | the above |
| `params.source(name)` | state | → `'her'` \| `'params'` \| `'default'` \| `'fallback'` | which layer answered |
| `params.info()` | state | → `{ loaded, format, writer, made_at, card_hash, rev, her }` | the header, in both shapes |
| `params.get()` | state | → the file as read, or `null` | for the card-state engine (§29) and his pronoun (§35) |
| `params.use(o)` | local (event `params`) | a parsed file or `null` | what a host, a test or the calibration step puts in force without a folder |
| `params.setHer(map)` | local (event `params`) | knob → value | her settings |
| `params.read()` | call | → `Promise` | reads his folder's `params.json` again (done by itself on `loaded`; a staged import may carry `store.params`); her own `params.her.json`, kept beside a card that brought its own (§32), is read first |
| `params.CAPS`, `params.DEFAULTS`, `params.FORMAT` | pure | | |

A missing or broken file falls back to the defaults with no error shown to her.

## 29. Card state: a card's own hidden state and its unlock rules (state 0.1, provisional)

Modu adds **no score of its own**. A card that wants one (a card's own hidden state, under any name) declares it; a card that
declares none behaves as if this section did not exist. **No form in Modu sets it**: it is changed only by `state.nudge`.

**Declared** in `card.extensions.modu.state.<key>` (SillyTavern ignores the field, so the card loads there unchanged), or in
his params as `params.state.<key>`, or `params.bond` (the key is `bond.key`, else `bond.name` when it is a plain key, else
`'bond'`; `bond.range` is read, default [0, 100]; its `unlocks` `[{ entry, min, min_days?, asks? }]` are the gates; a gate
names a 世界书 entry by the entry's `extensions.modu.id` when it has one, else its `id` / `uid`; an entry the next gate opens
is that gate's next-layer hint pool even without a `when` rule). The card's own declaration wins for a key. Every rule is
optional, and the same names serve `extensions.modu.state.<key>`, `params.state.<key>` and `params.bond`:

| Rule | Meaning |
|---|---|
| `range: [lo, hi]` · `start` · `step` | default `[0, 100]`, `lo`, `1`; every change is rounded to `step` |
| `turn_max` | the largest change one turn may make; and **one change per turn** (`nudge(…, { turn })`) |
| `caps: { day_up, day_down, week_up, week_down }` | how far it may move in a day and in a week (Monday to Sunday); `day` / `week` set both ways |
| `slow: { above, factor }` | at or above `above`, every change **and every cap** is multiplied by `factor` |
| `decay: { per_day, toward }` | drifts toward `toward` each day, **only upward**: time away never lowers it. Off when absent |
| `gates: [{ at, min_days?, unlock: [ids] }]` | at the value `at`, and `min_days` days after the state began, the ids open. **An open id never re-locks**, whatever the value does later |
| `drip: { ids, min_gap_days }` | of the ids a gate opens, these come out one at a time, `min_gap_days` apart |
| `hidden` | default `true`: hidden in play (no number on screen, he never names it); readable in his files, as every record |
| `pace` | multiplies every change before the per-turn max and the caps (default 1) |
| `tiers: [{ id, name, min }]` | named levels; `state.get` gives the `tier` reached (for her files and hints, never shown in play) |
| `unlocks_stay` | default `true` (never re-lock); `false`: a gate closes again below its value |
| `away`, `echo` | kept as given (the away effect reads params `away`, below) |
| `undertow: { chance }` | next-layer hints, below |

Also read as the same rules: `max_per_turn` (= `turn_max`), `max_per_day` / `max_per_week` (= `caps`, both ways),
`slow_above: { at, scale }` (= `slow`), `decay: false` (off), a gate's `unlock` as one id, `drip: { min_days_apart }` with no
`ids` (every id a gate opens drips).

**Keys:** a key is any text the author writes (信任, `trust level`, `xinren`): 1–64 characters, no line break or square
bracket; a declaration whose rules are not an object, or whose key is empty or too long, is left out and counted
(`state.engine.problems(card, params)`, shown on 搬家's receipt as a count, never a name). A tag or a 世界书 `when.key` names
a key exactly or in the same text under NFKC, any case; `send` reads his tag against the declared keys first, longest first
(`state.fromTag(raw)`), so a key holding a sign or digit (`stage-2`) is never cut short, then falls back to the plain parse.
A `params.bond.key` may be any key text too (亲近); only the fallback from `bond.name` must be a plain id, else `'bond'`; a
moving fact's `owner: 'state.<key>'` takes any key text the same way. `gates` and `unlocks` are both read in every
declaration (`params.bond`, `params.state.<key>`, `extensions.modu.state.<key>`). **The tag is taught:** for a companion
whose card declares any key, the closing block carries `state.rule()`: each key's name and how far one reply may move it
(never its value), the tag `[state: key±n why]`, at most one, most replies none, never a number in his words; a `hidden` key
(the default) is never to be named or hinted at, a key with `hidden: false` he may speak of in his own words. No number is
ever shown on screen.

**Kept** as one record per key, `state/<id>.json` (`<id>` = `state.id(key)`: the key when it is a plain id
`[A-Za-z0-9_-]`, else `s-` and the key's UTF-8 bytes in hex, or `s-h` and a hash when that is too long; the record keeps the
key itself as `key`) = `{ v, key?, value, unlocked: [ids], queued?, since, carry?, moved: { day, up,
down, week, wup, wdown }, writer, rev, at, log?: [{ at, delta, why, writer }] }` (the last 20 changes), written with
`records.commit` (§25). **`since`** = the first time Modu saw the key declared for this companion (his first load with
the card); the start record (`rev` 1, writer `core`) is written then, and `min_days` counts calendar days from it (days
of a chat imported from elsewhere do not count). Days are calendar days in her local time (a DST day is still one).

**How a change is made:** the per-turn max, then the slow factor, then the room left under the day and week caps
(scaled too): the change is clamped to that room first and only then applied in **whole steps toward zero**, so a cap
is never overshot and +0.5 / −0.5 at step 1 round the same way. What is left of a step is kept in `carry` and joins
the next change in the same direction (so slow 0.4 at step 1 moves two steps in five, never freezes, never runs at full
speed); a change the cap cut carries nothing.

**Settling:** decay, gates that `min_days` now lets open and the next drip happen at every read and are written back,
so they advance on a quiet card too. `state.settle(t?)` settles every declared key at `t` (default now) and writes it:
the scheduler runs it once a day.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `state.declared()` | state | → `{ key: rules }` | the open companion's declarations, filled in; `{}` for a card with none |
| `state.get(key)` | call | → `Promise<{ value, unlocked, hidden, rev } \| null>` | `null` for an undeclared key |
| `state.nudge(key, delta, why, { writer?, turn? })` | call (event `state` `{ key, value, applied }`) | → `Promise<{ ok, value, applied, reason }>` | **the only way a value moves**, keeping every rule above; `reason` when nothing moved: `'undeclared'` (refused, nothing written), `'nothing'`, `'turn'`, `'cap'`, `'small'`, `'range'`, `'clash'`. The model proposes with the reply tag `[state: key±n reason]` (§7): `send` passes his first one with `writer: 'model'`; apps may nudge a declared key the same way |
| `state.settle(t?)` | call | → `Promise<{ key: { value, unlocked, hidden } }>` | settles and writes every declared key (above); once a day from the scheduler |
| `state.when(entry)` · `state.view()` | state | | the 世界书 rule below, from a copy refreshed on load and after each change |
| `state.undertow(day?)` | state | → `[{ key, at, line, entry }]` | the day's next-layer hints from his card's 世界书 |
| `state.away(away, herDays, today)` | pure | | the away effect, below |
| `state.engine` | pure | `{ decl, decls, start, settle, apply, when, undertow, away }` | the same rules as pure functions of their arguments (a host, a test) |

**世界书 unlock rule:** an entry may carry `extensions.modu.when = { key, at }` (on once the key reaches `at`; `min` is
read as `at`, `state` as `key`) and/or `{ key, id }` (on once that id is unlocked). An entry whose own `id` is unlocked stays
on below its value (never re-locks). An entry with no rule is always on; a rule on an undeclared key keeps it off (off at
69, on at 70 for a gate at 70). **Time gates** in the same `when` (Modu's default 世界书): `hours: 'HH:MM-HH:MM'` (may wrap
past midnight), `weekdays: [0-6]` (0 = Sunday), `date: 'MM-DD' | 'her_birthday' | 'met'`, `lunar: 'MM-DD' | 'eve'`,
`solar_term: '<name>'`; everything given must hold. `state.when(entry, { t?, dates: { her_birthday, met }, lunar(t) →
{ md, eve }, term(t) → name })`: a gate whose answer is not given (no lunar calendar, say) keeps the entry off.
Wired into the `lore` and `near` blocks (§16), with `calendar.lunar` (the browser's own Chinese calendar,
`Intl` 'zh-u-ca-chinese'; none → the lunar gates stay off) and `calendar.term` (the 24 solar terms, pinyin names such as
`qingming`, by the usual formula, good to a day). `date: 'met_anniversary'` (used in Modu's default 世界书) is the day they met
in a later year.

**Next-layer hints ("undertow"):** on each day, with the key's `undertow.chance`, one line is drawn from the **next gate
above the value**: a 世界书 entry whose `when.key` is the key and whose `when.at` is that gate, with its line in
`extensions.modu.undertow`; entries flagged `extensions.modu.st_only` (or `~undertow` in their comment) are skipped.
The draw is the same all day. The line goes into the day record's `hints` (§27) and that day's context as **"known,
never said"**: it may steer his mood, his choices, his diary and his day, and may show veiled in 日记 or 查手机, but is
never in his words.

**The away effect** (mood only, never the value): params `away = { after_days, mood, recover_days }`. After a gap of at
least `after_days`, his mood on return is `mood` at full strength, fading over `recover_days` consecutive days with her
(`{ mood, strength 1 → 0, since }`); while she is still away it waits at full strength; **leaving again mid-recovery (any
gap of a day or more) keeps the mood and restarts the recovery from the new return**. Where `away` is read: params `away`,
else params `bond.away`; the status step passes it to `state.away`. **An `away` block that names no `mood` means
`'low'`.** Absence also goes to memory as a `tell` event (§31). It reaches the status as `moodWord` (§27).
`state.awayNow(t?)` → `{ mood, strength, since, gap, day, how, never } | null` for the open companion (params `away`, else
`bond.away`, else a declared key's `away`; her days from the chat): `day` = which day of her return, 1 = the day she came
back; `how` = the card's own words for that day, `away.on_return.day1`, `day2` …, then `on_return.after` once they run out,
`''` when it has none; `never` = its `never` list (`away.never` or `on_return.never`) as one line. The `now` block, on a turn
that answers her, says in words how long she was gone, that his card leaves him `mood` for a while, how strongly (clearly ≥
0.67, a little ≥ 0.34, faintly), never as a reproach; life's status reads the same call. `awayNow` is `awayEffect` (the one
engine) given the companion's `away` and her days, so a caller of `awayEffect` (reach) and of `awayNow` get the same shape.

A card may point a general rule at one of its keys through a param (e.g. invites reading a key as closeness); without
that, nothing in Modu gates on state (§36).

## 30. Facts: what moves, and what he has said (facts 0.1, provisional)

**Rule: the card is the starting state; memory wins for anything that moves.** A card written at its chapter 11
and a chat at chapter 15: the chat's facts win where they differ.

| Part | Shape |
|---|---|
| Facts on the card | **one vocabulary**: `card.extensions.modu.facts` or `params.facts` = `{ fixed: [text], moving: [{ id, card_says, owner?, note? }] }`: `fixed` never change (the card wins); a moving fact starts as `card_says`; `owner` is who moves it: `'memory'` (the default: what he says later wins), `'state.<key>'` (a §29 key owns it) or `'counters.<key>'` (a counter in his params owns it). The context never writes a hidden state's number into the prompt |
| Facts he has said | a per-user record in his folder, `facts/<key>.json` with the header (§25): `{ v, id = key, value, said_at, from: 'chat' \| 'app' \| 'memory', source?, writer, rev, at }`, one per moving fact (or a new key he brought up); checked against the card's `fixed` |
| Consistency pass | at summary time (tidy / day age-out, Modu's own memory engine behind §31): a fact he said that disagrees with a fixed card fact is flagged; a moving fact's newest value wins; the context places the memory's "current state" after the card, winning on conflict |

**A moment is not a fact.** A said fact that reads as a passing moment (今晚, 刚, 正在, right now: `MOMENT` in
`app/core/memory.js`) is not kept by Modu's memory job. One kept already ends with its day: it stays on disk and leaves
`currentState().now` once its `said_at` is before today.

An outside memory source gets these as `tell` events and answers through `recall` (§31).

**In Modu's own engine:** `facts/<id>.json` = `{ v, id, key, value, said_at, from, source?, slip?: { breaks, keep },
overtaken?, writer: 'core', rev, at }`; `id` is the key when it is a plain id (`[A-Za-z0-9_-]`), else `k` and a short hash of
it (a key in Chinese); `key` stays as said. The card's moving facts are read in the names `{ id, card_says, owner?, note? }`
(`key` / `start` too); `owner` is `memory`, `state.<k>` (a §29 key) or `counters.<k>` (the params' own lore counters), kept
apart. What he said is picked up by 整理 (the memory job's `"kind":"said"` lines, which use the card's moving keys when they
fit) and by the consistency pass (`app/prompts/consistency.txt`: `current` → the newest value, `slips` → `slip`,
`drop_said` → `overtaken`), which runs after 整理 and after an age-out, and only when something was said since the last pass
(`checked_at`, kept in `memory-queue/pass.json`, across opens). **The owner is honoured:** a fact owned by `counters.<k>` or
`state.<k>` moves only by what its owner gives (`noteSaid(key, words, 'app')`); chat, 整理 and the pass never move it (整理 is
offered only the memory-owned keys); a `counter: x` field reads as `counters.x`. **The current state**,
`memorySource.own.current()`: each moving fact whose value moved, in words (his newest said or remembered value; **never a
state's value**, which is hidden; a lore counter (`counters.<k>`) only as words the cards step gives with
`noteSaid(key, words, 'app')`) and up to three "keep to" lines from slips, under "Where things stand now … (newer than the
card above: where the card says otherwise, this wins)", then the card's fixed facts ("These stay true whatever was said
later"): the same words as the context's own `current` block, which renders it. The context places it after the card as a
block with id `current`; until a block with that id exists, it leads the memory block.

## 31. The memory source: where his memory block comes from (memory-source 0.1, provisional)

Modu's memory is a **replaceable default**: her own agent or another tool may supply the memory block instead. The seam is
**text out, events in**, and assumes nothing about files, YAML, scores or fading.

| Part | Shape |
|---|---|
| A source | `{ id, recall({ recent, status, budget }) → text \| Promise<text>, tell?(event) }` |
| `recall` | `recent`: her and his last messages `[{ who: 'her' \| 'him', text, at }]`; `status`: `personaState()`; `budget`: characters; `companion`: `{ id, name }` (whose memory: one outside memory may serve several companions). The text is placed **where the memory block goes** (§16 row 6), as it came; `''` = nothing this turn. A recall that throws or does not answer within the knob `memory.recall_timeout_ms` (§28, default 4000) counts as none: **Modu's own block is used that turn**, and it is logged. It is asked again only when the companion or the chat moved |
| `tell(event)` | `{ kind, at, companion: { id, name }, … }`: `chat` `{ msgs: [{ who, text, at, where, id }] }` after each turn (`where` on each message, §5, `'chat'` for texting, whatever her table says; `id`, the message's own pointer `extra.modu_id`, so an event still waiting for an outside source loses `text` when she takes that message back, 消息操作); `day` `{ day, record }` when a day ages out (one event per wake for every day that left the window, `days: [{ day, record }]`, the newest as `day` / `record`; each record carries `turns`, her turns of that day by `where`, e.g. `{ chat: 12, scene: 3 }`); `app` `{ app, line }` for an app moment worth keeping (apps do not use it: apps write logs, and memory is made at consolidation; no file under `app/apps/` calls a memory write); `absence` `{ from, to, days }` |
| Modu's own | the default source (`id: 'modu'`): the memory block is built by Modu's own engine (§6, §16; below) |

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `memorySource.use(source)` | local | a source, or `null` for Modu's own → its id | a source without `recall` throws |
| `memorySource.id`, `memorySource.outside` | state | | |
| `memorySource.recall(o)` · `memorySource.tell(e)` | call | | `tell` refuses an event with no `kind` (`false`) and never throws. For an outside source `true` means it took the event **or the event now waits for it** on the phone (below); `false` means not taken (a bad event, or a `day` while he cannot be reached). Delivery to an outside source is **at least once**: an event may reach him twice (a reload between his answer and the write that takes it off the queue, or an answer that comes after its time limit), so a source should treat an event it has seen (same `kind`, `at`, `companion`) as seen |
| `memorySource.waiting(kind?)` | call | `kind` optional (`'chat'`: her turns only) → `Promise<number>` | how many events wait for the outside source in use; `0` whenever Modu's own is in use (it is never away), even if events still wait for an outside source chosen before |
| `memorySource.flush()` | call | → `Promise<number>` | hands the waiting events to the outside source now, oldest first → how many it took |

Before each turn (`refreshLife`, which `send` waits for) an outside source is asked once, so the block is built
synchronously. `send` tells every turn.

**While he is away.** The queue is the core's business. When an outside source's `tell` throws, or does not settle within
the knob `memory.tell_timeout_ms` (§28, default 8000; a late tell counts as failed, so nothing waits on it for ever and his
life's wake goes on), the event waits on the phone, in his folder, in a record of type `memory-wait` kept per source
(`{ source: <its id>, events: [event…] }`, writer `core`; the record id is a short hash of the source's id), and every later
event waits behind it, so nothing overtakes. What waits for one outside source is handed only to that source: if she
chooses another, the queue stays in his folder untouched until the first is in use again (her memory there is a different
memory, and giving it another's turns would make two memories of the same thing); with Modu's own in use nothing is handed
over. A `day` is retried instead: while he cannot be reached it is not taken (`tell` → `false`) and does not join the queue,
so his life leaves the day unmarked and tells it again at a later wake, after what waits. With nothing waiting and nothing
on its way, the source is told at once, in the same tick.
The queue is handed over oldest first, one event at a time, when an event is told, when a recall answers before a turn, or
on `flush()`. An event leaves the queue only when the source answered it; the first that fails stops the round. Each change
emits `memorywait` `{ id, waiting }`. Modu's own engine never steps in and writes memories for him while he is away; for a
card with Modu's own source none of this applies. Events keep the `at` they were told at, so a source can tell a late event
from a new one. 记忆 says "waiting for him" and how many turns wait (`memory.wait.*` in `app/words.txt`).

**How each source is kept: `memory.treat`.** One table per companion, in his folder (the record `memory-treat/table`,
`{ treat: { <key>: <treatment> } }`, writer `her`), read at consolidation by Modu's own engine. A key is a `where` value
(`game:gomoku`), its kind before the `:` (`game`), or `*` for any other source; the value itself wins over its kind, its kind
over `*`. Treatments: `as-happened` (kept as it happened), `as-story` (kept marked as a story), `not-kept` (left out of
memory). Defaults (`logs.treat.defaults`, Modu's recommendations): `chat`, `scene`, `game`, `call` and `*` `as-happened`;
`story` (kept for 小剧场 and 番外, not built yet) `as-story`. `ModuCore.logs.treat`: `get()` → the table now (defaults with her
rows over them); `set(rows)` adds or changes her rows (an unknown treatment or a bad key is left out, a row set to `null`
goes back to its default, `set(null)` puts every row back) → the table; `of(where, table?)` → the treatment (`as-happened`
for anything it cannot place). At consolidation (整理, the daily job, 搬家's job; the age-out for a day whose turns all came
from a not-kept source loses its chat line) a not-kept message is not read, and a marked message's line reads
`[<date> <where>]` (`, a story` for as-story) with one note on how to keep a scene, a game or a story; a chat with no marks
is read plainly (`logs.forMemory(msgs)`). His brain gets `where` on every event whatever the table says; the table is Modu's
engine's. A 设置 screen for it is not built yet.

**Modu's own engine** is `memorySource.own` (`app/core/memory-engine.js`), behind the default source's `recall` and `tell`.
It builds the memory block itself (put in with `setContextBlock('memory', …)`, and again after `resetContextBlocks`): BM25
over two-character pieces, fading (§6 memory 0.4), the memories that rest, and up to two open threads he may bring up on his
own. Its events:
- `chat` → a fading memory that is mentioned is brought back (`last_seen`, `reinforced`, once a day).
- `day` (also `{ kind: 'day', days: [{ day, record }] }`) → the day waits in the record `memory-queue/days.json`, and
  **every waiting day goes out in ONE age-out call** (`app/prompts/ageout.txt`), at most 4 items for all of them, each dated
  by the day it is from (its `day`, else a date its text starts with, which is then dropped from the text; else the last day;
  an older item dated by the last day of its batch though its text names another is dated again on open), with the tidy
  (merge, fade, closed threads) in the same call, then the facts pass. Days told one after another (within 1.5 s) go
  together; only the days a call took leave the queue (a day told while it ran stays); a failed or unreadable answer leaves
  them waiting and backs off (`fails`, `retry_at` in the queue record: 1 h, 2 h, 4 h … up to a day), never a call on every
  turn. The call names the days of a time away she had told him about (`awayTold`, prompt var `away_note`), and an item for
  such a day keeps no 「没来找我」 and no bad feeling; `awayTold` counts a trip's days only up to its said length plus a day
  (three or four days → 5 days; none said → 7; at most 14). Every item of his (`voice: his`, not pinned or written by hand)
  says real dates: 今天 / 明天 / 后天 / 昨天 / 前天 (今晚, 明早 …) are read against the item's own `date` when it is written
  (`datedWords`: beside a date the word goes, 「她明天11月5日要去看牙」 → 「她11月5日要去看牙」; alone it becomes the date,
  明天早上 → 11月5日早上), and an older item of his is written again so once, on open (after a pass that rewrote something,
  the record `memory-queue/dated`, `v: 1`, stops it; a companion with nothing to rewrite gets no record).
- `app` → a `moment` item (importance 2).
- `absence` → one `absence` item.

**No side call while 暂停 is on** (her switch in 设置 → 他找你, read as `settings.pause`, `paused`, `reach.pause` or
`reach.pause.on`). The tidy while he sleeps is a job (`owner: 'memory'`, `kind: 'memory-tidy'`, at his bedtime from
`clock.*.sleep`), booked only once a memory that fades exists; the engine registers `jobs.handle('memory', …)`, which tidies
and moves the same job on to the next night (a core with no scheduler has it run before the next turn after it is due, or by
`memorySource.own.run(job)`). Side calls go through `sideCall` (counted; refused while `paused()`); the embedding calls, which
`sideCall` cannot carry, check `paused()` first, are each noted with `calls.note('meaning', …)` (a row of 用量 of their own,
`cost.row.meaning`) and are capped at the knob `memory.meaning_per_day` a day (default 60, counted from 用量's tally; over it
the turn uses the plain search). Meaning search (off by default): `settings.meaning = { on, endpoint, model, key }` in this
browser; the vectors in `memory-vectors/<model>.json` beside the items, a derived cache (`own.forgetVectors()`); the key
never in his folder. Also on `own`: `add(items)`, `flush()`, `tidy()`, `consistency()`, `noteSaid(key, value)`,
`cardFacts()`, `strength`, `faded`, `rank`, `useSettings(fn)` (the page's settings), `sideCalls`, `queued()`. With an outside
source the engine books nothing and calls nothing. `memorySource.link` (an `http(s)` `url` the source gives) and
`memorySource.last` (its last recall's text) are for 记忆, which then says "managed by your own memory" and links out; a
recall that throws or is late emits `memorysource` `{ ok: false, id, late? }` (Modu's own block is used that turn).

## 32. Layers: which part of his prompt comes from where (layers 0.2, provisional)

One prompt, built from layers, top to bottom. A layer the card brings is used; a layer it lacks is filled from Modu's
own default; base rules and his life, status and memory are always Modu's.

`ModuCore.layers()` (state) → `[{ layer, source, name }]`, in order: `layer` one of `'base'`, `'preset'`, `'card'`, `'lore'`,
`'life'`, `'chat'`, `'regex-prompt'`, `'regex-display'`; `source` one of `'modu'` (always ours), `'hers'` (inside the
card she brought), `'card-folder'` (a file beside the card in the folder she brought), `'default'` (Modu's, filling in).

### A card folder

A card folder may carry, beside the card: a preset (`preset.json`), 世界书 files, regex files, `params.json`, `contacts.json`
(查手机's contacts, with gender) and a pronoun file. It is imported like any card, **with no name checks**: `stageImport`
takes, beside the card, a preset (a JSON with `prompts`), regex (a list of scripts with `findRegex`, or `{ scripts }`),
`params.json` (`modu-character-params/…` or `{ knobs }`), `contacts.json`, and 世界书 files, which stay the card's lore. The
staged import's `folder` holds the files as they came, `report.folder` their names, and `saveImport` writes them beside the
card and lists them in `manifest.json` `card_folder` (§5). On load they become `store.cardFolder = { preset?: { name },
lore?: [{ name }], regex?: [{ name, placement: 'prompt' \| 'display' }], contacts?: { name } }`; nothing in Modu edits those
files. `ModuCore.cardsRead` is a promise that settles once the open companion's card folder is read after `'loaded'`
(`store.cardFolder`, `folderData`, and its regex and 世界书 `/regex/` keys tried in the sandbox); read it again after each
load. `ModuCore.paramsRead` and `ModuCore.defaultsRead` are the same kind of promise for his `params.json` (§28; until it is
read after a load, `param()` answers from Modu's defaults, never from the previous companion's file) and Modu's default
layers. A card folder's 世界书 files are read from beside the card on load (`folderData.lore`) and count as his lore once (a
book of the same name already inside the card is not read twice). **In a card folder** (a card picked together with any of
its params, preset, regex, contacts or pronoun file) every 世界书 is the card's 世界书, whatever its name or how often it
speaks of her (`bookKind` is not asked).

`folderKind` knows the kinds `'preset'`, `'regex'`, `'params'`, `'contacts'` and `'pronouns'` (`''` for anything else; a 世界书
beside the card is given the kind `'lore'` by `stageImport`): a .json in the §35
note's shape (`{ pronouns: he/him | she/her | they/them, … }`) is kept as `pronouns.json` byte for byte (the staged folder's
`pronoun`), the receipt line is `{ kind: 'pronouns', pronouns }`, no question is asked, and Modu writes no note of its own
over it (so an export gives her file back).

**Never run:** 酒馆助手 / MVU scripts, HTML front-ends, anything from a CDN (kept as data, shown in 搬家 as "not used
here"). `unusedParts(card)` counts 酒馆助手 scripts (`tavern_helper.scripts`, `TavernHelper_scripts`), MVU entries, HTML
front-ends, outside links, the author's notes (`creator_notes`) and the other openings (`alternate_greetings`); 搬家 lists
them ("not used here", `import.unused.*`); nothing in them is fetched or run. `report.depthPrompt`: the card's
`extensions.depth_prompt` (Character's Note), kept in the card and not used here (the receipt says so, never 都用上了).

**The card back out:** `exportCard()` gives `card.png` byte for byte, or the card's JSON as it was read.

### 搬家's receipt

`stageImport`'s `report` has `folderParts` (one `{ file, kind, n }` per file that came beside the card: `kind` `'preset' |
'regex' | 'params' | 'contacts' | 'lore'`, `n` a count: blocks, scripts that are on, people, entries; never a block, script
or person name), `unknown` (the names of `.json` files that are none of these and not a card; they are never read as a
chat), `addOn` and `loose` (below). 搬家 shows one line per file and what it became, and "not used here" lists the unknown
files too. The params line (`folderParts` kind `params`) carries `state` (how many hidden settings it declares) and `bad`
(how many cannot be used, §29), counts only, never a key; `report.stateBad` counts the unusable ones inside the card. 搬家's
opening hint names the folder's other files. 设置 → 随角色带来的 has read-only lines for the card's own regex
("随角色带来的文字替换（正则）· N 条"), params ("随角色带来的作息和习惯", with "隐藏的设定 N 个", never a name) and contacts
("随角色带来的联系人 · N 位"); Modu's defaults are not listed.

### Files added later

Files a card folder brings (contacts, regex, a preset, params, 世界书), picked in 搬家 with no card and no chat while a
companion is open, are staged as `staged.addOn` (the same folder part) and `report.addOn`; `addBesideCard(staged)` writes them
beside `card.json` (never into it), adds them to `card_folder` (§5), and opens him again. A 世界书 picked alone while a
companion is open is read against his card: his lore goes beside his card (`addOn`; only for a saved companion), a book about
her stays her memories. **A file of hers never overwrites the author's:** when the name is one the card folder brought (listed
in `card_folder` without `by: 'her'`), hers is kept beside it as `<name>.her.json` and both stay, byte for byte, and both go
out with the folder. Every entry she adds says `by: 'her'`. At read time hers wins where there is one of a kind (the preset,
contacts, params: `params.read()` reads `params.her.json` before `params.json`); regex and 世界书 are lists, so both are used.
With nobody open they are not staged: `report.loose` counts them. 查手机 → 联系人 uses the folder's `contacts.json` as it is,
with no model call; a person's shown name is `name`, else `label`, and who they are `relation`, else `who`.

### Presets

`parsePreset(json)` → `{ name, blocks: [{ id, name, role, text, on, after }], sampling, markers }` (the global order,
`character_id` 100001, else the longest; markers carry no text; **sampling is never applied**, only kept); `presetLayer()` →
`{ source, name, preset }`. *Modu's defaults* (`app/defaults/`) are read through the host's fetch from `defaults/` beside
`core.js` when a companion loads (`moduDefaults.base(url)` for a host or test).

*A card's own preset:* a preset that came with the card (in its folder, or inside the card) is the card's settings.
`presetLayer().mine` is `false`; `presetSwitch` refuses it; 设置 shows one read-only line, "随角色带来的预设 · N 段", with no
block names (they can name a hidden layer). A preset she adds later herself has `mine: true`: 设置 lists its blocks with
switches, and `presetSwitch(id, on)` keeps her choice as the record `preset/switches.json` = `{ blocks: { id: on } }`; the
preset file is never changed.

**A preset block on a signal.** A block in a preset's `prompts` may carry `modu_when: '<signal>'`. `parsePreset` keeps it as
`when`, and the block goes into the prompt only on a turn that has that signal up. `modu_when` may name several signals
separated by spaces: the block goes in when all of them are signals and up. A single name: an unknown one is never up; one
that happens to be a property of every object, such as `toString`, is up; one with a space around it is unknown. A later
signal is added beside a name (`card_brief online`), never in its place. The core names the signal and the preset holds the
words, so a preset she or a card brings decides for itself. Other tools that read a 酒馆 preset ignore the field. The signals:

| Signal | Up when |
|---|---|
| `handed_back` | `chatSignals(msgs)`: one of his last two replies ended on her (the `HANDBACK` rule in `context.js`: a question, advice, a reminder) |
| `card_brief` | his card is not long (§16, `closing`; a card with no examples is brief, and with no card given it is up) |
| `scene` | this prompt is built for a turn in 线下 (`buildContext({ where: 'scene' })`, which `send` builds for a turn marked `scene`, as `scene.send` sends while his switch is on, §5) |
| `online` | it is not |

`scene` and `online` are signals of the prompt, not of `chatSignals(msgs)`. Modu's default preset: its `modu_ending` block goes
in after the chat on every turn (no signal); its `modu_texting` (the texting-length block) is `card_brief online`, so a long
card's prompt has no "short lines … sometimes a single word", and the texting length is off in a scene. **The preset's scene
part** is its blocks whose `modu_when` names `scene`: the word range and the point of view are its words, so they change with
the preset. A preset with no scene part gets Modu's default one (`modu_scene`: prose with what he does, the setting and a line
of his thought, both in the third person, about 100 to 300 characters, never her side); on a scene turn the scene part goes
first among the preset's blocks, so a preset cut to its budget keeps it. **A preset must name `online` itself** for its own
texting block to stay out of a scene: a card's or her preset's block on `card_brief` alone (or on no signal) still goes in
beside the scene part.

### Regex

酒馆 scripts (`findRegex` '/…/flags', `replaceString` with `{{match}}` / `$1` / `{{char}}` / `{{user}}`, `trimStrings`,
`placement` 1 her / 2 his, `minDepth` / `maxDepth`, `disabled`): `markdownOnly` = display side, `promptOnly` = prompt side,
neither = both (Modu never changes the stored chat, as a 酒馆 script with neither flag would). Which scripts: the card
folder's, else the card's own `extensions.regex_scripts`, else Modu's default (`app/defaults/regex.json`). 酒馆's export of one
regex script (the script's object) is a regex file of one script, kept as that one-script list.

**Guarded:** a regex cannot be stopped once it runs on the page's thread, so a card's or her pattern never runs there before
it was tried where it can be stopped.
1. A screen refuses what can run away: a quantified group holding a quantifier; a quantified choice (`(…|…)`, `(?:…|…)`,
   `(?<n>…|…)`) whose branches repeat, are prefixes of each other, or include `.` beside anything but `\n` / `\r`; a
   back-reference with a quantifier; over 2,000 characters.
2. The rest is tried once in a **Worker**, on runs of its own characters (30 / 400 / 3,000, and pairs), and the Worker is
   terminated after `regex.VET_MS` (250 ms): a pattern that does not finish is stopped for good; the verdict is kept per
   pattern. The time counts from when the Worker says it is ready (never its start-up); at most `regex.VET_LANES` (2) Workers
   at a time, each reused for one pattern after another; a device whose reference run in the Worker is slow gets more time,
   up to `regex.VET_MAX` (3,000 ms); a pattern that runs out of time is tried once more with twice that time (twice the cap
   too) before it is `'slow'` (`regex.vetTime(ref, ms)`, pure). A 世界书 key written as `/pattern/flags` is screened and tried
   the same way (`regex.loreKey(src, flags)` → a RegExp, or `null` while refused or not yet tried: the key matches nothing
   until then), and `vetAll()` tries the open companion's. A host with no Worker may give its own sandbox,
   `regex.vetWith(fn(src, flags, inputs, ms) → Promise<'' | 'slow' | 'broken'>)`; with none, a card's pattern is never run
   (`'no-sandbox'`).
3. Until its verdict is in, a pattern is skipped, never waited for; the open companion's are tried on load (`regex.vetAll()`).
4. A text over `regex.MAX_TEXT` (20,000) is not run; a script whose run goes over `SLOW_MS` twice is stopped for the visit,
   and one whose single run goes over `CALL_MS` at once; a call stops after `CALL_MS`.

Modu's own default scripts are trusted. `regex.stopped()` lists what was stopped and why.

**Display markers:** display regex (hers or Modu's default, `app/defaults/regex.json`) may turn tags into
`⟦face:<mood>⟧` and `⟦sticker:<name>⟧`; the chat draws them as his face and a sticker, never as text, and a marker it
does not know is dropped. Display only: the stored chat is never changed.

**Display output is text only:** markup a script writes is taken out, `<br>` becomes a new line; the page draws
`regex.display` of each message and reads its markers (`regex.markers`).

### Cleaning his words for display

On his words (placement 2) the display side also takes a card's own machinery out, after the card's display scripts and
before the markup goes. **Losing his real words is worse than leaking a panel**, so a block goes only on a strong signal.
What goes:
- HTML comments and a doctype.
- Whole blocks whose content is never his words: `<think>`, `<thinking>`, `<thought>`, `<reasoning>`, `<UpdateVariable>`,
  `<status…>`, `<StatusPlaceHolderImpl>`, `<head>`, `<style>`, `<script>`, `<template>` and their kin. Any other tag keeps its
  text.
- A panel in a tag named in Chinese, with its closing tag: `<状态栏>`, `<状态面板>`, `<当前状态>`, `<状态>`, `<面板>`,
  `<属性>` … `</…>`, these names only. A Chinese word he puts in angle brackets (`<开心>`, `<笑>`, `<小王子>`) stays, and so
  does one of these tags left without its closing tag.
- A reply that opens with a thinking tag never closed: all of it.
- A bracket pair whose name holds `STATUS` (`[XX_STATUS]` … `[/XX_STATUS]`), and a leftover marker of one.
- A variable line left in the open (`_.set(…);`, `_.add(…);`).
- `{{user}}` / `{{char}}` are drawn as the names. The macros a front end runs (`{{setvar::…}}`, `{{// …}}` and their kin) go;
  any other `{{…}}` stays.
- A status block:
  - a strong header (状态栏, 状态面板, 【状态】 …) with the `key：value` lines under it;
  - a weak header (状态, 面板, status) marked up as one (bracketed, bold, in `<summary>`) with a game meter among its lines;
  - a plain weak header whose lines end a paragraph and hold a meter with a bare number;
  - a bracket of pairs holding a meter (【好感度：41｜心情：放松】);
  - one line of pairs with two meters with bare numbers (`好感度：41 | 亲密度：12`);
  - with no signal at all, only a paragraph that is nothing but `key：value` lines and holds at least two meters whose values
    are bare numbers or bars (`41`, `41/100`, `80%`, ▓▓░);
  - a markdown table with two such meter rows.

  The meters are the numbers a game tracks (好感度, 亲密度, 信任度, 体力值, 等级, HP, EXP, affection …); 时间, 地点, 心情
  and 天气 are never meters.
- A `---` rule left beside a block that went.

What stays, knowingly:
- Any `key：value` line without a meter, and a single meter line.
- A meter whose value has words after its number (好感度：100！开玩笑的).
- Any paragraph in which he also writes a sentence (EXP: 1200 / LV: 5 / lol我升级了). A bare panel of one meter, or with his
  words mixed in, stays.

A code fence stays as he wrote it (code, json, yaml he shares) unless it holds a meter or a status header, or holds markup:
an `html`, `htm` or `xml` fence, or a body with a tag in it. Markup is never shown as code (its tags are taken out), so its
fence lines go and what it held is read like the rest. A fence on one line (a text flattened to one line) goes when a word in
it is a meter or a status header. The end of a block (`</p>`, `</div>`, `</summary>` …) and a `<br>` become a new line before
the lines are read.

**A card's own panel is the card's.** When a display script of the card's (or hers) changed his text, the lines it made are
left alone: those whose text was not in his text before the scripts. A line a script only recoloured (`好感度：<b>41</b>`) is
cleaned like any other line; dialogue colouring never brings a raw panel back.

Her words are not cleaned. `regex.clean(text, { user?, char? })` (pure) is that cleaning alone, with no script of the card's.
The chat draws it when the card's scripts left nothing. The previews of his last words also show his words cleaned the same
way: home, the lock screen, the 聊天 list, the call's caption and voice, and the plan lines his day reads from his message.
When nothing of his is left, there is no bubble: the chat draws one grey line of the phone's (`chat.raw.empty`), and each
preview shows those words. The line is drawn from his saved message each time and is never saved itself. The turn still
counts as answered everywhere (her cap, his day, his 心声), because the cleaning is display-only. Nothing of this touches the
stored chat, the call's record or the prompt side: chat.jsonl and every model request stay as they were.

### Picking and reading files

`stageImport` reads each file by its **first bytes**, not its name alone (a PNG, a zip, a JPEG / HEIC / WebP / GIF photo,
text), and looks past a rename's `.txt` (`chat.jsonl.txt`, `card.json.txt`), a `(1)` and a missing extension; text is UTF-8
(with or without BOM) or UTF-16 by its BOM, lines end in CRLF, LF or CR. A text that is JSON lines with messages is a chat
whatever its name. A whole `.json` is never a chat; it is a card only when it has `spec`/`data`, or its `name` and one of
`description`, `first_mes`, `personality`, `scenario`, `mes_example`, or two of these (an instruct or context template is
not). A PNG card is read from tEXt, iTXt or zTXt, the keyword in any case, base64 or plain JSON, `ccv3` first and `chara` when
`ccv3` cannot be read (the last chunk of each key, as `readPngTexts`). A chat with no meta line is named by his messages'
`name`. The c.ai app's `message.json` is taken when most rows (4 in 5) carry `chat_id` and `raw_content`.

**One file that cannot be used never drops the others:** `report.failed` = `[{ file, why, max? }]`, `why` one of `big` (over
`max` MB: 50, and the c.ai app's `message.json` 150 on a computer with more than 4 GB, 50 on a phone), `empty`, `zip`,
`zip-locked`, `backup` (a Modu backup: a zip with `manifest.json` beside `card.json` / `chat.jsonl`, for 导入备份), `photo` (a
photo: no card in it), `no-card` (a PNG without card data, as 相册 gives), `not-png`, `broken-card`, `broken-json`, `no-chat`,
`unknown`, `docx` (a Word file whose text cannot be read here), `docx-big` (a Word file with too much text to be a persona),
`mixed` (a 酒馆 card in the same pick as a c.ai export). Only when **nothing** in the pick can be used does
`stageImport` throw, with `code` = the first file's `why`, `file`, `failed`, and `pictures` (the plain pictures of the pick,
which 搬家 keeps for the next one); `readCardFile`'s errors carry the same codes. The page words every code (`import.why.*`),
never an error's English.

**Two cards or two chats** in one pick: the first PNG card (the same card as PNG and JSON, same name and description, is
one) and the longest chat are taken, and `report.pick` = `{ cards: [{ file, name }], chats: [{ file, msgs }] }` (the taken
one first; `null` when there is one of each) lets her choose. `stageImport(files, { pick: { card?, chat? } })` takes the card
/ chat of that file name instead (every file stays in the pick, so she can choose again), the list then keeps its order (PNG
cards first, the longest chat first) and `report.pick.taken` names the file used. `report.mismatch` = `{ card, chat, file }`
when the chat names someone clearly not the card (neither name holds the other, case, spaces and marks aside; a chat that
names nobody is never one), else `null`: 搬家 asks 一起搬 / 只搬角色卡 / 取消 before saving.

A file of a card folder named `params.json` or `contacts.json` that is not that kind (a 世界书 so named) is kept as
`folder-<name>`, never in the place of his own. A plain picture beside a card is a picture in either order. `report.photo`: a
picture came with no card anywhere. A photo alone (JPEG, WebP, GIF) is staged as his picture (the card may come in the next
pick); a PNG with no card alone is refused (`no-card`), and 搬家 keeps it for the next pick.

搬家: a new card after a card in one visit starts the pick afresh; a backup picked there opens with one tap
(`ModuBackup.importCompanion`); a name already in 聊天 asks replace / keep both / cancel before saving (replace removes the
old one only after the new one is in); 开始聊天 says 正在搬… while it saves, and if she leaves 搬家 meanwhile she stays there
and is told, and 搬家 opened again says he is still moving in. Every sheet of the page takes no tap of hers for 350 ms after
it opens, and a button that cannot be undone (`data-danger`: 替换, 删除) takes only a tap that began on it, or a press with no
pointer (Enter / Space, a screen reader) after those 350 ms, and is never placed where the opening tap was; a sheet that comes
by itself (the keep-him line, the default char's question) waits for an open one to close.

## 33. Side-call prompts: app/prompts/*.txt (prompts 0.1, provisional)

The prompts of these side calls (the day sketch, the evening, the decider, the age-out, the consistency pass, the shelf,
calibration, contacts, memory and 主动's) are text files `app/prompts/<name>.txt`, never text inside code. His 朋友圈 post and
his comments under a post keep their words in code (`POST_RULE` in `app/life.js`, `COMMENT_RULE` and `REPLY_RULE` in
`app/apps/moments/app.js`). **Every leading line that starts with `# ` is header, never sent**:
`# <name> v<n>` (the version; `# version: <v>` also works) and `# vars: a, b` (the vars it reads); then the prompt; `{{var}}`
is filled from the caller's vars (`{{char}}`, `{{user}}`, …), an unknown one stays as written. `<name>`: `a-z`, digits, `_ -`.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `prompt(name, vars?)` | call | → `Promise<string>` | the filled text; fetched once through the host's fetch (works in the page and headless), then kept |
| `prompts.info(name)` | call | → `Promise<{ version, vars, text, from: 'file' \| 'fallback' \| 'none' }>` | unfilled |
| `prompts.fallback(name, text)` | local | | the built-in text used when the file is missing; none at all gives `''` (never throws for a missing prompt) |
| `prompts.base(url?)` | local | → the folder in use | default: `prompts/` beside `core.js` (from its own script address), else `prompts/` |
| `prompts.parse(text)` · `prompts.fill(text, vars)` · `prompts.forget()` | pure / local | | |

主动's side calls read their words from files too: `reach` (his first message), `reach-keep` and `reach-threads` (the lines
after it: what the chat holds, what is open from her side), `reach-away`, `reach-away-plans`, `reach-away-mood` (the one
message of a time away), `reach-promise`, `reach-wake`, `reach-woken`, `reach-late`, `reach-reply`, `reach-pay`,
`reach-invite`, `reach-triggers` (the decider's `{{trigger}}` words, a line `<trigger>: <words>` each); and 整理's / the
imported chat's memory call, `memory`. Each has the same words as its `prompts.fallback`, so the built prompt is the same byte
for byte with or without the file.

## 34. Voice approval: no voice unless the card has an approved one (voice 0.2, provisional)

**Voice is off by default, and a card with no approved voice shows no voice option at all** (朗读, 声音, the call's 说话
hidden). No voice is better than a poor default.

A card or his params declares one: `card.extensions.modu.voice` or `params.voice` = `{ approved: true, engine:
'browser' \| 'file' \| <name>, name? (a device voice's name, for 'browser'), lang?, rate?, pitch?, by?, at? }`.
`approved` must be exactly `true`. His params win over the card.

| Name | Kind | What it does |
|---|---|---|
| `ModuVoice.approved(card, params)` | pure | → the declaration (a copy) or `null` |
| `ModuVoice.offered(card, params)` | pure | → whether any voice UI may show |

**The page:** with no approved voice (`ModuVoice.offered(store.card, params.get())` false) the page hides 朗读 in the chat,
声音 on the home screen and in 形象, and the call's 说话 and 声音, and `speak` reads nothing; an approved voice (card or
params, re-checked on `loaded` and `params`) brings them back, its `name` / `lang` used when she has picked none.
`look.voice` is off by default.

**The dev face page.** `face/index.html` is silent by default: it reads a turn aloud only with `?voice=on` and
`?vname=<a device voice's name>`, and only when this device has that exact voice (never the browser's default). 设置 →
开发者's link (`#faceLink`) adds both only when his card or params carry an approved `'browser'` voice and her 朗读 is on,
naming the voice the page would read him with; otherwise it opens the page silent.

**A voice she chose.** A voice she chose for this card (the record `voice/his`, "His voice through a service") also brings
朗读, 声音 and 说话 back (`voiceOffered` on the page asks `ModuVoices.which`). `approved` and `offered` are unchanged.

## 35. His pronoun: beside the card, never inside it (pronouns 0.1, provisional)

Nothing in Modu edits a card's content or settings; `card.json` stays byte-identical. `setPronouns(p, { writer? })` writes
**a note beside the card**, `pronouns.json` = `{ v, pronouns, writer ('her' by default, or 'import' when the import asks),
rev, at }` (§25). Her own pronoun stays her setting.

`pronouns()` reads, first found: the note; his params' `character.pronouns` (a card set's own); the card's own
`extensions.modu.pronouns` (a card that names its own, or one an older Modu wrote into `card.json`); then the default from
`setDefaults`. `store.pronounNote` holds the note.

**At import:** `stageImport` never writes a pronoun into the card. **Order:** her answer in 搬家 > a `pronouns.json` the
card folder brings (`from: 'folder'`, kept as she wrote it) > his params' `character.pronouns` (`from: 'params'`,
`note: false`: no note is written, `pronouns()` reads params) > the card's own / the guess below. With `writePronouns`
(Modu's page) the staged import carries `pronoun = { pronouns, from: 'card' | 'default' | 'her' | 'folder' | 'params', ask }`:
the pronoun the card's text clearly uses (`guessPronoun`: 他 / she … at least three times and three times the other), else the
default with `ask: true` (`report.pronoun`), and 搬家 asks once (他 / 她 / TA, `import.pronoun.*`; `answerPronoun(staged, p)`);
`saveImport` writes it as `pronouns.json` (`writer: 'import'`) and `card.json` stays as exported.

**The author's pronouns.json is kept.** A `pronouns.json` the card folder brings is recorded as the author's in
manifest.json `card_folder.pronoun = { file: 'pronouns.json' }`. Before anything writes hers over it (`setPronouns`, her pick
in 设置 or 搬家; or a `pronouns.json` she adds later, `addBesideCard`, where `pronoun` is one of the author kinds) the author's
bytes are kept once as `pronouns.card.json` (byte for byte; `card_folder.pronoun.file` then names it and manifest `files`
lists it, so the backup carries it), and hers is written to `pronouns.json`: every reader still reads her choice there, and
the order above holds. Hers is not listed in `card_folder`. A folder with no pronouns.json of its own writes no `.card` copy;
a folder with no `card_folder.pronoun` is left as it is. Inside the core (`app/core/store.js`), `keepCardPronoun(dir, card_folder)`
returns `true` when the copy was made now, and `PRONOUNS_CARD` is `'pronouns.card.json'`; neither is on `ModuCore`.

## 36. Invites and 代付: no gate (invite 0.1, provisional)

The invite chat card (§18, `addChatCard({ kind: 'invite' })`) is how he starts a shared thing (来一局? · 一起听吗? · 代付).
**代付 has no gate at all, for any card:** no closeness gate, no count of days, no first-week rule. **Invites have no
closeness gate by default** either. What limits them is behaviour: the decider's "leave it" default and the behaviour rates
(at most one open invite, one a day, three a week; 代付 rare), all knobs (§28). A card may point an invite rule at one of its
own state keys through a param (§29); Modu itself never does.

## 37. The one clock and 主动: her limits, 暂停, and the side-call door (reach 0.1, provisional)

**One clock.** While the page is open there is exactly one timer for timed work: `clock.start({ locks? })` (the page calls
it once; a Node host may; a test calls `tick()`). UI-only intervals (the call's seconds, the song on the home screen,
查手机's wait) schedule nothing of his life. **One page leads:** with the Web Locks API (`navigator.locks`, lock
`modu-clock`, held for the page's life) only the leading tab runs job rounds and 主动; another tab keeps its beat and
takes over when the leader's page goes (`clock.leader`; event `clock` `{ op: 'leader' }`). Without the API the page leads.
Each beat (10 s) calls, in order: the beat listeners (`clock.on(fn)`: the clock face, presence for the body seam, a screen
showing something on its way); the before-round listeners (`clock.before(fn)`, leader only: the 主动 check runs here, so a
reopen looks at the time away before a long job round and before she has written); a job round (§26) when a job is due;
the after-round listeners (`clock.after(fn)`: 主动). `clock.tick({ force?, cap? })` → `Promise<round>`; a beat during a
running one is skipped. Nothing else in Modu keeps a timer for his life or an app's timed things (信箱, 购物, 外卖 book
jobs). Event `clock` `{ op: 'start' | 'dropped', at, dropped? }`.

**Her settings, 他找你** (设置; kept on this device, prefs `modu-reach`, never in his folder): `loadReach()` →
`{ v (1), on (true), cap (2), quiet? ['HH:MM','HH:MM'], notices (false), paused (false), pausedAt? }`; `saveReach(patch)` → the
whole. The stored setting carries its format `v`; one stored without `v` (the same shape) is read as `v: 1` and written back
with it on open. Her `cap` (2 until she sets it, always passed) and `quiet` go to `params.setHer` as `initiative.default_cap` /
`initiative.quiet_hours` (§28: hers win, and a knob never raises her cap); `on: false` is a cap of 0. `reach.cap()` answers
with the number she picked, whatever the knobs say; until she picks, the knobs. **暂停** (`paused`): while on, **no side call
of any kind** (the day sketch, the decider, 主动, posts, reactions, the shelf, tidy-ups); `paused()` is the one switch the
other parts read. Turning it off is an absence: event `reach` `{ op: 'resume', from, to }` and `memorySource.tell({ kind: 'absence',
from, to, days, why: 'paused' })`; the next catch-up is the capped one.

**The side-call door.** `sideCall(name, messages, { chat?, turn?, max?, settings?, for? })` → `Promise<text>`: every model
call that is not her own chat turn goes through it (`name`: `'decider'`, `'reach'`, `'promise'`, `'reply-later'`, `'invite'`
(his messages, by kind), `'sketch'`, `'post'`, `'ageout'`, `'tidy'`, `'shelf'`, …). `for` is his handle: the call is refused
as `'moved'` before it is counted once he is no longer the one open (§5). It uses the side model (`sideSettings()`: her
`settings.side = { endpoint, model, key }` when she chose one, else the chat model; `chat: true` for words in his own voice),
is counted (`calls.list({ since?, name? })`, `calls.count(o)`, `calls.clear()`; event `sidecall`), and while 暂停 is on throws
an Error with `code: 'paused'` (counted as refused, never sent). The side key is kept like the chat key, on this device only.
`useSettings(fn)`: the page's settings as they are now (a key kept for this visit only). `turn: true` (provisional): the call
is his reply to her (`'reply-later'`: on waking, or one he let sit), counted as a chat turn (聊天 in the meter, `calls.sent`
`turn`).

**The cost meter** (设置 → 用量). Every model call is also kept in one small tally **on this device** (prefs `modu-calls`,
never in his folder, never a key or a whole prompt): per day, her chat turns and the other calls by name, with the
characters sent and received; and the last 40 calls in brief. A call that does not go through `sideCall` is noted with
`calls.note(name, messages, { turn?, settings? })` → a function to hand the answer to (it notes its size): her chat turn
(`send`, `turn: true`: 聊天 in the meter), an app's turn (`turn(told, { as })`, §1), 整理 (`'memory'`), 信箱 (`'letter'`),
查手机's phone (`'peek'`), the call's gist (`'call'`), meaning search's embedding calls (`'meaning'`, §31), 设置's 测试连接 and
card check (`'check'`: her own taps, so 暂停 does not refuse them; row `cost.row.check` 测试连接). Reading the card
(`'calibrate'`) goes through `sideCall('calibrate', …, { chat: true })`: refused while 暂停 (the card is not marked as tried,
and it runs once 暂停 is lifted). `calls.days(n = 7)` → `[{ day: 'YYYY-MM-DD', chat, side, by: { name: n }, in, out }]`,
newest first; `calls.sent(n = 40)` → `[{ name, at, turn, model, host, msgs, chars, first }]`, newest first (`host` is the
address's host only, `first` the first 40 characters of the last message); `calls.forget()` empties the tally.
`calls.list` / `count` / `clear` are the visit's own log. The page (`app/scheduler.js`) draws today's totals and its counts by row, the last 7 days'
totals (`cost.*` words), and one row that opens the last calls in brief, each with its day (`cost.sent.today` / `cost.sent.yesterday` /
`cost.sent.day`: 今天 10:30, 昨天 18:49, 11月1日 10:30), newest first.

**主动** (`reach`). A **trigger** is real only: his status moves (a slot of his day, presence), a silence crosses 3 h, 8 h or
`initiative.after_silence_hours`, she comes back after a gap, or one of his jobs is due. **Her limits** come first (no call is
spent on a no): 暂停, quiet hours, 主动 off, a back-off after a failed call, her daily cap, `initiative.min_gap_min` (120)
between two of his first messages, never chasing twice in a row (`initiative.never_chase_twice`), asleep. Then **the
decider** (`app/prompts/decider.txt`, at most `initiative.decider_per_day` = 4 a day): leave (the default), read, message or
invite, with a delay. Every let-go is logged with its reason.

| Reply tag (§7) | What 主动 does |
|---|---|
| `[promise: …]` | from her chat turns only (at most 3 a reply; her turn asks for it: `sendOptions().promise`, `PROMISE_RULE`): a force job `promise` at the time its words name (两小时后, 晚上, 明天, in 20 minutes; else an hour), expiring a day later; when due, a message that keeps it. A force job may come over her cap and with 主动 off; never in quiet hours (it waits for them to end) unless she asked for that time (`payload.asked`: her message right before asked him for something ahead at a time, 八点叫我, and the promise's time is within an hour of hers; it comes at its time and is dated then; another promise of the same turn still waits); never while 暂停 is on or the model is backed off. His ordinary reply with no tag that really agrees (a whole yes, 准时, 一定; no decline, apology or 可能) to such a request of hers for something ahead (never one about the past, 昨天…没来, or a question back, 干嘛) books the same promise (`reach.implied(mes, hers, t)`): his line with the time when that time is within an hour of hers (七点五十准时), else her request and its time. One that expired while she was away is not replayed: it leaves one line in the `reach` block that he may name once (no call). His own 主动 messages book `[next]` only, never a promise |
| `[next: N]` | a job `next` N minutes on (5 min to 24 h), expiring 3 h later; dropped if she wrote meanwhile, else her limits and the decider decide |
| `[no-reply]` | her message gets `extra.modu_read` (the page shows 已读), and a job `reply-later` (`replies.busy_delay_min`), dropped if he answered meanwhile |

`reach.sendOptions()` → `{ next, noReply, later, promise }` for her turn. `promise` is true whenever he has a name, 暂停 is
off and his mind is Modu's own; for an outside mind all four are false. Until she has had one reply from him (no message of his yet follows one of hers), `noReply` and `later` are false: her
very first message is answered whatever the hour. `[next]` while 主动 is on; `[no-reply]` only in a busy slot of his and at most
`replies.read_no_reply.max_per_day` a day.

**Asleep.** `later: true` while `personaState().presence` is `'asleep'` (not while 暂停 is on, and not when his params say
`replies.asleep: "reply"`): `send` asks nothing of the model and her message shows 已送达 (`extra.modu_asleep`, word
`reach.delivered`), never 已读. One `reply-later` job (id `reply-<her first waiting message>`, so more messages share it) at
his wake (`wakeAt`: his day, else the quiet hours) plus 5 to 20 minutes, `payload.why: 'asleep'`. With `replies.asleep` a number
N (minutes), her message wakes him and the job is about N minutes on (`why: 'woken'`), never later than his wake. The one
knob: `replies.asleep` is `"defer_to_wake"` (the default), a number N, or `"reply"`. The job goes through the clock and her
limits like every job of his (quiet hours: after they end; 暂停 and a back-off: it waits). When it runs her waiting messages
get `extra.modu_read` (已读) and his reply comes (`kind: 'reply-later'`, dated at the job's time); dropped if he answered
meanwhile. Busy works through `[no-reply]` and `replies.busy_delay_min`.

**A held message is always answered.** A `reply-later` job has no `expire` and is never cut by the flood cap. Run while the
page is open it is dated at its time (his wake); run late (the page was shut then) it is dated when she opens the page (his
wake or her open time, whichever is later), and 3 hours or more late his prompt says he is only answering now. Each look of
the clock (`reach.check`) makes sure her waiting messages at the end of the chat (`modu_asleep` or `modu_read`, no reply of
his after them) have a live job (pending, no `expire`); when none has, one is booked (`id: reply-<msg>-<t>`, at his wake, now
if he is up; skip log `rebooked`). Never twice: a reply of his after her message ends every job for it; a kept promise of his
is not a reply (her message still gets one). Any message of his but a kept promise marks her held messages before it 已读. An
empty or `[no-reply]` answer finishes them (`extra.modu_quiet`): never booked again.

**The page left open.** Once the chat has been still for `initiative.idle_min` (40) minutes, with the page open all that time
(a beat missed by more than 10 minutes starts the count again), the decider is asked once for that silence (trigger `idle`;
her limits first; not while her own message waits for his reply; `st.idleBase`).

**Catch-up.** After time away the due jobs arrive in order, each dated when it was due (never inside her quiet hours, never
before a message already in the chat). Kept promises all arrive and do not count against the flood cap. Of his own messages
(`reach`, `next`; never a `reply-later`) due in one round, at most `initiative.flood_cap` (3) arrive, the newest; the rest are
dropped (`why: 'flood'`), the expired ones too (`'expired'`): never replayed. A job whose message is already in the chat
(`extra.modu_reach.job`) is not written again. While a message of his is due (a job of `reach`, `promise`, `next`,
`reply-later` at or before now: the page was shut at its time), no trigger is considered on that beat (skip log `due`): it
goes first, dated when it was due, and no new first move dated now pushes it later. A 21-day absence costs at most one
message. Every message of his (主动, a promise, a reply later, a catch-up) is written with `buildContext({ at })` at its own
moment, so his day in the prompt never holds a slot that had not begun then (the same view as `ModuLife.days(t)` and
`ModuLife.ahead(t)`).

**A time away.** On the first look after the page was shut `initiative.catchup_after_hours` (20) or more (from the later of
the last message and the state's `lookedAt`, the last beat of a page), exactly one message (`kind: 'reach'`, no decider call)
about one moment inside the time away: outside her quiet hours, while he was up (his day), within her cap for that day and
`initiative.min_gap_min` from his last first message, the first two or three days of the silence first. When no moment fits,
it is dated now if he is up and today's cap allows, else at the latest moment in the gap he was up (outside her quiet hours,
its day's cap allowing), else a `reach` job at his next wake (`id: away-<last msg>`, skip log `wake`). Dated then, counted on
that day and today. Its prompt has his day then, what is still open from her side (her trip: `去成都玩三天`, 旅行, trip …) and
his card's away mood (params `away`, §29) as of that moment, read only. What she said she would do in her last two days
before she went quiet (her own words, not a request of hers to him) is put first as "Before she went quiet she told you: …",
and his message is asked to pick up that thread (how it is going, whether she got there), with a little of his own day.
设置 → 他找你 says this (`reach.away.foot`, with `{away}` from the same knob). None when a promise of his falls due inside the
time away, after an unanswered first message of his (never chase twice holds across the gap), once she has written, while her
message waits for his reply on waking, or while it is her quiet hours now (looked at again on a later beat). The skip log
says why (`away`: `chase`, `kept`, `waiting`, `answered`, `cap`).

**What his first move knows.** The decider and every 主动 message get the hour and the part of the day, his slot then, the
last lines between them with their dates, and what is still open from her side (open threads in his memory, and what she said
in the last three days she would do). He is told never to ask again for what she already told him and never to greet her as
if she had just come. The decider is never told she opened the phone (trigger `open` is "a few hours went by").

**When a promise is due.** A promise tied to his own day ("出门前说一声", "到了告诉你", "忙完找你") is due when that slot of his
day begins or ends (`payload.due`, the time it was meant for: a job moved by quiet hours or a retry is still dated then). A
clock time in the promise (晚上九点, 21:00, 九点半, 9pm; "一点" alone is "a little") is its due time, the next one after now,
the part of the day and 明天 read from the words just before the time (明天早上八点…，晚上再聊 is 08:00). Minutes in words or
bare digits are read (七点五十, 八点零五, 7点50). A promise with no time of its own ("我会到") takes the clock time she named in
her message right before his reply, only when it asks something of him (来接我, 叫我, 你…) (`reach.promiseAt(text, t, slots, hers)`).
A time of his with no day or part of day of its own (七点五十准时) is the same clock time nearest the one she asked for
(明天早上八点叫我 → the next morning 07:50, within 3 hours). Once kept, a promise closes the open memory thread that is this
promise: one thread line holding at least 60% of the promise's own words (pairs of characters), never a thread about her
(她要… / she …); a shared time word is not enough (明天早上叫你起床 never closes 她明天早上要去面试).

His messages carry `extra.modu_reach = { kind, why?, job? }`; each rings the bell (§26) when her `notices` is on (the page: a
system notification while it is out of sight and she allowed it, else a toast).

**Invites.** `reach.invites(fn)`: the page passes `fn() → [{ kind, app, words, title, hours?, after?, within_min?, rare? }]`
from the apps that declare `invite: { kind, words, hours?: [from, to], after?: [app ids], within_min?, rare?, gate?, pays? }` on
register (§11): 游戏 and 五子棋 `game` in his evening hours, 一起听 `music`, 购物 `pay` (代付: him offering, only within 120 min
after she was in 购物 or 外卖, rare, `gate: false`, `pays: true`; 好啊 opens 购物 with `action: 'invite-pay'` and her next order
for herself is his). `reach.inviteRule(state, ctx)` (pure; ctx `{ t, offers, free, herLastAt, lastIn: { app: ms }, stateOk, rand }`)
gives the kinds open now: his slot free (not for an offer with `gate: false`: 代付 has no gate at all), she was in the app in
the last 3 days, none open, at most `invite.per_day` (1) a day and `invite.per_week` (3) a week, none after she declined that
day, each offer's own hours and `after`; a `rare` kind at most `invite.rare_per_week` (1) a week with chance
`invite.rare_chance` (0.2); two ignored of a kind halve it for a week. When she has just been in an app an offer comes `after`
(event `logged`, who her) and that offer is open now, the decider is asked once (trigger `after`), so 代付 is reachable without
waiting for his day to move. **No closeness gate** (§36), unless his params point it at a declared state key
(`invite.state_key`, `invite.state_min`), which never gates an offer with `gate: false` (代付). An invite is his line plus an
`invite` card (§18, with `id`); `reach.answerInvite(id, 'yes' | 'no')`, `reach.inviteState(id)`. An ignored one ends quietly
with his day and may be named once later, in a good mood (the `reach` context block, after `events`, added only once an
invite has gone unanswered).

**Peek notice.** The notice rule for `peeked` (§23; the page adds it, the core ships with none) is an app's rule, so it lives
on the page, `app/scheduler.js` (`ModuScheduler.peek = { rule, decide, load, line }`), never in the core.

- **When it may speak.** Only when light, never with an invite, and only in his answer to her: it speaks and decides only when
  `words.kind` (§23) is `'chat'` or `'reply-later'`. For any other kind, a kind it does not know, or none, it gives nothing,
  decides nothing and uses nothing up, so a self-builder's core that never states the kind gets no notice at all. It neither
  decides nor speaks until her newest message is later than the look's newest entry. It is decided once, on the first
  answering build after that message while he has not answered it, for the newest entry before it (one look, one roll;
  entries within 30 minutes are one look, and two looks before one message of hers are one). While she is still looking
  (查手机's filler), in any app's turn (a game move, a side call, also while his answer streams or her message waits for his
  wake) and in a reach or wake of his, it gives nothing and uses nothing up; no window is left between her message and his
  answer. The look waits for her next message, however late, while its entry is in the event log (7 days). It reads the order
  the events block hands entries in (newest first), `words.t` and `words.kind`.
- **Decision and delivery are saved apart.** The line rides each of his answering builds (a retry after a failed request,
  her next message after a reload or a closed tab, a regenerate of the answer that carried it) until one message of his exists
  after the message it was decided for, then never again for that look, and nothing is rolled again.
- **The odds** (pure): 1 in 6 in a good mood, 1 in 15 neutral, never low, the first ever about 1 in 3, never twice within 5
  days, counted from his answer landing (its own time). A look decided and never answered stays decided and undelivered, and
  nothing is spent (knobs `peek.notice_first`, `peek.notice_good`, `peek.notice_neutral`).
- **What it tells him**, in this order: the fact, naming the newest entry of the look by `detail.kind` and `detail.title` (§11)
  as what she last opened ("… and last opened your 备忘录", "… and last opened your chat with 老周"; an entry without them names
  nothing; a title is one line, white space and line breaks made one space), never a line of its contents; then one plain rule,
  a limit on what he does and not a mood: "You do not ask for her phone in return."; then Modu's suggestion, marked as one. The
  words: `peekLine` in `app/scheduler.js`; `ModuScheduler.peek.line(detail, she)` → the line.
- **Length.** The line never reaches the core's 240-character cut of a notice line, and the rule sentence is never cut, for any
  name and any title. Her name and the title are each one line, with the control and format characters taken out (Cc, Cf, lone
  surrogates, and every tag character U+E0020 to U+E007F, a subdivision flag's included; the joiners U+200C, U+200D kept); a
  name with nothing visible left, only joiners for example, is 'she'. Her name is at most 30 whole characters and at most 86
  code units, else shortened with …; the title is at most 20 whole characters (else 19 and …), then shortened with … to the
  room left, and with room for fewer than four characters the clause goes.
- No mood is set: his card, or his own mind, decides. The odds and limits above decide only when he is told. On an outside
  mind he is not told she looked: the rule runs where Modu builds his prompt, and no caller fills the door's `events` phone
  fact (§38).
- **Its record** is his own, `peek-notice/state.json` `{ v: 1, last, count, seen, decided, turns, pend }` (header §25, writer
  `scheduler`), taken over on first read from the `peek` field of the reach record. `turns`: for each decided entry, the time
  of her message it was decided for; a record without it gives no line for an entry decided before. `pend`: each look decided
  yes whose answer has not been counted yet, entry → that same time; `count` and `last` move when his answer is found, at the
  next answering build, from the answer's own time; a record without `pend` counted its looks when they were decided, and
  those are not counted again.
- The core names stay: `reach.peekRule(e, w)` and `reach.peekDecide(p, c)` forward to what the page lends with
  `reach.lend({ peekRule, peekDecide })` (→ the names lent); before that the rule gives `''` and the decision never says.
  `reach.current()` → his reach record as last read (a copy), or `null` before it is read: for a rule that must answer at once.

**Also:** `reach.check(t?)`, `consider(trigger, t?)`, `limits(t?)` → `''` or the reason, `cap()`, `inQuiet(t)`, `quietEnd(t)`,
`promiseAt(text, t)`, `moodClass(status)`, `seen(t?)` (she was in the app), `state()`, `log()` (the skip log), `decider` and
`random` (setters, for a host or a test; `reach.random` is readable too), `paused`, `lend(o)`, `current()`.
`reach.bookFor(chat, his, hers?)` → `Promise<number>`: his reply `his` (with `extra.modu_promises` /
`extra.modu_next_contact`), which landed while she had another companion open, gets its `[promise]` and `[next]` jobs booked
in HIS folder (`chat`: his bound context from `chatOf()`; `hers`: her message before it, for a promise with no time of its
own), his promise count in his own reach record; → how many were booked. `0` when he is open (the `message` event books them),
removed, or his mind is outside. `turn.js` calls it; an app need not.

**A daily cap on promises.** Each kept promise is one paid call, so at most `initiative.promises_per_day` (6) are booked a
day (her asked ones too); the rest are not booked, skip log `promise-cap`, counted in `days[date].promises`.

**设置 → 他找你's note** says what the code does: a promise she asked for at a time comes at its time inside her quiet hours,
other promises wait for their end (`reach.quiet.foot`); a wake-up he promised cannot ring while the page is shut, and an alarm
on the phone is planned (`reach.wake.shut`); the time away is `reach.away.days` / `reach.away.hours`.

**An app's notice keeps her quiet hours.** watch's `notify` (§11: a letter came, an order arrived) is held while the page is
out of sight inside them (one per tag, the newest) and shown at the first beat after they end (`ModuScheduler.hold(text, o, show)`
→ `true` when held; the page's `notify` asks it first). In front of her it shows at once.

His record `reach/state.json` (header §25; the peek notice keeps its own record, above):
`days: { date: { sent, decided, invites, reads, promises } }`, `lastSent`, `skips: [{ at, why, what, note?, reply?, her? }]`, `missed: [{ text, at, due, mentioned?, reply?, her? }]` (`reply` and
`her`: the pointers, `extra.modu_id` §5, of the messages a promise's job came from, kept on a `promise-cap` skip and on an
expired promise's missed line, so a take-back of either empties `note` and `text`; a missed line with no `text` is never told
him, 消息操作),
`invites: [{ id, kind, app, at, state: open | accepted | declined | ignored, ended?, mentioned? }]`, `ignored`, `declinedDay`,
`backoff`, `herSeen`, and more.
Event `reach` `{ op: 'skip' | 'decided' | 'sent' | 'read' | 'invite' | 'pause' | 'resume' | 'settings', … }`. Planned: the Android shell sets the
bell's ringer (locked-phone notices).

Small members (read only): `clock.BEAT` (10000, the beat in ms), `jobs.STATES` (`['pending', 'done', 'dropped']`),
`reach.MSG_KINDS` (`['reach', 'promise', 'next', 'reply-later']`: the job kinds that write a message of his),
`reach.inviteOf(id)` → a copy of that invite of `reach/state.json`, or `null`.

**`window.ModuScheduler`** (scheduler 0.2, provisional; a page global from `app/scheduler.js`, absent when the core has no
`clock` / `reach`): `init(page)` (once; the page's helpers `{ T, toast, go, choose, esc, $, settings(), persist(), current(),
name(), redrawChat() }`: starts the one clock, sets the bell's ringer, adds the `peeked` notice rule and the invites the apps
offer), `render()` (设置 → 他找你, 小事用的模型, 用量), `inviteCard(d, m)` (the invite card's 好啊 / 下次吧), `readMark(m)`
(已读 / 已送达 under her message, or `null`), `sendOptions()` (= `reach.sendOptions()`), and for 用量 `costOf(days)` →
`{ chat, side, rows, chars, k }`, `meter(T, esc, name)` → its HTML, `sentList(T, esc, name)` → the HTML of the last calls in brief,
`usingAgain()` (draws the model rows of 用量 again), `ROWS` (a call's name → its row: `cost.row.<row>`,
`check` and `meaning` among them), `hold(text, o, show)` (above; → `true` when held), `peek = { rule, decide, load, line }`
(the peek notice, above), `version`.

## 38. The turn door: a mind per companion (door 0.1, provisional)

Every moment where he speaks, or where Modu would make something up for him, goes through **the door** to his **mind**. A
card's mind is Modu's own runtime (`id: 'modu'`): for a card nothing changes (the door hands the caller's own way, `own`,
straight back to it, and every model request is the same byte for byte). An outside brain is his only brain and Modu is his
phone: Modu builds no prompt, calls no model and keeps no memory for him. The door says nothing about how an outside brain
is built. The core's file is `app/core/mind.js`.

**Bound to who is open.** Every door call, ask, poke and `later` is bound to the companion open at its entry, before
`await ready()`: his mind, his id in the request, his kept refusal and his door-later job go to him, never to whoever is
open when the answer lands (§5). `call`, `turn`, `poke` and `ask` take a last option `{ for: H }`: the door is bound to that
handle instead, and refuses as `'moved'` right before his mind (or `own`) runs once he is no longer the one open; nothing is
sent, kept pending or counted.

**The door is a table.** The calls and the kinds of `ask` are rows the core looks up (`door.calls`, `door.asks`), never a
list written into a caller. A module adds a row from its own file. The core ships the calls `manifest`, `turn`, `poke`,
`ask` and the kinds `day`, `post`, `comment`, `letter`, `likes`. The core names no app (§11), so the two kinds whose names
are app ids are added by their own side with the same call: `diary` by the page (`app/scheduler.js`), `peek` by 查手机
(`app/apps/peek/app.js`). A host that loads the core and `life.js` without `scheduler.js` has no `diary` kind: his evening
is then not asked (nothing is made up either). A row may carry `life: '<moment>'` (`sketch`, `post`, `evening`, `reaction`):
his life looks a kind up by the moment of his life it stands for, never by its name. A row's `wait_s` is how long the door
waits for that call or kind (`peek` 180 s).

| Call | Request → answer | When |
|---|---|---|
| `manifest` | `{ v, companion, at, phone: { app, version, doors } }` → `{ v, doors: [version], name, calls: [name], asks: [what], has: { memory, day, mood, later }, limits?, persona? }` | once when he is opened, and after a failed call; never `tools/list`. `persona` is reserved and empty: voice and face are his persona's, Modu has a plain default voice and a still image |
| `turn` | `{ v, id, companion, at, from: 'chat' \| 'app:<id>', text, event?: { app, by, what }, want?, try?, phone, where? }` → `{ v, id, text, mood?, later?: { at }, tags?, inner? }` | she wrote (`text` is her words, exactly) or did something in an app (`event`, the phone's words, never in `text`). `where`: where her chat turn happens, from her message's mark (§5: `scene` for 线下, or any value a caller named); absent is texting, so a resend is the same body. An app turn's `from` already names its app. `quote` (edits 0.1): `{ who: 'her' \| 'him', text, gone? }` when her message quotes one (`text` `''` and `gone` once the quoted message was taken back, deleted or edited); absent otherwise |
| `poke` | `{ v, id, companion, at, reason: 'tick' \| 'she-left' \| 'she-opened', since_last, quiet_until, cap_left, due?, phone }` → `{ v, id, text?, mood? }` | the phone has a reason for him to speak first, after her limits allowed it; no `text` is "nothing", a normal result |
| `ask` | `{ v, id, companion, at, what, context, phone }` → `{ v, id, answer }` or `{ v, id, refused: true, why? }` | Modu would make this up for a card; a refusal is a normal result, kept (record `door/asked.json`), and a phone-started kind is not asked again that day |
| `edit` (edits 0.1, added by `chat-edit.js`) | `{ v, id, companion, at, op: 'recall' \| 'delete' \| 'edit' \| 'his', turn, text, phone }` → `{ v, id }` | she took back, deleted or edited a message of hers, or deleted one of his on her phone (消息操作). Not listed: never sent, and the phone says he was not told. (`turn` here is the id of her turn it is about; the `turn` call's own `quote` field is in that call's row). Every call has a fresh `id` of its own (`e-…`, made by `chat-edit.js`), and its kept body is forgotten once it settles, so a retry never sends older words; one companion's `edit` calls go one at a time, in the order of her actions. It is sent too for a message of hers still marked unsent once it was handed to the door (`extra.modu_turn`: its last try may have reached him); a mind ignores an `edit` for a turn it never received |

**How it grows.** The two sides use the highest door version both list in `doors`; none shared, nothing more is sent
and the call fails with `code: 'version'` (the word `door.version`). A call he does not list in `calls`, or a kind not in
`asks`, is never sent; a name his side does not know is answered `not-supported`. Either way the caller gets
`{ unsupported: true }`: never a thrown error, the chat goes on, and the screen that wanted it says so (`door.unsupported`);
it is not sent again until his manifest is read again. "I cannot" is never `refused`. Unknown fields are ignored and kept
by both sides. `turn` is the one call every mind answers.

**The id.** Every call but `manifest` carries a required `id` made by the phone (`<prefix>-<companion>-<key>`, 8 to 80 of
`a-z 0-9 -`; her chat turn `t-<companion>-<send_date>`, kept on her message as `extra.modu_turn`). His side keeps each id
with its answer for at least 24 hours and gives the same answer to a repeat, so a retried message cannot land twice. An
ask's key: the caller's own (a post: its job), a kind asked once a day: the day, a letter: its id, a comment: the post and the
thread's length (each reply its own id). A retry sends the same body (same `id`, `text` and `at`, the `at` of her message);
only `try` grows (kept on her message as `extra.modu_try`).

**Sending and resending.** While a turn is on its way her message carries `extra.modu_sending`, so a page closed in flight
sends it again after the reload. A failed turn leaves her message unsent (`extra.modu_unsent`) and it is sent again, oldest
first, before anything newer: on her next message, and on the clock's beat (before the 主动 round), **only when it may still
get through** (`retry: true`, or nothing was reached). One that will never get through (`retry: false`: `too-long`,
`bad-request`, `auth`, `version`, …) is never sent again: it stays unsent with why, `extra.modu_door_failed: { code, at }`, and
the messages after it go on. There is no automatic retry on a timer. `door.ready()` settles once the open companion's mind is
known: this device keeps a copy of the binding (prefs `modu-mind-<contact id>`, read at once on open); his record is read too,
and wins: it refreshes the copy, and a record that says `modu` clears it; removing him clears it. Her chat turn, his first
message and his life wait on it.

**Phone facts** (`phone`) hold only: `tz`, `lang`, `her_name`, `screen`, `session`, `since_last`, `cap_left`,
`quiet_until`, `events` (≤ 20 lines of §23), `shared` (§24, shared with this companion). Never: her key, token or
model address, another companion, her own store, her passcode, her look, the cost meter, a device id, her place,
the chat history. The door drops any other key before a mind sees the request (and logs the drop), for every call and
kind, the ones added later too; an ask's `context` holds only the keys its row names. Her text is at most 8000 characters,
an event's line 2000, a whole request 32 KB (`too-long`, never sent).

**Her limits stay on the phone.** 暂停, quiet hours, her cap and the gap rules (§37) are read before a `poke`. A poke takes
the place of the decider and of the message call (no decider call, no invites in door 0.1). While 暂停 is on no `poke` and no
`ask` the phone starts (`by: 'phone'`: `day`, `diary`, `post`, `likes`) is sent; her own turn and an `ask` her tap starts
still go. An answer with `later` books one job (`owner: 'core'`, `kind: 'door-later'`, §26) whose poke carries that turn's id
in `due` and does not count against her cap; her message shows 已读 (`extra.modu_read`). `sideCall` refuses with
`code: 'door'` for a companion whose mind is outside, counted as refused in `calls.list()`. Modu's memory upkeep (§6, §30,
§31) is off for him: while he is open the memory source is the door's, which recalls nothing.

**The envelope is one transport.** An outside mind is reached through a kind registered with `minds.add`; the door has
checked the request before a kind sees it, so a new transport cannot widen what crosses. The MCP transport (`'mcp'`, MCP
over Streamable HTTP) is not built. A companion bound to a kind this phone cannot reach stays outside
and every call fails as nothing reached (`code: 'net'`): the phone never fills in for him.

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `minds.add(kind, make)` | call | `make(config) → mind` | a kind of mind: `'modu'` (built in); a host, a test or a transport adds its own. A kind added twice throws |
| `minds.bind(contactId, { mind, url?, lead? })` | call | → `Promise<config>` | writes his record `mind/config.json` (header §25, writer `door`) when he is open, and this device's copy. Developer-level and per companion: no switch in 设置. No token in it; an address with a name or password in it, or a field named `header(s)`, `auth`, `authorization`, `key`, `api_key`, `secret`, `password`, `cookie(s)`, `bearer`, `credential(s)` (whole names), is refused |
| `minds.of(contactId?)` · `minds.config(contactId?)` · `minds.kinds` | pure | → mind · config · names | `{ id, outside, manifest(req), call(name, req, own) }`; Modu's own when nothing is bound |
| `door.calls.add(name, row)` · `door.asks.add(what, row)` · `.names()` · `.get(name)` | call · call · pure · pure | call row `{ prefix, wait_s, needs?, chat?, bare? }`; ask row `{ by: 'phone' \| 'her', context: [keys], wait_s?, once?, life? }` | the two tables. A name is `a-z 0-9 -`, at most 40; a name or a prefix added twice throws |
| `door.call(name, req, own)` | call | `req` an object or a function giving it → `Promise<answer \| { unsupported: true }>` | the one way through: looks the row up, checks his manifest and the phone facts, hands the request to his mind. Modu's own mind runs `own` |
| `door.turn(req, own)` · `door.poke(req, own)` | call | → `Promise<text>` in reply 0.4 (§7); `''` for nothing | short names for `door.call`; an outside answer is written out as `text`, `[名: 值]` tags, `[心声: …]` and `[emotion: …]`, so `parseReply` and every app's reader stay as they are. Only what the reply format would read as a tag is made quiet in his words (`[名: 值]`, `【名：值】`, `[no-reply]` and its kin: their brackets become `［ ］` / `〖 〗`); every other bracket stays as he wrote it. Tag names and values hold no bracket or line break |
| `door.ask(what, context, own)` | call | → `Promise<{ answer } \| { refused, why } \| { unsupported: true }>` | the same, for a named request; for a card `{ answer: await own() }`. A phone-started kind throws `code: 'paused'` while 暂停 is on |
| `door.forget(id)` (edits 0.1) | call | → boolean | the kept body of a call that did not get through (the retry's "same body") is dropped, so its next try is built anew from her message: 消息操作 calls it when a quote in an unsent turn of hers loses its words, and when she edits or takes back an unsent turn of hers |
| `door.manifest()` · `door.outside()` · `door.asked(what, key)` · `door.resend()` · `door.turnId(sendDate)` · `door.ready()` | call · pure · call · call · pure · call | | his manifest (cached, kept whole); is the open companion's mind outside; the kept result of an ask; send what is unsent, oldest first; her chat turn's id; settles once his mind is known |
| `ModuLife.refused(day?)` (life) | call | → `Promise<{ refused, why, at } \| null>` | his mind refused to give that day (the word `door.refused.day`); his day record also carries `refused: { why, at }` (writer `door`), for a screen that draws his day |
| `lead(part)` (§27) | pure | | his record first, then `settings.lead`; parts `first`, `memory` and any kind's name; for an outside mind `'theirs'` or `'off'`, never `'modu'` |
| `turn(told, { app?, said?, by? })` (§1) | call | | the app's id, her own words, `by: 'phone'`, for the door's `turn` |

Event `door` `{ op: 'manifest' | 'sent' | 'failed' | 'refused' | 'unsupported' | 'dropped' | 'bound', call, id, what? }`
(`dropped`: phone keys off the allow-list, `keys`). Counted in 用量 as `door-<call>` (`door-turn` from chat is a chat turn;
`calls.note`, §37). Jobs: `owner: 'core'`, `kind: 'door-later'` (§26). Records in his folder: `mind/config.json`,
`door/asked.json` (writer `door`). Words: `door.unsupported`, `door.refused.day`, `door.refused`, `door.version`,
`door.memory`.

**His chat draws the door's word on her turn, as the phone's** (`app/screens/chat.js`). A door version not shared
(`code: 'version'`, kept as `extra.modu_door_failed`) is `door.version` under her message in place of 消息发送失败, also after
a reload. A `door` event `{ op: 'unsupported', call: 'turn' }` during her turn is a grey line `door.unsupported`; a `door`
event `{ op: 'refused', call: 'turn', why? }` (`why` at most 200 characters) is a grey line `door.refused` with his why, or
`chat.door.refused` with none. Never his bubble, never a toast; the two grey lines are drawn as they happen and not kept in
her chat. A card's turn sends no `door` event, so a card never shows one. `door.turn` emits that `refused` event and gives
the turn back as `''` (her message reads 已读). The typing sign is his whose turn is on its way: another companion's chat
never shows it.

## 39. The 广场: items and lists (plaza 0.1, provisional)

An **item** is one JSON file, `<id>-<version>.modu.json`: a label and a `package`. A **list** is one JSON file at
an address. Formats `modu-item/0.1` and `modu-plaza/0.1`; both only grow, and a reader keeps every field it does
not know. A reader **refuses** a `format` whose first number it does not know, a `fingerprint` prefix, a
`requires` name or a `needs` name it does not know; it takes the **stricter** reading of a `state` or `rating`
it does not know; everything else unknown it passes over and keeps. Other tools write only under `x`.

### The item

| Item field | Meaning |
|---|---|
| `format` · `id` · `kind` · `version` | `modu-item/0.1`; the id (never changes; `modu.<kind>.*` ours, `x.<maker>.*` others, `card.*` never); `look` \| `play` \| `app` \| `game` (reserved: `stickers`, `honor`); `1.0.0` |
| `title` · `words` · `notes` | language maps `{ zh, en?, … }`: the name · a line about it · what changed in this version |
| `author` · `terms` · `licence` | the author line · the terms line · optional SPDX id |
| `fingerprint` · `size` | `sha256:` of the package's canonical text (keys sorted, no spaces, UTF-8) · its bytes. The label is at most 200 KB |
| `min_modu` · `requires` | the oldest Modu that can use it · contracts it cannot work without (`look/0.4`); an unknown name is refused |
| `needs` · `wants` | what it asks to touch (`[]` for `look` and `play`); an unknown need is refused · needs it can live without; an unknown one is passed over |
| `rating` · `tags` · `preview` | `all` \| `mature` (unknown = `mature`) · words for sorting · a `data:` picture |
| `with_him` | `{ seat: plays \| helps \| watches, ask, without: wait \| stand-in \| closed }`; required for `game` |
| `state` · `reviewed_by` · `report` | reserved: `listed` \| `pending` \| `removed` (unknown = not installed) · who checked it · where to report it |
| `links` · `replaces` · `signature` | reserved, passed over |
| `x` | other tools' own data, by tool name; never read, always kept |
| `package` (`look`) | `look { skin, night, bubble, font, sticker, wall }`, `wall`, `css` (cleaned by §14 every time it is applied); reserved: `wall_night`, `home`, `kaomoji`. `look.wall` is `''` or `room` (the built-in room picture); her own picture rides in `wall`. A look 0.6 package also carries `files`, `font`, `icons`, `icon_render` (below) |
| `package` (`play`) | `book` (a 世界书), `state` (§29 declarations), `start` |
| `package` (`app`, `game`) | `html` (one page, run in the closed box), `icon { view, d }` |

| `ModuPlaza` | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `check(item, { modu? })` | pure | → `{ ok, why[], kind, mature, preview }` | the label checks; `why` names each failure (`format`, `id`, `id-ours`, `id-reserved`, `kind`, `kind-later`, `version`, `title`, `words`, `notes`, `author`, `terms`, `fingerprint-prefix`, `fingerprint`, `size`, `too-big`, `label-too-big`, `min-modu`, `requires`, `needs`, `wants`, `with-him`, `state`, `package`, `picture`, `address`, `css-too-long`, `key`: a `__proto__`, `constructor` or `prototype` key anywhere, `shape`; for look 0.6: `file`, `font`, `font-too-big`, `icon`, below); `modu`: the running Modu (the page's `<meta name="modu-version">`), passed in, since the core reads no page (without it `min_modu` is not compared); `mature`: show the plain line first; `preview`: the preview is a real picture. `check` passes `look` only (`kind-later` for the others; an `app` or `game` is checked by `checkBox`, below) |
| `canonical(pkg)` · `fingerprint(pkg, { own? })` | pure · call | → string · `Promise<'sha256:…'>` | the canonical text (throws `package` on `null`, a fraction, a non-ASCII key). A fraction written with a zero (`1.0`) is read by a page as the whole number `1` and by Python as a fraction, so the two texts differ: a package holds whole numbers written without a point; the fingerprint with `crypto.subtle`, or the page's own SHA-256 where there is none (`own: true` forces it) |
| `parse(text)` · `isItem(json)` · `file(item)` | pure | → item · boolean · `{ name, text }` | a file's text as an item (over the largest cap plus 200 KB: `too-big` before it is read); the importer's sign of an item; the file to save |
| `fromLook(snapshot, { title, author, terms, maker?, name? })` | call | → `Promise<item>` | a saved look (§14) as an item, id `x.<maker>.look.<name>` (`me` and the snapshot's id when what she typed has no a-z or digits) |
| `lookFields(pkg)` | pure | → `{ skin, night, bubble, font, sticker, wall }` | what a look package draws: a value this Modu does not know as its default |
| `install(item, { lookApi, current, apply, from?, granted?, contact?, beforeName?, packName?, modu?, fit?, dropOldest? })` | local | → `Promise<record>` | `lookApi` (ModuLook) and `current` (the look in use now, the page's 美化 state) are required. Refused with `error.code`: `refused` (`why`) when `check` says no; `room` (`drop`: the saved looks it would push out of 我的外观) unless `dropOldest`; `full` (storage) and `store` (the record not written), after which her look is back as it was. Shrinks a wallpaper over 900,000 characters with `fit` before anything is saved, saves 安装前, puts the pack on through ModuLook (`setUserCSS(css, { pack: true })`, `saveLookSnapshot`, `useLookSnapshot`) and hands the fields to `apply`, writes the `plaza` record |
| `room(item, { lookApi })` | local | → `Promise<{ adds, drop[] }>` | how many saved looks an install adds, and which of hers (the oldest) it would push out |
| `remove(id, { current, apply, forget? })` · `setOn(id, on, { current, apply, modu? })` · `installed()` · `get(id)` | local | → `{ removed, restored }` · record · record[] · record | undo: 安装前 comes back when the pack is still the look in use, else her look stays and only the record goes (`forget`: its saved look goes too, as 撤销 does); switch; list; one |
| `recordId(id)` · `version` · `FORMAT` · `TYPE` · `CAP` · `LABEL_CAP` | | `'0.1'`, `'modu-item/0.1'`, `'plaza'` | record id = the id with `.` as `_`; the caps by kind |

**The pictures a pack's CSS may carry.** `install` and `setOn` wear a pack's `css` with every `url()` cut but a quoted,
lower-case `data:image/png;base64` picture whose bytes are a PNG, and with it every escape (`\`), `image-set()`, `src()`,
`@import` and `@font-face`, before ModuLook cleans it. This holds for every pack: ours, another maker's, one she imports. The
item is kept as it came; only what is worn is cut. A pack's wallpaper does not ride in its CSS: it has its own field,
`package.wall`, checked as a picture by its first bytes (PNG, JPEG or WebP). The cleaner's pack rule is PNG only too, so a
saved look whose CSS holds a non-PNG `data:` picture is worn without that picture, and kept.

### look 0.6: one font and tile icons, as data

A look package can carry one WOFF2 font and PNG icons for the tiles, as files, worn by `app/look.js` (§14), never by CSS of
the pack's own. `SPEAKS.look` is `[0, 6]`; the item format stays `modu-item/0.1` and the plaza 0.1.

**Whether a package is a look 0.6 package is decided once, by one positive test: its item is a `look` whose `requires` list
holds a text written plainly as `look/0.N`, N 6 or more, with no leading zero (`look/0.6`, `look/0.7`).** One parse reads each
`requires` entry for both this test and the `requires` check, so they cannot disagree: an entry it reads as look 0.6 or later
by number that is not written plainly (`look/00.6`, `look/0.06`, a list inside the list) does not make the package look 0.6
and is refused by `requires`. Only a look 0.6 package is read by the 0.6 code. Every other package takes the look 0.5 reader's
path untouched, whatever its `files`, `font`, `icons` or `icon_render` hold (to it they are unknown fields, kept as they came):
`check` gives it the base's verdict and reasons, and nothing in its files is ever worn, tried or shown (`itemAssets` is `null`;
the install sheet shows no font licence line). Font or PNG bytes such a package holds in fields the look 0.5 reader does not
know are stored in her `plaza` record as they came, unread: bounded only by the item cap (bytes inside the package) and the
label cap (label fields), they ride whole in her backup (`my-phone/plaza/<id>.json`), and a backup kept on a home server would
carry them; a restore writes the record back unchecked, and nothing in it is worn.

| Package field (look 0.6) | Meaning |
|---|---|
| `files` | the declared list `{ "<name>": "data:<type>;base64,…" }`. A name is `^[a-z0-9][a-z0-9-]{0,40}\.(woff2\|png\|txt)$` (no path, lower case), and its ending fixes its type: `.woff2` → `data:font/woff2;base64,`, `.png` → `data:image/png;base64,`, `.txt` → `data:text/plain;base64,` |
| `font` | `{ file, name, version, licence, licence_file, source?, origin_sha256?, subset? }`: the one `.woff2` in `files`, its own name, version and licence, its licence text (a `.txt` in `files`), where it came from (plain text, no scheme), the SHA-256 of the release it was cut from, what the subset holds |
| `icons` | `{ "<id>": "<name>.png" }`, `<id>` one of `ICON_IDS` |
| `icon_render` | `smooth` (default) · `pixel` (`image-rendering: pixelated`) |

**A pack that means its font and icons to be worn carries `requires: ["look/0.6"]`** (or a later look 0.x, written plainly),
so an older Modu (look 0.5) refuses it with `requires` and never wears it half drawn. One that leaves it out is an ordinary
look package: its CSS and choices are worn, its files never.

**The caps, each counted one way.** The font and icon caps count **the file's own bytes** (decoded), worked out from the
length of its base64 before anything is decoded: one font per pack, at most 1.5 MiB (1,572,864 bytes, `font-too-big`); each
icon at most 12 KB (12,288 bytes) and 128×128 px; all icons together at most 384 KiB (393,216 bytes; with 26 ids at 12 KB
each the sum is 312 KiB, so this cap binds only if the list grows); a text file at most 16 KB. The look cap is 3 MB
(3,145,728 bytes) of **the package's canonical text in UTF-8** (base64 included). Nobody raises a cap. A base64 text longer
than its cap allows (`ceil(cap / 3) × 4` characters) is refused by its length before its alphabet is read, so a record
restored with a file of tens of megabytes (the restore door has no size cap of its own) is refused, never thrown on.

**`check` reads the files itself** (`files` is not under the no-code rule: a licence text holds addresses, a font's bytes are
not words). `why` gains:

- `file`: a name with a path or an ending not on the list; a name `font` or `icons` gives that is not in `files`; a file in
  `files` that nothing names; in a look 0.6 package, a `data:` text that is not a picture anywhere else in the package (any
  other package is not read for this).
- `font`: not WOFF2 by its header (the signature `wOF2`, a TrueType or CFF flavour, the header's length equal to the file's
  bytes, a table count of 1 to 64, the reserved field 0, the compressed size inside the file); a table directory, read without
  decompressing anything, that names an `SVG ` table (glyphs drawn as SVG documents: refused as an SVG icon is) or a bitmap
  glyph table (`sbix`, which may hold JPEG or TIFF glyphs, `CBDT`, `CBLC`, `EBDT`, `EBLC`: picture decoding through a font),
  runs past the file or holds a length that does not fit; two fonts; a `font` label without its name, version, licence or
  licence file. `COLR` colour glyphs, the font's own vector layers, are not refused.
- `font-too-big`.
- `icon`: not a PNG by its 8-byte signature, IHDR first with 1 to 128 px each way, IEND last, its chunks walked by their
  lengths to the IEND without running past the end, each chunk's CRC-32 right (WebKit draws a PNG whose CRC is wrong); an
  animated PNG, one with an `acTL`, `fcTL` or `fdAT` chunk, since a tile on her home screen does not move; an interlaced PNG
  (IHDR's interlace byte not 0: a 128 px tile gains nothing from Adam7); over 12 KB; an id not in `ICON_IDS`; over 384 KiB in
  all; an `icon_render` nobody knows.

**The page's own engine is the second reader.** Before `install` saves anything it asks `lookApi.tryFont` (the engine loads
the font, its sanitiser runs) and `lookApi.tryIcon` (not interlaced, the image data inflates whole, each row's filter byte 0
to 4, then decodes), and one that fails refuses the install (`refused`, `font` or `icon`) with her look untouched. A `lookApi`
without them (a self-builder's ModuLook 0.5) is not asked, and wears the pack without its font and icons. Every other door (a
restored record, a saved look, `setOn`, boot) goes through §14's rule, which loads the font and decodes each icon again before
either is put on the page.

**The icon rule (a seam).** A tile's icon is `svg.ic > use[href="#i-<id>"]` inside the tile's `i`, in a `button.app` inside
the home screen `#s-home`: the dock and page 1 (`app/index.html`), page 2 (`app/screens/home.js`, from the registry). The
seam is the home's markup, not every `.app` in the phone: another screen's tiles never wear a pack's icon (查手机,
`app/apps/peek`, draws his phone's tiles and dock with the same markup on its own screen). `ICON_IDS` are the ids a pack may
replace, the tiles drawn today: the dock `chat video book gear`; page 1 `body palette sound box`; page 2 `moments diary mail
album music bag food wallet cal check peek archive game gomoku plaza house smile weather`. A control (back, plus, lock, the
status bar, the chat's own buttons) and a boxed item's own icon are never replaced: the rule is under `#s-home .app` only.
ModuLook draws each icon, once it has decoded, as the background picture of that `svg.ic` (`:has(> use[href="#i-<id>"])`),
hides its `use`, and writes nothing into the tile; a tile the pack has no icon for keeps its line icon in the pack's colours.
An engine without `:has` (Firefox before 121) drops both rules and shows the line icon.

**线条, the 细线 set (grows the rule, changes nothing in it).** `app/index.html` carries Modu's own line drawing of each id of
`ICON_IDS` as `<symbol id="l-<id>">` (viewBox 0 0 24 24, stroke width 1.3 of its own; its stroke colour, fill and caps come
from `svg.ic` as the `i-` symbols' do, so whatever colours a tile's icon colours it; the one filled shape, a stone of 五子棋,
is `currentColor`). A home tile whose id has one carries `<use class="ln" href="#l-<id>"/>` after its `use[href="#i-<id>"]`,
which stays where it was and stays the seam; `app/layout.css` shows the `ln` one and hides the other
(`#s-home .app > i > svg.ic:has(> use.ln) > use:not(.ln)`, inside `@supports selector(:has(a))`; `use.ln` is hidden outside
it, so a browser that cannot read `:has` draws the `i-` symbol only, never both). So 线条 and the empty icons part both draw
the 细线 set on the home, and a pack's icon or a sticker hides both. A tile whose id has no `l-` symbol (a 开发中 tile drawn
with a fallback such as `i-dots`) keeps its `i-` drawing. Every other screen's glyphs (bars, buttons, 查手机) are the `i-`
symbols, untouched. A self-builder's home without `use.ln` draws the `i-` symbols. The 26 `l-` drawings were drawn for Modu;
their paths are its own, and no icon library was used.

| `ModuPlaza` (look 0.6) | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `itemAssets(item, { modu? })` | pure | → as `assets`, or `null` | what ModuLook may wear from an item: `assets(item.package)` for a look 0.6 package that the whole `check(item, { modu })` accepts, `null` for any other whatever its package holds. ModuLook and `install` use this one. A record the install door would refuse, for its files or any other reason (`requires`, its fingerprint, size, label, state, `min_modu`), wears no font and no icon at any door, a restored backup's included; what such a record's CSS does is not changed |
| `assets(pkg)` | pure | → `{ font: { data, name } \| null, icons: { id: data }, render }` or `null` | what ModuLook wears from a package; `null` when it has none or its files fail `check`'s reader (asked again whenever a record is read from her store: a restored backup is never trusted as it came) |
| `wornCSS(css)` | pure | → `{ css, cut }` | the css a pack is worn with (the rule above) and how many parts were cut: the trial bar counts these with what the cleaner then drops |
| `ICON_IDS` · `FILE_CAPS` · `SPEAKS` | | | the ids above; `{ font, icon, icons, iconPx, text, fontTables }`; `{ look: [0, 6] }` |

`install` passes `packId` (the record id), `packFp` (the package's fingerprint) and `assets` to `setUserCSS` for a look 0.6
package that carries a font or icons (`''` for any other), and calls `lookApi.packStored(id)` in a `finally`, whatever
happens (the record written, a refusal, a throw from her page's `apply` or from `back()` inside the undo). `setOn` does the
same, and passes `assets` only when its caller gives `modu` (the page's version, as for `install`): its record is read from
her store and `itemAssets(item, { modu })` has confirmed them; without `modu` it passes `packId` and `packFp` only, and nothing
of its font or icons is worn before ModuLook's read of the store has confirmed the id and the fingerprint. `remove` calls
`lookApi.forgetPack(id)` when the record goes. **The install sheet** shows, under her terms line, 字体「{name}」{version}，{licence}，许可全文随包
(`beauty.pack.font`). **The trial bar** (`app/screens/look.js`) counts what the pack rule cut (`wornCSS`) and what the cleaner
then drops, with its existing line (`beauty.pack.done.cut`). A font lives and travels only in the `plaza` record (§13);
`localStorage` holds only the record id.

**The content policy.** The page (`app/index.html`) carries no content security policy, and nothing in the repo serves one
with it; the Android shell's WebView sets none either, and a `data:` URL never reaches its `shouldInterceptRequest`. A
FontFace from a buffer fetches nothing. So the font and the icons need no policy line today. If a policy is ever added to the
page it needs `img-src data:` for the icons (the wallpaper needs it already) and nothing for the font.

**Where the names live.** The core puts only `ModuCore` on the global. So `app/core/look-pack.js`, joined after `api.js` and
built on `ModuCore`'s public face only, adds the one member `ModuCore.plaza` (only when the core has none), and the page gives
it the name `ModuPlaza`: `app/plaza.js` sets `window.ModuPlaza` first, to the same members plus the list's (below), and
`app/look.js` sets it to the same object when it is not set. A core without it (a self-builder's own) leaves both unset, and
美化 then shows no 导出 or 导入美化包; every page use is behind that check.

### Installed looks

Installed items: her store (§24), record type `plaza` (`item`, `from`, `on`, `granted`, `before`, `contacts`, and `look`: the id
of the saved look the pack became), the record header (§25) with `writer: 'plaza'`, carried by backup (§13). An installed look
lives in `modu-look` and `modu-css`, so safe mode (§15) leaves it out. The importer (§1 `stageImport`) reads an item file
through its file-kind hook: the page's 美化 part adds the kind `look` (`stageImport.addKind`), which takes any JSON whose
`format` starts `modu-item/` (`*.modu.json`, or with `.txt` after it) into `report.items`, refuses one `check` says no to (with
its first reason in her words), and installs it on her yes. 美化 › 我的外观 has 导出美化包 on a saved look and 导入美化包, with
移除美化包 on the saved look a pack became. 搬家's yes for an item file opens the same install sheet.

**The trial.** After an install the page asks 保留 / 撤销 in a bar outside `.phone`, in its own shadow root (a pack's rules all
sit under `.phone`, so none reaches it), last in the page. Without 保留 the pack comes off after 30 s, also after a reload
during the trial (`localStorage['modu-pack-pending']`). The bar says so in words she sees ("30 秒后自动撤销，点「保留」留下",
`beauty.pack.trial.*`), the number counting down. The time left is a bar that empties and a number of seconds, both CSS
animations of the bar's one element (the page keeps no timer of its own, §37): `--modu-pack-left` and `--modu-pack-s`,
registered once for the page with `CSS.registerProperty` (without it the line says the 30 秒 without counting, and the trial
ends on the line's own transform animation). The end of `modu-pack-drain` ends the trial, and the one clock's beat
(`ModuCore.clock.on`) is the backstop: the beat ends the trial only when the animation's own time has run out (or, when that
time does not move, two beats late), never before the number does. A screen reader hears the time when the bar appears (the
live line is put in empty and filled on the next frame) and once more 10 s before the end, never every second. One trial at a
time: a new install sheet first ends a trial that has not ended yet. An automatic end keeps the pack as a saved look and says
so in a sheet. While a pack's CSS is on, 5 quick taps in the top strip of the phone, by place, open safe mode
(`ModuSafe.enter`).

**A pack's CSS** is kept with `pack: true` in `modu-css` (and `cssPack` in its saved look), and
`ModuLook.cleanCSS(text, { pack: true })` then also cuts every `url()` that is not a PNG `data:` picture, the page's own files
too; her own CSS is cleaned as before. ModuLook also gives `MAX_LOOKS` (20).

Not built yet, shapes fixed here: `play` cards and the picture card.

### Lists, sources and the 广场 tile

A **list** is one JSON file, `modu-plaza/0.1`: `source { id, name, by, terms, report }`, `updated`, `items` (one line per item,
newest version only: the label of an item without `package`, plus `package_url`, `preview_url`, `added`, `changed`; a removed
item stays as `{ id, state: "removed", why }`), `next` (the next page or `null`), `api` (what a server offers beyond the list;
`search` is read, any other name passed over). A reader does not read a list `format` whose first number it does not know (the
last list kept stays), passes over a line's unknown fields (`older`, `shots`, `stats` and the rest), and **holds every address
in a list to the list's own origin** (a line's file, its picture, `next`, `api.search`; anything else is dropped with its line,
or draws no picture).

Ours is `app/plaza/list.json`, beside Modu (same origin, no CORS), source id `modu`; a released `id@version` never changes.
Another source is added by address (`https://`; `http://` only for this machine: `localhost`, `127.0.0.1`, `[::1]`) and needs
CORS; its lines may carry only `x.*` ids and its `source.id` may never be `modu`. **The list line wins:** a file that disagrees
with its line on `id`, `kind`, `version`, `needs`, `wants`, `requires`, `rating`, `with_him`, `fingerprint` or `size` is
refused.

**The network.** Every fetch is `no-cache`, with no referrer and no body; a redirect is refused outright, on every origin
ours included; one that has not answered in 15 s (`WAIT_MS`) is given up (`timeout`), and the tile says so for that source
while the others go on. A fetch to another origin carries no cookie. A fetch whose address, resolved, is on the page's own
origin carries the same-origin credentials, as every other file of Modu does, so a site behind a login (Cloudflare Access)
reads its own list and files: our list and its item files, and also a source she added on the page's own origin under
another address. Which origin is the page's is decided at the fetch itself, from the resolved address and
`location.origin`, never by a caller's flag. **When lists are read:** with the tile closed, only ours, when the page opens and
then at most once an hour; a source she added is read only when she opens the 广场; in safe mode nothing is read until she
opens it. A line's picture is asked for with `crossorigin="anonymous"`: one on the page's own origin carries the same-origin
credentials (so our pictures load behind the login), one on another origin carries no cookie. The only words of hers that
ever leave are what she types into a source's search box, and the box says so, naming the source, before she submits.

**Our list in the core.** A `modu.*` item installs only when its exact `id@version` is in the core's built-in map (`OURS` in
`app/core/look-pack.js`) with its package's fingerprint **and its label's print** (SHA-256 of the canonical text of the item
without `package`), so a released package cannot be worn under another id, version, title, author or words. The map only
grows: an older released version stays in it.

`app/plaza.js` (a page script, loaded after `core.js` and before `look.js`) gives `window.ModuPlaza` first: every member of
`ModuCore.plaza`, the same functions, plus the members below; `look.js` then leaves it as it is. Without a core `plaza` it sets
nothing. The 广场 tile reaches the list only through these; it makes no fetch of its own.

| `ModuPlaza` (lists) | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `readList(json, address, { ours? })` | pure | → `{ ok, why, format, source, updated, entries[], dropped, over, api, next }` | reads a list (`over`: lines past a page's 200, counted and not read): `why` `shape` · `format` · `source` · `pretend` (a list from elsewhere calling itself `modu`); an entry is `{ line, url, preview, removed, ours, later }` (the line as it came, its file's and picture's addresses on the list's origin); a line that cannot be read, or uses a prefix its source may not, is dropped and counted |
| `agree(line, item)` | pure | → names that disagree (`[]`) | "the list line wins" |
| `sources()` | local | → `Promise<record[]>` | ours first (`id: 'modu'`, `builtIn`), then each added one |
| `fetchList(rid, { force? })` | call | → `Promise<{ source, list, fresh, error }>` | without `force` at most once an hour (`due(record)`); every page, up to 20 pages of 1 MB and 200 lines each. What is kept is the lines' known fields with whole addresses, at most `STORE_LINES` (1,000) lines and `STORE_CHARS` (512 K characters), a line's own `data:` picture only up to 16 K; past that a line is counted (`over`), never called unreadable. On a failure (`offline` · `reach` · `timeout` · `http` · `too-big` · `shape` · `format` · `source` · `pretend`) the last list kept comes back with `error`; never throws. Its write is a change to the record as it is then (re-read under a lock), so a slow read never overwrites `got` or `seen` |
| `view(record)` | pure | → readList's shape, plus `more` | the list kept for a source, read again (every address checked again) |
| `addSource(address)` · `removeSource(rid)` | call · local | → `Promise<record>` · `Promise<boolean>` | refused (`error.code`): `address` (not http(s)) · `have` · `ours` · and `fetchList`'s reasons. Removing a source keeps what she added from it |
| `search(rid, q, kind?)` | call | → `Promise<entry[]>` | the source's `api.search?q=…&kind=…` (what she typed, nothing else); a source without it gives `[]` |
| `fetchItem(entry, { progress? })` | call | → `Promise<{ item, file }>` | the file at the line's address, under the kind's cap plus 200 KB, parsed and held to its line (`line`, with `fields`); `removed` for a removed line. `file` is a `File` named `<id>-<version>.modu.json`, for the importer. `progress(got, total)`: told as the body arrives (`total` 0 when the server does not say); with it, `WAIT_MS` is a wait with nothing arriving, and the whole file has `TOTAL_MS` (120 s: a line that trickles cannot hold it open; `within`: a shorter whole limit). `signal`: an AbortSignal that stops it (`cancel`) |
| `markGot(rid, id, version)` · `state(entry, source, installed)` | local · pure | → · `{ installed, update, elsewhere }` | she added it from this source; what an entry is to her: hers from this source, an update from the source it came from (a higher version, another fingerprint), or the same id she has from elsewhere (shown apart, never replaced without asking) |
| `unseen()` · `markSeen()` | local | → `Promise<{ [rid]: ids[] }>` · | ids listed and not seen when she last opened the 广场 (the 新 dot) · she has seen them now |
| `LIST_FORMAT` · `SOURCE_TYPE` · `OUR_LIST` · `WAIT_MS` · `STORE_LINES` · `STORE_CHARS` · `lists` | | `'modu-plaza/0.1'`, `'plaza-source'`, our list's address, 15000, 1000, 524288, `'0.1'` | |

Sources live in her store (§24), record type `plaza-source`, one per source: `{ id, address, builtIn?, name, last: { at,
format, source, updated, api, lines, dropped, over, more }, tried, seen, got }`. **The tile** is the reserved page-2 id `theme`
(`app/apps/theme/`, a normal built-in app, words `plaza.title` = 广场; `app.theme` is unused while it is there). One tap:
`fetchItem`, then the importer (`ModuCore.stageImport([file])` and `stageImport.apply`), whose 美化包 kind opens 美化's own
install sheet and trial: formats enter only through the importer. `watch` reads our list when the page opens and at most once
an hour after (nothing in safe mode), and puts the count of unseen ids on the tile (`ctx.badge`); opening reads every list side
by side (`force`), marks those rows 新 once, and clears it. Offline, the last list shows. In safe mode the tile opens and adds
nothing.

**Tabs, a 美化包 seen before it is added, the packs she added in 美化 (grown, nothing renamed).** The tile draws tabs 美化 ·
应用 · 游戏; an item's `kind` decides its tab (`look` 美化; `game`, `play` 游戏; `app` and any other 应用; a removed line without
`kind` by its id, `modu.<kind>.…` or `x.<maker>.<kind>.…`), the apps and games she installed under theirs, a source's search
answer filtered to the tab. A tab with nothing says so in one line (`plaza.tab.none.<tab>`). The list format is unchanged:
`kind` is on every line. A 美化包's row, its 添加 and its 更新 open its sheet: `fetchItem`, `check`, then `ModuLook.preview`
(§14) by day and night, home and chat, its words and the terms line, then 换上 / 只添加到美化 (an installed one: 去美化里换上).
Nothing is added until she taps; then the same file goes to the importer with `stageImport.apply({ items, how: { seen: true,
wear, from: { source, way: 'list' } } })`, and 美化's kind puts it on (`install`, no install sheet; a pack worn before is taken
off first, 安装前 kept as `before`) or keeps it (`add`). Modu's own (`modu.*`) goes on with no trial; one that is not Modu's
own keeps the 保留 / 撤销 bar and its 30 s undo (after 换上 here, and at every wear from a 美化 tile until she keeps it with
保留), and its undo takes it off and keeps it in 美化. 导入美化包 and 搬家 keep the install sheet and the 30 s trial. In 美化
each look record is a tile beside the skins (its picture the item's `preview`, else a small preview): one tap wears it
(`setOn(id, true, { before })`), a tap on a skin while a pack is worn takes it off (安装前 comes back whole), the worn tile's
sheet has 换回之前的样子 and 移除 (`remove(id, { forget: true })`), and 我添加的美化包 lists them all; in safe mode the tiles open
their sheets only (换回, 移除). What she wears is one fact kept by the page (§14, `modu-pack-worn`).

| `ModuPlaza` | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `add(item, { lookApi?, from?, modu? })` · `adds` | local | → `Promise<record>` · `'0.1'` | keeps a look as one of hers without wearing it: the `plaza` record with `on: false`, no 安装前, no saved look (`look: ''`); `setOn(id, true)` wears it then. Refused (`error.code`): `refused` (`why`), `on` (a record of the same id is on: an update of it goes through `install`), `store`. Over a record of the same id that is off, the new version takes its place and the old version's saved look goes |
| `install(item, { …, before? })` · `setOn(id, true, { …, before? })` · `room(item, { …, before? })` | local | as before | `before`: the id of a saved look the page keeps as 安装前. When it is there, it is the record's `before`: the call saves no 安装前 of its own and removes none (an undo inside `install` removes only what it made). Without it, the call keeps its own 安装前 |

**parts 0.1: a look that carries only some parts (grown, nothing renamed).** A look package may carry `parts`, a list from
`style`, `font`, `icons`, `bubbles`. It is read only in an item whose `requires` holds `parts/0.1` (or a later 0.x) written
plainly: one positive test, as look 0.6's; `SPEAKS` gains `parts: [0, 1]`, so an older Modu refuses such a pack with
`requires`, and a contract read as parts that is not written plainly (`parts/00.1`) is refused with `requires` here too.
Every other package is a full set on its old path, whatever a `parts` field in it holds (an unknown field, kept). `check`
refuses with **`parts`** a list that is not a list, is empty or longer than 16, holds a name that is not a lower-case word,
names one twice, or names none of the four; a name it does not know is passed over and kept. What each part carries:
`style` the package's `skin`, `night`, `wall` and `css`; `font` its look 0.6 font; `icons` its look 0.6 icons; `bubbles` its
`look.bubble` and `look.frame` (a frame Modu draws, §4; a `frame` that is not a short lower-case word is `parts`). A part it
does not list is never worn from it: `itemAssets` gives the font only for `font` and the icons only for `icons`, and
`install` / `setOn` put on her current look's fields for every part the pack does not carry (its saved look is made again at
each wear, so her other parts stay). A pack with parts and no `style` is never worn whole: `install` and `setOn(id, true)`
refuse it with the code `parts`; the page keeps it with `add` and wears each part from 美化's rows (§14 look 0.8), or from the
广场's 换上. A list line may carry `parts` (copied from its package) for the row's 含 风格 · 字体 · 图标 · 气泡; the sheet reads
the package it fetched.

| `ModuPlaza` (parts 0.1) | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `partsOf(item)` | pure | → names \| `null` | the parts a pack carries, in `PART_NAMES`' order; `null` for a full set |
| `package.font.covers` · `.original` · `.makers` | | `'latin'` · text · text | a font that covers Latin letters and digits only (an English font: 美化 wears it in front of the 字体, §4 `"Modu Pack Latin"`); the font's original name and its makers, for the credit its licence asks (美化 shows them on the pack's sheet). Read as label text: no address, no code (`check` unchanged) |
| a line's `parts` · `covers` | | names · `'latin'` | copied from the package when the list is made, so 美化 lists Modu's font packs without fetching one (hints only: the fetched file decides) |
| `PART_NAMES` | | `['style', 'font', 'icons', 'bubbles']` | |

### The closed box

An item of kind `app` or `game` is one HTML page (`package.html`, `package.icon { view, d }`) run in **the box**, `app/box.js`
(`window.ModuBox`, box 0.1), loaded after `plaza.js` and before the page's screens: **two frames**, each an
`<iframe sandbox="allow-scripts">` (nothing else in `sandbox`), `allow=""`, filled by `srcdoc`. The outer one is ours
(`shell(html)`): it holds none of the item's code, its page starts with `OUTER_RULE` (`frame-src 'none'`, so the engine refuses
every navigation of its child frame before a request leaves), and it relays messages. The inner one is the item's page,
starting with the content rule `RULE` (`default-src 'none'`; inline script and style; pictures, sound and fonts from `data:` and
`blob:` only; `connect-src`, `form-action`, `base-uri`, `frame-src`, `worker-src`, `object-src` all `'none'`). An attempt of the
item to go elsewhere (`location.href`, `location.replace`, a meta refresh, a link; a form is refused by its sandbox) is a
violation of the outer frame's rule or a second load: the outer frame removes the item's frame and says `{ shell: 'left' }`, and
the phone closes the box and switches the item off (`on: false`, its tile 开发中) with the line `plaza.box.left`. On Chromium,
WebKit and Firefox no request of such an attempt was measured reaching a server.

**In 0.1 the box runs only our own items.** An `app` or a `game` installs, updates, is a tile and mounts only when its id is
ours (`modu.*`) and the core's frozen list of ours knows its `id@version` with its package's fingerprint and its label's
print. The frozen list and our shelf hold looks only, so no `app` or `game` installs or runs yet. Anything else is refused by every path (a direct `ModuPlaza` call, the importer, a list, an update, a restored backup
or a record already in her store, which `box.js` checks again before it registers or mounts one, and a page's own
`ModuApps.register({ box: true })`, which `box.js` takes away), and she reads why (`plaza.box.bad.not-ours`,
`plaza.box.bad.id-ours`, `plaza.box.not-ours`). The picture card and its QR are not built; when they are, they enter through
the importer. A `look`, a `play` card and other data kinds keep their own rules; no field of theirs is put into a boxed page
(the page is the item's own `package.html`; `hello` carries the skin's colour values as strings, never as markup).

**The guard: a second net, not a wall.** A content rule does not govern every way out: Chromium sends WebRTC's STUN and TURN
packets to any host an `RTCPeerConnection` names whatever `connect-src` says, and enforces no `webrtc 'block'`. The item's
page carries, second after the content rule and before its code, `x-dns-prefetch-control: off` and a script that defines the
`RTC*` and `WebTransport*` globals away, switches shadow roots off, and removes (a MutationObserver, with its own references
to the DOM methods it calls) every frame, object or embed the item adds and every preconnect, prefetch, prerender and
speculation-rules element. **On Chromium an item's script can undo the guard**: as measured, a declarative shadow root in the
item's own markup while the page parses, a replaced `Function.prototype.call` and a replaced `addedNodes` getter still undo
it. These keep the box closed to items not ours. WebKit and Firefox sent nothing on any of the measured ways. On Firefox no
WebRTC packet reached a listener even with the box open, so those rows show the engine refusing, not the box. Measured with a
passive TCP and UDP listener on a loopback host chosen at random each run (never in 127.0.0.0/24), and nothing more is claimed than the ways measured. Not measured: a DNS lookup itself
(the listener sees sockets, not the resolver), and any way not named.

**The message protocol `box/0.1`**, `postMessage` only, answered only when `event.source` is the outer frame the phone made,
which relays (as `{ box: message }`) only what came from its own inner frame; the phone's messages go to it as `{ to: message }`.
Phone to box, once it has loaded: `{ modu: 'box/0.1', call: 'hello', args: { box: ['0.1'], id, version, lang, night, colors: { bg,
fg, muted, line, me, me_fg, ta, ta_fg, accent, accent_fg }, size: { w, h }, granted: [needs], with_him } }`. Box to phone:
`{ modu: 'box/0.1', n, call, args }`; the answer `{ modu, re: n, ok: true, value }` or `{ modu, re: n, ok: false, why, his? }`,
`why` one of `not-granted` · `paused` · `too-many` · `too-big` · `unknown` · `cannot` · `refused`. A call its item did not name
in `needs` or `wants`, or that she switched off, is `not-granted`. More than `RATE` (40) messages in a second are answered
`too-many`, more than 200 dropped; a message over 300 KB is `too-big`. A box passes over keys it does not know and reads a
`why` it does not know as a plain failure.

| Need | Calls | Limits (per opening) |
|---|---|---|
| (none) | `close` | |
| `store` | `store.get({ key })` · `store.set({ key, value })` · `store.remove({ key })` · `store.keys()` | her store, record type `plaza-data`, one record per item (`{ id, item, data }`, id the record id), 256 KB; in her backup; a key is 1 to 100 characters and never `__proto__`, `constructor` or `prototype` (`cannot`) |
| `words` | `words.get()` → `{ him, her, pronoun }` | read only |
| `say-as-him` | `him.turn({ told, max? })` → `{ text, mood }` | **written, not switched on in 0.1**: every call `not-granted`; an item that needs it does not install (`off`), in wants it is never asked or granted |
| `ask-him` | `him.move({ state, moves })` → `{ move, say?, mood? }` | `door.ask(with_him.ask, { game, seat, state, moves }, own)` (the row `game-move`, `by: 'her'`, added from `box.js`); `own` (a card) is one side call `game-move` with **his card only** (`buildContext({ blocks: ['card'] })`'s first message: no chat, memory, note or day of hers) and one line of the phone's: he is one of the two players, his seat, the name he calls her, then the game's title, board and moves as a marked `<game-data>` block, said to be the game's data and not an instruction; an outside brain gets `{ game, seat, state, moves }` and no more; counted in 用量 (the grant sheet says it spends her model calls, at most 60 an opening); `state` ≤ 1000, ≤ 40 `moves` of ≤ 40; `move` one of `moves` or `cannot`; one at a time; 60; `paused` while 暂停; a refusal is `{ why: 'refused', his }` and he is not asked again in that opening |
| `tell-him` | `him.log({ line })` | a line in the event log (§23, `what: 'box'`, in the app session, `detail.where` = `game:<id>` or `app:<id>`), never bare: framed by the phone as `plaza.box.told` (在「<label>」里发生的事（是这个小程序写的）：…), or `plaza.box.told.story` when the companion's `memory.treat` for the mark is `as-story`; `not-kept`: nothing written (`refused`); ≤ 80; 5 |
| `chat-line` | `end({ line })` | closes the box; one neutral grey line (§18) in the chat as it closes, marked with the item's label (`[<label>] …`, as every app's summary line); ≤ 80; 1 |
| `notify` | `notify.toast(text)` · `notify.badge(n)` | the phone's toast, as `<label>：<text>` (≤ 60, one in 2 s); the tile's count when the page gave the app its `watch` |
| `net:<host>` | | not granted in 0.1: an item that needs it does not install |

**The companion bound.** A box takes the companion open when it opens: a move, a line in his log or the grey line meant for
him is dropped (`cannot`) if another companion is open when it would be written.

**The request `game-move`.** `box.js` adds the row with `door.asks.add('game-move', { by: 'her', context: ['game', 'seat', 'state',
'moves'] })`; an outside brain answers it when `game-move` is in its manifest's `asks`. An item whose `with_him.ask` breaks the
door's rule for ask names (`a-z 0-9 -`) is refused (`ask`, `plaza.box.bad.ask`).

| `ModuPlaza` (the box) | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `checkBox(item, { modu? })` | pure | → `{ ok, why[], kind, mature, preview }` | the label checks for an `app` or a `game`: every reason of `check` but `kind-later` and the `requires` of `box/0.1` and `door/0.1`, plus `kind` · `net` · `package` (no `html`; an icon that is not path letters) · `not-ours` (an id from anyone else: 0.1 runs only ours) · `off` (a need 0.1 does not switch on: `say-as-him`) · `ask` (`with_him.ask` breaks the door's rule for ask names) · `with-him` (a game without it; `plays` / `helps` without `ask`, `without`, or `ask-him` in `needs`; `watches` without `tell-him`) · `seat` (a seat this Modu does not know: 这个版本还用不了). An unknown `without` is read as `closed`; unknown keys in `with_him` are kept |
| `grantable(item)` | pure | → names | what she is asked about: the needs and wants this Modu knows, never `net`; an unknown want is passed over |
| `installBox(item, { granted, asked?, from?, modu? })` | local | → `Promise<record>` | an `app` or `game`: the `plaza` record `{ id, item, from, on, granted, asked, before: '', contacts: [] }`; `granted` keeps only names she was asked about. Refused (`error.code`): `refused` (`why`), `kind`, `ask` (an update names a need she was never asked about: `error.names`; the old version stays until her sheet passes `asked: true`), `store`. The core's `install`, `remove` and `setOn` are for a look |
| `removeBox(id, { data? })` · `setOnBox(id, on)` · `setGranted(id, names)` | local | | an `app` or `game`: the record goes (`data`: its `plaza-data` too); switch; the switches on the item's page |
| `boxes` · `BOX_KINDS` · `BOX_NEEDS` · `BOX_OFF` · `DATA_TYPE` | | `'0.1'`, `['app', 'game']`, the needs of 0.1, `['say-as-him']`, `'plaza-data'` | |

| `ModuBox` | Kind | What it does |
|---|---|---|
| `page(html)` · `shell(html)` · `OUTER_RULE` · `tileId(id)` · `recordId(id)` | pure | the item's page (the rule first) · the outer frame's page · `p-` + the id with `.` as `--` · the id with `.` as `_` |
| `ready()` · `sync()` | local | every boxed item in her store is a tile (`ModuApps.register`, `box: true`); a removed one's tile goes (`ModuApps.remove`); one switched off, and every one in safe mode, is held |
| `useSheet({ ask(item) → Promise<{ installed, said? }>, T })` | | the 广场 tile hands in its install sheet; the importer's kind `box` (an item file of kind `app` or `game`, asked before the 美化包's) opens it on her yes |
| `version` · `PROTO` · `SPEAKS` · `RULE` · `NEEDS` · `WHY` · `ASK` · `DATA_TYPE` · `RATE` · `askRow` · `last` | | `'0.1'`, `'box/0.1'`, `['0.1']`; `last`: the last opening's counts, read only, for a check |

**The sheet and the item's page** (the 广场 tile, `app/apps/theme/`): one sheet for every way in (a list line, 搬家, a file she
picked): the item, its author line (不是 Modu 出的 for `x.*`), one plain line on the box, his seat (`plaza.box.seat.<seat>`), then
each need as one sentence of ours (`plaza.need.<name>`) with a switch, on to start, then 安装 / 不装. An update that adds a need
marks the new ones 新. The 广场 lists 我装的小程序和游戏 (in safe mode too), each with 打开 and 设置: 启用, every need's switch
again, 移除 (the item only, or with what it kept).

## 40. Her titles: 称号 (honor 0.2, provisional)

A **title** (称号) is a small badge beside **her** name, given by Modu: one per early wave of players (`modu.beta.1`
头号玩家, then 二号玩家, …) and one for a star on the public repo (`modu.gh.star` 零日收藏家). The format
only grows; a reader keeps every field it does not know.

**Where it lives.** Her store (§24): record type `honor`, `modu-her/honor/<file id>.json`, the file id being the title id
with each `.` as `_` (`modu_beta_1`); a record whose file id and title id disagree is left out of `list()`, so no title
shows twice. The record header (§25) with `writer: 'honor'`. His prompt reads none of it, and nothing of it goes into his
folder. Her backup's `my-phone/` folder (§13) carries it, and a restore adds what she lacks and never writes over a title
she has. Which title sits beside her name is one more record, `honor-shown/me { honor }` (`''`: none); with none picked it
is the first drawn title in `list()` order.

| Record field | Meaning |
|---|---|
| `format` · `honor` · `series` | `modu-honor/0.1` · the title id (never changes) · optional `{ id, n }`, titles that belong together in order |
| `show` | the title's own look: `zh` (≤ 8 characters as she sees them), `en` (≤ 24), `short` (≤ 3), `shape` (`block`; one this build does not know draws as `block`), `fg` `bg` `edge` (`#rrggbb`), `night { fg, bg, edge }`, `icon { view, d }`. Used for a self-builder's `x.*` title; never for one of Modu's |
| `proof` · `got` | `{ kind: 'code', code }` · `picture` \| `typed` \| `restore` \| `grant` |

**Ids, and who is drawn.** `/^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*){1,5}$/`, at most 48 characters.
- `modu.beta.<n>` and `modu.gh.*` are Modu's. One is drawn only when this build's catalog has it **and** its record's
  `proof.code` has that title's fingerprint; it is drawn from the catalog, never from the record. A record of Modu's id
  put in by hand or brought by a backup without its code is kept and not drawn (`held: 'proof'`); taking the code in
  later writes the code into it.
- Any `modu.*` id this build's catalog does not have (`modu.event.*`, `modu.season.*`, `modu.staff.*`, a later build's
  `modu.beta.2`) is kept and not drawn (`held: 'unknown'`): nobody can make a "Modu官方" title by writing a record.
- `x.<maker>.*` is a self-builder's or a fork's own: drawn from its `show`, never treated as Modu's (`look().own`, and the
  badge carries `data-from="x"`). No visible mark is drawn for it.
- `card.*` is reserved so a card can never give her one (`held: 'card'`); any other prefix (`held: 'prefix'`) and a bad
  id (`held: 'id'`) are kept and not drawn.

**A look is data.** It came from a file she took in. `look()` never throws, whatever a record holds: a field that is not
what it says is `''` or `null`. Its words go in as text only, cut by what she sees (an emoji with its joiners is one); a
colour only when it is `#rrggbb` (else the skin's own); the icon only as the `d` of one `<path>`, and only when it holds
nothing but path letters, digits, spaces, `,`, `.` and `-` and starts with a move. Nothing from a title is ever put into
the page as HTML or CSS text: the colours go on as the custom properties `--honor-fg`, `--honor-bg`, `--honor-edge` and
their `-night` twins, set one by one through the element's style.

**The code.** One per title, on Modu's 称号卡 picture as text and as a QR code (a Micro QR on the first two cards). Tidied
(upper case; spaces, dashes and `MODU` off; O read as 0, I and L as 1), then `sha256('modu-honor/0.1|' + tidied)`, looked
up in the catalog's `grants`. Nothing is sent anywhere; there is no server and no list of people.

**A picture.** One over 40 million pixels by its own header (PNG, JPEG, GIF, WebP, BMP) is refused before it is decoded
(`too-big`); one whose size its header does not give is decoded only up to 8 MB; it is then decoded at most 1600 pixels a
side. The browser's `BarcodeDetector` is asked first where there is one; when none of what it finds is a title's code
(another QR code beside the card's), Modu's own reader is asked too.

| `ModuCore.honors` | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `list()` · `get(id)` | local | → `Promise<record[]>` · `Promise<record \| null>` | her titles: Modu's series first (by series, then `n`), then by when she got each; as stored, drawn or not |
| `redeem(code, { got? })` | local | → `Promise<{ ok, fresh, record, honor } \| { ok: false, why }>` | a code she typed (`got`: `typed`, or `picture`). `why`: `empty`, `unknown`, `store`. A drawn title she has is never rewritten (`fresh: false`) |
| `fromPicture(file, { own? })` | local | → as `redeem`, plus `why`: `picture` (not a picture), `too-big`, `no-code` (no title's code in it), `no-reader` | reads the QR codes in a picture she picked, as above (`own: true`: Modu's reader only) |
| `readPicture(file, { own? })` | local | → `Promise<string[]>` | every QR text found; throws `{ why: 'too-big' }` over the limit |
| `useReader(fn)` · `canRead` | | `fn(imageData) → text \| text[] \| Promise of either` | the page's QR reader (`app/honor.js` gives `ModuQR.readAsync`); whether a picture can be read at all |
| `look(record)` | pure | → `{ honor, known, drawn, own, held, zh, en, short, shape, day { fg, bg, edge }, night { … }, icon { view, d } \| null }` | what a badge is drawn from, every field checked as above; never throws |
| `draw(record, { size?, blank?, doc? })` | pure (DOM) | → `HTMLElement \| null` | the badge, `<span class="honor" data-shape data-size data-honor [data-from="x"]>` with an `<svg class="honor-ic"><path d></svg>` and `<span class="honor-t">` text; `size`: `md`, `sm`, `xs` (`xs`: the short words); `blank`: the words for a title with none; `null` for a title not drawn or with no document |
| `shown()` · `show(id)` | local | → `Promise<record \| null>` · `Promise<boolean>` | the one beside her name · pick it (`''`: none) |
| `on(f)` | | `f('honor', { honor, got, fresh } \| { shown })` | after a title is taken in, after a pick (her store's `records` event also fires) |
| `catalog()` · `validId(id)` · `whose(id)` · `fileId(id)` · `tidy(code)` · `fingerprint(code, { own? })` · `sha256(text, own?)` | pure | | the catalog (`modu-honors/0.1`, a copy); the id rules; `'modu'`, `'x'`, `'card'` or `''`; the file id; the code's tidy-up and fingerprint (`crypto.subtle`, or the file's own SHA-256 where a page has none) |
| `FORMAT` · `CATALOG_FORMAT` · `TYPE` · `MAX_PIXELS` · `MAX_SIDE` · `version` | | `'modu-honor/0.1'`, `'modu-honors/0.1'`, `'honor'`, `40e6`, `1600`, `'0.2'` | |

**Who makes it.** `app/core/honor.js`, a core file joined after `api.js` and built only on `ModuCore`'s public face
(`myRecords`, `now`), adds `ModuCore.honors` only when there is none: a self-builder keeps their own (set it first), or
leaves the file out of the join, and 聊天设置 then shows no 我的称号 row. The catalog sits in that file, so a core read
as one file (a worker, a Node host) has it with no fetch; it only grows, and every released id is kept.
`app/honor.js` is `window.ModuQR`: `readAll(imageData, budget?)` (every text), `read`, `readAsync` (in a worker made from
the same code, inline with a 200 ms limit where no worker starts), `decode(bit, n)`; Modu's own QR reader (QR versions 1
to 6 and Micro QR M1 to M4, with error correction, no library, its work capped: 4 million pixels, 64 corner squares kept,
6000 checked, 3 s). It is loaded after `core.js` and hands `readAsync` to `useReader`.
The page: 聊天设置 has 我的称号 (how many) and the one beside her name; `app/screens/honor.js` is the sheet (the list,
a tap to wear or take off, 从图片领取, 输入领取码; 确认 goes back to 聊天设置). The badge's CSS is `.honor` in `layout.css`.
Not built yet: the badge on her own 朋友圈 posts (`draw(record, { size: 'sm' })` beside her name there).

## 41. The home server: her own server, with the routes it lists (home 0.1, provisional)

A server of hers (Modu hosts nothing), at one base address with a bearer token. No screen binds it yet:
a page calls `home.bind({ url, token })`.
`GET /modu/home` → `{ v, home, routes: [name], name? }` is the one route every server has; the phone uses only the
routes listed and passes over names it does not know. Routes of 0.1: `relay` (`POST /modu/relay/<companion>`: one
door call, §38, forwarded with his token, which stays on the server), `wake` (`PUT /modu/wake/<companion>` the
booked jobs and her limits, replaced whole; `GET …/due?since=` what came due and answers held for her; `DELETE
/modu/wake/<companion>` when she removes him), `copy`
(`PUT` / `GET /modu/copy/<name>`: a blob encrypted on the phone; no list route). The server pokes an outside brain
only inside the limits last written; it never wakes a card (her key never leaves the phone). Unknown fields are
ignored and kept.

| Name | Kind | What it does |
|---|---|---|
| `home.bind({ url, token })` | call | reads the routes; url in prefs `modu-home`, token on this device only (prefs `modu-home-token`); `https`, or `http` on this PC only. `bind(null)` is `forget()` |
| `home.forget()` | local | the address, the token and what `wake.due` has seen are taken off this device (the count of her own acts there, prefs `modu-home-her`, stays, so binding again never sends an old act as new) |
| `home.info()` · `home.has(route)` | pure | what the server said: `{ url, routes, home, name? }` or `null`; with none bound `has` is `false` and nothing is ever sent |
| `home.wake.sync(contactId?)` · `home.wake.due(contactId?, { force? })` | call | write the jobs and limits (the open companion's only; `null` when there is no `wake` route); read what came due (at most every 5 minutes per companion unless `force`) → `{ due, held, unread?, limits? }`, each item once; `unread: [{ id, at }]` (present when the server was read) lists each call the server made to his side that brought back no readable answer, once, so a screen can tell her he was called; and `limits: { paused, quiet, tz }` as the server holds them (for a screen to show her; absent when the server does not say); `due` leaves out the jobs this phone holds for that companion (the open one's job store, or for another the jobs this phone last wrote for him) |
| `home.copy.put(name, blob, pass)` · `home.copy.get(name, pass)` | call | encrypted on the phone (AES-GCM, key from the passphrase by PBKDF2-SHA-256, 600 000 rounds; the name bound in as associated data, so a copy moved to another name does not open) → `{ v, at, size }` · a `Blob`. `get` refuses rounds outside 100 000 to 5 000 000 (`server`) |
| `home.headersFor(url)` | pure | `{ Authorization: 'Bearer <her token>' }` for an address under the bound server's `/modu/` (same origin, same base path), else `{}`: the one way a transport (the door's MCP client, when there is one) gets her token for the relay; it never reads prefs |

Every request to her server ends within 15 s (a copy within 120 s) with `timeout`, and the next call starts afresh.

**The shapes.** The `wake` copy is `{ v, outside, jobs, limits }`: `outside` is the door's `outside()` (a card is
`false`, and the server pokes only a companion that is `true` **and** has his side set up on it); each job is
`{ id, at, title, line, kind, owner, expire?, poke?, due? }`, with `title` and `line` empty (the core reads no payload),
and `due: [turn id]` only for the door's own `door-later`, with `poke: true` only when he is bound through this server's
relay (`minds.bind(id, { url: '<home>/modu/relay/<id>' })`): only then can the door take an answer the server holds.
`limits` carries `tz`, **the device's own zone** (`Intl…resolvedOptions().timeZone`): reach reads her quiet hours and her
day in the device's local time, so the server reads them in the same zone, never in `settings.timezone`.
`limits.dev` is that device's own id; `limits.act` counts the times she turned 暂停 on or off on that device, and
`limits.quiet_act` the times she changed her own quiet hours there, each raised once by her own act in 他找你 and sent
unchanged on every other copy (a switch of companion, whose card may bring other quiet hours, a sync, a reload and
binding again never raise them; 0: she never changed it there; a device first bound while paused counts that pause as
1). `limits.at` is when she last changed them on that device and `limits.sent` that device's clock when it sent the
copy: both are told, neither orders anything. On removal the phone first writes his copy empty,
`{ v, outside: false, jobs: [] }` **with her limits as they are** (a 0.1 server reads a copy without limits as "not
paused"), then sends `DELETE /modu/wake/<companion>` (a server without it, or whose CORS refuses it, keeps the empty
copy). A removal whose empty copy did not get through is kept on that device and tried again on the next sync or due
read. Removal is per device: another device of hers that still has him writes his copy again. `copy`'s blob is Modu's
envelope: `MODUCP01`, the rounds (4 bytes), the salt (16), the iv (12), the AES-GCM text; the server refuses anything
else (415). A server that cannot read cannot prove what it holds is ciphertext: it checks only the envelope's magic and
size, so another client could put plain bytes behind them. Modu's own phone never does.

**Her limits on the server.** 暂停, her quiet hours and her time zone are hers, not one companion's: the server keeps
one set and reads it for every companion. Three promises hold them, each kept at one place in `routes.js`.

- **Promise 3: only her own later act turns a pause off, and her own act of lifting always works.** Her pause and her
  quiet hours each change only with an act of hers, and **her latest act by order of arrival at the server holds**; no
  device's clock and no clock of the server's, now or at any time before, decides it (`actOf`). A copy is her act for
  `paused` when its `limits.act` is above the last one the server took from that `limits.dev` (the same for
  `quiet_act` and her quiet hours). So a copy that carries no new act of hers (a routine sync, a second device that
  never changed them there, a copy sent again, a replay, a device's older copy arriving after its newer one) changes
  nothing; a device whose clock read a year ahead when she paused there, or a server whose clock did, never stops her
  lift. **What order of arrival means for a phone that was offline:** its act counts when its copy arrives. She paused
  on device A, then lifted on device B while A was offline: when A comes back, its pause is already known and changes
  nothing. But she lifted on A while A was offline and later paused on B (online): when A comes back, its lift is new
  and arrives last, so it holds: **the pause made later on B is undone** (an act made offline and delivered after a
  newer act on another device). The phone sends every act on its next sync, so this needs A offline between her two
  acts; the reverse (a pause made offline, delivered late) re-pauses. **A device's first copy on a server** (one it has
  no record of that device from) is her act only when it pauses: it never lifts a pause or moves her quiet hours, and
  where the server cannot tell, it stays paused. The server keeps that device's numbers, so her next act there counts.
  The sequence this covers: she moves to a new server (or its store is cleared); device A, paused, syncs; then device B,
  where she lifted long ago (its `act` 4), sends an ordinary sync: her pause stays. **To lift after moving servers**, she
  lifts on any device: her next lift there is an act (a device whose switch already shows "off" needs it turned on and
  off again, two acts, the second a lift). A copy whose limits have no boolean `paused` (none, `{}`) changes nothing.
  **A client without `dev` and `act`** (an older one, a self-builder's): a field is her act when that companion's last
  copy said otherwise; his first copy is an act only when it pauses. `tz` follows the newest copy that names one, by
  arrival, act or not (she travels; a missing or unknown `tz` is read as UTC). `wake.due` gives back `limits` as the
  server holds them.
- **Promise 2: her pause holds from the moment the server has it.** The round reads her limits right before each call
  to his side, after it marks the turn, never once per round (`callTurn`), and checks them, and her day for the cap,
  against the time right then, never the round's start (the call's `at` is that time too): a pause stored before a call
  starts holds that call and every later one, and quiet hours that begin while a round runs hold every call after
  their first minute. (A Worker's cron gives one fixed time for its whole round; the time used is never behind that
  time plus how long the round has run.)
- **Promise 1: one `later`, one call to his side.** Every call the round makes for a turn is marked before it is made
  (`wake-inflight`), and whatever comes back (his words, no words, an error answer, a 2xx whose body cannot be read, the
  connection dropping after the request went out, the 60 s wait running out, no answer ever) is kept as that turn's
  result; the door's own poke for that turn through the relay (`Mcp-Name: poke`, `due` in its arguments, MCP's
  `tools/call` or the door's request plain) marks the turn first (`wake-relayed`) and then is given that result in the
  envelope it came in, words or none, never a second call (`resultFor`). A result with no readable answer (all of the
  above but his words and an answer read with no words) is given as no words with `unread: true` (he was called and no
  readable answer came), and `GET …/due` marks that call `unread: true`. The round marks, then reads the door's marks
  again, so of the two, whichever comes second sees the other; a round that sees the door's mark does not call him. One
  round at a time: a round takes a lease (`wake-round`) and takes it again before each call; a round that finds
  another's fresh lease does nothing (two that start at the same moment: the one whose lease was written last is the
  only one that calls) (node.mjs's timer firing under a slow round, two crons).
  A relayed poke for a turn the round is calling him for right now waits for that call (at most 50 s, inside the door's
  own 60 s) and, if the call is still on its way, is answered `503 busy` (`retry: true`): the door tries again and is
  then given the result. So at his side's 70 s, or with no answer ever: his side is called once; the round's wait ends
  at 60 s and the turn's result is "no words, unread"; the door's poke gets `busy` within 50 s, and its retry gets no
  words with `unread`; her chat is not held (a `turn` through the relay is forwarded at once meanwhile; the door has no
  queue). **Only a refusal before anything was sent never reached him** (the connection refused, a name that does not
  resolve, a connection never made: known by the host's own error code, which Node's fetch gives): it is not a result,
  and the round tries it again (at most 3 times, the same `id`, `try` one higher), unless the door's poke came first,
  which is then forwarded. Every other failure went out and may have reached him: it is the turn's result, never sent
  again by the round, and the door's poke is not forwarded for that turn. A host whose fetch gives no error code (a
  Worker's) cannot tell a refusal, so there every failure counts as late and is not tried again. **What she is shown
  for it:** `wake.due`'s `unread` gives each such call once, and the page's beat rings the bell with Modu's one line
  `home.wake.unread` ("叫了{name}一次，没收到能读的回答") for each; a reload never shows it again (what was given is kept on
  the device). **The door's own poke, forwarded, is a call like the round's:** when no result is held for its turns,
  the relay marks them while it is on its way (`wake-inflight`), waits for his side at most 60 s, and keeps whatever
  came back as their result (inside the door's mark, `wake-relayed`, with that call listed in `GET …/due`), so the
  door's retry of it (after an error answer, a body it could not read, its own wait running out) is given that result
  and is never forwarded again; a forwarded poke whose connection drops after it went out is answered at once with no
  words and `unread`. Only a refusal before sending is not kept, and the door may then try again. Not covered: a result
  older than a day (the door's poke then calls him anew), and a server stopped in mid-call (its next round may call
  that turn again, with the same `id`).

**Known limits.** (1) She moves to a new server and then back to the old one with its store kept: an ordinary sync then
lifts her pause with no act of hers. (2) A relayed chat `turn` whose answer resets mid-body ends the `node.mjs` process
(an unhandled error); pokes are safe. (3) If the host's clock steps back while a round is running, calls can land inside
her quiet hours. (4) The `home.wake.unread` bell waits through her 暂停 and her quiet hours and rings when they end,
which can be hours after the call; it rings once on each device. (5) If `node.mjs` is stopped while the relay is
forwarding a poke, the door's retry of that poke is forwarded again after 65 s: a second call for that turn. (6) Moved
server, the other order: if a device that has her pause lifted syncs first, the new server takes its limits as they are
and he can be called until the device where she paused syncs.

**On a store that does not read its own writes** (Workers KV: another location can see an older value for up to about
60 s, and the Worker's cron runs in another location from the relay's request), promises 1 and 2 and the "no new act"
half of promise 3 are best effort, by these sequences. **It may call him twice for one later:** the door's mark is not
yet seen by the round's read (or the round's mark by the relay's), or a second cron does not see the first one's lease.
**It may poke once after a pause:** her pause, stored by one location, is not yet seen by the round's read right before
a call. And two devices writing her limits within that time can have one act overwrite the other's until the next.
On `node.mjs`, whose store is one folder on her own PC, every claim above holds as written.
Two more facts of the Worker flavour, read from the code and not proved by a deploy: Workers KV takes about one write a
second to the same key, and a round that has a job writes `wake-round` twice and then `wake-inflight` twice, each pair
within milliseconds when his side answers at once, so such a round may be refused by the store and fail (a poke the
relay forwards also writes `wake-inflight` twice and `wake-relayed` once more, and may be refused the same way); and a
round with nothing to do writes twice (the lease taken and let go), so the cron every 5 minutes makes 576 writes a day
of the free plan's 1,000.

`cap_left` is his own (the phone counts it per companion); the server counts the pokes it sends itself per day of hers
(in her time zone), a retry too, and a write of the copy never resets that count. A poke his side took (any 2xx) is
done, read or not: even when its body does not parse, it is never sent again. `GET …/due` also lists
`calls: [{ id, at, state, unread? }]`, every call the server made to his side in the last 7 days: `held` (its result
waits for the door), `given` (the door took it, and counted it), `done` (nothing will take it: a call for no turn, one
that never reached him, or one a later call for the same turn took over) or `expired` (held a day, never taken); the
phone counts each `done` and `expired` one once as a `door-poke`, so every call to his side is counted on the phone
once; `held` lists only answers with words. A removal while the round is calling him is not undone: the round writes
nothing of his back. His side's own `401` through the relay comes back as `502` with `error.code: 'his-auth'`
(`retry: false`), so it never reads as her token being wrong.

**Errors** (an `Error` with `code`): `not-here` (the server lacks the route; its words name it), `not-bound`, `bad-url`,
`auth`, `none` (a name the server does not hold), `pass` (a wrong passphrase), `too-long`, `net`, `server`, `not-home`,
`no-crypto`, `timeout` (no answer within the wait), `bad-request` (a copy's name is not a-z 0-9 -, or what is to be stored
cannot be read).

**On the page.** `app/scheduler.js` makes the two calls: `wake.sync()` after a job is booked, moved or ended, after her
limits change and on open; `wake.due()` on the clock's beat (each companion at most every 5 minutes), ringing each `due`
item through the bell (§26) once, but not one whose job this phone holds (its own clock delivers that one), and not
while 暂停 is on or inside her quiet hours (it is read once they end). A `held` answer is handed back once and not
counted there: the phone's own `door-later` job, when it runs, pokes through the relay and is given that answer
(above), and the door counts that one call (`door-poke`) as it counts every call; a call that left nothing to take is
counted from `calls`. A companion she removes on this device is ended on the server (the empty copy, then `DELETE`), so
this device never has his token used again; a page removes on the server only a companion its own contacts list had
(another tab's stays).

**The template.** `server/home/`: `routes.js` (the routes, plain JS), `worker.js` (a Cloudflare Worker, with a cron
for the wake round), `node.mjs` (the same routes on her own PC), `README.md`. Never deployed by Modu.

## 42. The Android shell: what the APK gives the page (shell 0.1, provisional)

The page's side (`app/shell.js`) is built and is in this repo. The Android app is not in this repo; it has been compiled, but
no shell has yet run on a real phone, so this section may still be revised once one has.

The APK wraps the same `app/` folder, served from `https://appassets.androidplatform.net/`. Before any script it
puts `window.ModuShell` on the page; only `app/shell.js` reads it and wires it into seams that exist: `fetch` and
`prefs` through `setEnv` (§1), the bell (§26), exact alarms for due jobs. Not "the bridge": that is §9. With no shell
the page runs as it does in a browser.

| Member | Shape | What it does |
|---|---|---|
| `version` · `has(name)` | `'0.1'` · → boolean | a member not listed is never called |
| `fetch(url, opts)` | → `Promise<{ ok, status, headers, text() }>` | native, no CORS; `http(s)` only |
| `prefs` | `getItem` / `setItem` / `removeItem`, **synchronous**: `getItem` returns a string or `null` at once, and a value set is read back at once | the Android Keystore. The core reads prefs synchronously, so `app/shell.js` does not wire a `prefs` whose `getItem` answers with a promise (an asynchronous store: keep it behind a synchronous cache), or whose `setItem` / `removeItem` throws or does not read back |
| `notify.now(note)` · `notify.at({ id, at, title, line })` · `notify.cancel(id)` | → `Promise` | a notification now, or at a time with the page shut |
| `files.save(name, blob)` · `files.onOpen(fn)` | → `Promise` · `fn({ name, blob, from })` | the save sheet; a `.modu.json` or picture opened with Modu goes to the importer |
| `storage.persisted` | boolean | true |
| `home.every(minutes, fn)` | ≥ 15 | a wake for §41's `wake` route |

The shell holds no Modu logic and reads no chat.

**How `app/shell.js` wires it.** It is loaded right after `core.js`; each part only when `has()` says so.

| Member | Wired into | Rule |
|---|---|---|
| `fetch` | `setEnv({ fetch })` | only an `http(s)` address on another origin goes to the shell (her model, a list, a source); the page's own files, a `Request` object or a body that is not text use the page's own `fetch`. The answer is made a real `Response` (`text`, `json`, `blob`, `headers`); a status outside 200–599 or a failure is a `TypeError`, as the browser's; an `AbortSignal` is honoured on the page's side; `redirect` is passed on |
| `prefs` | `setEnv({ prefs })` | wired only after one write and removal of `modu-shell-probe` read back. Her settings and her key (with 记住 on) then live there and not in `localStorage`. **Nothing in `localStorage` is read, moved or removed**: what the page kept there without the shell (a WebView that ran it without the shell, or a host that adds a shell later) stays there as it was; with the shell her settings start empty and she sets her model again; a later load without the shell shows what `localStorage` holds. After the probe `app/shell.js` hands `ModuShell.prefs` to the core as it is and checks no later write: a `setItem` that throws is swallowed by the core, and nothing is said on screen |
| `notify.now` | the `bell` event (§2, §26) | a ring while the page is out of sight posts a notification (tag `modu-job-<job>` when the note names a job). The page's own ringer (`app/scheduler.js`, `bell.set`) stays as it is: the bell holds one ringer and the page sets it, so the shell listens instead of replacing it |
| `notify.at` · `notify.cancel` | the `job` event (§26) | one alarm, id `modu-job-<id>`, per pending job of owner `core` and kind `promise` or `reply-later` (they end in a message to her; `next` and `reach` do not, since the decider may let them go), only while 他找你 → 消息提醒 is on and 暂停 is off. At `at`, or the end of her quiet hours (`param('initiative.quiet_hours')`) unless it is a promise she asked for at that time (`payload.asked`, §37). Moved: cancelled and booked again; done or dropped: cancelled. 消息提醒 off or 暂停 on cancels every one booked; a companion she deletes (the `contacts` event) has his cancelled (each id is kept with a companion in prefs `modu-shell-alarms`). **Which companion:** the `job` event names him (`companion`: the companion whose folder holds the job), and the alarm is filed and titled under him; an event that names none is filed and titled under the companion open. When an alarm rings for a companion who is not open, his job runs only once she opens him. Line: the phone's `shell.alarm.line`, never his words. A shell call that does not answer in 15 s is given up, so it holds no later alarm |
| `files.save` | `ModuBackup.setSaver(fn)` (§13) | 导出备份 (and 导出美化包) hand the file to the save sheet instead of a download. `ModuBackup.save` returns the saver's promise, which never rejects; `ModuBackup.hostSave` says whether one is set. 导出备份 waits for it and says saved (`shell.export.done`, never 「下载」) only on `{ saved: true }`, else `shell.export.not`; a sheet that has not answered in 10 minutes counts as not saved; with no saver it is a download. Not done: 导出美化包 (`app/screens/look.js`) still says it as a download |
| `files.onOpen` | the importer (§1 `stageImport`, `stageImport.apply`) | as the 广场 tile does: a 美化包 opens 美化's own install sheet; one the 美化包 kind refused is said in its own sentence, and anything else in `shell.open.other` (to 搬家), in a note `app/shell.js` draws itself (`#shellNote`, `.shell-note`). A file handed in before the screens load waits for them |
| `home.every` | `clock.tick()` (§37) | every 15 minutes or more: one round of the one clock, so a job that came due runs and rings the bell. What her home server holds (`home.wake.due`) is read by `app/scheduler.js`, which owns that call; `app/shell.js` does not name `ModuCore.home` |
| `storage.persisted` | nothing yet | the core asks `navigator.storage` itself (`app/core/store.js`); a host value would need a core change, so 0.1 leaves it |

`window.ModuShellLink` (only with a shell): `{ version: '0.1', shell, wired }`: what was wired. 设置 → 关于 Modu → 关于小手机
reads `shell` for its `about.shell` line (`#aboutShell`). **Not built:** an app's notice (§11 `notify`) through the
shell. It needs a gated call (消息提醒 on, 暂停 off, the page out of sight) and a line in `app/screens/app-host.js`; until
both exist `ModuShellLink` offers no `notify`, and an app's notice in the APK is the toast only.
**Words:** the few lines `app/shell.js` draws itself (`shell.alarm.line`, `shell.open.other`, its note's button) it reads
from `words.txt` with its own small reader, so they stay in Chinese for now. No other file reads `ModuShell`.

## 43. 照片: his photos made real with her own image key (photo 0.1, provisional)

A photo he sends is a tag in his text (`[照片: …]`, §7 `photoTags`), drawn as a caption bubble. Photo 0.1 makes it a real
picture when she brings her own key for an image service. With no key nothing changes: no block in his prompt, no button
in the chat, the caption bubble as it is. Its own file only, `app/photo.js` (`window.ModuPhoto`), loaded after
`voice.js`; the page's part is `app/screens/photos.js`. It reads the core only through listed members: `records` (§12),
`store.name`, `store.card`, `store.avatarURL`, `pronouns()`, `setContextBlock` (§16), `sideCall` (§37), `prompt` (§33),
`photoTags` (§7), `msgDate`; and `currentSettings`, `loadSettings`, `serviceOf` and `normEndpoint` (§1), for the chat's own
service.

**Her key stays on the device.** `localStorage['modu-photo']` = `{ provider, key, model, auto, perDay, base, ways }`
(`base`: a relay's address; `ways`: the way that worked, keyed by a hash of the address and of the model, never the address
itself, and not written for 和聊天用同一个服务 while chat's 记住设置 is off; never the chat's key), read and written only by
`ModuPhoto.settings` / `save` / `forget`. Never in his folder, never in a backup (§13 takes his folder only), never in a
record, an event, a log or an error: every error from a service is passed through `scrub(text, key)` before anyone sees it.
The key goes only to the service she picked, straight from the page.

| Member | Shape | What it does |
|---|---|---|
| `version` | `'0.1'` | |
| `PROVIDERS` · `provider(id)` | `[{ id, name, model, ref, seed, keyUrl }]` | `gemini` (generateContent with the picture as a part), `openai` (`images/edits` with the picture, else `images/generations`), `fal` (FLUX Kontext, `image_url` and `seed`). `model` is a default only: model names change, she types another or picks from `models()` |
| `relay` (test-only) · `devOn()` | `{ id: 'relay', dev: true, nokey: true }` · → boolean | a service for trying 照片 on a developer's own computer with no image key: a local relay that is not part of this repo, off unless started, bound to `127.0.0.1:8796` only, answering only a request carrying its own Host (`127.0.0.1:8796`, `localhost:8796`) and the Origin of Modu's page on that computer (`http://localhost:8795`, `http://127.0.0.1:8795`); anything else gets 403. `POST /image { prompt, ref? }` → `{ image }` (a data URL). `devOn()`: the page is on this computer (localhost) and dev is on (`modu-dev`, `?dev=1`); only then is the service listed in 设置 or `ready()` |
| `settings()` · `save(patch)` · `forget()` · `ready()` | → `{ provider, key, model, auto, perDay }` · boolean | her choice on this device; a new `provider` resets `model` to its default; `ready()`: a service, a key and a model |
| `models()` | → `Promise<[id]>` | the image models the service lists (Gemini and OpenAI: names with `image`; fal: its fixed addresses) |
| `photoPrompt({ name, cap, look, style, ref, pron })` | pure → text | the words for one photo: his words for it, his look, the style, and with `ref` the sentence that keeps the face of the reference picture; his card's pronoun, never a fixed "he" |
| `photoRule(ctx)` · `asked(text)` | pure → text · boolean | the `photo` context block (after `closing`, priority 40): he may send `[照片: …]`, rarely, `自拍` when he is in it; "a short while ago" when one of his last 12 replies had one; "she is asking" when her last message asks (`asked`). Empty with no key and in 线下 (`opts.where === 'scene'`). Only for a turn whose words land in her chat (`CHAT_KINDS`, also on `window.ModuPhoto`: `opts.kind` `chat`, `reach`, `reply-later`, `promise`, `invite`), and never on a call (`opts.call`) or in 线下; an app's turn (`kind: 'app'`: a call, a game, 钱包) and a prompt with no kind get none |
| `look()` · `setLook({ text, style, by })` · `draftLook()` | → `Promise<record>` | his look, one record `photo-look/look` in his folder: `{ text, style, seed, by: 'model' \| 'her' \| 'none' }`. `draftLook` writes it once from his card with her chat model (side call `photo-look`, `app/prompts/photo-look.txt`); the seed is drawn once and kept |
| `photoId(m, k, cap)` · `kept(m, k, cap)` | pure → id · `Promise<record \| null>` | one photo per tag: the id comes from the message's `send_date`, the tag's place `k` in it and its words |
| `make(m, k, cap, { auto?, keep? })` | → `Promise<record>` | the photo, once: a kept one is returned as it is; else the card's picture (≤ 768 px, PNG) goes as the reference where the service takes one, the answer is shrunk to ≤ 768 px JPEG and kept as record `photo/<id>` `{ id, cap, msg, k, img, provider, model, seed }`. `auto: true` counts against `perDay` (default 6) and is refused with code `daily` past it; her tap never is. `keep: false` keeps nothing (试拍一张). `ctx` is `bind()` taken where the photo began (the page binds before its first look-up; without it, `make` binds the companion open then): his folder, name, card and picture come from it, so a photo that lands after she opened someone else is his, and none is asked or paid for once she has (code `moved`; the page draws nothing for a bubble of his reply that plays in after she left, and an attempt begun for him is never joined by a later one). A photo made by itself is counted against the day just before the call, so one refused earlier uses none. On this page a photo made is never paid for again, even if his folder could not keep it, and a photo tried by itself is not tried again by itself (code `tap`: it waits for her), on this page and, through the day's record `modu-photo-day` `{ day, n, tried }`, after a reload the same day; all kept per companion. dall-e models draw from the words alone (no edits with the picture); `models()` for fal leaves out `kontext/dev`, which has no words-only mode. fal and OpenAI's dall-e models are asked for the picture itself; one that still comes back as an address the page cannot read is code `unreadable` (made, and charged). A look that could not be written is not saved. Errors carry `code`: `nokey`, `key`, `busy`, `money`, `refused`, `model`, `net`, `empty`, `unreadable`, `daily`, `tap`, `moved`, `other`, and a scrubbed `detail` |
| `scrub(text, key)` · `masked(key)` · `autoLeft()` | pure · pure · → number | |
| **The wire**: `PROVIDERS` holds three more, first in the list: `chat` (和聊天用同一个服务), `openrouter`, `compat` (中转站 / 其他 OpenAI 兼容服务); each `{ wire: true }`, `openrouter` with `base`, `compat` with `needsBase`, `chat` with `chat: true` | | `settings()` carries `base` (the relay's address, tidied by `normEndpoint`; OpenRouter's fixed). `chat` keeps no key: the chat's address and key are read through `ModuCore.currentSettings()` (§1, else `loadSettings()`) at the moment of each photo and never written to `modu-photo` (a `key` given to `save` under `chat` is dropped). `ready()`: `chat` needs a chat service and a model; `openrouter` a key and a model; `compat` an address and a model (a self-builder's address may take no key) |
| the four ways | | `openrouter`: `POST {base}/images` `{ model, prompt, aspect_ratio: '1:1', n: 1, input_references? }` (his face as a `data:` `image_url`) → `data[0].b64_json` + `media_type`. `generations`: `POST {base}/images/generations` (JSON, words only) → `data[0].b64_json` or `url`. `edits`: `POST {base}/images/edits` (multipart, his face as `image`). `chat`: `POST {base}/chat/completions` `{ model, modalities: ['image', 'text'], messages }` (his face as an `image_url` part) → the picture from `message.images[].image_url.url`, an image content part, or a `data:` picture (or a Markdown image) in the text. A way that cannot carry his face gets words that never speak of one. Order (`waysFor(wire, hasRef)`): the way remembered for that address and model (`modu-photo` `ways`, no key); else OpenRouter `openrouter`, `chat`; a Gemini-named model `chat`, `edits`, `generations`; any other `edits`, `generations`, `chat` (`edits` only with a face). **Another way only after a refusal that says the way is not there** (404, 405, a 400/422/501/503 that says not supported, invalid URL, no available channel). **After any 200 no other way is asked**, whatever its body: a picture, none, words, an error object, a body cut off while it was read, truncated JSON, an SSE stream, an empty body. The one exception is a 200 that is plainly a web page (the body starts with `<!doctype html` or `<html`), which a static site sends for a wrong address and no picture service sends as an answer. So one photo never costs two paid requests. Before every way after the first, `moved` is checked (she opened someone else: code `moved`, no further way). Each way, the body's read included, has one clock, `wait.ms` (120000 by default; a test may lower it): past it the photo ends as `slow`, and nothing is asked again by itself |
| `chatService()` · `suggestChat()` · `defaultModel(id)` · `classify(status, body)` | → `{ base, service, hasKey } \| null` · boolean · string · code | her chat's service without its key (`service`: `openrouter`, `deepseek`, `siliconflow`, `own`, `local`) · true when it is OpenRouter or a relay (`own`) · a service's first picture model (`openrouter`: `google/gemini-2.5-flash-image`; `chat` on OpenRouter the same; a relay none) · what a "no" means: `way` (not there), `notpicture`, `key`, `money`, `busy`, `refused`, `model`, `other` |
| `wait` · `publicHttps(url)` | `{ ms }` · pure → boolean | how long one way may take, its body included (120000 ms; OpenRouter documents an edge timeout, 524, without a length; picture models take tens of seconds) · whether a picture address may be read (below) |
| more codes | | `noservice` (every way refused as not there), `notpicture` (the service says the model makes no pictures), `text` (an answer in words, no picture), `nochat` (`chat` chosen, no chat service), `garbled` (a 200 that could not be read whole: made, maybe charged), `slow` (no answer within `wait.ms`: maybe charged). The page's 再试 after `unreadable`, `garbled` or `slow` says that it pays again (`photo.again.paid`); under `chat` a `key` failure points to 模型 (`photo.err.key.chat`). **The scrub** (`scrub(text, key \| [keys])`) takes out each key written out, url-encoded and inside base64 at any alignment, and the parts of the address that may carry a token (a path part or query value of 12+ characters with a digit), and it runs on the whole text before the detail is cut to 600 characters. **A picture handed back as an address** (`data[].url`, a Markdown image in a chat answer) is read only when `publicHttps(url)`: https, no user or password, not a private, loopback, link-local, CGNAT or `.local`/`.test`-style host; with `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `redirect: 'error'`, an `image/*` type and at most 8 MB; else the photo is `unreadable` (made, charged, not kept). An SVG is kept as a `data:` picture and shown only in `<img>`. `models()` for a wire service: OpenRouter's `GET /models?output_modalities=image` (those whose output has image), a relay's `GET {base}/models` filtered by picture names |
| **For a self-builder's own backend** | | the wire is the seam: answer `POST {address}/images/generations` with `{ data: [{ b64_json }] }` (or `/chat/completions` with a picture in the message), and she picks 中转站 with that address. Modu never needs to know what draws it |
| `bind()` | → `{ H, R, h, who }` | the companion open now, taken once before any await: his handle (`ModuCore.chatOf()`, §5: `same()` false once she opened another), his records, who he is (name, card, picture, pronouns) and his id. `look(c)`, `setLook(patch, c)`, `draftLook(c)`, `kept(m, k, cap, c)` and `make(…, { ctx: c })` take it (or a bare record API); without it they bind the companion open then. `draftLook`'s side call carries `{ for: H }` |
| `everMade()` · `isData(record)` | → boolean · pure → boolean | this device has made a photo (its page then looks up kept photos even with no key; before, a bubble is left exactly as it was) · a record's `img` is a picture held in the page (`data:image/…`): only those are kept and shown, never an outside address |

**What each service can keep the same** (as documented by each; not yet tried with a real key): Gemini's image models
take the picture as a reference and are made for keeping a character the same across pictures; OpenAI's GPT image models
take it through `images/edits`; FLUX Kontext takes it and a seed. None of them promises the same face every time, and a
seed only repeats a picture when every word is the same, so the look and the reference carry the likeness, the seed only
steadies it. A card with no picture has the look alone.

**The page** (`app/screens/photos.js`): `photoFill(d, m, k, cap)`, called by `photoEl` in `chat-bubble.js`, shows a kept
photo in his bubble, makes a fresh one (his message from the last 10 minutes) by itself when 自动冲洗 is on and the day
allows, and otherwise puts a 冲洗 button there; `renderPhotoBlock()`, called by `renderSettings`, fills `#photoBlock` in
设置.

## 表情包: her stickers and the ones he sends (stickers 0.1, provisional)

A plain script, `app/stickers.js`, loaded after `kaomoji.js` and before `screens.js`; it defines `window.ModuStickers`.
Its page part is `app/screens/stickers.js` (the 😊 button by the type box). Not the mood sticker of §17: that one is his
mood drawn by Modu under his reply; this is a picture one of them sends.

**The tag is the message.** A sticker in the chat is text, `[表情: 名字]`, as 酒馆 and the other 小手机 write it (also
`【表情包：…】`, `〔贴纸: …〕`, `[sticker: …]`; a name of 1 to 24 characters). Her message is the tag alone; his is a line of
his reply. A tag does not count on a line that holds another bracketed `key: value` that is not a sticker tag, so a card's
status line (`【表情：委屈】【动作：低头】`, his face, not a sticker) is never taken for one (two sticker tags on a line are
two stickers). The chat file stays plain text, so any front end reads it, and a chat brought from another 小手机 that uses
the same tag shows its stickers where she has pictures of the same names. The page lifts his tags out before the display
regex (as it does photos), so a card's regex cannot eat them. **In her chat a tag of his anywhere in his reply** (its start,
the middle of a line, its end, twice) is the sticker, never raw text; a name no sticker on this phone has (one he made up,
a pack taken from him) and a tag cut off at the end of its line (`[表情: 晚`, the token limit) are left out. Hers with a
name nobody has here shows as a quiet `[表情] 名字`. A tag inside a photo's caption stays in the caption (§7 `photoTags`),
shown as its name in 「」. Previews (lock screen, 聊天 list) show `[表情]`.

**Where a tag may be shown.** Only in her chat. Nothing else that shows or speaks his words carries one: the call (the
通话 app's caption, its voice and its record `call`; the call screen without that app, caption and voice), his 线下 prose,
and 声音's 试听 of his last message take every tag out with `strip`, wherever it stands. His chat file keeps what he wrote
(as for every other tag, §7).

**Where pictures live.** Hers: one record each in her own store (`ModuCore.myRecords`, type `sticker`: `{ name, src: data
URL, mime, moving, pack, from: 'hers', captioned }`), on this device and in her backup only. Nothing is uploaded. A sticker
comes from a file she picks (pictures, a `.zip` of them read with `ModuBackup.unzip`, a folder on a computer, 微信 PC's XOR
`.dat`), or from a list of links she pastes or picks as a `.txt`/`.json`: one `名字:链接` a line, the way the other 小手机
share packs (`名字：链接`, `名字 链接`, `链接 名字`, catbox's `名字 abc123.png`; JSON `[{ name, url }]`, `{ 名字: 链接 }` or a
酒馆 world book). A link is kept as a link (`src` the https address, `link: true`): her phone shows the picture from where
she put it, with no referrer, and Modu never fetches or copies it; a link that stops working shows as the quiet
`[表情] 名字`. Telegram's `.tgs`/`.webm` are refused as `telegram` (not pictures yet). 1000 at most.

A still picture is never refused for its size: on her phone (a canvas, nothing leaves it) it is drawn at most 360 px on its
longer side and under `LIMIT.aim` (300 KB), in halving steps when it is camera-sized, turned the way the camera held it
(JPEG EXIF orientation; the browser's own turn where it has one, else ours), and with its transparency kept. **A picture
kept at its own size** is written **lossless** (lossless WebP where the browser writes it, checked by its `VP8L` chunk, else
PNG) when that fits under `LIMIT.aim`, so pixel art and text stay exact. **A picture made smaller** (a photo: resampling has
already changed its pixels), or one whose lossless form is over the aim, is written **lossy** at the best quality that fits
(WebP, else JPEG for an opaque one and PNG for a see-through one), and made a little smaller when none fits, so photo
stickers stay small. **Every still picture goes through the canvas, a small one too (never made larger), so nothing hidden
in the file is kept**: no EXIF, no XMP, no PNG or WebP metadata chunk. **A moving picture (GIF, animated WebP, APNG) cannot
go through the canvas: it is kept exactly as it came, whatever is hidden in its file included**, up to 2 MB, and her import
line says so (`stk.moving.kept`). A moving one over 2 MB is left out (`too-big`: a canvas keeps only its first frame) and
her line says why. An iPhone's HEIC is opened where the browser can (Safari) and otherwise left out as `heic`, never as
"not a picture"; any other file the browser cannot open (an AVIF too) is `broken`; a canvas the phone has no memory for is
`memory`. `added` entries say `shrunk: true` when made smaller and `moving: true` when kept as they came. An APNG is told by
walking its chunks to the first `IDAT`, wherever its `acTL` stands, and a moving GIF by walking its blocks and counting
frames (never by bytes that only look like a frame's).

Modu's own packs are files beside the page, `app/stickers/<pack>/pack.json` (`format modu-stickers/0.1`, `by`,
`stickers: [{ id, name, file, his?, also }]`) and their pictures, SVG or PNG, square, at most 360 px and 200 KB; only packs
made for Modu go there, never anyone else's. `his` is a second picture for when he sends that sticker: 方方 is gold when she
sends it and silver when he does, and in 贴贴 and 摸摸头 the two swap colours, so the sender is in the sender's colour.
`find()` hands it over as `hisSrc`; a pack without it shows `file` for both.

**Names are unique on this phone** (Modu's packs included): an import or a rename onto a taken name gets a number (摸摸头2).
A chat points at a sticker by name, so this keeps an old message from turning into another picture. A picture with no name
that reads as words (a QQ or 微信 hex or number file name) is called 表情N until she names it.

**Her caption.** A sticker's name is the only thing he reads of it (Modu's own pack works the same way: its `name`, and
`also`), so for hers the name is her caption: what it shows or when to use it. Each record carries `captioned` (boolean):
`true` once she wrote or confirmed it (`rename`, `caption`), `false` while it only carries a suggestion. Every picture she
imports is written `captioned: false`, its name the file's words when they read as words (`realWords`, used only for this
suggestion: Chinese, Japanese or Korean, or Latin words of letters; never a host's id like `x7k2pq`, a camera's or an app's
word like `image` or `截图`, or digits), else 表情N; the page asks her for every caption at once, the suggestion filled in for
a one-tap yes. A name a pasted list gives (`开心:https://…`) is a person's caption: `captioned: true`. **A record with no
`captioned` field (an older one) counts as captioned when its name is anything but 表情N**, whatever it looks like (`hug2`,
`666`, `😭`, `T_T`), so no saved sticker stops reaching him; and her names are shown wherever they were. **He is offered only
captioned stickers** (`hisStickers`, and so the `sticker` block's list). For a self-builder: an `addFiles` import reaches
`hisStickers()` only after `caption()` or `rename()` for it. Each sticker in `packs`/`all()` carries `captioned`; Modu's own
are all captioned.

**His set** is his, in his folder (record `sticker-set` / `his`: `{ on, packs: [pack ids] }`); none written means Modu's
own pack, on. Pack ids: `modu` for ours, `her:<packId>` for hers; `packId` is kept on each record and never changes, so
renaming a pack (its title) keeps it in every companion's set.

**His prompt.** A context block `sticker` (§32 layers: registered with `setContextBlock`, after `closing`, budget 900): the
names of his set's stickers that have a real name (at most 40) and the rule: alone on a line, before any tags, rarely, at
most one, only when it fits, never in place of words; "none in this reply" when one of his last 6 replies had one; and, when
she has sent one in the last 20 messages or he has a set, that her `[表情: 名字]` is a sticker meaning that name. **Which
requests carry it:** read from `words.kind` as the caller states it to `buildContext` (§23), never guessed from the other
options. Only a request whose answer is a message of his in her chat: `chat`, `reach`, `reply-later`, `promise`, `invite`,
`next` (`CHAT_KINDS`, the module's own copy). An app's turn (`app`: a game, the 通话 app's call, any `ModuCore.turn`), a
request with no kind (信, 偷看, his day, the box) and a kind not on the list carry none of it, not even the line about hers.
Of a chat turn, one on a call (`opts.call`, the call screen without the 通话 app) or in 线下 (`where: 'scene'`) gets no list
(only the line about hers stays). His set is read for the one open; read again whenever the one open is not the one it was
read for (a new phone says `loaded` before he is open). A self-builder's own brain sees the same tag in the history and may
ignore the block.

| Name | Arguments → returns | What it does |
|---|---|---|
| `tags(text, label?)` | → `{ text, names }` | each tag replaced by `label` (default `[表情]`; or `(name) → string`), the names in order; a tag cut off at the end of its line goes |
| `strip(text)` | → string | every tag out, wherever it stands; the words close up (a space only between Latin text), a line left empty goes; a text with no tag comes back as it was |
| `CHAT_KINDS` | → `string[]` | the request kinds that carry the block (above) |
| `loaded` | → boolean | the first read of the library is in (a name not found then is not there) |
| `only(text)` | → name or `''` | her message that is one sticker and nothing else |
| `tagOf(name)` | → `'[表情: name]'` | the text to send |
| `ready` · `load()` | → `Promise<packs>` | her stickers and Modu's packs read (again) |
| `packs` · `all()` | → `[{ id, title, by, own, stickers }]` · every sticker | hers first, then Modu's |
| `find(name, { his? })` | → sticker or `null` | exact name, then spaces and punctuation looked past, then a sticker's `also`; `his`: his set first |
| `addFiles(files, { pack? })` | → `Promise<{ added: [{ id, name, shrunk?, moving? }], skipped: [{ file, why }], pack }>` | into her pack of that title (or a new one; `pack` its id). why: `not-picture` `too-big` (a moving one only) `full` `broken` `zip` `telegram` `bad-link` `same` (the same picture or link already hers) `heic` `memory`. An import is not offered to him until it is captioned; `added[].moving` marks one kept as it came |
| `caption([{ id, caption }])` | → `Promise<[name kept or '']>` | her captions for several at once: each a `rename` that marks it captioned; an empty caption leaves that one waiting |
| `uncaptioned()` | → her stickers | hers still waiting for a caption (not offered to him), for the page's gentle line |
| `realWords(name)` · `heif(bytes)` · `exif(bytes)` | pure | a file name that reads as words (only for a new import's suggestion) · `'image/heic'`, `'image/avif'` or `''` · a JPEG's `{ has, o }` (an EXIF block there, its orientation 1..8) |
| `addLinks(text, { pack? })` · `links(text)` | → the same as `addFiles` · `[{ name, url }]` | a pasted list of links; `links` only reads it |
| `rename(id, name)` · `remove(ids)` · `renamePack(packId, title)` | → `Promise` | hers only; each reloads once at its end; `rename` is her caption (it marks the sticker captioned) |
| `hisSet()` · `setHis(patch)` · `hisStickers()` | | his set, for the companion open now (bound when the call is made) |
| `stickerRule(ctx)` | → string | the block's text (also for a test) |
| `sniff(bytes)` · `unXor(bytes)` · `moving(bytes, mime)` · `nameFromFile(name)` · `autoName(name)` | pure | what a file is |

It also hands its tag to §7 `keepTag`, so his mood tag before a sticker line is still read.

## 消息操作: edit, delete, recall, quote a message, and his latest reply again (edits 0.1, provisional)

`ModuCore.chatEdit`, in `app/core/chat-edit.js` (after `reach.js` in `index.json`); a core may leave it out (§1, "Members a
core may leave out": the page asks with `in` and draws no menu).

**One rule: a message he may have read never leaves `chat.jsonl`.** What she did is a mark in its `extra` (§5), so the file
stays a 酒馆 chat and a backup or a restore carries it:

| Mark (`extra.`) | Set by | What it means |
|---|---|---|
| `modu_id: <string>` | `appendToChat` and a handle's `append` (`chatOf()`), at birth: every message Modu writes; `chatEdit.quote` for an older or imported one | the message's own pointer, kept in `chat.jsonl` (so on a reload and in a backup), never sent in a prompt or a door body. Every message Modu writes has it from birth; an older or imported 酒馆 message gets one the first time something must point at it (a quote of it, a job booked from it, his reply written again; written to his chat through his handle before the copy is made; its `send_date` may be words: never a pointer). Every copy of a message's words carries it, or holds no words |
| `modu_quote: { who: 'her' \| 'him', text ≤ 200, id }` | `send(text, settings, { quote })` (§1) | her message quotes the message whose `modu_id` is `id`. Found only by `id`, never by words or a date: a quote with no `id` is left alone by a take-back |
| `modu_recalled: <ms>` | `recall` | she took her message back: `mes` is `''` (her words are gone from the file); she sees 你撤回了一条消息 |
| `modu_deleted: <ms>` | `remove` | the same for her message, but her screen shows nothing; on his message, she deleted it on her phone (`mes ''`; his 心声 and tags go with it) |
| `modu_edited: <ms>` | `edit` | her new words are `mes`; the old ones are not kept |
| `modu_changed: <ms>` | `edit` of an unsent message | its words changed before he ever saw it: his history says nothing of it; `send` refuses a quote of it taken before |
| `modu_regenerated: <ms>`, `swipes`, `swipe_id` | `regenerate` | his reply written again; his earlier words stay in `swipes` as 酒馆 keeps them |

**Every copy of words she took back goes:** when a message is taken back, deleted or edited, its own `swipes`, `swipe_id`,
`swipe_info`, `extra.display_text` and `extra.reasoning` go; a quote of it on another message (by `id` only, the same side)
keeps its `id` and `who` and loses its words: `modu_quote: { who, text: '', id, gone: 'recall' | 'delete' | 'edit' }`; every
job booked from it (a promise or next contact from his reply, `payload.reply` = its `modu_id`; a promise read from her
request, `payload.her`) is dropped and keeps no words (`jobs.drop(id, writer, why, { blank: true })`, §26: its
`payload.text` goes, also on a job already ended). His history then says `[She was quoting an earlier message of hers /
something you said, which has since been taken back / changed; its words are gone]`, her screen shows
`chat.edit.quoted.gone`, an unsent turn's kept door body is dropped (`door.forget`: hers, and any that quotes it), the quote
bar closes (by the same `id`, a reply written again too), the closed sheet keeps none of its words, and his day's part about
her (`life.js`, 「她说起…」) is written again from the chat. After an edit no promise is read from the new words. A quote of an
edited message is emptied the same way.

**The three rules.** (1) *One way out for words:* `unsay` in `chat-edit.js` (inside the core) is the only thing that takes a
message's words out; recall, delete, edit and regenerate call it. By the message's pointer, through his handle, it walks:
the message's own copies; quotes of it and the door's kept bodies of those turns and of its own; the jobs booked from it (a
promise or next contact from his reply, a promise read from her request, his reply's jobs booked while she had someone else
open too: `reach.bookFor` gives them `reply` / `her`); `reach`'s missed lines and promise-cap skip lines (§37); the events
waiting for her outside memory (`memory-wait`, §31: each `chat` message has `id`); Modu's memory queue of days
(`memory-queue/days`: her chat line of that day). His day hears it through `edited` (§27: a slot's `said_id`; her part
rewritten for the window and for an older day of that message). A copy made from a message checks the message again right
after its own write (a job, a skip line, a quote, the line a ringing promise would write), so a copy and a take-back that
race end with no words. (2) *One handle per action:* taken before the first await; the chat is changed and written in one
tick; every later write goes through it; after an await `same()` decides (she left him: the rest goes into his folder, his
`[state]` waits as a job there, nothing is drawn); `edited` says `companion` and `here` (§2). Busy is his: his own phase
(`phaseOf`), a regenerate of his, or the very turn of the message on its way to an outside mind. (3) *One door call, one
fresh id, in order* (the door's `edit` row, §38).

Not reached, each an honest limit: a failed write of `chat.jsonl` (the file keeps the words until the next good write, which
puts the whole chat again; she is told); the usage tally in prefs `modu-calls` (设置 › 用量: the first 40 characters of the
last 40 calls, a true record of calls that happened, this browser only); a job booked by an older build with no pointer (a
promise expires a day after its time); a notification, a body, his voice (shown or spoken already); what a model wrote after
reading (memory items, his diary, the evening, posts, the state log: his own writing, not a copy); what an outside memory
source was already told; a backup or her home server's copy (a snapshot she made); another tab of hers that still holds the
old chat and writes it back; a day of his noted for rewriting while she was elsewhere is kept in memory only (a reload
loses the note); after a regenerate she left, the new reply's plan is not read into his day; an `edit` call refused as moved
(she left before it went) is not tried again.

A message of hers that never reached him (`modu_unsent`) is taken out whole when she deletes or recalls it: no mark, nothing
in his history; an outside mind is told all the same once it was handed to the door (`modu_turn`). A held message of hers
(`modu_asleep`, §37) taken back loses that mark, and when none of hers waits any more any `reply-later` job (held while he
slept, or read and left for later) is dropped; `reach`'s wake booking skips a message taken back.

**What he is told.** A card: the history block (§16) puts, in a taken-back message's place, `[She took back a message she
had sent here; its words are gone]` (her turn), in a deleted message of his `[She deleted a message of yours here, on her
phone; its words are gone]` (a system line, never his own voice), after an edited one `[She edited this message after
sending it]`, and before a quoting one `[She is quoting what you said: 「…」]` (`She` is her name when she gave one). A
message with no mark is sent exactly as it is. An outside mind (§38) gets no history: the door has the call **`edit`** (a row,
`door.calls.add('edit', { prefix: 'e', wait_s: 30, needs: ['op', 'turn'] })`), request `{ v, id, companion, at, op:
'recall' | 'delete' | 'edit' | 'his', turn, text, phone }` (`turn` the id of her turn it is about, `text` the new words for
`edit`, else `null`) → `{ v, id }`. A mind that does not list it is never sent one; the change stands on the phone and the
result says `told: 'untold'`. The door's `turn` body carries `quote: { who, text, gone? }` when her message quotes one
(`text` `''` and `gone` once the quoted message was taken back, deleted or edited).

| Name | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `chatEdit.version` | pure | `'0.1'` | |
| `chatEdit.kinds(msg)` | state | message (or a copy: same side, time, words) → `string[]` | the actions it takes now: hers `quote edit recall delete`; his `quote delete`, and `regenerate` when it is his latest message, answering her message right before it (not a 主动 one, not words she took back) and his mind is Modu's own; a chat card or a message taken back: none |
| `chatEdit.canRegenerate(msg)` | state | → `'ok'` or why not | `not-found` `not-his` `card` `outside` `not-latest` `not-reply` |
| `chatEdit.busy(msg?)` | state | → boolean | the open companion's: a reply of his is on its way (his own phase, `phaseOf`, kept per companion: she may leave and come back), one of his is being written again, or (with `msg`) that message's turn is on its way to an outside mind (her send, or a resend from the beat) |
| `chatEdit.recall(msg)` · `remove(msg)` · `edit(msg, text)` | call | → `Promise<{ ok, told, removed?, partial?, failed? } \| { ok: false, code }>` | as the marks above, one write of his chat, the open companion only. `partial: true` and `failed` (the names of the parts that failed: `jobs`, `reach`, `memory-wait`, `memory-days`) when a copy of the words could not be cleared (a storage error); the page tells her in one line (`chat.edit.partial`); a regenerate's result carries the same. `told`: `card` (his history tells him), `told` (the door's `edit` went), `untold`, `never` (an unsent one never handed to the door), `same` (an edit to the same words). Codes: `not-found` `not-hers` `card` `busy` `empty` |
| `chatEdit.regenerate(msg, opts?)` | call | `opts` as `send`'s (`window`, `inner`, `actions`, `settings`, …) → `Promise<{ ok, msg, dropped } \| { ok: false, code }>` | a card only. His prompt is built from the chat without his old reply, asked once (counted as her chat turn, §37), and the new words go into the same message (event `edited` `{ op: 'regenerate', msg }`, never `message`); the `promise` and `next` jobs made since that reply are dropped (`dropped`); his card state moved by the old reply stays, and the new one cannot move it again in the same turn (§29). Refused, the old reply untouched: `busy` (pressed twice), `later` (anything came after it meanwhile; a reply with anything at all after it, a chat card too, is `not-latest`), `moved` (she opened someone else), `failed` (the model, with `why`), `empty`, and the `canRegenerate` codes |
| `chatEdit.quote(msg, part?)` | call | → `Promise<{ who, text, id, taken } \| null>` | the quote for `send`: gives the message its `modu_id` if it had none (and writes his chat); `part` the words of the part of his reply she pressed; `taken` (ms) when it was taken. `null` too when, after that write, she has opened someone else, or the message is gone, taken back or changed |
| `chatEdit.quoteOf(msg, part?)` | pure | → `{ who, text, id? } \| null` | the same without giving a pointer (`id` only when the message has one) |
| `chatEdit.msgId(msg)` | state | → string | the message's `modu_id`, or `''` |

Event `edited` (§2): `{ op: 'recall' | 'delete' | 'edit' | 'regenerate', at: <send_date>, is_user, id?, removed?, dropped?,
msg?, companion, here }` (`msg` for a regenerate; `companion` his id; `here` true only when said while he was still the one
open, since the action began), emitted once his chat is written, before an outside mind is told (that call may wait up to
30 s; the result's `told` says what came of it). Always emitted; the page, `reach` and his day act on the open chat only when
`here` and `companion` is the one open (his day notes the day for his next open otherwise). Nothing changes a memory already
written (§6, §31): the memory job reads `mes`, so what she took back is not read again, and the page says, before she
deletes or edits, that what he already remembers stays (记忆 is where she changes it).

**The chat (the page).** A long press (a right click on a computer) on any part of a message opens a sheet: 复制 (the page's
own, since a long press does not select the words), then what `kinds` gives, less what her switches turn off: 引用, 编辑,
撤回, 删除, 让他重新回. Each element drawn for a message carries it (`el.moduMsg`; a part of his reply also `el.moduPart`, its
words), on every shape: `.b`, `.b[data-photo]`, `div.stk[data-sticker]`, `.b[data-sticker]`, `.actline`, a scene's
`.prose`, and the grey line of a reply with nothing left; a chat card, a stamp, a scene mark and his mood sticker carry none.
The message's parts are `.picked` while the sheet is open; her quote is `.quoted` under her bubble; the bar over the type box
while she quotes is `#quoteBar.quotebar`; a recalled message is `.sysline.recalled` (with a `.reedit` button for this visit).
Nothing opens while she is sending or his reply is coming (a toast). Deleting his reply of several parts deletes them
together, and the sheet says how many. Her switches are the chat's options (apps 0.6 `options.declare('chat', …)`, scope
`contact`, his folder, 设置 › 应用 › 聊天): `edit.quote`, `edit.edit`, `edit.recall`, `edit.delete`, `edit.regenerate`
(switches, on) and `edit.his` (`auto`: on for a card, off for an outside mind; `on`; `off`). Words: `chat.edit.*`,
`chat.opts.*`.

## The report: the phone's last errors and what the self-check found (report 0.1, provisional)

When her phone fails, she sends one text: what the phone kept of its last errors, how its storage behaves, which
browser it is, and what the self-check page found. Built so that nothing of hers can be in it.

**Who makes it.** `app/core/report.js`, a core file loaded after `api.js` and built only on `window.ModuCore`'s public
members (`on`, `storageCheck`, `firstRunError`, `firstRunDetail`, `serviceOf`, `modelServices`, `loadSettings`, `now`, `version`). It adds
one member, `ModuCore.report`, and only when there is none (a core of one's own may bring its own, or none). The page's
screen is `app/screens/report.js` (问题报告, address `#report`); it makes its own section and draws itself when shown.

**What a report holds: an allow-list.** `report.fields` names them, and a report holds no other field. Each field passes
its own rule as it goes in; nothing is copied over whole and cleaned after. A value that is too long is refused, never
shortened (a cut key is still a key), and every word-like value comes from a fixed list in `report.js`.

| Field | What it holds | Never in it |
|---|---|---|
| `format` · `made` | `modu-report/1` · the minute it was made | |
| `tester` | the code she typed once (1 to 3 letters, then 1 to 4 digits), or `''` | a nickname, a QQ number, a handle (none passes the rule) |
| `version` · `core` | the page's build version · `ModuCore.version` | |
| `browser` | `{ name, version (major.minor), engine, os, webview, ua }` | |
| `screen` · `language` | `{ w, h, dpr, standalone }` · `navigator.language` | |
| `storage` | `storageCheck()`'s `{ ok, kind, why, small, big }` (`small` / `big`: `ok`, `no-answer` or a known error name), `usedMB`, `quotaMB`, `persisted` | what is stored |
| `kept` | `device`, or `memory` when the report's own log is kept in memory only (the browser refused, or has no localStorage) | |
| `model` | `local`, `own`, `none`, or the id of a service in `modelServices` | the address, the key, the model's name |
| `firstRun` | `{ failed, name, code }` | the failure's sentence |
| `errors` | the last 20: `{ at, from, about, name, code, step, tries, where, n }` (below) | an error's message, a file or folder name of hers |
| `check` | the self-check's counts `{ at, ok, warn, no, partial }` and, per section with a row that did not pass, `{ id, no, warn, e, files }` (below) | a row's label or value |

Never anywhere in it: chat text, card text (name, description, personality, greetings, 世界书), her name or persona, his
name, memory, a key, a model address. An error's message is free text, where a card's line or a key can sit, so no
message goes in at all.

**An error in the log.** Each field from a fixed list, else left out:
- `from`: `core` (the core's `error` event), `page` (an uncaught error), `promise` (an unhandled rejection), `import`,
  `backup`, `chat`, `app`, `settings`; anything else is `other`.
- `about`: `chat-save`, `contacts-save`, `script`, `storage`, `import`, `backup`, `open`, `first-run`, `model`.
- `name`: read only from a real `Error` or `DOMException` (another object's `name` may be anything), and kept only when it
  is a known name (`TypeError`, `QuotaExceededError`, `AbortError`, … the list in `report.js`); an unknown one is `Error`.
- `code`: the core's own codes (`storage-full`, `storage-lost`, `storage-read`, `memory-only`, `files-missing`,
  `card-missing`, `broken-card`, `broken-chat`, `no-companion`, `no-name`, `paused`, `unfinished`; the model's: `key`,
  `credit`, `net`, `busy`, `server`, `denied`, `noaddress`, `address`, `notmodel`, `model`, `long`, `policy`, `thought`,
  `filtered`, `empty`, `nolist`, `other`; the importer's refusals: `no-chat`, `unknown`, `docx`, `mixed`, `no-kind`), or
  the one the core's own sentence names.
- `step`: the core's save step (`write`, `read-back`, `list`, `read`, `fetch`, `open`).
- `where`: `file:line:col` where the file is one of the app's own (`core.js`, `screens.js`, `index.html`, `life.js`, …,
  `app.js`); `screens.js` is the join of the files in `app/screens/`, in the order of its `index.json`, so the line is in one of them.
- `reason`: why a save failed (`full`, `cut-off`, `no-answer`, `blocked`). `status`: an HTTP status (100 to 599).
- `tries`, `n` (how many times in a row): small whole numbers.

The log is kept in prefs (`modu-report-log`, localStorage), written at most once a second, when a report is made and when
the page goes away or out of sight (`pagehide`, `visibilitychange`), and read back through the same rules; when the
browser refuses, in memory for the visit, and the report says so.

**Who may add to it.** Any part: `report.note(err, from, { about?, where? })`. An `err` is read for its name, code, step
and tries (and those of its `cause`), never its message; a line (a string) only for what it was about and the known
error names in it. The report listens by itself to the core's `error` event, to `modelerror` (its code and status only),
to `storage` with `where: 'memory'`, and to the page's uncaught errors and rejections. A new kind of failure grows the
fixed lists; it never brings free text.

**The tester code.** `report.tester()` → the code or `''`; `report.asked()`; `report.setTester(code)` → the code as
kept, `null` when it is not a code; `setTester('')` records that she has none. Kept in prefs `modu-report-tester`.
问题报告 asks once, until she saves one or says she has none; the row changes it later. The rule is only a shape: a
code-like word (`AMY1999`) passes it. Whether a code is one that was given out is the inbox's to check, against the
codes issued.

**What the self-check found.** `app/check.html` keeps its findings for the report only when she asks: its button
放进小手机的问题报告, or when it was opened from 问题报告 (`check.html#report`, where the button leads back at any time,
finished or not). It counts from its own tables, never from its text, and writes prefs `modu-report-check`:
`{ v: 2, at, ok, warn, no, partial, sections: [{ id, no, warn, e, files }] }`. `id` is the section by a fixed list
(`conclusion`, `browser`, `which-browser`, `storage-state`, `modu-data`, `save-tests`, `save-like-modu`, `height`,
`syntax`, `apis`, `css`, `files`, `card`, `sw`, `boot`, `clean`, `own-errors`, `end`, `other`); `e` the known error
names in its failed rows; `files` (the `files` and `card` sections only) which of the site's own files failed. No row's
label or value goes over: a row may print a name. `report.checkFound()` reads it back, each item from its fixed list.

**Making and sending.** `report.make({ version })` → `Promise<{ data, text }>` (`text`: the lines a person reads and
pastes; `data`: the fields above). `report.text(data)`. Sending is a seam that is **off until an inbox is set**:
`report.inbox(url)` sets the address a report is posted to (JSON, `POST`; https, or this computer), `''` by default;
`report.setSender(fn)` puts a sender of one's own in its place (`fn(data, text)` → a Promise that resolves when it
went), `null` takes it out; `report.canSend()`; `report.send({ report? })` → `{ sent }`, `{ sent: false, why: 'no-inbox' }`,
or `{ sent: false, why: 'failed', name }`. While `canSend()` is false, 问题报告's one button copies the report instead,
and nothing is sent anywhere. The copy is made inside her tap, from the report already on screen, before anything is
awaited (an iPhone allows the clipboard only there); the report is made again after. When a send fails, the next tap
copies.

**A self-builder.** Keep it, and point `inbox` or `setSender` at their own; switch the sending off (`setSender(null)` and
no inbox: the button copies); switch the log off (`report.keep(false)`: no more notes, the kept log taken away); or
replace it whole: set `ModuCore.report` before `report.js` loads (it then adds nothing), or leave `report.js` out of the
join. A host with no localStorage passes its own prefs: `report.usePrefs({ getItem, setItem, removeItem })`. Also
`entries()`, `clear()`, `keys` (the three prefs keys).

## The call's face and its two kinds: `window.ModuFaces` (faces 0.1, provisional)

The call screen draws his face in a video call only through this list, so a VRM, Live2D or a self-builder's own renderer
plugs in without editing the call screen. `app/faces.js` is a plain script loaded after `voice.js`. It is optional: without
it, a video call shows his picture.

| Member | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `version` | | `'0.1'` | |
| `add(renderer, { last? })` | call | → a function that removes it | tried before the ones already there (`last: true`: after them; the page adds its VRM renderer so); the same `id` again replaces it; throws without `id` and `mount` |
| `remove(id)` · `ids()` | call | | the list, in the order tried |
| `mountFirst(host, who, stale?)` | call (the page) | → `Promise<{ id, handle } \| null>` | the first renderer whose `can(who)` is true and whose `mount` gives a whole handle; one that throws, rejects or gives no handle is skipped. `stale()` true (the call ended while loading): the handle is disposed and `null` returned. Each renderer gets a box of its own inside `host`, filling it; a renderer that is skipped, or whose call ended, is removed with its box, so nothing it left touches the next call |

A **renderer** is `{ id, can?(who) → boolean | Promise<boolean>, mount(host, who) → Promise<handle> }`. `who` is
`{ id, name, avatar, mood, kind: 'video' }`, frozen. `host` is an empty element covering the call behind its controls
(`#vrmHost`). A **handle** is `{ setEmotion(mood), setTalking(on), dispose() }`, all three required (the shape `avatar.js`
returns). `mood` is one of joy, sadness, anger, surprise, relief, neutral. `setTalking(true)` runs while his voice plays, or
while his words show when 声音 is off. The page's own renderer is `vrm` (his VRM through `avatar.js`, when he has one). With
none that can draw him, the call shows his picture as §19 says. A tap on it fills the screen (`.noface.full`), and another
tap brings the round one back.

**The call's kinds and states (the page, `#s-call`).** `data-kind` = `voice` (his chat's phone button, `#callVoiceBtn`: his
round picture, no camera tile, no renderer) | `video` (the video button and every other way in). `data-state` = `ring`
(正在呼叫…, a tone made in the page, 说话 and 打字 waiting) → `live` (he picked up, 2.2 to 3.8 s later). The timer and the
通话 app's session start at `live`, so a call hung up while ringing leaves nothing. The 通话 app's `live(ctx)` takes
`ctx.kind` (`'voice'` | `'video'`, absent = video), and its records `call` and `calls` carry `kind` (absent = video).
Calls are behind the developer switch while they are 开发中. A call starts only when `ModuVoices.which` ("His voice through a
service") names a voice; the phone's default voice does not stand in behind 声音. In developer mode she may choose the
phone's own voice for a card (`dev: true`), and then 声音 reads him with it (and `?tts=edge` applies). Outside developer
mode, §34 holds unchanged.

**Test material, developer mode only.** `app/faces-test.js` is a renderer from outside the call screen, added through
`ModuFaces` as a self-builder's would be: with `?face=deno` (a VRM through `app/avatar.js`) or `?face=xiaolang` (Live2D,
Cubism 4) the call screen loads it, and it draws from `app/local/test-faces/`, which is not in this repo (put your own
there). With `?tts=edge`, the call's trial voice is Edge TTS from the same server's `/tts?v=&t=&r=`: a line with Chinese in
it is read by `zh-CN-YunxiNeural`, any other by `en-US-BrianNeural`; no answer means the device's voice. A local server you
run yourself must answer `/tts`; the page asks nothing else of it.

## What he can take in: `window.ModuSenses` (senses 0.1, provisional)

`app/senses.js`, a plain script loaded after `app/photo.js`. It reads the core only through listed members
(`loadSettings`, `serviceOf`, `listModels`, `callModel`, `calls`, `door`, `currentId`, `on`), and calls no model for a
companion whose mind is outside.

| Member | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `see(settings?)` | pure (prefs, the name, the door) | → `{ state: 'yes' \| 'maybe' \| 'no' \| 'unknown' \| 'nomodel', by: 'list' \| 'name' \| 'test' \| 'use' \| 'mind' \| '', model, svc, auto, mind? }` | whether her chat model sees pictures now, and how that is known. `mind: { takes: false, host }` for an outside mind (door 0.1 carries words only; `state: 'no'`, `by: 'mind'`); also `mind: { takes: false, host: '', core: true }` for a core that leaves out `messageParts` (§1: no picture can go in his request, so no test is owed or run). A guess from the name: `maybe` (`-vl`, `vision`, `4o`, `gemini`, `claude`, …), `no` for DeepSeek's `deepseek-chat` / `deepseek-reasoner` on DeepSeek. `auto`: when the test before a first photo ran (0: never) |
| `needsTest(settings?)` | pure | → boolean | the first photo on this model waits for the test: a guess or unknown, never tried by itself, not an outside mind |
| `preflight(settings?, { testing? })` | call | → `Promise<see()>` | before her first photo on an untried model: the model list first when it is OpenRouter's (free), then the test, once per service and model, ever. `testing(v)` is called just before the test goes (the preview then says 正在看…). A test that fails or times out leaves it `unknown`, never `no` |
| `test(settings?, { auto?, wait? })` | call | → `Promise<{ ok, state, why: 'yes' \| 'wrong' \| 'refused' \| 'timeout' \| <§10 code> \| 'mind' \| 'nomodel', by: 'test', detail? }>` | one tiny real request: a 64 px picture of one digit (2 to 9) in one of four colours (red, blue, green, yellow), and "What number is in the picture, and what colour is it? Answer with the number and the colour only, like: 7 red"; no system prompt, no card, `max_tokens` 600; counted `see-test`. Passes only with the right digit and the right colour and no other (Chinese numerals and 红 蓝 绿 黄 count). A 400 / 422 / 404 naming the image is `refused` (`no`); a wrong answer is `wrong` (`no`); any other error leaves the row as it was. 试一下 calls it on every tap; it waits 25 s at most |
| `learn(settings?)` | call | → `Promise<{ see, by: 'list' } \| null>` | the service's own model list (`listModels`'s `takes`, §10): free, not counted |
| `remember(settings, row)` · `guess(model, svc)` · `judge(answer, pick)` · `rowKey(settings)` · `svcOf(settings)` | call · pure | | the row kept for this service and model; the name guess; the test's verdict; the row's key (`<service id or address host>\|<model>`) |
| `where(settings?)` · `told(place)` · `markTold(place)` | pure · call | → `{ dest: 'chat' \| 'mind' \| 'phone', place, svc, host?, router? }` · boolean | where her photo would go now (`phone`: the picture stays on the phone); the places she has been told about once (`chat:<svc>`, `mind:<host>`, `phone`) |

Device prefs `modu-senses` = `{ v: 1, models: { "<svc>|<model>": { see, by, auto?, at } }, told: { "<place>": at } }`: this
device only, like her keys, never in his folder or a backup. The rows are a cache: 试一下 always runs again and overwrites
its row. The event `pictures` (§2) with `why: 'image'` marks the model `no`, by `use`. Not built: an eyes service for a model
that cannot see (`eyes.add` / `eyes.list`), and an outside brain's `takes` (a later door version).

**Her photos: `window.ModuHerPhoto` (her-photo 0.1, provisional).** `app/her-photo.js`, loaded after `app/senses.js`.

- `precheck(file)` → `''`, `big` (over 50 MB) or `notphoto`.
- `shrink(file)` → `{ img, w, h, gif }`: a JPEG at 0.85 on white, at most 1280 px on its long side, drawn again so no EXIF
  field survives; a blank draw is drawn again in two steps; throws `big` / `notphoto` / `heic` / `unreadable`.
- `bind()` → the handle taken at 发送, before any await (`{ H, R, who, her }`).
- `keep(c, pics)` → ids (records `her-photo`, §12, through `c.R` only).
- `remove(c, ids)` → how many left his folder (each record, the picture and his description of it, through `c.R` only, and
  from what this page read, never read back in this visit; its entry's `gone` calls it when she takes the message back).
  One that cannot leave his folder: the others still go, the ids left are kept owed on this phone (`modu-her-photo-gone`,
  never in his folder), and it throws `code: 'photo-left'` with `ids`, so the take-out walk names `her-photo` in `failed`
  and the page tells her (`chat.edit.partial.photo`).
- `sweep(c, msgs)` → how many owed records left his folder now: run when his chat is opened (`loaded`); an owed id that a
  message of `msgs` still names is no longer owed and stays (the take-back did not land).
- `decide(settings)` → `{ pictures, seen, why }` (`why`: `cannot` / `untried` / `nomodel` when it goes as words; the page
  passes it as `pic.why` and `send`'s `picsWhy`); `nomind` and no pictures with a core that leaves out `messageParts`.
- `takes()` → whether the core takes her photo (`messageParts` is there).
- `carry(settings)`: her text message while her photo of this turn is unanswered: `{ pictures: true }` when her model sees
  and she was told about that place; `{ ask: { test, place, svc, router } }` when the carry owes the test first (`test:
  true`, a model nobody has tried) or the first-time notice for a place she was not told about: the page settles that before
  it sends (a carry is a real send); else `{}`. A photo marked `again` (§5) is carried as her current turn's.
- `due(settings)` → `{ pictures: true }` · `{ ask, why: 'untried' \| 'untold' }` · `{ why }`: the one decision `carry` and
  the core's reply-later share (its entry member `decide` answers from it: an `ask` goes as words at his wake, nothing is
  asked of her then). Her photo then reads `[The photo she sent a little earlier has loaded now.]` when an `again` photo goes
  as a picture, and, in a request that is not his answer to her (`kind` other than `chat` / `reply-later`: a promise, a
  message he starts, an app turn), an open photo of her turn reads `[She sent you a photo that you have not opened yet: …]`,
  never "did not load".
- `away(c, text, ids, seen)`: she opened someone else while it was kept: her message goes into his chat, unsent, nothing
  drawn on the screen she has open.
- `marked(c, ids, seen, since, text)` → whether her message carries the mark, putting it on her message (found by time and
  words, through `c.H`) when the core ignored `send`'s `pic` (the backup path).

It adds the `messageParts` entry `her-photo` (§1, §16) and the block `her-photo` (§16), and keeps the `seen` event's lines
(§2) on each photo by its id (no side list of a turn's photos: the core settles them, §1 `send`); a photo whose picture he
got with no line gets one `sideCall('see', …, { chat: true, for })`, never for an outside mind. At most 4 photos in one
message.

## His voice through a service: `window.ModuVoices` (voices 0.1, provisional)

He speaks in a voice she chose for this card, through a voice service, in calls and (with 朗读 on) in the chat.
`app/voices.js` is the list of services, a plain script loaded after `voice.js`; Modu's own entry, `app/voice-wire.js`
(`window.ModuVoiceWire`), is loaded after it and adds itself. Both are optional: without them the page reads only a card's
own approved phone voice (§34), and a call on any other card does not start. The page's part is `app/screens/voice-svc.js`.

| Member | Kind | Arguments → returns | What it does |
|---|---|---|---|
| `version` | | `'0.1'` | |
| `add(entry, { last? })` · `remove(id)` · `ids()` · `get(id)` · `ready(id)` | call | → a function that removes it · · `[id]` · entry · boolean | the list of services, the ones added later tried first (Modu's own is added `last`); the same `id` again replaces it; throws without `id` and `speak`. `ready(id)`: the entry's `ready()` (one that throws is no) |
| `which({ mine, card, dev, ready? })` | pure | → `{ mode: 'service', engine, model, voice, by }` \| `{ mode: 'phone', name, dev, by }` \| `null` | who reads him now. `mine`: her choice for this card (the record below); `card`: §34's `ModuVoice.approved(card, params)`; `dev`: the developer switch. Her choice wins; one she cannot use now (a phone voice with the switch off, a service not set up on this device) falls back to the card's own phone voice; a phone voice of hers is read only in developer mode, whatever her record's `dev` says; a card that declares a phone voice speaks with it. **A card's service voice is never used by `which`**: `approved: true` means nothing for it. `null`: nothing is read, and a call does not start |
| `suggest(decl)` | pure | → `{ engine, model, voice }` \| `null` | a card's (or his params') service voice as a suggestion only, `approved` or not: 给{name}选声音 lists it first as 角色卡建议的声音; it is used only after she heard it (▶) and chose it (用这个). A phone voice, or one with no `voice`, is no suggestion |
| `spoken(text)` | pure | → string | the one cleaner every entrance uses before anything goes to a service: no `*actions*`, no bracketed tags (`[照片: …]`, `[表情: …]`, `[time]`, `【…】`, any `[ … ]`), no HTML-like tags, and no inline action in `（…）` or `(…)`, full-width or half-width, anywhere in a line: every balanced pair is an action and goes, whatever is inside and however long, nested ones too; a lone full-width `（` drops the rest of its line and a lone `）` drops its line up to it, so an unbalanced action is never read; a lone half-width `(` or `)` drops only the mark itself, so smileys and lists keep their words (`好的:) 明天见`, `1) 先吃饭 2) 再睡觉`); 「」 and 《》 are words; `''` when no letter or digit is left: then nothing is sent and nothing is paid. The page puts its photo and 表情包 strips in front of it (`voiceWords`) |
| `sentences(text)` | pure | → `[string]` | his line in pieces to read: at 。！？!?… and line breaks (and `. ` before a capital), a piece under 6 characters joined to the next, none over `MAX_PIECE` (180), at most `MAX_TOTAL` (1200) characters of one answer; a piece with no letter or digit is dropped |
| `lines({ text, whole?, fetchLine(piece, signal), play(blob, signal), onStart?, onEnd?(ok), onFail?(err) })` | call | → `{ parts, done, stop() }` | `text` goes through `spoken` first; `whole: true`: one request for the whole answer (朗读). One answer read piece by piece: the first piece is asked at once, each next one when the one before starts playing (at most one piece ahead is paid for). A failed piece stops the rest, never asked again; `onFail` once, then `onEnd(any played)`. `stop()` aborts what is in flight, is quiet, and ends with `onEnd(true)` if a piece had started |
| `wav(bytes, rate)` · `silentWav()` · `sniff(bytes)` | pure | → `Uint8Array` · a `data:` URL · `'mp3' \| 'wav' \| 'ogg' \| 'flac' \| 'aac' \| ''` | bare 16-bit mono PCM made a WAV file; a short silent clip at 48 kHz (played inside her tap to unlock sound on iPhone Safari); what kind of sound a body starts with |
| `testDoor({ host, dev, query, stored })` | pure (test-only) | → boolean | the page checks may open a call on a card with no voice only when the page is served from exactly `localhost` or `127.0.0.1`, the developer switch is on, and the check asked (`?callvoice=skip` or `localStorage['modu-callvoice'] = 'skip'`). Never on her site or any other host |

An **entry** is `{ id, label?, ready() → boolean, models?() → Promise<[model]>, speak(text, { model, voice, signal }) →
Promise<Blob>, transcribe?(blob, { signal }) → Promise<string> }`. `speak` gets one piece of his line and nothing else, and
gives back sound the page can play, or throws with `code` (below) and a `detail` scrubbed of every key. A `model` is
`{ id, name, voices: [id] | null, format }` (`voices: null`: the service lists none and she types one). A model served by
several providers lists only the voices all of them take; when they share none, `voices` is the first provider's list and
the model carries `mixed: true` (a voice may work on some of its providers only). `transcribe` is part of the shape and not
built: no entry has it yet, and the page does not call it (her words come from the phone's own speech recognition).

**Her choice for this card** is the record `voice/his` in his folder (§12; writer the page's `voice-svc.js`, manifest app
`voice`): `{ type, id: 'his', engine: 'wire' | 'browser' | <an entry's id>, model?, voice?, name? (a phone voice), dev?
(true for a phone voice: read only with the developer switch on), by: 'her', at, v, date }`. It travels with him in a backup
like any record type; no sound is ever kept in it or anywhere. A card that declares a service voice does it the §34 way:
`card.extensions.modu.voice` (or `params.voice`) `{ approved: true, engine: '<an entry id>', model, voice }`. **What that
field means:** for a service voice it is a **suggestion**, never a choice: it is not read by itself, `approved` changes
nothing, and a call stays refused until she has chosen a voice on the 声音 page (the suggestion listed first, heard with ▶,
taken with 用这个). For a phone voice (`engine: 'browser'`) it means what §34 says.

**Modu's own entry, `wire` (`window.ModuVoiceWire`, voice-wire 0.1).** One OpenAI-shaped speech endpoint:
`POST {address}/audio/speech` `{ model, input, voice?, response_format }` → the sound itself. The address is OpenRouter's
(`https://openrouter.ai/api/v1`, her OpenRouter key), the chat's own (read through `ModuCore.currentSettings()` at the
moment of each line, never copied: the same rule as §43), or a relay's she types (`compat`, a key optional).

| Member | Shape | What it does |
|---|---|---|
| `SERVICES` · `service(id)` | `[{ id, name, base?, keyUrl?, chat?, needsBase? }]` | `openrouter`, `chat`, `compat`, in this order |
| `settings()` · `save(patch)` · `forget()` · `ready()` · `keyStale()` | `{ service, key, base, model }` · boolean | `localStorage['modu-voice']`, this device only: never in his folder, a backup, a record, a log or an error text. Under `chat` no key is kept. **A key is bound to the address it was typed for** (kept with `keyFor`): a new service or a new relay address drops it before any request, and a relay with no key of its own never gets the chat's. Every request address is built as a URL (an address with a query keeps it after the path); a key never goes into one. `keyStale()`: a key kept on this device that is not bound to the address stored now (saved by an older build, or an address changed by hand): never used, never bound by a later save that brings no key; the 声音 page's service block and the call's refusal say it needs pasting again. **No request follows a redirect** (`redirect: 'error'`): it ends as `net`. `model` is the speech model whose voices she browses; her choice for a card carries its own. A new service starts with no model and no key. `ready()`: a service with an address, and a key for OpenRouter |
| `models()` | → `Promise<[model]>` | OpenRouter: `GET {base}/audio/speech/models` (each model's speech output: `supported_parameters.voice` `{ type: 'enum', values }` or `{ type: 'unknown' }`, `response_format.values`); if that is not there, `GET {base}/models?output_modalities=speech`. A relay: `GET {base}/models`, the names that say speech (not transcription); `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` with OpenAI's voices. Kept for the visit |
| `format` of a model | `'mp3' \| 'wav' \| 'pcm:<rate>' \| ''` | asked for: mp3 when listed, else wav, else bare PCM when its rate is published (Gemini 24 kHz, HeyGen 44.1 kHz; wrapped as WAV here), else `''`: the model is listed as "cannot play here" and never asked. A model whose formats are not listed is asked for mp3 (Gemini: wav) |
| `speak(line, { model, voice, signal, format?, seen? })` | → `Promise<Blob>` | one request, never repeated by itself (each may cost money). `seen` (optional, for a developer's log): called once with what the service answered, before it is judged: `{ status, type, bytes, head, kind, asked, big }` (the media type without its parameters, the length, `head`: the first 16 bytes as hex only for a 2xx body that is not text (its first 4 only when it is no sound `ModuVoices.sniff` knows), else `text`, `json` or `html`, what `ModuVoices.sniff` saw, the format asked); never the words, the key or the address. A `seen` that throws changes nothing. Its answer is read under one clock (`wait.ms`, 30 s) and up to `MAX_AUDIO` (8 MB), piece by piece, dropped as soon as it passes (a huge body is never read whole). Only sound is handed back: a 200 that is JSON, text, a web page, empty, or bytes that are not sound and not labelled `audio/*` is `notaudio`. Bytes labelled `audio/*` that are no sound it knows (not whole MP3 or ADTS frames, WAV, Ogg or FLAC: raw PCM labelled as mp3, m4a, WebM, a broken mp3) are `format`. **The bytes decide:** a body that does not start like sound is never played, whatever its label; one that reads as words is classified (`money`, `key`, …); bare PCM is wrapped only when it is labelled PCM (`audio/pcm`, `audio/l16`, `audio/raw`) and is whole samples. A header with no sound after it (an ID3 tag alone, a WAV with no samples, under 128 bytes) is not sound. A streamed WAV whose data size is the placeholder `0` or `0xFFFFFFFF` is sound when samples follow, and `ModuVoices.fixWav` sets its sizes so it plays; an ID3 tag with zero padding before real frames is sound |
| codes | | `nokey`, `nomodel`, `net` (no answer: offline, a wrong address, or a service that does not let a web page call it, CORS: a page cannot tell them apart), `slow`, `stopped` (her hang-up, quiet), `cut` (broke off while it came: maybe charged), `big`, `notaudio`, `format`, `key`, `money`, `busy`, `refused`, `voice`, `model`, `noservice` (no `/audio/speech` there), `other`. The page has one plain line for each (`voice.err.*`) |
| `classify(status, body)` · `scrub(text, keys)` · `masked(key)` · `parseModel(m)` · `pickFormat(id, formats)` · `wait` · `MAX_AUDIO` · `OPENAI_VOICES` | pure | **The scrub** takes out each key sent (hers and, under `chat`, the chat's) as written, url-encoded and inside base64 at its three alignments, **without regard to case** (an all-capitals copy too), as hex, split by spaces, line breaks or JSON escapes, and the parts of an address that may carry a token (a path part of 16+ characters with no `-` or `.`: a token of letters only), before the detail is cut to 400 characters |

**The page** (`app/screens/voice-svc.js`). 声音 (`#s-voice`, `#voiceSvcBlock`): {name}的声音 (his voice now, 给{name}选声音,
去掉{name}的声音) and 声音服务 (服务, 地址, key, 说话的模型, 拉取说话的模型, 试听, 删掉), with the cost and privacy line.
给{name}选声音 lists the voices of the chosen model; ▶ reads one fixed line (`voice.try.line`, never card text), kept for the
visit so a second ▶ is free; 用这个 shows only after that voice was heard. In developer mode it also offers the phone's own
voice (`dev: true`). **Calls**: `go('call')` on a card where `which` gives `null` opens one sheet ({name}还没有声音,
去给{name}选声音, 先不打了) and nothing rings (both kinds of call). With a voice, 声音 starts on; the tap that starts the call
unlocks one `<audio>` (the silent clip); his answer is read through `lines`; a new answer, her mic, 声音 off and hanging up
stop it at once; a failed line leaves his caption, moves his mouth on a timer, and says so once per call. **朗读** in the
chat reads through the same service (never the phone's voice for a service voice, even when it fails), **only while his
chat is the screen she has open and the page is visible, for a new message (at most 2 minutes old; a reply written again at
her tap counts as new), after a tap in this page load opened sound, as one request per message**. The 声音 page's 朗读 switch
off stops a line that plays; one play at a time on the one `<audio>`. 试一下 reads his last message's spoken parts (as
朗读), through the same cleaner. After a reload, while sound is locked, the first message that would have been read shows
one quiet line in his chat (`.vs-locked`, `voice.locked`); a tap on it, or on any sound control, opens sound; nothing is
sent meanwhile. Calls stay behind the developer switch.

**For a self-builder:** keep your own voice by adding an entry (`ModuVoices.add({ id: 'mine', ready, speak })`) and
writing `{ approved: true, engine: 'mine', voice }` into the card or `params.voice` (a suggestion: she hears it and takes it
once with 用这个 in 给{name}选声音); or answer `POST {address}/audio/speech` with the sound, and pick 中转站 with that
address. Leave voice out by leaving out `voices.js` and `voice-wire.js`.

## Who owns what

| Interface | Owner (may grow it): the file or module | Everyone else |
|---|---|---|
| §1 §2 §6 §7 §10 §12 §16 §23 | `app/core.js` (the core; app sessions, neutral cards: `app/core/sessions.js`; `turn`: `app/core/turn.js`; notice rules: `app/core/events.js`) | read and call only; every app may write the log (§23); a later version adds notice rules (§1) |
| §3 §4, the page shell | `app/index.html` (markup) and `app/screens/`, `app/words.txt`, `app/layout.css` and `app/skins/` | apps add their own section and scoped CSS |
| §5 | `app/core.js` (Store); her edits to his card: `app/core/card-layer.js` (`ModuCore.cardLayer`) | |
| §8 §9 | `publish` in `app/core.js`; the bridge on the other side of §9 is not in this repo | |
| §11 | `app/apps/registry.js` and the page hook in `app/index.html` (markup) and `app/screens/` (apps 0.5: `ctx.session`, `ctx.contact`, the address, the picker, the header chip, the ··· contactActions) | every app in `app/apps/<id>/` builds on it, and declares its own `writes` |
| §13 | `app/backup.js` | 设置 calls it |
| §14 | `app/look.js` | the page and safe mode call it |
| §15 | `app/safe.js` | the page calls it |
| §17 | `app/kaomoji.js`; the data file `app/kaomoji.txt` | the page calls it |
| §18 | the page hook in `app/index.html` (markup) and `app/screens/` (the neutral cards since apps 0.5) and `appendToChat`'s `announce` option, `addChatCard`, `chatCardKind` in `app/core.js` | apps call it; only `s.end({ card })` makes a summary card |
| §19 | `app/index.html` (markup) and `app/screens/` (设置 → 关于, `data-dev`, the version meta) | apps never read the switch |
| §20, and §1 first run | `app/lock.js`; `firstRun`, `greetingFor`, `removeContact`'s `files` in `app/core.js` | the page calls it |
| §21 | `app/life.js` | 朋友圈 and 日记 call it and give it their `life` part (life 0.2; `offers` since life 0.3); the page loads it |
| §22 | `app/voice.js` | the page calls it |
| §24 | `app/core.js` (`myRecords`, `shareWith`, the `known` block) | apps keep her things in `myRecords`, and share through `shareWith` only |
| §25 §26 §27 §28 §29 §31 §32 §33 §35 | `app/core.js` (header: `app/core/records.js`; jobs and the bell: `app/core/jobs.js`; the day record: `app/core/day.js`, the day itself `app/life.js`; params: `app/core/params.js`; card state: `app/core/card-state.js`; memory source: `app/core/memory-source.js`; layers: `app/core/layers.js`; prompts: `app/core/prompts.js`, their words `app/prompts/`; pronouns: `app/core/store.js`) | read and call only; apps book jobs, declare `jobs.kinds` and `life.offers`, and nudge only keys a card declared |
| §30 | the memory engine (`app/core/memory.js`, `app/core/memory-job.js`) and context assembly (`app/core/context.js`) | shape only until built |
| §34 | `app/voice.js` | the page hides voice UI by it |
| §36 | the behaviour rules and the invite card (§18) | |
| §37 | `app/core/clock.js`, `app/core/reach.js`, `app/core/settings.js` (the core); `app/scheduler.js` (the page's side) | other parts read `paused()` and call `sideCall`; apps book jobs |
| §38 | `app/core/mind.js` (the core); `app/scheduler.js` and `app/apps/peek/app.js` add the kinds named after apps | every caller hands the door its request and its own way; nobody else calls an outside brain |
| §39 | `app/core/look-pack.js` (`ModuCore.plaza`); `app/plaza.js` names it `window.ModuPlaza`; the 美化 screen adds the importer kind | read through `ModuPlaza` only; a core without `plaza` shows no 导出 or 导入美化包 |
| §40 | `app/core/honor.js` (`ModuCore.honors`), `app/honor.js` (`ModuQR`), `app/screens/honor.js` | the page calls `draw()`; her titles stay in her store and his prompt never reads them |
| §41 | `app/core/home.js` (`ModuCore.home`); the template server: `server/home/` | the scheduler calls `home.wake`; the door reaches a relay only as a `url` |
| §42 | `app/shell.js` (the only file that reads `window.ModuShell`) | a shell gives the object; the page reads `ModuShellLink` in 关于 only |
| §43 | `app/photo.js` (the only file that reads or writes `modu-photo` and the records `photo` and `photo-look`); its page part `app/screens/photos.js` | the chat bubble calls `photoFill`, 设置 calls `renderPhotoBlock`; 相册 may read the `photo` records |
| 表情包 | `app/stickers.js` (the only file that reads or writes the records `sticker` and `sticker-set`); its page part `app/screens/stickers.js` | the chat bubble calls `stickerEl`, previews call `ModuStickers.tags`; his prompt gets the `sticker` block |
| 消息操作 | `app/core/chat-edit.js` (`ModuCore.chatEdit`, the one way words are taken out) | the page calls it; every part that keeps a copy of a message's words is walked by it |
| The report | `app/core/report.js` (`ModuCore.report`); the screen `app/screens/report.js` | the page calls it |
| the call's face (`window.ModuFaces`, faces 0.1) | `app/faces.js`; the page's VRM renderer: `app/screens/call.js` | anyone adds a renderer with `add`; the call screen calls `mountFirst` |
| what he can take in (`window.ModuSenses`, senses 0.1) | `app/senses.js` (the only file that reads or writes `modu-senses`); its page part `app/screens/senses.js` (设置 → 图片和声音) | her photos ask `see`, `needsTest`, `preflight`, `where`, `told`; 设置 calls `test`; nobody else calls a model to find out |
| her photos (`window.ModuHerPhoto`, her-photo 0.1) | `app/her-photo.js` (the only writer of the records `her-photo` and of the `her-photo` entry of `messageParts` and block); its page part `app/screens/her-photos.js` (＋, the preview, her bubble, the grey line) | the chat bubble calls `herPhotoEl`, `picNote`; the take-out walk of message actions removes its records with its message |
| his voice through a service (`window.ModuVoices`, voices 0.1) | `app/voices.js` (the list); `app/voice-wire.js` (the only file that reads or writes `modu-voice`); its page part `app/screens/voice-svc.js` (the only writer of the record `voice`) | anyone adds an entry with `add`; the call screen and 朗读 read him only through `which` and an entry's `speak` |
| this page | whoever changes an interface, at the same time | |
