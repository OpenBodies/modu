# Modu

A browser-based "virtual phone" (小手机) for chatting with AI characters and companions.

Bring a character card or your companion persona and your chat history over, then start talking
and playing together in Modu. The character's memories are stored as plain files you can read,
edit and delete. Nothing is hosted for you: the chats live in your browser or in a folder you pick,
and the model is a service you choose and pay for yourself.

## Status

Version 0.5.5. What is new: [CHANGELOG.md](CHANGELOG.md).

## Try it

Modu is plain HTML, CSS and JavaScript, with no build step.

1. Download or clone this repository.
2. Serve the folder from your own computer, for example with Python:

   ```
   python -m http.server 8792 --bind 127.0.0.1
   ```

3. Open `http://127.0.0.1:8792/app/index.html` in Chrome, Edge or Safari.
4. On the first message Modu asks for a model service. Pick 其他模型服务 and fill in the address, the
   model and your own API key (any service that speaks the OpenAI chat format and allows calls from a
   browser). The key stays on your device.

A sample companion is there on the first run. To bring your own, open 搬家 and drop a character card
(PNG or JSON) and, if you have one, a chat export.

To put Modu on a phone's home screen: [docs/install-on-phone.md](docs/install-on-phone.md) (中文).

## What is here

| Folder | What |
|---|---|
| `app/` | the phone: the page, the core (`core.js`), the apps, the looks, every line of text (`words.txt`) |
| `face/` | a 3D face on its own page, for a model file of your own |
| `samples/` | the sample companion |
| `server/home/` | a template for a small server of your own (experimental, see the changelog) |
| `docs/` | putting Modu on a phone's home screen; what a card author can put in a card folder |

For people who build their own companion setup and want only some of Modu's parts:
[ADOPTION.md](ADOPTION.md) says what you can take, and [INTERFACES.md](INTERFACES.md) lists every
interface between the parts.

## License

Apache License 2.0. See [LICENSE](LICENSE). The sample companion has its own notice in
[samples/LICENSE](samples/LICENSE); bundled libraries and fonts keep their own licence files.

---

## 中文

Modu 是一个在浏览器里运行的“小手机”，用来和 AI 角色、AI 伴侣聊天。

把角色卡或你的伴侣人设，连同聊天记录一起带过来，然后在 Modu 里一起聊天、一起玩。角色的记忆是普通文件，你可以自己看、改、删。
Modu 不替你托管任何东西：聊天记录在你的浏览器里，或在你选的文件夹里；模型用的是你自己选、自己付费的服务。

**现状**：v0.5.5。这一版有什么新东西，见 [CHANGELOG.md](CHANGELOG.md)。

**试用**：Modu 是普通的 HTML、CSS、JavaScript，不需要编译。

1. 下载或克隆这个仓库。
2. 在自己的电脑上把这个文件夹当作网站打开，比如用 Python：`python -m http.server 8792 --bind 127.0.0.1`。
3. 用 Chrome、Edge 或 Safari 打开 `http://127.0.0.1:8792/app/index.html`。
4. 发第一条消息时，小手机会请你选一个模型服务。选「其他模型服务」，填地址、模型和你自己的 API key
   （任何兼容 OpenAI 聊天格式、并且允许从浏览器直接调用的服务都可以）。key 只留在你的设备上。

第一次打开时会有一个示例角色。要带自己的角色，打开「搬家」，把角色卡（PNG 或 JSON）放进去，有聊天记录也可以一起放。

把小手机放到手机桌面：见 [docs/install-on-phone.md](docs/install-on-phone.md)。
写卡的作者：见 [docs/cards-for-creators.md](docs/cards-for-creators.md)。

**这里有什么**：小手机本身在 `app/`；单独的 3D 脸在 `face/`；示例角色在 `samples/`；`server/home/` 是一个自己架小服务器的模板（实验性）。
自己搭伴侣系统、只想用 Modu 其中几块的人：[ADOPTION.md](ADOPTION.md) 讲能拿走什么，[INTERFACES.md](INTERFACES.md) 列出各部分之间的全部接口（英文）。

**许可证**：Apache License 2.0，见 [LICENSE](LICENSE)。示例角色的说明在 [samples/LICENSE](samples/LICENSE)；随附的库和字体各自带着自己的许可证。
