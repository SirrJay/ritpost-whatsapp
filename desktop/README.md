# RitPost Desktop (Windows and macOS)

RitPost as a computer program: one window with the **RitPost panel** on the left and **WhatsApp, Facebook, Instagram and X** built in on the right. Nothing else to install (no Chrome needed). It does everything the Chrome extension does (compose, groups and lists, Facebook groups and Pages, Instagram and X posts, RitPost Studio, AI writing, scheduling, history, plans and access codes) with the same RitPost server, plus:

- **Profiles:** separate sets of accounts on one computer (for example one per business, church or client). Each profile has its own WhatsApp, Facebook, Instagram and X sign-ins, groups, messages, schedules and history. Open several profiles side by side, each in its own window, and give each a colour.
- **Runs in the background:** close the window and RitPost keeps running in the tray (menu bar on Mac), so scheduled posts go out on time. Optionally **start with the computer**.
- **Desktop notifications** for scheduled posts.
- **Proxy per profile** (optional), for agencies managing accounts in different places.
- **Sign out of one site in one profile** (to switch WhatsApp number, for example) without touching the others.
- **Updates:** when a new version is on GitHub, RitPost asks (**Update now**, **Later** or **Skip this version**), downloads the installer inside the app with its progress on the **Update** button, installs it and opens again. Profiles, sign-ins and settings are kept. *Later* asks again the next day. On a Mac it opens the new disk image to drag RitPost onto Applications. Older versions (2.6, 2.7) show an **Update** button and a notification that download the new installer.
- Keyboard shortcuts (Ctrl/⌘+1…4 to switch sites, Ctrl/⌘+Shift+P for the panel, zoom, back, reload), right-click menu with spelling suggestions, copy/paste and "Open link in browser".

## Install

**Windows:** download `RitPost-Setup-<version>.exe` from the [Releases](https://github.com/SirrJay/ritpost-whatsapp/releases) page and run it. Windows may show "Windows protected your PC" because the installer isn't code-signed yet: click **More info → Run anyway**. You can choose the install folder; RitPost adds Start-menu and desktop shortcuts.

**macOS:** download `RitPost-<version>-arm64.dmg` (Apple silicon: M1, M2, M3, M4…) or `RitPost-<version>-x64.dmg` (Intel Macs), open it and drag RitPost to Applications. The first time, **right-click RitPost → Open → Open** (the app isn't notarised by Apple yet). If macOS still says it's damaged, run `xattr -cr /Applications/RitPost.app` in Terminal once.

## Using it on several computers

Install RitPost on each computer. Each computer counts as **one device** for access codes (all profiles on that computer share it), so a Premium code allowing 3 devices works on 3 computers. Sign in to WhatsApp, Facebook, Instagram and X once on each computer. To move your groups, lists, templates and hashtag sets to another computer: **Settings (⚙ in the panel) → Export**, then **Import** on the other computer.

## Where data is kept

Everything stays on the computer, in:

- Windows: `%APPDATA%\RitPost\profiles\<profile>\`
- macOS: `~/Library/Application Support/RitPost/profiles/<profile>/`

(**⚙ RitPost Desktop settings → Open this profile's data folder**.) Uninstalling keeps this folder, so reinstalling keeps your profiles; delete it to remove everything.

## For developers

The desktop app reuses the extension's files unchanged. `src/main.js` serves them at `rp://app/…` and `src/chrome-shim.js` provides the `chrome.*` APIs they use (storage, runtime messages, tabs, windows, scripting, alarms, notifications, downloads, declarativeNetRequest, sidePanel) over Electron IPC. Content scripts run in their own isolated world next to each site, like in Chrome.

```
src/main.js            App start, profiles, rp:// pages, tray, menus, update check, window header actions
src/host.js            One profile: its storage, session (sign-ins), window, tabs, background page, alarms, notifications
src/storage.js         chrome.storage.local, one JSON file per key
src/chrome-shim.js     chrome.* for the panel, background, Studio and content scripts
src/preload-trusted.js Preload for RitPost's own pages
src/preload-site.js    Preload for WhatsApp/Facebook/Instagram/X (sandboxed; sets up the content-script world)
src/ui/                Window header (shell), background page, app icon
build/icon.svg         App icon source (npm run icons renders build/icon.png)
```

```powershell
cd "C:\RitPost Whatsapp\desktop"
npm install
node node_modules/electron/install.js   # if npm skipped Electron's download
npm start                               # run from source
npm run dist:win                        # Windows installer → ..\dist\desktop\
```

The Mac version must be built on a Mac: push a tag like `v2.7.0` (or run **Actions → Desktop apps → Run workflow** with a tag) and GitHub builds the Mac and Windows installers and attaches them to that release. Set `RITPOST_USER_DATA=<folder>` to run with a separate data folder (tests, portable use).

**Code signing (optional, removes the warnings):** Windows needs a code-signing certificate; macOS needs an Apple Developer account (99 USD/year) for signing and notarisation. Add them as repository secrets (`CSC_LINK`, `CSC_KEY_PASSWORD`, and for Mac `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`) and remove `"identity": null` from `package.json`.
