# Her home server (home 0.1)

A small server of **hers**, started from this template, so three things work while her phone sleeps or a browser
cannot reach: a **relay** to an outside brain (his token stays here, never on her phone), his booked moments kept and
given back (**wake**), and a **copy** of her data, encrypted on the phone with a passphrase only she knows. Modu hosts
nothing: nobody else runs this for her. The contract is INTERFACES.md §41.

**Experimental.** So far this has only been run on a PC (the Node way below). No screen in Modu connects it
yet: a page binds it with `ModuCore.home.bind({ url, token })`.

| File | What it is |
|---|---|
| `routes.js` | every route and its rules, plain JS, no library |
| `worker.js` | the Cloudflare Worker: requests, and a cron for the wake round |
| `wrangler.toml` | the Worker's config (no secrets in it) |
| `node.mjs` | the same routes on her own PC, with Node and nothing to install |

## The routes

Every request carries `Authorization: Bearer <her token>`. Without it, or with a wrong one: 401.

| Route | What it does |
|---|---|
| `GET /modu/home` | `{ v: 1, home: "0.1", routes: [...], name? }`: what this server has. The phone uses only these |
| `POST /modu/relay/<companion>` | one door call, forwarded as it came to his address with **his** token; his answer comes back unchanged (a poke for a turn this server already poked is given the answer it holds, so his side is called once; his side's 401 comes back as 502 `his-auth`) |
| `PUT /modu/wake/<companion>` · `GET /modu/wake/<companion>/due?since=<ms>` · `DELETE /modu/wake/<companion>` | the phone's copy of what is booked and of her limits, replaced whole (her limits kept once: her latest act by order of arrival, never by a clock) · what came due, and the answers his side gave to a poke this server sent · he was removed: everything of his here goes |
| `PUT` / `GET /modu/copy/<name>` | an encrypted blob, at most 25 MB. Anything not encrypted by Modu is refused. No list route |

The rules: a poke goes to his side only inside her limits as the phone last wrote them (not paused, her cap not used up,
outside her quiet hours); a card is never woken; the relay adds nothing and logs only the call's name, its id and the
time; the copy is ciphertext only; fields this server does not know are kept.

## Her config

| Name | What |
|---|---|
| `MODU_TOKEN` | her token, at least 16 characters. Make a long random one (`openssl rand -hex 24`); she pastes it into Modu once |
| `MODU_MINDS` | only for the relay and wake: `{ "<companion id>": { "url": "<his address>", "token": "<his token>" } }` |
| `MODU_ROUTES` | optional: the routes this server has, e.g. `relay` (default `relay,wake,copy`) |
| `MODU_NAME`, `MODU_ORIGIN` | optional: a name it says; the page origin allowed to call (default any: the token is the lock) |

## As a Cloudflare Worker

1. `npm i -g wrangler` and `wrangler login` (her own Cloudflare account).
2. `wrangler kv namespace create HOME`, and put the id it prints in `wrangler.toml`.
3. `wrangler secret put MODU_TOKEN`, and if she uses the relay, `wrangler secret put MODU_MINDS`.
4. `wrangler deploy`. Put it on a domain of her own: `workers.dev` addresses are reported blocked in the mainland.

## On her own PC

    node server/home/node.mjs --config home-config.json --dir home-data --port 8790

`home-config.json` holds the names above as JSON. It listens on 127.0.0.1 only. A Modu page served over `https` cannot
call an `http` address, so put an https tunnel of hers in front of it (for example Tailscale Serve), and paste the
tunnel's address into Modu. Her PC must be on for the relay and the wake round to work.

## What it cannot do

It cannot wake a Modu page: a page has no service worker, and the push service behind Chrome is blocked in the mainland
without a VPN. It cannot make a card write: that needs her model key, which never leaves her phone. For a card, wake
only keeps and gives back what the phone booked.
