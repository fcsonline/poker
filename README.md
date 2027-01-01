# Hold'em Night

Texas Hold'em in a 3D room, played with friends in the browser. No accounts: pick a room ID, share the link and play.

**Play:** https://poker.ferranbasora.com/

## How it works

- `index.html` is the whole game. It is a static page, so any static host can serve it.
- The person who creates a room runs the table in their browser. Friends connect to it directly over WebRTC.
- [PeerJS](https://peerjs.com) provides the public service that lets browsers find each other by room ID, and a relay for networks that block direct connections.
- The host can reload the page without losing the game. To leave, the host picks another player, and the whole table moves to their browser, also in the middle of a hand.
- If the host disappears, the next player in line (computers first, then phones) claims the room ID after a short wait. Everyone keeps a safety copy for this. It holds no cards and no secret keys, so the hand being played is cancelled and its bets go back.
- A host who comes back later joins as a guest, with the same seat and chips.
- The host's browser holds the deck, so play with people you trust, and not for real money.

## Game

You can plan how long the game should last, and the blinds rise to match. No limit, pot limit or fixed limit, with side pots, antes, rising blinds, turn timer, time bank, buy-ins, late joining, chat, a history of previous hands and bots. The host changes the rules in the settings window.

## Table rules

Standard Texas Hold'em. Where the rules differ between places or say nothing about an online table, this game does the following:

- **Blinds:** the "dead button" rule of tournaments. The big blind always moves to the next player, the small blind to the last big blind, and the button to the last small blind, even if that seat is now empty. Nobody pays the big blind twice in a row or skips it. A hand can have no small blind. With two players, the button is the small blind.
- **Sitting out or offline when the cards are dealt:** the player still pays blinds and antes, and the hand is folded, as in a tournament. If nobody is at the table, or nobody is connected, the game waits and takes no blinds. A player who sits out and runs out of chips is not waited for.
- **Leaving:** the hand is folded while there are decisions left. After going all in, or when only the cards decide, the hand plays on. What it wins stays with the player who left, also if the host removed them or the host leaves. Somebody who comes back has the same chips and plays again when the big blind reaches them.
- **New players** can play from the next hand, but never start between the button and the small blind.
- **Short all-in, no limit and pot limit:** a raise must be at least as big as the last full raise. An all-in below that does not let players who already acted raise again, unless several of them add up to a full raise.
- **Short all-in, fixed limit:** at least half a bet counts as a full raise. Less than that counts as a call, and the next raise completes the bet. Example with a bet of 10: after an all-in of 13 the next raise is to 20, after one of 17 it is to 30.
- **Fixed limit:** one bet and three raises per round. No maximum with two players, unless it was reached before the others folded.
- **Calling:** a player is never asked for more than another player has bet or can still bet.
- **Odd chips** of a split pot go to the first winner left of the button.
- **Knockouts** in the statistics go to whoever wins the last pot the eliminated player was in. If that pot is split, to the first winner left of the button.

## Entering a room, and TV mode

After you create or join a room, a welcome view shows how the game is set up and lets you choose:

- **Play:** take a seat.
- **Just watch:** see the table without playing.
- **TV screen:** show the table on a TV or a laptop connected to it. It never receives closed cards. Phones that scan its code show only the player's own cards: press them to look. If the TV created the room, it runs the table, and the first player also gets the host's buttons. Friends elsewhere can join the same game with the normal view.

Anyone can also enter with **Just watch**: up to 12 people see the table without any closed cards, can use the chat, and can take a seat later if the table has room.

## Voice chat

Press the microphone at the top to talk with the table, and press it again to mute. Players connect directly to each other, so nothing is recorded or passes through a game server; a public relay carries the sound only when a network blocks direct links. It needs HTTPS (or localhost).

## Run it locally

```bash
python3 -m http.server 8000   # peer-to-peer, same as the public page
node server.js                # optional: the server deals the cards (port 8080, no packages needed)
```

## Install it

On Android, open the page in Chrome and choose **Install app**. On an iPhone, use **Share → Add to Home Screen**. Practice against bots also works offline after the first visit.

## Languages

English, French, Spanish, Italian and Catalan. Each player picks their own on the start screen or in Settings; the first visit follows the browser. Texts are in `src/i18n.js`, one row per text.

## Credits

The people are made with [MakeHuman](http://www.makehumancommunity.org) bodies, clothes, hair and skins, from its [system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), which are CC0. The faces, make-up and evening dresses are made here (`tools/make_people.py`). The card and chip sounds are from [Kenney's Casino Audio](https://kenney.nl/assets/casino-audio), also CC0. The 3D engine is [three.js](https://threejs.org).

## Change it

Edit the files in `src/`, then join them into `index.html`:

```bash
python3 build.py
node test/engine.test.js      # rules tests
node test/hands.test.js       # compares every poker hand with a second checker
node test/host.test.js        # moving the table to another browser, and the all-in odds
node test/length.test.js      # plays whole games and checks the planned length (about a minute)
```

| File | Contents |
|---|---|
| `src/engine.js` | Rules, timers and bots |
| `src/humans.js`, `people/` | The players: models, skeleton and hand movement |
| `src/people.js` | Simple figures, used if the models cannot load |
| `tools/make_people.py` | Builds `people/` (only needed to change them) |
| `src/scene.js` | Room, table, cards and chips |
| `src/i18n.js` | Translations |
| `src/voice.js` | Voice chat |
| `legal.html` | Terms and privacy, in five languages. Update it when the game stores something new or uses another service |
| `src/qr.js` | Makes the QR code on the TV screen |
| `src/news.js` | The "What's new" list, one line per change in five languages |
| `version.json`, `_config.yml` | GitHub Pages fills in the published commit, shown on the start screen |
| `src/knock.js` | Experiment: knock twice on the real table to check |
| `src/sound.js`, `src/sounds.js` | Sound player and recordings (built by `tools/make_sounds.py`) |
| `src/app.js` | Screens, controls and networking |
| `src/shell.html` | Page and styles |
| `manifest.webmanifest`, `icons/`, `sw.js` | App install and offline support |

## Licence

The code is under the [MIT licence](LICENSE). The people and sounds are CC0, as described above. The drawn title (`src/title.svg`) is not under these licences: it was made from the lettering of [Alcazar](https://www.coroflot.com/vladimirnikolic) by Vladimir Nikolic, whose rights are reserved.
