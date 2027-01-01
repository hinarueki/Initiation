# The Initiation: handover notes

An idle RPG browser game with its own world and names. These notes let a new session pick the work up. Read them before changing anything. **This repository is public: never put keys, private links or personal details in it.**

## Rules from the owner

1. **Wait for the owner's go ahead before pushing to `main`.** Pushing makes a change live for every player within a couple of minutes. A go ahead covers only what was shown or asked for at that time. If a request itself says "go live with it", that counts.
2. The owner works from a phone and is not a programmer. Write short, plain replies, with step-by-step instructions, and offer something to look at or try.
3. Players' saves must survive every update. Never rename a saved field or change the save key without converting old saves.
4. Keep screens calm. The most common complaint is "too busy". Put extra detail behind a tap, and fit new things into existing screens.
5. Introduce new mechanics slowly to new players, with one short tip the first time.
6. Long, slow progress is wanted, but with goals and choices along the way. Keep new rewards balanced.
7. Do not reveal in the game, in update news or in notifications what tutorial points are for. Players find out at the end of the island.
8. Combat style is chosen once at the start and cannot be changed. Skill choices never offer a skill the player already has, only an upgrade.
9. Rarity order and colours: Common plain, Uncommon green, Rare blue, Epic purple, Legendary gold, Mythic red, Ancient brown, God a shifting pearl of blue, purple and green.
10. The game is inspired by RuneScape, Skyrim, Melvor Idle and LitRPG novels. Keep every name, character and picture original.

## What is here

| File | What it is |
| --- | --- |
| `index.html` | The whole game: styles, page and script in one file. No build step |
| `worker/index.mjs`, `wrangler.jsonc` | Cloudflare Worker: notifications, feedback inbox, weekly world boss, player list, everything between players (duels, ladder, weekly goal, gifts, messages, tower board) and the online copies of saves. Uses a D1 database bound as `DB` |
| `sw.js`, `manifest.webmanifest`, icons | Home screen app and notifications |
| `tests/` | Automated checks (see below) |

- Live game: https://hinarueki.github.io/Initiation/ (capital I), served by GitHub Pages from `main`.
- Service: https://initiation.mmohinarueki.workers.dev, also deployed from `main` by Cloudflare.
- The feedback inbox opens with a private link that only the owner has. The Worker stores just a hash of its key.

## Making a change

1. Edit `index.html`.
2. Add an entry at the top of `const NEWS=[`: `[number,'25 December','Title',['point','point']],`. It needs all four parts, and the number goes up by one. This drives the "What's new" pop-up. Every five minutes the Worker checks for a higher number and notifies players, so skip the entry for changes players would not notice.
3. Run the checks, and look at screenshots at phone size (390 wide).
4. Show the owner a private version to try. It keeps its own separate save.
5. After the go ahead, push to `main`, then confirm that the GitHub Pages and Cloudflare checks on the commit pass.

## Checks

    npm install playwright && npx playwright install chromium
    node tests/screens.cjs       # opens every tab in several states. Expect "broken: 0"
    node tests/playthrough.cjs   # plays from the start to a rebirth in five parts at once. Expect "errors []"
    node tests/together.cjs      # two players meeting through the real Worker, limits and cheating. Expect "errors []"

- They need Node 22 or later. `playthrough.cjs` and `together.cjs` run the real Worker against a temporary database, so nothing live is touched.
- All three switch the Christmas gift off by changing its end date, and keep the seasons off by patching `festNow`, because their full-screen windows would cover the buttons. `localStorage.season='sun'` switches one on inside a check.
- A first-time tip (`#tip`) can also cover buttons. Clear it with `S.tips=[];el('tip').hidden=true`.
- `midF()` in the page console jumps to a mid F-grade character, and `jumpG(grade,true)` to a typical character on reaching a grade. Outside the live site, Menu has test shortcuts for both.

## How the code works

- `S` is the whole save, kept in `localStorage` under `KEY`. `fresh()` holds the defaults and the stored save is laid over it, so a new field added to `fresh()` is safe for existing players.
- `KEEP` lists what survives a rebirth. Anything not in it is reset.
- `S.vet` marks players from before staged unlocks. They have everything opened already.
- `tick()` runs once per second of play, including up to 24 hours away (48 with the bedroll). `draw()` updates the screen.
- Most draw functions skip their work unless a signature string has changed. **When a screen starts depending on something new, add it to that signature**, or it will not update.
- The script draws once before it finishes loading. A `const` or `let` that drawing needs must be declared above the `catchUp();draw(true);setInterval` line.
- `btn(box,text,action,class,disabled)` makes a button that saves and redraws. `line(box,text,class)` adds text. `el(id)` finds an element. `say(text)` shows a short message.
- Put new CSS before the first `</style>`. The second style block, `#lookcss`, is rewritten by the day and night themes.
- Full-screen story scenes go through `playScene({bg, cast, pages, pick, end})`. One that must not be missed is put in `S.scenes`, which is saved, and `runScenes()` plays it when nothing else is open.
- A boss with something new to explain (`S.boss.brief`) waits until the player taps Start.
- `isLive()` is true only on the live site. Use it to keep test tools away from players.

## Where things are in `index.html`

Search for these: `CAMPART` (the camp), `shopFront` (the shops), `AREAS` (Tutorial Island), `STEPS` and `TIPS` (staged unlocks and first-time tips), `jumpTo` (red dots), `ART2` (hunter, beast and boss drawings), `FX` (battle animation), `PROFS` (professions), `campStory` (Wren and the camp), `DUNGEONS`, `UNI` (unique gear), `GODS` and `bless` (god blessings), `DEPART` and `SHOP` (the two shops), `arrival` (the opening scene), `THEMES` (day and night looks), `christmas` (the gift scene).

Added in update 31: `TALES` (the six worlds: chapters, choices, endings), `FIGHT` and `bossTick` (what each boss does and how it is answered), `TAL` (five talents to choose from at each grade), `FOLK`, `WREN` and `CAMP` (the settlement and Wren's story), `INV` and `DEALS` (lasting works and daily deals in the gold shop), `farewell`, `goodbye` and `voyage` (leaving the island), `person` and `wardenArt` (drawing people).

Reaching a grade: `ascend(g)` is the full-screen scene (gather, break, reveal, choose, done). `ascDue()` gives the lowest grade that still owes the player something, and `ascSteps(g)` lists what is left to choose: path and profession at F, a talent (`TAL`) and a mark (`MARKS`, a lasting change to the body with a small bonus) at every grade from E, and an ultimate (`ULTS`) at D. `rise(g)` does the change itself. The scene opens by itself after a boss win through `ascWait` and `runScenes()`; otherwise a box at the top of every tab offers it. Players who passed a grade before update 31 get its choices the same way. Menu has a "See a grade-up" shortcut outside the live site.

- Marks: `MK` draws each one (`MKO` is the order, `PTH` the path's own), always behind the hunter except for what `marksOver` adds on top. `marks` in `ART2` puts them together. `S.mkh` holds the ones the player has hidden, sent to others as `hm`.
- `ultNow`, `charge` and `unleash` run the ultimate. `S.uc` is its charge from 0 to 100. `ultWorth()` is counted in `dealt()`, which boss health is worked out from, so a new source of damage belongs in `dealt()` too.
- `ODD` lists the strange beasts, held in `S.foe.v`.
- Skills: a pick every 10 combat levels after 30 and one at each grade from E. Two more slots, at C and S. `ACTS` holds the timing of the newer animations.
- `ENC` and `RENC` are encounters. A save remembers them by number, so only add at the end.
- `big(n)` shortens long numbers (1.23M).

## Other hunters (update 32)

- `social` in the Worker answers `/social`; the check-in (`/players`) also carries the goal and messages for pages that send `v: 32`. Older pages still work.
- A player is known to others only by a hash (`id`). The secret `pid` never leaves the Worker or the player's own save.
- The lines between `// <arena>` and `// </arena>` (duel rules `spar`, house duelists `SHADES`, points, weekly goals) stand in both `index.html` and `worker/index.mjs`. **Change both together.** `together.cjs` checks that they match.
- `cleanHero` in the Worker and `tidyHero` in the game drop anything unknown, so another player's data can never break or cheat a game. A new skill effect, mark, ultimate or gear slot may need adding to the lists in `cleanHero`.
- `myHero()` is the copy of you others see. Its `w` is your power against the usual at your level, which is why grades matter little in a duel.
- A duel is five rounds (`ROUNDS`). `plan` settles before the start what the other hunter will do in each, and how hard (1 to 3). The game always shows this round's move and the next one, and both are always true. Strike beats Trick, Trick beats Guard, Guard beats Strike (`STANCE`). `clash` says who wins: the winner lands a free blow (`FORCE`), and the same move twice running never wins, for either side. `behind` is the skill that makes a free blow harder. `spar` works the whole fight out again from the start with the moves so far, which always gives the same blows up to there. The Worker keeps a duel under way in `bouts` (`act: 'duel'`, then `act: 'round'`) and pays once at the end. Pages with another number of rounds are told to reopen the game.
- `duelScene` plays each round from the log. Each side has an animation engine of its own, made by `fighter()` from `FX`. `actFx` and `shotFx` draw what a hunter leaves in the air, for the hunt and for duels.
- `wkCount` counts towards the weekly goal, `WKGIFT` holds its gifts, `ldPrize` the ladder's. The target follows the number of recent players and how last week went.
- `MEET` is the encounter with another player: `S.ally` hunts beside you, `S.race` is a race.
- Away from the live site `pretend()` stands in for the service, with made-up hunters. New service answers need adding there too.
- Players can only send ready-made words (`WORDS`). Keep it that way: open chat would need moderating.
- Hiding (Menu, Players) removes a player from lists, duels, gifts and meetings.

## The look (update 33)

- **Figures** (inside `ART2`): `hunter` draws a hunter from what they wear, `kit` works that out, `folk` draws everyone else (`CAST` says how they look, `person` draws one). `PAL` holds the colours for each style and rarity, and `HELM`, `HATS` and `HOODS` the headgear by tier. `drawHero(c, x, ground, t, look, pose)` is the way in, used everywhere from the hunt to the duels.
- **Item pictures**: `piece` draws one item alone, `pieceImg` keeps it as a picture, and `gearPic(item, size)` is the tile with its rarity border. A new gear slot or style needs a case in `piece`.
- **Small pictures**: `consIcon(id)` with `CICON` for goods (shop goods start with `s-`), `resImg(job, n)` for ore, plants and fish, `skPic` for skills, `faceImg(id)` and `duelFace(hero)` for faces, `noticePic` for bounties. All are drawn once and kept.
- **Gear screen**: `drawGear` with `alcove` as the backdrop. `wearAt(item)` says which slot an item would go to.
- **Hero**: four pages in `S.hview` (stats, skills, powers, profession).
- **Camp**: `CAMPART.draw` paints the camp by its level. What never moves is painted once and kept, so anything new that can change belongs in its `key`.
- **Shops**: `shopFront` is the picture, `shopTab` the open shelf. Everything on sale needs a picture in `CICON` under `s-` and its id.
- **Bounties**: `drawBounty` pins `S.board` up as notices.
- **Tips** never interrupt: `tipFree()` is false during scenes, fights against the clock, encounters, open windows and while the page is hidden, and for a moment after. Tips queue one at a time. What a player must know before a boss is shown in the fight box by `bossNews`, and the fight starts when they tap.

## The tower, rebirth, backup, sound, seasons, menu (update 33)

- **Tower** (`climbOn`, `climbTick`, `settleClimb`, `climbEnd`): `S.climb` is a timed fight like `S.delve`. `floorHp` and the way life drains faster the longer a climb lasts decide where climbs end: about 15 to 30 floors above `parOf` for a typical hunter. `S.twl` is the floor paid up to in this life, `S.twb` the best ever, `S.tws` this week's climb. The board counts floors above `parOf`, so any grade can win. `TOWER_AT`, `parOf` and `TOWER_MOST` are in the shared block.
- **Rebirth**: `TREE` is the soul tree (`soul(k)` asks for a node), `TWISTS` the turn a life takes (`tw(k)`), `lifePoints()` what a life earns. `newLife()` is the scene with the Warden, `rebirth(twist)` does it. `S.sp` counts every point ever earned; what is spent is worked out from `S.tree`.
- **Titles**: `HONOURS` and `TITLES` in the shared block are the only words others can ever see. `award(t)` gives one, `EARN` lists those with a condition, `S.wear` is the one worn.
- **Backup** (`bkSeal`, `bkOpen`, `backupNow`, Worker `/backup`): the save is squeezed and locked on the phone with a key made from the player's code. The service gets only an id made from the code and the locked text, so it can never read a save or look up a code. The code sits in `localStorage` under `BKEY`, outside the save. `n` is the number of kills: an older copy is refused unless the player insists.
- **Sound** (`SND`): every sound is made by the browser, there are no files. Off until switched on (`S.snd`). `heard()` keeps fight sounds to when the fight is on screen.
- **Seasons** (`FESTS`): dates, scene, gifts and something to wear (`keepsake`, `KEEPSAKES` in the shared block) for each. They switch themselves on and off by the phone's date and never run during the Christmas gift. Menu has a "Try a season" shortcut outside the live site.
- **Away** (`awayMark`, `awayDone`, `showAway`): shown after ten minutes or more.
- **Menu**: `#menudlg`, opened by the button at the top right or at the bottom. `ICO` holds the small pictures for it and for the tabs.
- `late()` is true once in the worlds. From there rewards you earn by hand are counted in `beasts(n)`, what that many ordinary beasts of your level would give, so they keep their worth at every grade. Use it for new rewards too. The island keeps its own fixed amounts.

## Beasts, pets, worlds, bounties (update 34)

- **Beasts** (between `// <beasts>` and `// </beasts>`, inside `ART2`): small painting tools first (`furred`, `scaly`, `plumage`, `paw`, `fangs` and so on), then one painter for each of the 46 `CREATURES`, then `BOSS`. `veil(w)` gives every beast the look of the world it is met in. `paintBeast(name, rarity, world, fineness)` returns a picture, `sprite` keeps the last 30.
- **World beasts**: creatures 40 to 45 each live in one world (`OWN`, `isNative`), about one beast in nine there (`NATIVE`). They have 1.7 times the health, give 2.5 times the reward and can carry that world's unique.
- **Scenery** (`// <land>`): `scenery(grade)` paints a hunting ground once. `drawScene` adds clouds, dusk and grass, `backdrop` uses the same picture for story scenes.
- **Maps** (`// <maps>`): `islandMap` and `universeMap`. `globe` paints a world, `drawAtlas` is the page that opens when one is tapped (`atlas`).
- **Sets**: `TRIM` is how each armour set looks, on the hunter and on the item. Others' sets are sent as `ws`.
- **Uniques**: `UNI` entries are `[name, slot, set, bonuses, power, value, where]`. `where` is a world number, a profession or nothing. `UQ` in `ART2` draws them. `buyBack` makes a found one again for gold. Only add new ones, never change an id.
- **Pets**: `PGIFT` says what each kind gives, `GIFT` how much. `S.pets` holds the best coat found, `S.petx` the experience, `S.pack` who walks along. `petSlots()` is one, more for a Beast Tamer. Pets are the beast drawings warped to look young.
- **Bounties**: `RANKS` lists what hunter levels open, `bfloor` the lowest seal by level. `poster()` puts up a wanted beast (`S.want`), which stays until it is slain and is fought like a roaming boss. A new one comes 70 to 110 minutes of hunting after the last.
- **Boons**: `rollBoons`. Luck raises the odds, an Epic is sure by the tenth choice without one (`S.dry`) and a Legendary by the fortieth (`S.dry4`). A bonus that is nearly full is not offered. `boost(k)` flattens out at 75, so the buttons show what a boon would really add. From the worlds on, Epic or better also give stat points (`boonPts`).
- **Skills**: recharge stops at five times as fast (`cdMult`). Speed past that makes skills hit harder (`swiftHit`). Auto-cast takes the skill that has waited longest.
- `dealt(T)` is the damage you would do to a guardian in T seconds, `struck(T)` the same for any other boss. Use the right one, because guardian damage only counts against guardians.
- **Goals** pay when claimed (`goalClaim`). `S.goal` counts what each goal has paid, as it did when they paid by themselves, so nothing pays twice.
- **Gear swaps**: `versus` lists every bonus that changes and by how much.

## Edited saves (update 35)

- `tooMuch(x)` in the shared block says which numbers in a save no hunt could give, one letter each. `sumUp()` makes the short sum it looks at. **When a reward grows or a new way to earn something is added, check that honest saves still stay well below these limits.** Measured again for update 38: the fullest honest save stays at 55% of the limit for stat points and 30% for stored double experience, and far below the others. (Before that, honest hunters in A and S came within a tenth of the limit for stat points.)
- `fairPlay()` runs when the page opens, when a save is loaded, every minute and before each check-in. `putRight()` sets back only what is too high, and the level to the start of the grade when experience was affected. `S.fix` records it, `weighed()` is the scene that explains it once.
- The save as it was is kept in `localStorage` under `KEY+'_before'`, so a wrong catch can be undone by hand.
- It runs before the page has finished loading, so anything it uses must be a function or stand above the `fairPlay();catchUp()` line. A fault in it is swallowed, so test it through `putRight()`.
- The service refuses climbs and duels without a sum (pages from before update 35 are told to reopen the game) or with one that does not add up. A check-in with `fix` or a bad sum clears that player from the ladder, the tower and duels.
- Save codes start with `INIT3:` and a seal made from the rest. Older `INIT2:` codes still load, unless they hold `sv`, which only newer saves have.
- The game runs on the player's own phone and its source is public, so someone determined can still cheat within the limits. This only stops what stands out.

## Real time (update 36)

- The sizes of numbers say nothing about a phone clock set forward, or about levels typed in by hand, so the service also times every hunt with its own clock. `S.age` counts the seconds the hunt has run, and `c` in `sumUp()` is the level without its cap.
- `timed()` and `measure()` in the Worker keep one row per hunter in `pace`. `why` is `time` when the hunt ran more than an hour longer than really passed, `grow` when the level rose more than three usual hours an hour (`HOURS`, `FAST`) with 24 to spare (`AHEAD`). Honest simulated hunters used at most 11 of those 24. **If levelling gets faster, `HOURS` has to follow.**
- A hunter who does not fit leaves every list. The game then goes back to the last save the service agreed with (`markGood`, kept under `KEY+'_good'`) and is given the time that really passed (`setBack`), so an honest player whose clock was wrong loses next to nothing. What it was before is kept under `KEY+'_ahead'`.
- Someone past level 50 whom the service has never met waits two days for the boards (`WAIT`), or a new identity would be a way round this.
- Pages from before update 36 still get answers but cannot change what the lists say about them.
- A save that update 35 had put right is timed from that day (`sinceFix`), once, and more strictly than others. What the list last said about that hunter counts too. A hunter who never stops slays up to 2.3 beasts a second at C and B, and the limit is 2.5.
- Checks run at the live address with the real Worker. At any other address `pretend()` answers and nothing is timed.

## Online time and bans (update 37)

- **The time**: on the live site `clock()` is the service's time (`/time`, or the date the game's own address gives if the service is down), moved on by `performance.now()`. The phone's clock is only used to notice that it slept, which makes the game ask again. Use `clock()` for anything that gives the player something, and `Date.now()` only for screen matters. Away from the live site `clock()` is the phone's clock.
- `S.t` is how far the hunt has been played. Until the time is known (`CLK` is null) the hunt runs while the page is open, `S.off` counts those seconds and the time away waits. `setClock` pays the rest. `S.offn` counts openings without a connection, so several absences in a row are each worth up to a full day.
- **Bans**: `judge()` in the Worker keeps who was caught in `watch`. Caught once: off the boards until the hunt fits again. Caught twice: banned until the owner lifts it. A clock that ran ahead never counts. A banned hunter's rows leave `players`, `heroes`, `ladder`, `tower` and `raid`, and the game says so once (`banned`). Their own hunt goes on. A ban keeps the last level and time from the list in `watch`, because `timed()` needs them to send an unfair save back.
- The owner's private inbox page has "Players and bans": every hunter with level, when they were seen, whether they have been checked, and a button to ban or let back (`/inbox/players`, `/inbox/ban`, opened by the same key as the inbox). Hunters who are not on the list (banned, caught, waiting) show the level they were last timed at. Whoever the owner lets back is on the lists again at their next check-in, without the two days' wait. Never put a player's id or name in this repository to ban them.
- **New versions**: the service tells open pages the newest update number (`new`), and `renewNow` reloads the page when nothing is going on, at most every ten minutes and three times for one version. Pages from before update 37 do not do this.

## Treasure, journeys and the hill (update 38)

- **Chests** (search for `treasure chests`): `S.chest` holds the unopened ones by rarity, `PICKONE` is the one that lets the player choose a unique. They come with levels (`nextChest`, `chestLv`, `S.chLv` is the last level paid), from area bosses and guardians, from encounters, journeys and the world boss, and while hunting (`S.chT` counts down, `CHWAIT` minutes apart by grade). `chestLoot(q)` gives everything at once, so closing the scene early loses nothing.
- `showOn(paint, end)` is the full-screen stage for such moments: `panel`, `go` for a button, `boom`, `ring`, `text`, `floor`, `finish`. Nothing else opens while `stageOff` is set. Chests and gods use it.
- Rewards in words become pictures through `gotPics` and `GOTP`. **A new kind of reward text needs a line in `GOTP`**, or the box falls back to words. `FX.find` shows a good drop in the fight picture.
- **Gods**: `godCall` opens `godScene` by itself when an encounter with a god is waiting. `GODSAY` has how each one comes, what it says and the favour it brings.
- **Salvage**: `many` is the set of pieces chosen, `uniCopies` the spare copies of uniques that are not the best, `S.ucopy` the switch that salvages weaker copies as they come in.
- **Lists that fold out** use `foldOut(key)`, which remembers in `STAYS` whether they are open. A plain `<details>` in something that redraws closes by itself.
- **World boss**: every three days from 4 January 2027 (`bossOf`, `bossEnd`, `BOSS3` in the shared block). The number simply goes on from the weekly ones. The service keeps the last five, `wbOwed` lists the prizes not yet claimed.
- **Journeys** (`TRIPS`, `S.trips`, `S.roads`): from camp level 5. Someone from the camp is away for 1, 4 or 8 hours and does no work meanwhile. The right person for a road also finds a chest. `tripGain` is what they bring.
- **The hill** (`HILL`, `S.hill`, `hl(key)` is how far a place is built): after camp level 10. Six places in three steps each, about two weeks for all of it for someone who looks in every few hours. Their effects are read with `hl` where they matter: `dur`, `salvageValue`, `godChance`, `chRoll`, `trainPet`, `tripMax`. Drawn by `CAMPART.hill` and `CAMPART.spot`. Inside `CAMPART` and `ART2` the letter `S` is a drawing tool and not the save, so read the save through a function from outside.

## Who is missing from the list, and why (update 38)

- A phone that slept while the game asked for the time used to make the game's clock run ahead. Answers that took longer than 15 seconds are ignored now, and a check-in corrects a clock that is ahead.
- A hunt that ran ahead (`why` is `time`) costs nobody their place. If a game has nothing to go back to, because the save was moved to another browser with a code, `timed()` counts from there on, at most twice a day and only when the level fits. Without that such a hunter was left out for good.
- The table `absent` notes why somebody who checks in is not on the list. The owner's private page shows it under "Players and bans".

## Balance

- `TYP` and `TYPD` hold the power and Damage stat a typical player has on reaching each grade. Beast and boss health are worked out from them, so a beast takes a typical player a few seconds.
- `KILLX` is the experience a beast is worth at each grade, so a higher number means faster levels. It is the main dial for pace.
- `TPCAP` is the tutorial points each island area pays in full. After that they come at a tenth.
- `QMAX` is the best gear rarity each grade can drop.
- These were set by simulated players who hunt without stopping and use every bounty. In hours of non-stop play the island takes them about 20, and D, C, B and A about 30, 45, 75 and 65. Update 38 made the island about a fifth quicker with its chests, and `KILLX` was lowered from D upwards (7% in D, 25% from A on) so that chests, journeys and the hill do not speed up the later grades. The same player can be twice as lucky or unlucky in one grade, mostly through the skills offered, so compare at least four players at a time.
- Players who look in for ten minutes every four hours take about 2 days for the island, 4 for D and 4 for C. Someone who looks in once a day takes about twice as long. Test changes on these as well, not only on non-stop players.
- Double experience is common enough that an active player nearly always has it, and the figures above count on that. In the gold shop the Scroll of insight and the dungeon keys go up in price with each one bought that day (`daily`, `dayAdd`), because a flat price let gold buy endless dungeons.
- Before balancing from a player's save, run `tooMuch(sumUp())` on it. If it names anything, the save was edited. If rewards change, check the pace again: anything that hands out boons often speeds the whole game up.

## State on 2 January 2027

- Update 38 ("Treasure") is ready and waits for the owner's go ahead: chests, gods in person, duels in five rounds, a world boss every three days, easier salvage, journeys and the hill. The fixes for the clock and for hunters missing from the list went live on 1 January without a news entry.
- Update 37 ("Online time") went live on 1 January 2027: the hunt runs on the service's clock, bans, and pages that reload themselves.
- Update 36 ("Real time") went live on 1 January 2027: the service times every hunt with its own clock.
- Update 35 ("Zeddly") went live on 31 December 2026: edited saves are spotted, put right and kept off the boards, and save codes are sealed.
- Update 34 went live the same day: gear swaps, journal, goals, marks, sets, uniques, beasts, pets, worlds, bounty levels, boons, and the pace checked again.
- Update 33 (30 December) was the new look for hunters and screens, duels in three rounds, the tower, the soul tree, online backup, titles, sound, seasons and the new menu. Update 32 was other hunters: duels, ladder, weekly goal, gifts. Update 31 was the big one: worlds with stories, boss fights with answers, talents, the settlement, new shops, grade-up scenes and a full rebalance. Rebirth moved from D-grade to God grade.
- Update 30 was the Christmas gift. The gift, fairy lights and snow switch themselves off on 7 January 2027 (`XMAS_END`). The code can be removed after that.
- The first season, Lantern Nights, starts by itself on 1 February 2027.
- Profession and recipe numbers are first guesses and have not been tuned from real play.
- The automated checks use a simulated browser. Nothing has been tested on a real iPhone except by the owner. Sound in particular was only measured, never heard.
- Everything from D-grade up was balanced with simulated players only. Nobody has been reborn in real play yet, as far as known.
- Duels were measured with 3,000 fights each: against a hunter of the same level a player who picks at random wins about six in ten, one who answers the move shown wins about eight in ten, and one who also thinks of the next move nearly always. The three styles are within a few points of each other. Two grades down at random wins one in five, and thinking ahead turns that into four in five.
- The size of the weekly goal is a first guess and corrects itself from week to week, by up to two and a half times.
- Ideas put off so far: guilds and live boss fights with several players. Trading and open chat are best avoided.
