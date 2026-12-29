<div align="center">

<img src="docs/icon.png" alt="" width="112">

# PoP Manager

**An [Alt1 Toolkit](https://runeapps.org/alt1) app for your Player-Owned Port in RuneScape 3.**

It plans your four ships, shows your chance of success, and tracks your stock, crew and upgrades. It also works in your browser and on your phone.

[**Install**](#install) · [**How to use it**](#how-to-use-it) · [**Reading the game**](#reading-the-game) · [**Settings**](#settings) · [**Problems?**](#something-not-working) · [**☕ Ko-fi**](https://ko-fi.com/pjotter)

<img src="docs/overview.png" alt="PoP Manager with one ship at sea, one ship back, two voyages ready to sail and the next upgrade" width="330">

</div>

> [!NOTE]
> PoP Manager is new. Is something wrong, or read wrong from the game? [Let us know](https://github.com/pjorritsma/PoPManager/issues).

## What it does

- ⛵ **Plans four ships:** picks the best of the voyages you have today, and never uses anyone twice.
- 🎯 **Shows your chance** for every voyage, with the captain, crew and ship parts to use.
- 📦 **Tracks your stock** and tells you how many trade goods to take from The Trader.
- 🔨 **Shows what to buy next,** in the order [Kags](https://runescape.wiki/w/User:Kags) recommends.
- 👀 **Reads the game:** your resources, trade goods, crew and captains.
- 🔔 **Warns you** when a ship is back, or when you are about to lose chimes at the reset.

The app is in English and Dutch. It only looks at your screen and draws on top of it. It never clicks or types for you, and your data stays on your device.

## Install

**In Alt1:**

1. Install the [Alt1 Toolkit](https://runeapps.org/alt1).
2. Copy this link and paste it in the address bar of your browser:

   ```
   alt1://addapp/https://pjorritsma.github.io/PoPManager/appconfig.json
   ```

3. Allow the app to **view the screen** and **show an overlay**.

**Link doesn't work?** Open `https://pjorritsma.github.io/PoPManager/` in the browser inside Alt1 and add the app from there.

**In your browser or on your phone:** open <https://pjorritsma.github.io/PoPManager/>.

**Updating:** close the app and open it again.

> [!NOTE]
> Alt1 is third-party software and isn't officially approved by Jagex. Use it at your own risk.

## How to use it

| Tab | What you do there |
|---|---|
| **Port** | Your four ships, your next upgrade, tasks for today and this week, and your log |
| **Voyages** | Your chance per voyage. Choose a trade good to see which adventurer icons to build |
| **Crew** | Your crew and captains, and the crew you want |
| **Stock** | Port resources, trade goods, advice for The Trader and what your goods are worth |
| **Buy** | All upgrades, the crew you still need and your own plans |

1. Fill in your crew and captains, or let the app read them.
2. Under **Voyages**, tick what you can choose today.
3. Under **Port**, click **Pick the best**.
4. Click **Set sail** when you send the ship in the game, and collect it in the app afterwards. Then your stock stays right.

**Point out** draws frames around the right crew in the Crew Roster for 20 seconds. It assumes that ship 1 to 4 in the app are the same ships as in the game.

### Which voyage to choose

Under **Voyages** you see your chance for every voyage, without and with a Merchant. Choose the trade good you are after, and the app tells you which adventurer icons to build.

<div align="center">
<img src="docs/voyages.png" alt="The Voyages tab: the trade good you are after, and your chance for every voyage" width="330">
</div>

### Your crew

Click a slot to change it. A number in the corner is the ship that takes this captain or crew member.

<div align="center">
<img src="docs/crew.png" alt="The Crew tab: five captains and 25 crew members, and the stats of the selected captain" width="330">
</div>

## Reading the game

Open the Resources window or the Crew Roster in the game, with RuneScape set to English.

- **In Alt1:** click the round arrow at the top. You see what changes before you accept it. With **Automatic reading** in the settings the app looks once per second and takes over what it is sure of. When in doubt it asks first.
- **In your browser or on your phone:** choose a screenshot with the camera at the top, or paste it with Ctrl+V. Use a PNG at its original size.

What it can't do yet:

- It knows one interface scale. At another scale it tells you so and changes nothing.
- Of the small level numbers in the Crew Roster it only knows 0, 9 and 10. Click a crew member with another level, then the level follows from the stats.
- It doesn't recognise the portrait of an Azure Golem or an empty slot.
- Of the traits that give 1% it only knows Seafriend and Tactician.
- It can't read voyages.

## Settings

Click the cog in the top right corner.

| Setting | What it does |
|---|---|
| **Language / Taal** | English or Dutch |
| **Automatic reading** | Looks at the game once per second. Only in Alt1 |
| **Notifications** | Tells you when a ship is back, and in the hour before the reset if you have more than 185,000 chimes. Only in Alt1 |
| **Data** | Saves your data to a file and loads it again |

### Your data

Alt1 and your browser keep separate data. To move it, click **Save** in the settings in one place and **Load** in the other. Loading replaces everything, including your stock and log.

Files saved with Havenboek, the first version of this app, still load.

## Something not working?

<details>
<summary><b>The game shows another chance</b></summary>

Then trust the game. The app adds 3, 6 or 10 percentage points for the Command Centre, as Kags describes. Traits can also make a crew member slightly better or worse than the table the app uses.
</details>

<details>
<summary><b>The sailing time is wrong</b></summary>

The app fills in the time at top speed in The Shield: 10:40, or 16:00 for trade goods. Change it before you click **Set sail** if your ship is slower or sails in another region. For 15% less time, tick the Totem of Navigation under **Crew**, Ship and buildings.
</details>

<details>
<summary><b>I get no notifications</b></summary>

The app has to be open in Alt1. Check that notifications are on in the settings, there is a button to test them.
</details>

**Still stuck?** [Open an issue](https://github.com/pjorritsma/PoPManager/issues) and say what you expected and what happened. A screenshot of the game at its original size helps a lot. Issues are public, so close or cover private chat first.

**Questions or feedback?** Send me a DM on Discord: `.pjotter` (with the dot).

## Support

PoP Manager is made by PJ0tter and is free. Do you like it and want to give something back? You can [buy me a coffee on Ko-fi](https://ko-fi.com/pjotter) ☕

## Development

You need [Node.js](https://nodejs.org) 22.18 or later:

```
npm install
npm test
npm run build
npm start
```

The app then runs on <http://localhost:8377/>. The tests of the reader need screenshots that aren't in this repository, without them they are skipped. [CLAUDE.md](CLAUDE.md) describes how the code is organised.

The packages `sharp` and `canvas`, which `alt1` asks for, are left out on purpose (see `.npmrc`).

## Credits

- Upgrade order, final crew, adventurer icons, Command Centre and tips from [Kags' Ports guide](https://runescape.wiki/w/User:Kags)
- Requirements, costs and prices from the [RuneScape Wiki](https://runescape.wiki/w/Player-owned_port)
- Built with the [Alt1 Toolkit](https://github.com/skillbert/alt1) libraries by Skillbert

The code is available under the [MIT License](LICENSE). Images from the game belong to Jagex. This is a fan project and is not affiliated with Jagex.
