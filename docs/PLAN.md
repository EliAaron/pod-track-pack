# PodTrackPack - Build Plan

The steps are built in order on `main`, one at a time. Each step ends with something that can be tried in the running app. Steps 4, 5, and 8 don't depend on each other, so they could be built side by side if wanted.

Tick items as they are completed. Add, reorder, or split items freely; record significant changes in `DECISIONS.md`.

A step is done when its items are ticked, the checks pass (see Testing in `CLAUDE.md`), it was tried in the running app, and the owner has tried it.

## Overview

| Step | What it adds |
|---|---|
| 0 | The skeleton: an empty window that runs (done) |
| 1 | The window's six screens as empty tabs; settings and data kept between runs |
| 2 | Podcast feeds end to end: add a channel, see its episodes, download tagged MP3 files into a folder |
| 3 | The tags checked on the real player, with the owner |
| 4 | YouTube channels and playlists |
| 5 | Apple Podcasts and Podcast Addict links |
| 6 | Filters, relevance, and the What's new screen |
| 7 | Several sources in one channel, each episode shown once |
| 8 | Sending to the player, and the Player screen |
| 9 | Single link, as sound or as video |
| 10 | The remaining options: automatic download, date before the title, even loudness, backup |
| 11 | Icon, installer, self-update, and a last pass against the spec |

From step 2 on the app is usable for what is built so far, with files copied to the player by hand until step 8.

## Step 0 - Skeleton (done)
- [x] Electron + React + TypeScript setup carried over from Breather: build, type-check, lint, formatting, unused-code check, tests, packaging configuration
- [x] Folder layout: `src/main`, `src/preload`, `src/renderer`, `src/shared`
- [x] Secure defaults: contextIsolation, no nodeIntegration, sandbox; no leaving the app's own pages
- [x] One feature end to end as the pattern to copy (app-info: the page asks the main process for the version)
- [x] The main window without a Windows title bar; one PodTrackPack at a time
- [x] Development data in `.dev-data/`
- [x] `CLAUDE.md` with the rules carried over from Breather; `docs/SPEC.md`

## Step 1 - Window shell and storage
**What it adds:** the window has its six screens as tabs, still empty, and remembers its place and the shown screen between runs. Nothing a user needs yet; every later step builds on it.

- [ ] Add Zustand and Zod. Copy from Breather, trimmed: JSON file storage (`src/main/storage/`), the settings store with its sections described by schemas (`src/main/settings/`, `src/shared/settings/`, the page's shared settings sections, `platform/settings.ts`), and loading the settings before a page's first drawing (`startPage`), so the window never shows defaults first.
- [ ] The main window's row of screen tabs, with icons: What's new, Channels, Single link, Downloads, Player, Settings. Each is an empty screen for now. The shown screen is remembered. Screens stay built while hidden (Breather's `KeptPanel`), so switching never interrupts a list or a download's display. Nothing clickable sits under the window's own buttons.
- [ ] The window opens where it was last time: size, position, maximized (Breather's `main-window-placement.ts`).
- [ ] Copy the common parts the first screens need: buttons and inputs (`components/ui/`), tooltips (`with-tooltip.tsx` and its lint rule), setting rows, cards, and pages.
- [ ] The Settings screen as a page of cards, with About (name and version) as its first card.

**Try it:** switch tabs, move and resize the window, close and reopen: the same tab and place come back.

## Step 2 - Podcast feeds, end to end
**What it adds:** a channel can be added with a podcast feed's address; its episodes are listed; ticked ones are downloaded as tagged MP3 files into the waiting folder.

**Depends on:** step 1.

- [ ] **Data:** the types and schemas of a channel, a source, an episode, and a remembered episode (`src/shared/channels/`, `src/shared/episodes/`), kept by the main process in three JSON files: the channels (what the user set up), the remembered episodes (downloaded and hidden, kept for good), and the lists the sources last gave (so screens show at once). The main process owns them and tells the pages about every change.
- [ ] **Sources:** one common interface for every kind of source (`src/main/sources/`): recognize a link, describe the source (name, picture), list its episodes (latest first, older ones on request), and say where an episode's sound is. The first kind is a podcast feed (RSS), read with `net.fetch` and an XML parser library: from each entry its title, date, length, size, sound address, and id.
- [ ] **Channels screen:** the list of channels with their pictures; adding a channel (name, tag name, relevance); adding a source by pasting its address, with a preview of its name, picture, and latest episodes before it is added; editing and removing.
- [ ] **A channel's page:** its episodes in Breather's table, newest first (title, date, length, estimated size, mark), older ones loading as the list is scrolled; ticking and Download. Hebrew titles show right to left.
- [ ] **ffmpeg as a helper program** (`src/main/helper-programs/`): fetched by the app into its data folder when first needed, its version shown in Settings. It converts anything that is not MP3, and writes the tags fresh on every file: album, artist, title, date, genre, and a small picture.
- [ ] **Downloads:** a queue run by the main process, a few at a time: progress for each and for all, cancel, a plain reason and Retry on failure. A file is downloaded under a temporary name and renamed when complete, so a broken download never looks finished.
- [ ] **Files:** named by date and title (characters Windows doesn't allow replaced, long names shortened), in a folder named after the tag name, inside the waiting folder.
- [ ] **Downloads screen,** and the downloads half of the strip along the window's bottom.
- [ ] **Remembering:** a downloaded episode is remembered and marked on the channel's page; it can be downloaded again.
- [ ] **Settings:** the waiting folder, the quality of converted sound, how many downloads run at a time.
- [ ] Unit tests for the pure logic: file names, and reading what feeds write (dates, and lengths in their several forms: seconds, `1:06:51`).

**Try it:** add a real feed (one in Hebrew too), download two episodes, play them, and look at their tags in Windows Explorer.

## Step 3 - The tags on the real player (with the owner)
**What it settles:** how the tags must be written for the owner's player to show albums, titles (Hebrew too), and an album's episodes in the right order.

**Depends on:** step 2. Needs the owner and the player; it can run beside the steps after it.

- [ ] A set of test files made from one short episode, each differing in one thing: the tag version and text encoding (for Hebrew), no picture or a picture in two sizes, and the order given by track number or by the start of the title.
- [ ] The owner copies them to the player and reports what shows correctly: album, title, Hebrew, picture, and the order inside the album.
- [ ] The tag format and the way of ordering are fixed from the result, the tag writing is changed to it, and the result is recorded in `DECISIONS.md` (and in the spec's Limits, if Hebrew can't show on the player).

## Step 4 - YouTube
**What it adds:** a YouTube channel or playlist as a source, its videos listed and downloaded as MP3.

**Depends on:** step 2.

**What is known** (tested on this computer on 2026-12-19 with yt-dlp's Python version, not yet with the standalone program):
- Listing a channel and downloading a video's sound work through the network filter when yt-dlp uses the Windows certificate store (`--compat-options no-certifi`) and has a JavaScript runtime (the installed Node worked, `--js-runtimes node`).
- A channel's list gives each video's id, title, and length, but no date; with the extractor argument `youtubetab:approximate_date` it gives a rough one.
- A channel's `/streams` list holds its finished live broadcasts (`live_status: was_live`).
- YouTube's own feed (`https://www.youtube.com/feeds/videos.xml?channel_id=...`) gives a channel's latest 15 videos with exact dates, Shorts included, without lengths.

- [ ] **yt-dlp as a helper program:** fetched by the app into its data folder as ffmpeg is, its file checked against the checksum yt-dlp publishes, its version shown in Settings.
- [ ] **Its JavaScript runtime:** yt-dlp needs one for YouTube. First try the app's own Electron program run as plain Node. If that doesn't hold in the installed app, fetch Deno (the runtime yt-dlp uses by default) as a third helper program.
- [ ] **Keeping it current:** the app looks for a newer yt-dlp at start (at most once a day) and replaces it in the background. When YouTube requests fail the way an outdated yt-dlp's do, it updates and tries once more; if that fails too, a plain note says YouTube downloads wait for yt-dlp's next version.
- [ ] **The YouTube kind of source:** recognizes channel links (`/@name`, `/channel/...`), playlist links, and video links (a video's link adds its channel); name and picture; lists regular videos and finished live broadcasts, Shorts only when switched on; lengths; dates (rough from the list, exact for the latest from YouTube's own feed and for anything downloaded); older ones on request.
- [ ] **Downloading:** the sound alone, converted to MP3 at the chosen quality; yt-dlp's progress shown as any download's; cancel stops yt-dlp.
- [ ] **The source's two YouTube options** in its editor: Shorts, and finished live broadcasts.
- [ ] **Hebrew:** tried with `https://www.youtube.com/@Shomersaf`: names and titles right to left in the app, Hebrew kept in tags and file names.

**Try it:** add the Shomersaf channel, download two videos as MP3, play them.

## Step 5 - Apple Podcasts and Podcast Addict links
**What it adds:** a show is added by pasting its Apple Podcasts or Podcast Addict link, or the link of one of its episodes.

**Depends on:** step 2.

**What is known** (tested on 2026-12-19):
- Apple's lookup (`https://itunes.apple.com/lookup?id=<show id>&entity=podcast`) gives the feed's address for most shows but not all: for The Ben Shapiro Show (`id1047335260`) it gave none. That show's page on podcasts.apple.com still held the feed's address (`"feedUrl"`) and each listed episode's sound address (`"streamUrl"`) in its embedded data.
- A Podcast Addict show page (`podcastaddict.com/podcast/<name>/<id>`) holds the feed's address as `"webFeed"` and as `"podcastUrl"`.

- [ ] **The Apple Podcasts kind:** recognizes show and episode links (the number after `id`); finds the feed's address from Apple's lookup, and from the page itself when the lookup has none; from then on the show is read as a podcast feed.
- [ ] **The Podcast Addict kind:** recognizes show and episode links; finds the feed's address in the show's page.
- [ ] An episode's link adds its show, and the preview points out that episode.
- [ ] A show without a public feed (one that exists only inside Apple's app) is refused with a plain message.
- [ ] When a feed's address stops answering, the source asks its page again for the current one (shows move between hosts).

**Try it:** the two links used so far: The Ben Shapiro Show's episode link on Apple Podcasts, and a Podcast Addict show.

## Step 6 - Filters, relevance, and What's new
**What it adds:** the app's main use: one click shows what is new on every channel, and the picked episodes are downloaded or hidden.

**Depends on:** step 2 (more useful after 4 and 5).

- [ ] **Pure logic, unit-tested** (`src/shared/episodes/`): the title filter (any of the words, none of the words to leave out, upper and lower case ignored, Hebrew included), the length filter (an episode without a stated length passes it), the relevance days, and what counts as new (for an Always channel only episodes that came out after it was added; never a downloaded or hidden one).
- [ ] **Editing filters:** the channel's length and relevance, each source's title words; the list shows at once which episodes pass and which don't.
- [ ] **What's new screen:** every new episode grouped by channel; ticks by episode, by channel, or all; Download and Hide; the size of what is ticked.
- [ ] **Checking:** Check now asks all sources, a few at a time; the app also checks at start (a setting). The last check's list and its time show until the answers arrive. A source that can't be reached is named with the reason; the others still show.
- [ ] **Marks:** new, downloaded, hidden, or older on a channel's page; narrowing the list to one mark; un-hiding; each channel's number of new episodes in the Channels list. An episode without a stated length reads "length unknown" where its length would be.

**Try it:** set a news channel to 2 days and a health channel to Always, click What's new, download some and hide some, check again.

## Step 7 - Several sources in one channel
**What it adds:** a channel can have the same show from two places; each episode shows once and is taken from the place it appears on first, in the order the user set.

**Depends on:** step 6, and two kinds of source (4 or 5).

- [ ] The order of a channel's sources can be changed.
- [ ] **Matching, pure logic, unit-tested:** two entries are the same episode when their titles are nearly the same (case, punctuation, the show's name, and differently written episode numbers set aside), they came out within a few days of each other, and their lengths are close where both are known. The test cases are real pairs, collected from a show that is both on YouTube and in a podcast feed, with pairs that must not match (a daily show's neighbouring days).
- [ ] One row per episode, naming every source that has it; it is downloaded from the first of them in the channel's order.
- [ ] Remembered episodes are matched the same way: one downloaded or hidden from one source is not new when it appears on another.

**Try it:** a show the owner follows that is on two places, over a few days.

## Step 8 - The player
**What it adds:** finished downloads go to the player by themselves or at a click, and the Player screen shows and clears what is on it.

**Depends on:** step 2 (the tag format from step 3).

- [ ] The player's folder is chosen once. The app writes a small marker file there and from then on finds the player by it, at whatever drive letter, looking every few seconds while the app is open.
- [ ] **Send to player:** copies the waiting files into the player's folder, in their album folders, checks each copy, then removes the computer's copy (a setting). With the player plugged in, finished downloads are sent by themselves (a setting). The computer's copy is never removed when its copy to the player failed.
- [ ] The player's free space, and a warning before sending more than fits.
- [ ] The player's half of the strip along the window's bottom: plugged in or not, free space, files waiting, Send to player.
- [ ] **Player screen:** what is in the player's folder, by album, with sizes; ticked files are deleted from the player after a confirmation.

**Try it:** with the real player: download with it plugged in and unplugged, send, delete from the Player screen.

## Step 9 - Single link
**What it adds:** one video or episode is downloaded from its link without adding a source; a YouTube video also as a video file.

**Depends on:** steps 4 and 5 (the sound to the player also on step 8).

- [ ] **Single link screen:** a pasted link is recognized as a YouTube video, an Apple Podcasts episode, or a Podcast Addict episode, through the kinds of source; its title, length, and estimated size show; the album is chosen from the channels' tag names or typed in.
- [ ] **Sound:** downloaded, converted, tagged, sent, and remembered as any episode.
- [ ] **Video** (YouTube): the qualities YouTube offers for that video are listed with their estimated sizes; the chosen one is saved as an MP4 file (picture and sound joined by ffmpeg) named by its title, in the videos folder (a setting); it is not sent to the player.

**Try it:** one YouTube link as sound and as video in two qualities; one Apple Podcasts episode link.

## Step 10 - The remaining options
**Depends on:** step 6 (automatic download), step 3 (the date's place in the title), step 2 (the rest).

- [ ] **Automatic download** per channel: after a check, its new episodes are downloaded without being asked.
- [ ] **Date before the title** per channel, off unless switched on.
- [ ] **Even loudness** (a setting, off unless switched on): every file is brought to the same loudness by ffmpeg, which re-encodes it.
- [ ] **Backup** in Settings: the channels and the remembered episodes are saved to one file, and brought back from it after a confirmation.

## Step 11 - Icon, installer, and finish
- [ ] An icon for the app.
- [ ] The installer is built and installed on this computer; the installed app keeps its data apart from development's.
- [ ] **The installed app updates itself:** Breather's update parts copied (its update controller, the update card in Settings, and the release tool that publishes a version). With the owner: where the versions are published; Breather uses the releases of a private GitHub repository, read with an access token kept on the computer.
- [ ] A pass through the spec, section by section, against the running app; each difference is fixed or the spec corrected.
- [ ] Guides for the owner, if asked.

## Open points for the owner
- Where the app's versions are published for its self-update (step 11). The project has only a local repository so far.
