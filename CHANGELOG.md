# Changelog

What changed between one public version of Modu and the next, newest first. 中文在每一版的后半部分。

## v0.6.0

The version before this one was v0.5.5. Before you update, export a backup (设置 → 备份 → 导出备份).

### New

- **Photos, both ways.** Send him a photo from your phone and he sees it and answers it. He can send his own
  photos too, drawn by an image model with your own key, or by the service you already chat with. Your photo
  goes only to the model service you chose. If you take a message back, its photo and what he made of it go
  from his folder too.
- **Stickers.** 方方, Modu's own sticker pack, newly drawn, and stickers of your own, imported from QQ or
  WeChat. He can send stickers back.
- **Message actions.** Press and hold a message: take it back, edit it, delete it, quote it, or ask him for
  his last reply again.
- **Edit his card.** In 档案 you can change his card and his 世界书, with 恢复原样 to go back to the card as it
  came. 关于我 is a note about yourself that he reads.
- **His voice.** He can speak with a real voice through a voice service you choose. His messages can show as
  voice bubbles, and 朗读 reads a message aloud. Voice and video calls are in the code but stay behind the
  developer switch for now.
- **一起读书.** Bring your own books and read alone or with him. 问问他 asks him about the part on your screen.
- **The new 广场.** Three shelves: 美化 · 应用 · 游戏. Preview a look before you take it. Four small games of
  Modu's own, played with him, run in the closed box.
- **美化.** Choose each part of a look on its own, nine font packs (downloaded only when you pick one), and a
  set of thin-line icons.

### Better

- **Time in his words.** A card that writes the time into his replies keeps it, and the chat shows it cleanly.
- **The version.** 关于 shows v0.6.0.

### Known limits

- The closed box for 广场 code is still not a finished security boundary (see v0.5.5 below). The four games
  on the shelf are Modu's own; do not add code from a source you do not trust.
- Calls are developer-only: on iPhone a call can stop hearing you.

### For people who build their own

[INTERFACES.md](INTERFACES.md) has the new interfaces: 照片 (§43), stickers, message actions, the call's
face (`window.ModuFaces`), what he can take in (`window.ModuSenses`) and his voice through a service
(`window.ModuVoices`). [ADOPTION.md](ADOPTION.md) names the two new members a core of your own may answer
(`currentSettings`, and `chatEdit`, which it may leave out).

---

### v0.6.0（中文）

上一个公开版本是 v0.5.5。更新前请先导出备份（设置 → 备份 → 导出备份）。

**新增**

- **照片，双向。** 从手机里发一张照片给他，他看得到，也会回应。他也能发自己的照片：用你自己的图像 key 画，或者用你聊天用的同一个服务。
  你的照片只发给你选的模型服务。撤回一条消息时，它的照片和他对照片的描述也会从他的文件夹里删掉。
- **表情包。** 方方，Modu 自己的表情包，全新画的；也可以从 QQ 或微信导入你自己的表情。他也会回你表情。
- **消息操作。** 长按一条消息：撤回、编辑、删除、引用，或者让他把上一条回复重新说一遍。
- **编辑他的卡。** 在「档案」里可以改他的卡和世界书，「恢复原样」能回到卡原来的样子。「关于我」是一段关于你自己的备注，他会读到。
- **他的声音。** 他可以通过你选的语音服务用真的声音说话。他的消息可以显示成语音气泡，「朗读」会把一条消息读出来。
  语音和视频通话已经在代码里，但目前只在开发者开关后面。
- **一起读书。** 带上你自己的书，一个人读或和他一起读。「问问他」会问他你屏幕上的那一段。
- **新的广场。** 三个货架：美化 · 应用 · 游戏。美化包可以先预览再拿。四个 Modu 自己的小游戏，和他一起玩，在封闭的盒子里运行。
- **美化。** 一套美化的每个部分都能单独选；九套字体包（选中时才下载）；一套细线图标。

**改进**

- **他话里的时间。** 会在回复里写时间的卡，时间会保留下来，聊天里也显示得干净。
- **版本。** 「关于」里显示 v0.6.0。

**已知限制**

- 广场代码用的封闭盒子仍然不是完整的安全边界（见下面的 v0.5.5）。货架上的四个游戏是 Modu 自己的；不要添加来源不可信的代码。
- 通话只给开发者用：在 iPhone 上通话可能会听不到你。

## v0.5.5

The version before this one was v0.5.4.2. Before you update, export a backup (设置 → 备份 → 导出备份).

### New

- **广场, a shelf of looks.** A new tile on the home screen. Seven looks (美化包) are on the shelf; one tap
  adds one. A look is a single file, so you can export your own and pass it on, or import one somebody
  gave you. A new look goes on as a 30-second trial with 保留 and 撤销, so a look that hides the buttons
  cannot lock you out. The looks on the shelf are free to use and to change, not to sell.
- **档案, his file.** See what is in his card: his description, his openings, his 世界书. Write a note
  about yourself that he reads.
- **A card with several openings.** 搬家 lets you choose which opening he starts with, and tells you in one
  line what came in. A persona written as a plain text, Word or JSON file can be imported too.
- **线下, a scene in person.** A switch in the chat. While it is on he writes in prose, as a scene, in place
  of text bubbles.
- **App options.** Each app has its own settings, per companion or for the whole phone, and says whether
  he will know about a change. Do-not-disturb hours can be any hours you like.
- **我的称号, titles.** A title card carries a code; save the picture and claim the title in Modu.
- **问题报告, a report you can copy.** The phone keeps its last errors and what its self-check found, and
  hands them to you as one text. Nothing from your chats or his card is in it.

### Better

- **A model before the first message.** With no model set, Modu asks for one in plain words. The key is
  remembered on your device by default, with one line that says where it stays.
- **What you see of his words is cleaner.** A card's own machinery (status panels, raw tags) no longer
  shows in the chat. A sign shows while he is writing. When a service refuses a reply, the phone says so in
  its own words.
- **He stays himself.** A card written long keeps its own length and manner. The opening you picked holds.
- **More than one companion.** A reply, a memory or an app's record is written to the companion it was made
  for, also when you opened somebody else in the meantime. One known gap is left, in one loading path.
- **Small screens.** The home screen's icons and the calendar fit short windows. The lock screen no longer
  passes a tap through to what is behind it. Leaving a video call no longer loops back into it.
- **Saving.** A save that stalls says so, and says what to do.

### Experimental

These are in the code and not finished. Try them if you like to tinker; do not rely on them.

- **A home server of your own** (`server/home/`). A small server you run yourself, so three things can work
  while the phone sleeps: a relay to a brain of your own, his booked moments, and an encrypted copy of your
  data. It has only been run on a PC so far, and no settings screen connects it yet. Modu itself hosts
  nothing.
- **The Android shell.** `app/shell.js` is the page's side of an Android app that wraps Modu. The app itself
  is not in this release and has never run on a real phone.
- **Code from the 广场.** The shelf can carry small apps and games that run in a closed box
  (`app/box.js`). No such item is on the shelf yet. The box is not a finished security boundary: in
  Chromium a boxed page can still send data out in ways we know of. Do not add code from a source you do
  not trust.
- **English.** The phone's own text exists in English (`app/words.en.txt`), but the switch is not offered
  yet.
- **A brain of your own.** A companion can be answered by your own agent in place of a model service
  (INTERFACES.md §38). For people who build their own setup.

### For people who build their own

[INTERFACES.md](INTERFACES.md) and [ADOPTION.md](ADOPTION.md) are published for the first time: every
interface between Modu's parts as it stands in this version, and what you can take into your own build.

---

### v0.5.5（中文）

上一个公开版本是 v0.5.4.2。更新前请先导出备份（设置 → 备份 → 导出备份）。

**新增**

- **广场：美化包的货架。** 桌面上多了一个「广场」。货架上有七套美化包，点一下就能用。美化包是一个文件：可以导出自己的送人，
  也可以导入别人给的。新的美化包先试用 30 秒，有「保留」和「撤销」，所以就算它把按钮挡住了也不会卡死。货架上的美化包可自用、可二改，不可商用。
- **档案。** 可以看他的卡里有什么：人设、开场白、世界书；还可以写一段关于你自己的备注，他会读到。
- **有多个开场白的卡。** 搬家时可以选他用哪一个开场白，并用一行字告诉你带进来了什么。纯文本、Word、JSON 写的人设也能导入。
- **线下。** 聊天里的一个开关。打开后他用成段的文字写场景，不再是一条条气泡。
- **应用设置。** 每个应用有自己的设置，分「和他」和「这台手机」，并且写明改了以后他会不会知道。免打扰时间可以自己定。
- **我的称号。** 称号卡上带着一个码；把图片存下来，在小手机里领取。
- **问题报告。** 小手机会记下最近的报错和自检结果，合成一段文字给你复制。里面没有你的聊天内容，也没有他的卡。

**改进**

- **发第一条消息前先选模型。** 没设模型时，小手机会直接用大白话请你选。key 默认记在你的设备上，并有一行字说明它留在哪里。
- **他说的话更干净。** 卡自带的状态栏、原始标签不再显示在聊天里；他正在写的时候有提示；模型服务拒绝回复时，小手机用自己的话告诉你。
- **他还是他自己。** 写得长的卡保持自己的长度和语气；你选的开场白不会被换掉。
- **不止一个联系人时。** 回复、记忆、应用里的记录，都写给它原本属于的那个人，哪怕中途你点开了别人。还剩一个已知的缺口，在一条载入路径上。
- **小屏幕。** 桌面图标和日历在矮窗口里放得下；锁屏不会再把点击漏到后面；挂掉视频通话后不会又绕回去。
- **保存。** 保存卡住时会说出来，并告诉你该怎么办。

**实验性功能**

这些已经在代码里，但还没做完。喜欢折腾可以试，不要依赖它们。

- **自己的小服务器**（`server/home/`）。一个你自己架的小服务器，让三件事在手机睡着时也能进行：转接到你自己的大脑、他约好的时间、你的数据的加密副本。
  目前只在电脑上跑过，小手机里还没有连接它的设置页。Modu 自己不托管任何东西。
- **安卓外壳。** `app/shell.js` 是页面这一侧，对接一个把 Modu 包起来的安卓应用。这个应用本身不在这一版里，也还没在真机上跑过。
- **广场里的代码。** 货架可以放在封闭盒子（`app/box.js`）里运行的小应用和小游戏，但货架上现在还没有这类东西。这个盒子还不是完整的安全边界：
  在 Chromium 里，盒子里的页面仍有已知的办法把数据送出去。不要添加来源不可信的代码。
- **English。** 小手机自己的文字已有英文版（`app/words.en.txt`），但切换开关还没有开放。
- **自己的大脑。** 可以让你自己的 agent 代替模型服务来替他回答（INTERFACES.md §38）。给自己搭系统的人用。

**给自己搭系统的人**

[INTERFACES.md](INTERFACES.md) 和 [ADOPTION.md](ADOPTION.md) 第一次公开：这一版里各部分之间的全部接口，以及你可以拿走哪些部分（英文）。
