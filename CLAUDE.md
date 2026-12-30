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
    node tests/playthrough.cjs   # plays from the start to a rebirth in four parts at once. Expect "errors []"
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

- `markBack` and `markFront` draw the marks around the hunter. `S.plain` hides them.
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
- A duel is three rounds (`ROUNDS`). Each side picks a stance before each, the one that beats the other lands a free blow, and `spar` works the whole fight out again from the start with the stances so far, which always gives the same blows up to there. `nextStance` is what the other hunter picks: about two times in three it is `lean`, which the player is told. The Worker keeps a duel under way in `bouts` (`act: 'duel'` with `rounds`, then `act: 'round'`) and pays once at the end. Pages without `rounds` still get the whole duel in one answer.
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

## Balance

- `TYP` and `TYPD` hold the power and Damage stat a typical player has on reaching each grade. Beast and boss health are worked out from them, so a beast takes a typical player a few seconds.
- `KILLX` is the experience a beast is worth at each grade, so a higher number means faster levels. It is the main dial for pace.
- `TPCAP` is the tutorial points each island area pays in full. After that they come at a tenth.
- `QMAX` is the best gear rarity each grade can drop.
- These were set by simulated players who hunt without stopping. In hours of non-stop play the island takes them about 20, and D, C, B, A and S about 60, 85, 130, 150 and 200. Real players will be slower. Enchanters came out clearly fastest. If rewards change, check the pace again.

## State on 30 December 2026

- Newest update: number 33: a new look for hunters, gear, hero, camp, gathering, shops and bounties, duels in three rounds, tips that wait, the tower, the soul tree, online backup, titles to wear, sound, seasons, the new menu, a summary after being away, and better rewards at high grades.
- Update 32 was other hunters: duels with a weekly ladder, a goal everyone fills together, a daily gift, and meeting other players' hunters. Update 31 was the big one: worlds with stories, boss fights with answers, talents, the settlement, new shops, grade-up scenes and a full rebalance. Rebirth moved from D-grade to God grade.
- Update 30 was the Christmas gift. The gift, fairy lights and snow switch themselves off on 7 January 2027 (`XMAS_END`). The code can be removed after that.
- The first season, Lantern Nights, starts by itself on 1 February 2027.
- Profession and recipe numbers are first guesses and have not been tuned from real play.
- The automated checks use a simulated browser. Nothing has been tested on a real iPhone except by the owner. Sound in particular was only measured, never heard.
- Marks, ultimates, the newer skills, the tower and the soul tree were balanced with simulated players only. Nobody has been reborn in real play yet, as far as known.
- Duels were balanced by simulating them: even hunters win half, someone who always follows the clue wins about three in four, two grades up wins about two in three, and all three rounds right wins nearly always. The size of the weekly goal is a first guess and corrects itself from week to week, by up to two and a half times.
- Update 33 went live on 30 December 2026.
- Asked for next by the owner, who said on 31 December to go ahead with all of it and to fix and rebalance along the way (still show it before it goes live). Do them in this order, one at a time, and push each to the branch when done:
  1. Small jobs in one go:
     - Swapping gear: show what goes up and down, and by what percent. Today `versus` only gives total power; damage, luck, experience, materials, double strike, set bonus and unique power are missing.
     - Journal: every section folds (`FOLDS` holds the ones that do) and looks better.
     - Goals: they already pay stat points by themselves (`checkGoals`), but the screen never says so. Show the reward, let the player claim it, and make the rewards more varied. Goals paid already must not pay twice.
     - The Christmas scene still says choosing another god replaces the blessing you carry. It adds to it (`bless`). Fix the words.
  2. Marks (`MARKS`, 21 of them, drawn by `markBack` and `markFront`): new designs that suit the new hunters, are unique, stay with the player's choices, and never hide the character or the armour. Keep every mark's id and bonus.
  3. Armour that looks different by set. `SETS` has three, and so far a set only changes the bonus: `kit` and `piece` never see it. Other hunters' sets are not sent yet, so `cleanHero` and `tidyHero` would need it too.
  4. Unique gear (`UNI`, 21 pieces, worn ones drawn by `drawUnique`) redrawn in the new style, each one clearly special and cooler than ordinary gear, on the hunter and in its item picture (`gearPic` still shows the ordinary one). Keep every id, slot, set and power. Other hunters' uniques are already sent (`uq`). The owner also asked whether there should be more, a couple for each slot and some to suit professions: Legs and Hands have one, and none suits a profession. Players sold uniques before they were worth keeping, so a way to get back one already found would help.
  5. All 40 beasts redrawn in the style of the new hunters (`B` and its painters inside `ART2`, with bosses in `BOSS`). The largest job: go in groups of about ten.
  6. Pets, after the beasts because `drawPet` uses the same drawings: they are all the same (+1% experience for owning one, +10% materials for one following). Make them differ, look like the new style, give them a proper section, and make them suit Beast Tamers.
  7. Worlds: redraw how they look (map, scenery, hunting ground) in the new style. More uniques, some found only in one world, and the later the world the better its beasts, gear and uniques.
  8. Bounty levels and rare finds: a hunter level adds 5% to the size of experience, material and stat point rewards up to level 21, and a little to seal rarity (`bounty`). After that it adds almost nothing. The owner suggests better beasts, rewards, difficulty and rarity at higher levels. Boon rarity (`BOON_ODDS`) is fixed and no luck changes it: with three to choose from, about one boon in 16 shows an epic or better and one in 69 a legendary or better. The owner feels they never see rare ones. Check the balance again after changing either.
- Ideas put off so far: guilds and live boss fights with several players. Trading and open chat are best avoided.
