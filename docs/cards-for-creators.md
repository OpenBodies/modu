# 给写卡的人：一个 Modu 角色文件夹里能放什么

这页写给酒馆（SillyTavern）的写卡作者，不需要会编程。你的卡在 Modu 里照常能用：只放一张 png 也完全可以。
这页讲的是：**除了 png，你还可以在同一个文件夹里放哪些文件，Modu 怎么读它们**。

几条先说清楚的规矩：

- **Modu 从不改你的卡。** 卡、预设、世界书、正则、params.json、contacts.json，导入时原样存下，导出时原样还回去，一个字节都不变。
- **Modu 不会给你的卡加分数。** 好感度这类隐藏数值只在你的卡自己声明时才有；没声明的卡没有任何数值。
- **隐藏数值永远不显示。** 没有数字、没有进度条、没有表单可以改它。只有角色在聊天里的标签（下面会讲）能让它动。
- **酒馆助手脚本、MVU、HTML 前端、外链都不会运行**，只是原样保存；搬家时会列在「这里不用的部分」。
- 下面所有例子都是这页自己编的，角色叫「阿岑」，一个开陶艺工作室的人。拿去改成你自己的就行。

开发者看的完整说明在 [INTERFACES.md](../INTERFACES.md) 的 §28 到 §35。

---

## 1. 文件夹长什么样

```
阿岑/
  阿岑.png            ← 你的卡（必须有）
  params.json         ← 角色参数：作息、地点、心情，还有卡自己的隐藏数值
  阿岑的世界.json      ← 世界书（可以有好几个）
  contacts.json       ← 他手机里的联系人（查手机 → 联系人）
  阿岑-正则.json       ← 正则
  preset.json         ← 预设（可选）
```

导入方法：在 Modu 的「搬家」里，把这些文件**一起选上**（png 和其他文件同一次选）。搬家会给出一张回执，每个文件一行，写着它变成了什么
（「文字替换 1 条」「联系人 4 个」之类）；认不出来的文件会单独列在「没认出来的文件」里，**不会被使用**。

角色已经导入以后，想补一个文件（比如后来写好的 contacts.json）：打开这个角色，去搬家里**只选这个文件**（不带卡、不带聊天记录），
它会被放到卡旁边。（这样后补的世界书照常按数值开关，但不会给第 2 节说的「暗流」提示；想要暗流，世界书要和卡一起导入。）

**Modu 怎么认文件**（文件名大多不重要，看的是内容）：

| 内容 | 认成 |
|---|---|
| 有 `"prompts": [...]` | 预设 |
| 一组每条都有 `findRegex` 的脚本（直接是列表，或 `{"scripts": [...]}`） | 正则 |
| 有 `"format": "modu-character-params/0.1"`（或有 `"knobs": {...}`） | params.json |
| 文件名叫 `contacts.json`，或内容有 `"contacts": [...]` | 联系人 |
| 有 `"entries"` | 世界书 |
| 形如 `{"pronouns": "he/him"}`（`he/him`、`she/her` 或 `they/them`） | 他的人称（见第 6 节） |
| 都不是 | 「没认出来」，不使用 |

注意：**params.json 一定要写 `"format": "modu-character-params/0.1"`**，不写的话它会被当成没认出来的文件。

---

## 2. params.json：角色参数

一个 JSON 文件，放角色的作息、常去的地方、心情词，以及（如果你想要的话）卡自己的隐藏数值。**每一项都可以不写**，没写的用 Modu 的默认值。
文件夹里带了 params.json，Modu 就完全照你写的用，不会再调用模型去「读卡猜参数」，也不会改写它。

完整的字段表在 [INTERFACES.md](../INTERFACES.md) 的 §28。最常用的几块：

```json
{
  "format": "modu-character-params/0.1",
  "v": 1,
  "writer": "hand",
  "character": { "name": "阿岑", "pronouns": "he/him" },
  "clock": {
    "weekday": { "wake": "08:30", "sleep": "00:30" },
    "weekend": { "wake": "10:00", "sleep": "01:00" }
  },
  "work": {
    "blocks": [
      { "from": "10:00", "to": "13:00", "label": "拉坯", "place": "studio", "busy": 0.6 },
      { "from": "14:30", "to": "19:00", "label": "上课", "place": "studio", "busy": 0.8 }
    ],
    "days_off_per_week": 1
  },
  "places": [
    { "id": "home", "name": "工作室楼上的小屋", "kind": "home", "weight": 4 },
    { "id": "studio", "name": "岑记陶坊", "kind": "work", "weight": 5 },
    { "id": "market", "name": "早市", "kind": "errand", "weight": 1 }
  ],
  "mood": { "moods": ["calm", "content", "playful", "tired", "low"] }
}
```

- `clock`：几点起、几点睡。睡觉时间早于起床时间，就当作第二天（夜班的人白天睡也能写）。
- `work.blocks`：上班的时间段。`busy` 是这段时间里「他真没空聊」的比例（0 到 1）。
- `places`：他会去的地方，`kind` 只能是 home / work / inspiration / errand / exercise / food / social / hidden 之一。
- `mood.moods`：他的心情词。

### 2.1 卡自己的隐藏数值（好感度、信任……）

想让你的卡有一个慢慢变化的隐藏数值，并且到某个值才打开某些世界书条目，就在 params.json 里加一块 `bond`。
下面是一个完整的例子，每一项都可以删掉不写：

```json
{
  "format": "modu-character-params/0.1",
  "bond": {
    "key": "信任",
    "name": "阿岑对她的信任",
    "range": [0, 100],
    "start": 10,
    "step": 1,
    "turn_max": 2,
    "caps": { "day_up": 4, "day_down": 3, "week_up": 15, "week_down": 10 },
    "slow": { "above": 60, "factor": 0.5 },
    "unlocks": [
      { "entry": "acen-old-kiln", "min": 30 },
      { "entry": "acen-letter", "min": 60, "min_days": 7 },
      { "entry": "acen-brother", "min": 60, "min_days": 7 }
    ],
    "unlocks_stay": true,
    "drip": { "ids": ["acen-letter", "acen-brother"], "min_gap_days": 3 },
    "undertow": { "chance": 0.3 },
    "hidden": true
  },
  "away": { "after_days": 3, "mood": "low", "recover_days": 2 }
}
```

每一项是什么意思：

| 写法 | 意思 |
|---|---|
| `key` | 这个数值的名字，聊天标签和世界书条目都用它来指它。**写什么字都可以**，中文、英文、带空格都行（1 到 64 个字，不能换行，不能有方括号）。不写 `key` 时：`name` 只由英文字母、数字、`_`、`-` 组成就用 `name`，否则这个数值叫 `bond` |
| `name` | 给你自己看的名字 |
| `range` | 最小值和最大值，默认 `[0, 100]` |
| `start` | 开始时的值，默认等于最小值 |
| `step` | 每次变化取整到它的倍数，默认 1。零头不会丢，会攒到下一次同方向的变化里 |
| `turn_max` | 一轮对话最多变多少。**一轮最多变一次** |
| `caps` | 一天、一周最多涨多少（`day_up`、`week_up`）、最多降多少（`day_down`、`week_down`）。周从周一算到周日 |
| `slow` | 值到了 `above` 以后，每次变化**和**上面的上限都乘以 `factor`（0.5 就是变慢一半） |
| `unlocks` | 到了 `min` 这个值、并且（如果写了）这张卡在 Modu 里用满 `min_days` 天，就打开 `entry` 指的那条世界书条目。`min_days` 从这张卡第一次在 Modu 里打开那天算起，导入的旧聊天记录的天数不算 |
| `unlocks_stay` | 默认 `true`：打开过的条目永远不会再关上，哪怕值后来掉下去了。写 `false`：值掉到门槛以下，条目又关上（只管 `unlocks` / `gates` 打开的条目；用 `when: {key, at}` 的条目见第 3 节） |
| `drip` | `ids` 里的条目就算同时达到门槛，也会一条一条地放出来，每两条之间至少隔 `min_gap_days` 天。不写 `ids`：所有 `unlocks` / `gates` 打开的条目都这样一条条放 |
| `undertow` | 「下一层的暗流」：每天有 `chance`（0 到 1）的机会，从**下一个还没打开的门槛**的条目里抽一句提示（见第 3 节），让他那天的心情、日记、安排受一点影响，但**他嘴上永远不说**。一天之内抽到的是同一句 |
| `hidden` | 默认 `true`：他嘴上从不提这个数值，也不暗示它。写 `false`：他可以用自己的话说起它（比如「我们好像熟一点了」）。两种都**永远没有数字**：屏幕上不显示，他也不说数字 |

另外还能写：`pace`（所有变化先乘它，默认 1）、`tiers`（给几个档位起名，只在他的文件里看得到）、
`decay: { "per_day": 1, "toward": 20 }`（每天自己慢慢回到 `toward`，**只往上回，不往下掉**：她不在的日子不会让数值变低）。

**`away`：她离开太久回来时，他的心情**（只影响心情，不影响数值）。可以写在 params.json 的最外层（像上面的例子），
也可以写在 `bond` 里或某个 `state` 数值里；几处都写了，最外层的为准，其次是 `bond` 里的。她回来时，Modu 会告诉他她走了几天、
他因此是什么心情、心情还有多重（一开始明显，随着 `recover_days` 越来越淡），并且提醒他这不是责怪她。

- `after_days`：她连续几天没来找他，才算「走了很久」。按她发消息的日子算。**必须写**，不写整个 `away` 不起作用。
- `mood`：她回来时他的心情。**任何一个词都可以**，它会原样告诉模型。不写就当作 `low`（低落）。建议用你在 `mood.moods` 里写过的词；
  默认的心情词是 `calm`（平静）、`content`（满足）、`playful`（爱闹）、`tired`（累）、`low`（低落）。写 `tired`、`low`、`sad`、`down`
  或中文的 累、低落、难过，查手机那边也会把他当作「心情不好」对待。
- `recover_days`：她回来以后要连续陪他几天，这个心情才慢慢散掉。这几天里只要有一整天她没来，就从她下一次回来重新算。

**换一种写法：`state`。** 想要不止一个数值，可以写在 `"state"` 下面，一个名字一块，名字同样写什么字都可以。规则和上面一样。
门槛除了 `unlocks`，还可以用 `gates` 写，一个门槛打开好几条：

```json
{
  "format": "modu-character-params/0.1",
  "state": {
    "信任": {
      "range": [0, 100], "start": 10, "turn_max": 2,
      "caps": { "day_up": 4, "day_down": 3 },
      "gates": [
        { "at": 30, "unlock": ["acen-old-kiln"] },
        { "at": 60, "min_days": 7, "unlock": ["acen-letter", "acen-brother"] }
      ],
      "drip": { "ids": ["acen-letter", "acen-brother"], "min_gap_days": 3 }
    }
  }
}
```

`unlocks`（`entry` + `min`，一条打开一个）和 `gates`（`at` + `unlock`，一条可以打开好几个）在 `bond`、`state` 里都能用，也可以混着写。
同样的 `state` 也可以写进卡本身的 `extensions.modu.state` 里；同一个名字两边都有时，卡里的为准。

导入时，写法不对、没法用的数值（比如规则不是一个对象、名字太长），搬家的回执会在 params 那一行说「另有 N 个隐藏的设定写法不对，没有用上」；
能用的会说「还有 N 个隐藏的设定」。只写个数，不写名字。

### 2.2 数值怎么动：角色的标签

数值只会被角色回复里的一个标签推动：

```
[state: 信任+1 她记得我说过的那家窑]
```

写法是 `[state: 名字+数字 原因]` 或 `[state: 名字-数字 原因]`，中文方括号【】、`状态` 也认。这个标签**不会显示给她**，聊天记录里也不留。
名字要和你声明的一样（全角半角、英文大小写不计较）。每轮只认第一个标签，并且一定守你写的规则（每轮上限、每天每周上限、变慢）。
名字不是你声明过的，就什么也不发生。

**这个标签 Modu 会自己教给模型**：卡声明了数值，Modu 就在提示的末尾告诉他有哪些数值（名字、每次变多少、一轮最多变多少，**从不告诉他现在的值**），
怎么写这个标签，一轮最多一个，大多数回复不用写，永远不说数字；`hidden` 的数值还会叮嘱他不许提、不许暗示。

你不用自己写这些。想让他更有分寸，可以在卡里（描述、系统提示，或者一条常驻的世界书条目）用你自己的话补一句「什么样的事才算数」，
例如（自己编的）：

> 她认真听你讲手艺、记得你说过的小事，才算你对她多一分信任；寒暄和客套不算。

---

## 3. 世界书：哪些条目一开始就有，哪些要解锁

世界书照酒馆的格式写，关键词、常驻、插入位置这些都照常用。Modu 只多读条目里的一个地方：`extensions.modu`。

**一个要等数值解锁的条目，要写两样东西：**

1. 条目自己的名字：`extensions.modu.id`（上面 `unlocks` 的 `entry`、`gates` 的 `unlock` 就用这个名字指它）。
2. 条目自己的开关：`extensions.modu.when`。**没有 `when` 的条目永远是开着的**，哪怕某个 `unlocks` 指了它。

`when` 有两种写法：

| 写法 | 意思 |
|---|---|
| `"when": { "key": "信任", "id": "acen-letter" }` | 等这个 id 被解锁（被 `unlocks` / `gates` 打开，包括 `drip` 一条条放出来）才开。**和 `unlocks` 配合用这个** |
| `"when": { "key": "信任", "at": 30 }` | 值一到 30 就开，不管 `unlocks`、`min_days` 和 `drip`。**值掉回 30 以下，这条又关上**（`unlocks_stay` 管不到它）。想要打开后不再关，用 `{key, id}` 配 `unlocks` |

一个完整的条目（世界书文件里 `entries` 下的一条）：

```json
{
  "uid": 3,
  "key": ["信", "哥哥"],
  "comment": "阿岑没寄出的信",
  "content": "阿岑的抽屉里有一封写给哥哥、一直没寄出的信。",
  "constant": false,
  "extensions": {
    "modu": {
      "id": "acen-letter",
      "when": { "key": "信任", "id": "acen-letter" },
      "undertow": "他今天收拾抽屉时，手在一个信封上停了一下。"
    }
  }
}
```

- 条目打开以后，还是照酒馆的规则：要么关键词被提到，要么 `constant` 常驻，才会放进提示里。
- `undertow` 是第 2 节说的「暗流」提示的那一句。想让某条不参与抽提示，加 `"st_only": true`。
- `id` 不写的话会用条目的 `id` / `uid`，但酒馆可能会给条目重新编号，**建议总是写 `extensions.modu.id`**。
- `when` 里还可以加时间条件（全部满足才开）：`"hours": "22:00-02:00"`、`"weekdays": [0, 6]`（0 是周日）、`"date": "12-24"`。

**角色文件夹里的世界书永远是世界书**：卡和 params.json、contacts.json、正则、预设或人称文件里的至少一个一起导入时，同一次选的每本世界书
都算这张卡的世界书，不管它叫什么、写了多少「她」。

只有两种情况会被当成「她的记忆」（这时它进的是记忆，不是世界书）：

- 不带卡、单独选一本世界书导入；
- 卡只带着世界书导入（没有上面那些文件），而文件名或书名里有「记忆、回忆、总结、日记」这类词，或一半以上的条目写到了「她」「{{user}}」。
  后一种可以把这本世界书的 `name` 写成和卡的名字一样（例如 `"name": "阿岑"`）来避免；最简单的还是随卡带一个 params.json。

---

## 4. contacts.json：他手机里的人

查手机 → 联系人。带了这个文件，Modu 就**原样用你写的人**，不调模型去编。

```json
{
  "contacts": [
    { "name": "杜老师", "gender": "f", "relation": "教他拉坯的老师", "line": "下周的釉料到了吗" },
    { "name": "小满", "gender": "m", "relation": "合租过的朋友", "line": "周六踢球来不来" },
    { "label": "窑厂老板", "gender": "男", "who": "烧窑的合作方", "line": "这批出窑了" }
  ]
}
```

| 字段 | 意思 |
|---|---|
| `name`（或 `label`） | 显示的名字。两个都没有的人不显示 |
| `gender` | `m` / `f` / `x`；也认 `male`、`female`、`男`、`女`。其他的都当作 `x`（不标性别） |
| `relation`（或 `who`） | 这个人是谁，显示在名字下面 |
| `line` | 最近一句聊天，显示在名字下面 |

你加的其他字段会原样保留。外层也可以写成 `{"people": [...]}` 或直接是一个列表，但那样**文件名必须叫 `contacts.json`**。

---

## 5. 正则

用酒馆导出的正则脚本格式（一个列表，或 `{"scripts": [...]}`），Modu 认这些字段：`findRegex`（`/…/flags`）、`replaceString`
（可用 `{{match}}`、`$1`、`{{char}}`、`{{user}}`）、`trimStrings`、`placement`（`[1]` 她的消息，`[2]` 他的回复）、`markdownOnly`
（只改显示）、`promptOnly`（只改发给模型的文字）、`minDepth` / `maxDepth`、`disabled`。

```json
{
  "scripts": [
    {
      "scriptName": "动作改成括号",
      "findRegex": "/\\*([^*\\n]{1,40})\\*/g",
      "replaceString": "（$1）",
      "placement": [2],
      "markdownOnly": true,
      "promptOnly": false,
      "disabled": false
    }
  ]
}
```

- Modu **从不改存下来的聊天记录**：两个都不勾的脚本，等于「显示和发给模型时都改」，但原文不变。
- 显示出来的只能是文字：脚本写出的 HTML 会被去掉，`<br>` 变成换行。
- 太复杂、可能卡死的表达式（比如嵌套的重复）会被跳过，不会运行。
- 你的表达式第一次用之前，Modu 会先在一边试跑一下，确认不会卡死；所以刚打开时，最初一两条消息可能先显示没替换的原文。

**和 Modu 自带的正则怎么叠加：** 显示和发给模型两边是分开算的。某一边，你的文件夹里有正则，就**只用你的**；没有，就用卡里自带的
（`extensions.regex_scripts`）；都没有才用 Modu 的默认正则。Modu 的默认正则只管他回复的显示，有四条：把残留的 `[state: …]` 这类标签藏起来、
把 `[emotion: …]` 变成他的表情、把 `[sticker: …]` 变成表情包、把一大段话在句号问号处拆成几个气泡。

所以：**只要你的正则里有一条管显示的（`markdownOnly` 或两个都不勾），Modu 的这四条默认显示规则就都不用了。**
回复末尾的心情标签和 `[state: …]`、`[promise: …]` 标签仍然会被 Modu 自己拿掉，不会露出来；但写在句子中间的心情标签和
`[sticker: …]` 会原样显示成文字，长段落也不会再被拆成几个气泡。想两样都要，把 Modu 的四条默认规则（在
[app/defaults/regex.json](../app/defaults/regex.json)）一起放进你的正则文件里；或者把你的脚本都设成 `promptOnly`。

---

## 6. 他的人称（他 / 她 / TA）

你可以用三种办法告诉 Modu，任选一种：

1. 文件夹里放一个 `pronouns.json`，内容只要 `{"pronouns": "he/him"}`（或 `she/her`、`they/them`）；
2. params.json 里写 `"character": { "pronouns": "he/him" }`；
3. 卡里写 `extensions.modu.pronouns`（同样三种写法）。

谁优先：**她自己选的 > 文件夹里的 `pronouns.json` > params.json > 卡里写的或从卡的文字看出来的。**
「她自己选的」是指导入时搬家问她的那一次，或之后她在 设置 → 人称 里改的。

导入时：带了 `pronouns.json` 或 params.json 里写了人称，搬家就不问她，你的 `pronouns.json` 原样保存、导出时原样还你
（除非她后来在设置里改了人称）。都没有的话，看卡里的 `extensions.modu.pronouns`，再看卡的文字是不是明显一直用「他」或「她」；
还看不出来，搬家问她一次。

---

## 7. 固定的事和会变的事（facts）

卡写的是角色的「起点」；聊天里后来说的、会变的事，以聊天为准。你可以告诉 Modu 哪些事永远不变、哪些会变，写在 params.json 的
`facts`（或卡的 `extensions.modu.facts`）里：

```json
{
  "format": "modu-character-params/0.1",
  "facts": {
    "fixed": ["阿岑左手小指有一道旧烫伤", "他的工作室在老城区的巷子里"],
    "moving": [
      { "id": "kiln", "card_says": "还在攒钱买自己的电窑", "note": "可能会买到" },
      { "id": "studio_cat", "card_says": "工作室没有猫" }
    ]
  }
}
```

- `fixed`：永远成立。他后来说了矛盾的话，Modu 整理记忆时会发现，并提醒他照卡来。
- `moving`：开始时是 `card_says`，他在聊天里说了新的（「电窑终于买到了」），以后就以新的为准。
- `owner` 可选：默认 `memory`（他说的为准）；写 `state.信任` 表示这件事归那个数值管，聊天不会改它。
- 两边都写的话，固定的事合在一起；会变的事同一个 `id` 以卡里的为准。

---

## 8. 预设

酒馆导出的预设（有 `prompts` 的 JSON）放在文件夹里，就是这张卡自己的预设。Modu 用它的各段文字，**不用它的采样参数**（温度等只保存）。
设置里只显示一行「随角色带来的预设 · N 段」，不列段落名字，她也不能单独开关你的段落。

---

## 9. 检查清单

- params.json 写了 `"format": "modu-character-params/0.1"`。
- 要解锁的世界书条目：有 `extensions.modu.id`，**也有** `extensions.modu.when`；想要打开后不再关，用 `{key, id}`。
- `away` 写了 `after_days`。
- 想让他更有分寸，在卡里用自己的话说清「什么样的事才算数」（标签的写法 Modu 会教）。
- 带了显示用的正则，就想好要不要把 Modu 的四条默认规则一起带上。
- 导入后看一眼搬家的回执：每个文件都有一行，没有「没认出来」，也没有「写法不对，没有用上」。

---

## In English (short)

A Modu character folder may hold, beside the card png: `params.json` (must say `"format": "modu-character-params/0.1"`),
世界书 files, `contacts.json`, regex scripts, a preset and a `pronouns.json`. Pick them all together in 搬家; the receipt lists
each file and what it became, and anything unrecognised is listed and not used. Nothing is ever edited; everything exports
byte for byte.

- **Card state**: `params.bond`, `params.state.<key>` or the card's `extensions.modu.state.<key>`, with the same rules (range,
  start, step, turn_max, caps, slow, decay, unlocks / gates, unlocks_stay, drip, undertow, hidden). Any key text works, Chinese
  included. `unlocks: [{ entry, min, min_days }]` and `gates: [{ at, min_days, unlock: [ids] }]` both work everywhere. Only the
  reply tag `[state: key±n reason]` moves a value; Modu teaches the model the tag itself (names and steps, never the value).
  `hidden` (default true): he never names or hints at it; false: he may speak of it in his own words; never a number either way.
- **Gated 世界书 entries** need both `extensions.modu.id` and `extensions.modu.when`: `{ key, id }` follows the unlocks (never
  re-locks by default); `{ key, at }` is a plain threshold that closes again below it. An entry with no `when` is always on.
- **away** (`{ after_days, mood, recover_days }`): top level of params.json, else `bond.away`, else a state key's. `mood` is any
  word (default `low`); `after_days` is required.
- **contacts.json**: `name`/`label`, `gender` (m/f/x, male/female, 男/女), `relation`/`who`, `line`.
- **Regex**: per side (display / prompt), the folder's scripts replace Modu's default ones; a display script of yours turns off
  Modu's four default display scripts (stray tag hiding, mood tag to face, sticker tag to sticker, long lines into bubbles).
- **Pronouns**: her own choice > a `pronouns.json` in the folder (`{ "pronouns": "he/him" }`, kept as is) >
  `params.character.pronouns` > the card's `extensions.modu.pronouns` or its text. The first two folder options skip the question.
- **世界书 in a card folder** (a card with params, contacts, regex, a preset or a pronoun file) always stays 世界书.
- **Facts**: `params.facts` or the card's `extensions.modu.facts` = `{ fixed: [text], moving: [{ id, card_says, owner?, note? }] }`.

The developer contracts are INTERFACES.md §28 to §35.
