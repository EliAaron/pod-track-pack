# PodTrackPack - Build Plan

The steps are built in order on `main`, one at a time. Each step ends with something that can be tried in the running app. Steps 4, 5, and 8 don't depend on each other, so they could be built side by side if wanted. Steps 2 and 4 to 10 are built and wait for the owner's try (each step's State line); step 3 waits for the owner and the player; steps 11, 12, and 13 are built and wait for the owner's try; steps 14, 15, and 16 are built and wait for the owner's try; steps 17 to 19 are built (17 but for the guides, which wait to be asked for). Step 20 is built and waits for the owner's try, but for measuring the speed, which waits for the owner's links. Steps 21 to 24 are built and wait for the owner's try; of step 23, publishing the registration with Google waits for the owner.

Tick items as they are completed. Add, reorder, or split items freely; record significant changes in `DECISIONS.md`.

A step is done when its items are ticked, the checks pass (see Testing in `CLAUDE.md`), it was tried in the running app, and the owner has tried it. A ticked item is built and was tried by the agent; each step's **State** line says what is still open.

## Overview

| Step | What it adds |
|---|---|
| 0 | The skeleton: an empty window that runs (done) |
| 1 | The window's six screens as empty tabs; settings and data kept between runs (done) |
| 2 | Podcast feeds end to end: add a channel, see its episodes, download tagged MP3 files into a folder |
| 3 | The tags checked on the real player, with the owner |
| 4 | YouTube channels and playlists |
| 5 | Apple Podcasts and Podcast Addict links |
| 6 | Filters, relevance, and the What's new screen |
| 7 | Several sources in one channel, each episode shown once |
| 8 | Sending to the player, and the Player screen |
| 9 | Single link, as sound or as video |
| 10 | The remaining options: automatic download, date before the title, even loudness, backup |
| 11 | Changes after the owner's first try |
| 12 | Changes after the owner's second try |
| 13 | Changes after the owner's third try |
| 14 | Changes after the owner's fourth try |
| 15 | A sending shown on the files' own rows, in two lists |
| 16 | Downloads still coming in To send, the "Send when ready" mark, and the Send automatically switch |
| 17 | Icon, installer, self-update, and a last pass against the spec |
| 18 | The MP3 library's room, two views, and the window's icon |
| 19 | Changes after the owner's look at step 18 |
| 20 | Direct links: any file downloaded from its link |
| 21 | Several MP3 libraries, chosen per channel |
| 22 | Sync, Copy, and Move between two libraries |
| 23 | My Google Drive: an MP3 library in Google Drive, which can be shared by a link |
| 24 | Shared with me: someone else's library, copied from by its link |
| 25 | Stop for a sending, a Sync, and a copy or move |
| 26 | A library's folder in Google Drive named apart from the library |
| 27 | Libraries added and set where they are shown |
| 28 | Kolel channels, and kinds of source that are easier to add |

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

- [x] Add Zustand and Zod. Copy from Breather, trimmed: JSON file storage (`src/main/storage/`), the settings store with its sections described by schemas (`src/main/settings/`, `src/shared/settings/`, the page's shared settings sections, `platform/settings.ts`), and loading the settings before a page's first drawing (`startPage`), so the window never shows defaults first.
- [x] The main window's row of screen tabs, with icons: What's new, Channels, Single link, Downloads, Player, Settings. Each is an empty screen for now. The shown screen is remembered. Screens stay built while hidden (Breather's `KeptPanel`), so switching never interrupts a list or a download's display. Nothing clickable sits under the window's own buttons.
- [x] The window opens where it was last time: size, position, maximized (Breather's `main-window-placement.ts`).
- [x] Copy the common parts the first screens need: buttons and inputs (`components/ui/`), tooltips (`with-tooltip.tsx` and its lint rule), setting rows, cards, and pages.
- [x] The Settings screen as a page of cards, with About (name and version) as its first card.

**Try it:** switch tabs, move and resize the window, close and reopen: the same tab and place come back.

## Step 2 - Podcast feeds, end to end
**What it adds:** a channel can be added with a podcast feed's address; its episodes are listed; ticked ones are downloaded as tagged MP3 files into the waiting folder.

**Depends on:** step 1.

- [x] **Data:** the types and schemas of a channel, a source, an episode, and a remembered episode (`src/shared/channels/`, `src/shared/episodes/`), kept by the main process in three JSON files: the channels (what the user set up), the remembered episodes (downloaded and hidden, kept for good), and the lists the sources last gave (so screens show at once). The main process owns them and tells the pages about every change.
- [x] **Sources:** one common interface for every kind of source (`src/main/sources/`): recognize a link, describe the source (name, picture), list its episodes (latest first, older ones on request), and say where an episode's sound is. The first kind is a podcast feed (RSS), read with `net.fetch` and an XML parser library: from each entry its title, date, length, size, sound address, and id.
- [x] **Channels screen:** the list of channels with their pictures; adding a channel (name, tag name, relevance); adding a source by pasting its address, with a preview of its name, picture, and latest episodes before it is added; editing and removing.
- [x] **A channel's page:** its episodes in Breather's table, newest first (title, date, length, estimated size, mark), older ones loading as the list is scrolled; ticking and Download. Hebrew titles show right to left.
- [x] **ffmpeg as a helper program** (`src/main/helper-programs/`): fetched by the app into its data folder when first needed, its version shown in Settings. It converts anything that is not MP3, and writes the tags fresh on every file: album, artist, title, date, genre, and a small picture.
- [x] **Downloads:** a queue run by the main process, a few at a time: progress for each and for all, cancel, a plain reason and Retry on failure. A file is downloaded under a temporary name and renamed when complete, so a broken download never looks finished.
- [x] **Files:** named by date and title (characters Windows doesn't allow replaced, long names shortened), in a folder named after the tag name, inside the waiting folder.
- [x] **Downloads screen,** and the downloads half of the strip along the window's bottom.
- [x] **Remembering:** a downloaded episode is remembered and marked on the channel's page; it can be downloaded again.
- [x] **Settings:** the waiting folder, the quality of converted sound, how many downloads run at a time.
- [x] Unit tests for the pure logic: file names, and reading what feeds write (dates, and lengths in their several forms: seconds, `1:06:51`).

**Try it:** add a real feed (one in Hebrew too), download two episodes, play them, and look at their tags in Windows Explorer.

**State (2026-12-20):** built and tried in the running app with the owner's shows (an English and a Hebrew episode downloaded, their tags read back). A long conversion shows how far it is. Open: the owner's try.

## Step 3 - The tags on the real player (with the owner)
**What it settles:** how the tags must be written for the owner's player to show albums, titles (Hebrew too), and an album's episodes in the right order.

**Depends on:** step 2. Needs the owner and the player; it can run beside the steps after it.

- [x] A set of test files made from one short episode, each differing in one thing: the tag version and text encoding (for Hebrew), no picture or a picture in two sizes, and the order given by the file's name, the title, or the track number. They are in `.dev-data/player-tag-test/`, with a note of what to check.
- [ ] The owner copies them to the player and reports what shows correctly: album, title, Hebrew, picture, and the order inside the album.
- [ ] The tag format and the way of ordering are fixed from the result, the tag writing is changed to it, and the result is recorded in `DECISIONS.md` (and in the spec's Limits, if Hebrew can't show on the player).

## Step 4 - YouTube
**What it adds:** a YouTube channel or playlist as a source, its videos listed and downloaded as MP3.

**Depends on:** step 2.

**What is known** (tested on this computer on 2026-12-19 and 2026-12-20, with the standalone program the app fetches):
- Listing a channel works through the network filter when yt-dlp uses the Windows certificate store (`--compat-options no-certifi`): 8 to 18 seconds for a channel.
- **Downloading is blocked by the network filter for nearly every video.** The filter answers yt-dlp's request for a video's page with its block page; only rare videos are served (the test that worked on 2026-12-19 was one of them). The app tells this apart and says "The network filter blocked this video." It is not worked around (`DECISIONS.md` 26).
- yt-dlp needs a JavaScript runtime for YouTube; the app's own program, run as plain Node, serves as it (in development and in the built app).
- A channel's list gives each video's id, title, and length, but no date; with the extractor argument `youtubetab:approximate_date` it gives a rough one.
- A channel's `/streams` list holds its finished live broadcasts (`live_status: was_live`).
- YouTube's own feed (`https://www.youtube.com/feeds/videos.xml?channel_id=...`) gives a channel's latest 15 videos with exact dates, Shorts included, without lengths.

- [x] **yt-dlp as a helper program:** fetched by the app into its data folder as ffmpeg is, its file checked against the checksum yt-dlp publishes, its version shown in Settings.
- [x] **Its JavaScript runtime:** yt-dlp needs one for YouTube: the app's own Electron program run as plain Node. If that doesn't hold in the installed app (step 13), fetch Deno (the runtime yt-dlp uses by default) as a third helper program.
- [x] **Keeping it current:** the app looks for a newer yt-dlp at start (at most once a day) and replaces it in the background. When YouTube requests fail the way an outdated yt-dlp's do, it updates and tries once more; if that fails too, a plain note says YouTube downloads wait for yt-dlp's next version.
- [x] **The YouTube kind of source:** recognizes channel links (`/@name`, `/channel/...`), playlist links, and video links (a video's link adds its channel); name and picture; lists regular videos and finished live broadcasts, Shorts only when switched on; lengths; dates (rough from the list, exact for the latest from YouTube's own feed and for anything downloaded); older ones on request.
- [x] **Downloading:** the sound alone, converted to MP3 at the chosen quality; yt-dlp's progress shown as any download's; cancel stops yt-dlp.
- [x] **The source's two YouTube options** in its editor: Shorts, and finished live broadcasts.
- [x] **Hebrew:** tried with `https://www.youtube.com/@Shomersaf`: names and titles right to left in the app, Hebrew kept in tags and file names.

**Try it:** add the Shomersaf channel, download two videos as MP3, play them.

**State (2026-12-21):** built and tried: the owner's four YouTube channels listed (Hebrew included), and two of הפטריוטים's episodes downloaded from the channel's page, tagged in Hebrew. Downloads go through the filter as a browser's requests do (`DECISIONS.md` 44). Open: the owner's try.

## Step 5 - Apple Podcasts and Podcast Addict links
**What it adds:** a show is added by pasting its Apple Podcasts or Podcast Addict link, or the link of one of its episodes.

**Depends on:** step 2.

**What is known** (tested on 2026-12-19):
- Apple's lookup (`https://itunes.apple.com/lookup?id=<show id>&entity=podcast`) gives the feed's address for most shows but not all: for The Ben Shapiro Show (`id1047335260`) it gave none. That show's page on podcasts.apple.com still held the feed's address (`"feedUrl"`) and each listed episode's sound address (`"streamUrl"`) in its embedded data.
- A Podcast Addict show page (`podcastaddict.com/podcast/<name>/<id>`) holds the feed's address as `"webFeed"` and as `"podcastUrl"`.

- [x] **The Apple Podcasts kind:** recognizes show and episode links (the number after `id`); finds the feed's address from Apple's lookup, and from the page itself when the lookup has none; from then on the show is read as a podcast feed.
- [x] **The Podcast Addict kind:** recognizes show and episode links; finds the feed's address in the show's page.
- [x] An episode's link adds its show, and the preview points out that episode.
- [x] A show without a public feed (one that exists only inside Apple's app) is refused with a plain message.
- [x] When a feed's address stops answering, the source asks its page again for the current one (shows move between hosts).

**Try it:** the two links used so far: The Ben Shapiro Show's episode link on Apple Podcasts, and a Podcast Addict show.

**State (2026-12-20):** built and tried with the owner's Apple Podcasts and Podcast Addict links. Not tried: a show without a public feed, and a feed that moved (no real case at hand). Open: the owner's try.

## Step 6 - Filters, relevance, and What's new
**What it adds:** the app's main use: one click shows what is new on every channel, and the picked episodes are downloaded or hidden.

**Depends on:** step 2 (more useful after 4 and 5).

- [x] **Pure logic, unit-tested** (`src/shared/episodes/`): the title filter (any of the words, none of the words to leave out, upper and lower case ignored, Hebrew included), the length filter (an episode without a stated length passes it), the relevance days, and what counts as new (for an Always channel only episodes that came out after it was added; never a downloaded or hidden one).
- [x] **Editing filters:** the channel's length and relevance, each source's title words; the list shows at once which episodes pass and which don't.
- [x] **What's new screen:** every new episode grouped by channel; ticks by episode, by channel, or all; Download and Hide; the size of what is ticked.
- [x] **Checking:** Check now asks all sources, a few at a time; the app also checks at start (a setting). The last check's list and its time show until the answers arrive. A source that can't be reached is named with the reason; the others still show.
- [x] **Marks:** new, downloaded, hidden, or older on a channel's page; narrowing the list to one mark; un-hiding; each channel's number of new episodes in the Channels list. An episode without a stated length reads "length unknown" where its length would be.

**Try it:** set a news channel to 2 days and a health channel to Always, click What's new, download some and hide some, check again.

**State (2026-12-20):** built and tried. A title filter's words can also be asked for at the title's start only (`DECISIONS.md` 30). Open: the owner's try.

## Step 7 - Several sources in one channel
**What it adds:** a channel can have the same show from two places; each episode shows once and is taken from the place it appears on first, in the order the user set.

**Depends on:** step 6, and two kinds of source (4 or 5).

- [x] The order of a channel's sources can be changed.
- [x] **Matching, pure logic, unit-tested:** two entries are the same episode when their titles are nearly the same (case, punctuation, the show's name, and differently written episode numbers set aside), they came out within a few days of each other, and their lengths are close where both are known. The test cases are real pairs, collected from a show that is both on YouTube and in a podcast feed, with pairs that must not match (a daily show's neighbouring days).
- [x] One row per episode, naming every source that has it; it is downloaded from the first of them in the channel's order.
- [x] Remembered episodes are matched the same way: one downloaded or hidden from one source is not new when it appears on another.

**Try it:** a show the owner follows that is on two places, over a few days.

**State (2026-12-20):** built and tried: Israel Update's podcast and YouTube lists pair into one row each (59 of the 60 videos listed). Open: the owner's try over a few days.

## Step 8 - The player
**What it adds:** finished downloads go to the player by themselves or at a click, and the Player screen shows and clears what is on it.

**Depends on:** step 2 (the tag format from step 3).

- [x] The player's folder is chosen once. The app writes a small marker file there and from then on finds the player by it, at whatever drive letter, looking every few seconds while the app is open.
- [x] **Send to player:** copies the waiting files into the player's folder, in their album folders, checks each copy, then removes the computer's copy (a setting). With the player plugged in, finished downloads are sent by themselves (a setting). The computer's copy is never removed when its copy to the player failed.
- [x] The player's free space, and a warning before sending more than fits.
- [x] The player's half of the strip along the window's bottom: plugged in or not, free space, files waiting, Send to player.
- [x] **Player screen:** what is in the player's folder, by album, with sizes; ticked files are deleted from the player after a confirmation.

**Try it:** with the real player: download with it plugged in and unplugged, send, delete from the Player screen.

**State (2026-12-20):** built, and tried with a folder on the computer standing in for the player (sending, the Player screen, deleting). Not tried: the real player, and the folder-choosing window. Open: the owner's try with the player.

## Step 9 - Single link
**What it adds:** one video or episode is downloaded from its link without adding a source; a YouTube video also as a video file.

**Depends on:** steps 4 and 5 (the sound to the player also on step 8).

- [x] **Single link screen:** a pasted link is recognized as a YouTube video, an Apple Podcasts episode, or a Podcast Addict episode, through the kinds of source; its title, length, and estimated size show; the album is chosen from the channels' tag names or typed in.
- [x] **Sound:** downloaded, converted, tagged, sent, and remembered as any episode.
- [x] **Video** (YouTube): the qualities YouTube offers for that video are listed with their estimated sizes; the chosen one is saved as an MP4 file (picture and sound joined by ffmpeg) named by its title, in the videos folder (a setting); it is not sent to the player.

**Try it:** one YouTube link as sound and as video in two qualities; one Apple Podcasts episode link.

**State (2026-12-21):** built and tried: an Apple Podcasts episode link, both forms of Podcast Addict's episode links, and a C14 video as sound and as a video file. Open: the owner's try.

## Step 10 - The remaining options
**Depends on:** step 6 (automatic download), step 3 (the date's place in the title), step 2 (the rest).

- [x] **Automatic download** per channel: after a check, its new episodes are downloaded without being asked.
- [x] **Date before the title** per channel, off unless switched on (replaced in step 12: the date starts every name, its form a setting).
- [x] **Even loudness** (a setting, off unless switched on): every file is brought to the same loudness by ffmpeg, which re-encodes it.
- [x] **Backup** in Settings: the channels and the remembered episodes are saved to one file, and brought back from it after a confirmation.

**State (2026-12-20):** built. Tried in the running app: automatic download, the date before the title, and even loudness (it worked, but slowly: about 11 minutes for a 90-minute episode; made faster in step 11). The backup was tried against stand-in folders, not through its save and open windows. Open: the owner's try.

## Step 11 - Changes after the owner's first try (2026-12-20)
- [x] **YouTube downloads, sound and video:** find exactly which request the network filter refuses, then try ways that still go through it as a browser's requests do: asking as another kind of player, the owner's Firefox sign-in, the app's own browser fetching the sound or video. Never around the filter.
- [x] **Ben Shapiro on YouTube:** look for the full episodes in the channel's Live and Podcasts lists. Tell episodes from clips by length (a length filter allowed per source) and by the video's description ("Ep. 2570"); the picture's text only if those fail.
- [x] **Faster even loudness:** measure, then change the MP3's volume without rebuilding the sound (as MP3Gain does): seconds per episode instead of minutes.
- [x] **Highest quality to keep:** a setting, 128 kb/s by default; a file above it is shrunk to it.
- [x] **Download speed:** time a download to see where the time goes; fetch a file in several pieces at once where the server allows it.
- [x] **Settings with side tabs**, as Breather's.
- [x] **Channels screen:** the list of channels stays on the left (picture, name, count of new episodes), the chosen channel's content on the right.
- [x] **Single link:** Podcast Addict's other episode link form (`podcastaddict.com/<show>/episode/<number>`); the download's progress shown under the Download button.
- [x] **Sending to the player is manual by default:** sent when the owner presses Send; "send by itself" stays an option, off by default.
- [x] **The Player screen groups by album tag**, as the player does; a file without one goes under its folder's name. Each album can be collapsed.
- [x] **Channel pictures on the Player screen:** an album whose tag is a channel's album name shows that channel's picture beside it.
- [x] **The Player screen lists only sound files**, leaving out hidden and system files (e.g. the player's own `.LIB` files).
- [x] **Organize button on the Player screen:** makes each file's folder match its album tag; by default the app keeps folders and tags matched when sending.
- [x] **Not tied to one use:** the player is any folder the files are sent to (an MP3 player, a memory card, a folder on the computer), the word "player" kept on the screens (`DECISIONS.md` 51); written into `CLAUDE.md` as a rule.
- [x] **The owner's channels' album names match the player's folders:** "Perform with Dr. Andy Galpin" is tagged "Andy Galpin", as its folder on the player is named (owner, 2026-12-21); the others matched already.

**State (2026-12-21):** built and tried in the running app, each item with the owner's channels or a folder standing in for the player (Organize moved four loose and misplaced files into their albums' folders there). Not tried: Organize on the real player, and the windows for choosing folders. Findings: Ben Shapiro's YouTube show videos are shortened episodes (`DECISIONS.md` 49); fetching is already fast, the time goes into converting (52). Open: the owner's try.

## Step 12 - Changes after the owner's second try (2026-12-21)
- [x] **Downloads stop only on Cancel:** the half-minute limit on an address's answer covered the whole download, so a longer download stopped by itself and showed as cancelled. Now it covers only the wait for the answer to start; a download goes on as long as something arrives within a minute, and one that breaks off shows as failed, with its reason and Try again (`DECISIONS.md` 55).
- [x] **The title is the file's name:** an episode's title tag is its file's name, the date first in the short form "07.12" (the owner's choice); Settings, Downloads, also offers the full date or none. The per-channel date switch is gone (56).
- [x] **Organize matches titles with names too, by rules set in Settings, Player:** folder and album, files without an album, title and name, and files without a title (off by default). Each file it would change is marked with what will change (57, 58).
- [x] **Parallel downloading:** measured whether fetching one file in several pieces at once is faster on this connection, for short files and long ones (sound and video); it isn't, at any size, so it isn't built (52, 61; Open points).
- [x] **Converted as it arrives:** a podcast's or YouTube's sound is written as MP3 (or, with even loudness on, measured) while it is still arriving; where that can't be done, from the complete file, as before (59).
- [x] **A download's progress only grows:** one bar through fetching and converting, what has arrived shown lighter behind it; the strip's bar is for all the downloads started together (60).
- [x] **The player's work at the top of the Player screen:** a panel with a wide bar while files are sent or organized, and the strip shows either; sending's bar moves with the bytes copied, organizing has a bar too (62).

**State (2026-12-22):** built and tried in the running app, on a copy of the development data and a folder standing in for the player. First items: a 2.6-hour Huberman Lab episode (180 MB) took about two minutes to fetch and ended Downloaded; Organize ran with its default rules, with files renamed to their titles, and with the untitled-file switch on (the other choices by unit tests); Settings shows the date's form and the Organize rules; the channel editor no longer has the date switch. Later items: four podcast episodes converted as they arrived (encoded, kept as they are, and with even loudness on), each bar only growing; five files (110 MB) sent and nine organized, with the panel at the top of the Player screen. Not tried: YouTube's sound converted as it arrives (YouTube asked this computer to sign in; Open points), and Organize on the real player. Open: the owner's try.

## Step 13 - Changes after the owner's third try (2026-12-22)
- [x] **One bar size:** a download's bar is the same size while it is fetched and while it is converted, and the text beside it never squeezes it.
- [x] **Times on every bar:** the total time and the time left, on the downloads' bars (Downloads, What's new, a channel's page, Single link, the strip) and on the MP3 library's sending and organizing; a finished download shows how long it took (`DECISIONS.md` 64).
- [x] **Network traffic on the Downloads screen:** the total download speed with a small graph of the last minute beside it, and each running download's own speed (65).
- [x] **Merging video and audio:** after a video's picture and sound have arrived, joining them is a step of its own, with its bar and times, instead of a silent wait at 100% (66).
- [x] **Single link offers Audio or Video:** audio for the MP3 library (an MP3 with the channels' albums, as before), as an MP3 file with its tags filled in by the owner, or as the original audio, the source's own sound without converting (for YouTube, the forms it offers, each with its size); video by quality only. Audio files and videos each have their own folder, both chosen in Settings (67).
- [x] **"MP3 library" instead of "Player"** on the screens, in the docs, and in the code: the folder the MP3 files are sent to, kept in step with the app (63).
- [x] **YouTube asking to sign in:** a notice on What's new and Downloads while it lasts; a YouTube download stopped by it waits and is tried again by itself, every 30 minutes for a day; a setting, off by default, to use the owner's YouTube sign-in from Firefox (68).
- [x] **Faster tag changes:** new MP3 files get room in their tags, so Organize changes a title or an album in place, without writing the whole file again; a file without the room is written again, with room (69).

**State (2026-12-22):** built and tried in a test copy of the app, with a folder standing in for the MP3 library:
- Settings saved before the rename carried over, and the screens say "MP3 library".
- A 15-minute podcast episode was saved from Single link two ways. As an MP3 file with typed tags, it was shrunk from 320 to 128 kbps, with its cover and 4 KB of free room in its tags. As its original audio, it was kept as it came, named "(2)" beside the first.
- The bars' times, the total and each download's speed, and the minute's graph showed during those downloads. The time estimates were corrected twice after what the test showed (64).
- A YouTube video (4:46) was looked up, with its five sound forms and four qualities listed, and saved at 480p. "Merging video and audio" showed for its last second.
- Organize changed one title in place, without the file growing, and wrote another file again with room. That file's next change was in place: 0.1 seconds instead of 1.7 on this computer's disk.
- An ID3v1 tag at a file's end is now kept when tags are changed, tested on real files (69).

Not tried: the Firefox sign-in (it would read the owner's own Firefox profile), a download held because YouTube asked to sign in (it didn't ask during the test), Organize on the real player, and the windows for choosing folders. Open: the owner's try.

## Step 14 - Changes after the owner's fourth try (2026-12-23)
- [x] **Compact, professional wording** over all screens, with a rule for it in `CLAUDE.md` (`DECISIONS.md` 70).
- [x] **Shorter times:** `Time: 0:12 / 0:20` (elapsed / estimated total) on every bar, `…` while there is no estimate, the remaining time on hover, and `Completed in 0:26` when a download is done. Sizes as `12 / 72 MB` (70).
- [x] **Traffic graph:** the downloads' traffic and the computer's total on one scale, over the last 2 minutes, moving smoothly (71).
- [x] **Pause and continue** for each download and for all together, wherever a download's progress shows. Unfinished downloads and what arrived of them are kept when the app closes; at the next start they continue by themselves, unless they were paused by hand (72).
- [x] **Files to send on the MP3 library screen:** listed by album above what is on the MP3 library, also while it isn't connected, with tick boxes to send or delete only some (73).
- [x] **Saved files:** a screen for what was downloaded outside the MP3 library (audio and video), with Play, Show in folder, Remove from list, and Delete (74).
- [x] **Keep the computer awake** while downloading, sending, or organizing: a setting, on by default (75).
- [x] For the agent's own work, not the app: Claude Code hooks that keep the computer awake while the agent works (`tools/keep-awake`) (76).

**State (2026-12-23):** built and tried in a test copy of the app, with a folder standing in for the MP3 library:
- Four new episodes were downloaded from What's new, paused and continued there and on the Downloads screen, and the app was closed several times in the middle of them. Each time they continued by themselves. All came out whole: right length, album, and title, and no errors when played through.
- A podcast file paused at 9 of 35 MB went on from 9 MB, and a YouTube one (63 MB) from the 24 MB it had when the app was closed.
- The graph, both speeds, and pointing at the graph; the helper that reads the computer's traffic ends with the app.
- Two ticked files were sent alone, one file to send was deleted to the Recycle Bin, and the files to send showed while the MP3 library wasn't connected.
- Saved files: the files from before were listed once; Audio/Video, Remove from list with Undo, and Delete; a file deleted outside the app left the list.
- The computer was kept awake while downloads ran, and not while they were paused or with the setting off.
- The bottom strip was made to fit narrow windows, and the tabs show icons alone below 1010 pixels, as there is one more tab now.
- The agent's hook ran by itself at the start of a turn.

Not tried: the real player, playing a saved file and showing it in its folder, keeping the computer awake while sending or organizing, and a download on hold because YouTube asks to sign in. Open: the owner's try.

## Step 15 - A sending shown on the files' own rows (2026-12-23)
- [x] **Two lists** on the MP3 library screen, one above the other, each with its own heading and its own scrolling: To send (as tall as its files need, up to 40% of the height; it shrinks smoothly as files leave and closes after the last one), and In MP3 library (the rest). While the MP3 library isn't connected, To send may take the whole height (`DECISIONS.md` 77).
- [x] **The file being copied shows on its own rows:** its row in To send fills with blue as it is copied; at the same time it appears at its place in its album in the MP3 library, dimmed, and fills with green.
- [x] **When a file is done:** its To send row glows and fades away, and the rows below slide up; its row in the MP3 library glows green, then keeps a fainter green and a "New" mark until the next sending starts or the app closes.
- [x] **A collapsed album** shows the fill on its heading, and afterwards how many of its files are new ("2 new").
- [x] **A file that fails:** its fill is taken back and it stays in To send; its half-arrived row leaves the MP3 library's list, and the screen's top line says why the sending stopped.
- [x] **The lists follow the sending:** each scrolls smoothly to the file being copied. A list the user scrolls stops following, and follows again from the next file once it was left alone for 5 seconds.

**State (2026-12-23):** built and tried in a test copy of the app, with a folder standing in for the MP3 library and its copying slowed down so that it can be watched:
- Five files (217 MB) in four albums were sent: each filled with blue in To send and with green at its place in the MP3 library, three of them in albums the MP3 library didn't have yet; the marks "New" and "2 new" stayed. The rows kept their order when the list was read again after each file.
- To send took 40% of the height, shrank with its last files, and closed; the MP3 library's list then took the whole height.
- An album collapsed in the MP3 library showed the fill on its heading.
- Two ticked files at the list's end were sent alone: To send scrolled to them by itself.
- The MP3 library's list was scrolled by hand during a sending: it stayed where it was for the file that started 3.5 seconds later, and followed again for the one after.
- A copy made to fail halfway, also of a file with a Hebrew name: both fills were taken back, the file stayed in To send, its row and its new album left the MP3 library's list, and the reason showed in the screen's top line and, cut to the room it has, in the strip at the bottom (window widths from 1102 down to 640 pixels).
- With the MP3 library's folder away, To send was as tall as its files with the "not connected" box under it; when the folder came back, it shrank smoothly to its share.

Not tried: the real player. Open: the owner's try.

## Step 16 - Downloads still coming in To send, and "Send when ready" (2026-12-23)
- [x] **Downloads still coming show in To send:** every download for the MP3 library has a row under its album from the moment it is asked for: dimmed, with a download icon, filling with grey as it downloads, and saying `42%`, `Queued`, `Converting`, `Paused`, `On hold` or `Failed` where a file has its size. Pause, Continue and Cancel are on the row, and Retry on a failed one. When it finishes, the fill glows and the row becomes the file's own, and glides to its place by name (`DECISIONS.md` 79).
- [x] **The heading counts them**, e.g. `3 files · 149 MB · 2 downloading · 1 failed`.
- [x] **Tick boxes on every row**, the downloads' too; the heading's box ticks all.
- [x] **The `Send when ready` mark**, per file and apart from the tick. Send (the ticked rows, or all when none is ticked) sends what is downloaded while the MP3 library is connected, and marks the rest: a download still coming is sent when it finishes, and with the MP3 library not connected the files are sent when it is connected. A marked row shows a blue `Send when ready`; a click takes the mark back, also during a sending for a file not copied yet. The marks are kept when the app closes.
- [x] **`Send automatically`** marks every file unless its mark was taken back. A switch for it is in To send's heading (the same setting as in Settings). Switching applies to the files in the list: on marks them all, off unmarks them all.
- [x] **Not enough room:** marked files are sent by themselves only when they all fit; otherwise nothing is sent and the screen says so (as before).
- [x] **After the owner's first try (2026-12-24):** the mark is a switch on every To send row (a quiet icon while off); new rows in the MP3 library keep a stronger green with a green left edge; the traffic graph has thin smoothed lines, with the computer's series as a line only.
- [x] **Buttons per file and for the ticked files (2026-12-24, decision 80):** Send, Send automatically, and Delete on every To send row (Delete on the MP3 library's rows); a bar with the same for the ticked files; Send sends now and no longer marks.
- [x] **Copy link (2026-12-24, decision 81):** a button that copies an episode's page link on the episode lists and previews, the Downloads and Saved files rows, and the Single link card.
- [x] **Page link in the file, Open in browser, pages where the feed names none (2026-12-24, decision 82):** the link is written into the MP3 file's tags and read back for the To send and MP3 library rows; an Open in browser button beside Copy link; episodes whose feed names no page get it from Podcast Addict or Apple Podcasts.

**State (2026-12-23):** built and tried in a test copy of the app, with a folder standing in for the MP3 library, and two podcast episodes downloaded for it:
- Both downloads showed in To send at once, under their albums, with the headings counting them; each filled with grey and said its percent, then `Converting`.
- Pause and Continue on a row worked without ticking it. A ticked download was marked by Send; when it finished, its row became its file's (tick and mark kept) and was sent by itself, filling with blue, and arriving in the MP3 library as "New".
- A download whose file's name comes before another file's in its album, while its title comes after: its row glided up to its place when the file was there.
- A download made to fail (its album folder couldn't be made) said `Failed`, with the reason on hover and Retry on its row; the heading said `1 failed`; Retry started it again; Cancel removed the row.
- With the MP3 library's folder away: Send marked all five files; a click took one mark back; the switch marked all, and switching it off in Settings took every mark back (the two switches stayed in step). Three marks were left for a new run of the app, which still had them; when the folder came back, the marked files were sent by themselves, and one whose mark was taken back during the sending was left out.
- With the MP3 library connected, switching `Send automatically` on sent all five waiting files by themselves.
- The heading with the switch fits at window widths from 1102 down to 760 pixels.

Not tried: marked files that don't fit in the MP3 library (the test drive has room for all), a download on hold, and the real player. Open: the owner's try.

## Step 17 - Icon, installer, and finish
- [x] An icon for the app. (2026-12-25: the podcast sign dropping into a tray, the owner's pick of three; decision 85.)
- [x] The installer is built and installed on this computer; the installed app keeps its data apart from development's. (2026-12-24: 0.1.0 for the current Windows user, with the default icon; its data folder is `%APPDATA%\PodTrackPack`.)
- [x] **The installed app updates itself:** Breather's update parts copied (its update controller, the update card in Settings, and the release tool that publishes a version). The versions are published as releases of the project's GitHub repository (`EliAaron/pod-track-pack`), as Breather does, read with an access token kept on the computer if the repository is private. (2026-12-24, decision 84: the repository is public, so no token is kept; one switch, "Install updates automatically"; tried with a local folder standing in for the releases. The owner published the first release, 0.1.1, on 2026-12-25, and the installed app updated itself to it.)
- [x] **"Starting"** on a download until its file begins to arrive (2026-12-24, decision 83).
- [x] A pass through the spec, section by section, against the running app; each difference is fixed or the spec corrected. (2026-12-25: every screen and Settings page looked at in the test copy, and the spec's numbers, defaults, and limits checked in the code; four wordings of the spec corrected, no difference in the app. The MP3 library's section is checked with step 18.)
- [ ] Guides for the owner, if asked.

## Step 18 - The MP3 library's room, two views, and the window's icon (2026-12-25)
Asked for by the owner on 2026-12-25, approved as proposed; decisions 86 to 88.
- [x] A bar of the MP3 library's room with the room after sending, remembered while it isn't connected, and a warning when files don't fit.
- [x] The two lists stacked or side by side, remembered; stacked in a narrow window.
- [x] The app's icon at the left end of the window's top row.

Tried in the test copy (2026-12-25): the last known room and files that don't fit while not connected, both views at window widths from 1100 to 640 pixels, and a sending side by side until To send closed. Not tried: the real player.

## Step 19 - Changes after the owner's look at step 18 (2026-12-25)
Asked for by the owner on 2026-12-25, approved as proposed; decisions 89 to 92.
- [x] Ticking files moves nothing: a list's heading turns, in its place, into the ticked files' buttons.
- [x] "After sending" counts the files sent automatically too, says which files it is about, and tells the free space.
- [x] The figure stays the same during a sending; it went up and back before.
- [x] Sizes written as Windows writes them, on every screen.
- [x] The app's icon in the top row larger: 28 pixels instead of 20, then 32, as in Breather (owner, 2026-12-25).

Tried in the test copy (2026-12-25), its library made to behave like the owner's player (7.79 GB, written slowly, its free space counted ahead of the copying):
- A sending of 5 files: "After sending" stayed at 3.07 GB free from start to end, and the blue part's end didn't move. With step 18's build the same sending wandered by 60 MB, as on the owner's player.
- Ticking and unticking in both lists, stacked and side by side: nothing moved, also with the count going from 2 to 13. The ticked files' buttons at window widths from 950 to 1530 pixels.
- Files that don't fit, a paused download counted by its estimate, and automatic files while not connected.
- The tabs beside the larger icon in real windows from 700 to 1530 pixels, and sizes on every screen.

Not tried: the real player.

## Step 20 - Direct links
**What it adds:** Single link downloads a file of any type from its link, instead of the browser (`SPEC.md` 7).

**Depends on:** nothing new.

**What is known:**
- Fetching a file so that it can be paused and carried on is there already, for podcasts (`src/main/network/web-file-downloads.ts`).
- Any web address that isn't YouTube's, Apple's, or Podcast Addict's is taken for a podcast feed today, so Single link refuses it as not the link of one episode or video.
- Download managers are faster than browsers because they fetch a file over several connections at once. That helps only where the server limits each connection. For podcasts and YouTube one connection already filled this computer's line, about 4 MB/s (`DECISIONS.md` 52, 61).

- [x] **Looking a link up:** an address that no kind of source takes for one episode or video is asked for its file: its name (as the server states it, otherwise from the link), type, and size. A web page or a podcast feed gets a plain message instead; the feed's says that it is added on the Channels screen.
- [x] **Downloading:** a form of download of its own, saved as it comes, with all that the others have: the queue, progress and speed, pause and continue, retry, and carrying on after the app was closed.
- [x] **The files folder** in Settings, Downloads: "Downloads\PodTrackPack" unless changed, and never inside the Files to send folder.
- [x] **The mark of a file from the internet** (`Zone.Identifier`), as browsers write it, which Windows goes by when an unknown program is started.
- [x] **Saved files** lists these files, with a choice for them beside All, Audio, and Video.
- [ ] **Speed, measured before anything is built for it:** links that were slow in the owner's browser (Open points) are fetched by the browser, over one connection, and over several. Fetching over several at once is built only if it is clearly faster, and for these files alone. YouTube isn't part of the measuring: such tests may be what made it ask for a sign-in (`DECISIONS.md` 61).
- [x] Unit tests for the pure logic: a file's name from what the server states and from the link, Hebrew names too.

**Try it:** a ZIP or an installer from its link: pause and continue it, close the app in the middle, and find it in Saved files.

Tried in the test copy (2026-12-25; decision 97):
- Real files through the network filter, from GitHub, 7-zip.org, python.org, and w3.org: ZIP files, an installer, and a PDF of up to 11 MB, each the same byte for byte as when fetched outside the app, and each with the mark of a file from the internet.
- With a test server on this computer: names from the server, from a redirect, and from the link, Hebrew too; a web page, a feed, a refused and a missing file, each with its plain message; a file of unknown size and type; a second copy numbered; Pause and Continue, also with a server that sends only whole files; a connection cut off in the middle, then Retry; closing the app in the middle, after which the next start carried on.
- Files in Saved files, and a files folder inside the Files to send folder refused.

Not tried: large files (hundreds of MB), and files behind a sign-in, which the app doesn't support.

## Step 21 - Several MP3 libraries
**What it adds:** more than one MP3 library, each with its own page, and a choice per channel of the libraries it goes to (`SPEC.md` 8, Several MP3 libraries).

**Depends on:** nothing new. Steps 22 and 23 build on it.

- [x] **A part per library in the main process:** what `Mp3Library` does today for the one library (finding its folder, its room, To send, sending, organizing) is done for each library of a list kept in the settings, each on its own. Requests from the pages name the library they are about.
- [x] **Nothing changes with one library** (but for the Add library button in Settings): today's MP3 library becomes the first of the list, with its marks, its sent files, and its last known room, and every channel goes to it.
- [x] **Which libraries a file goes to:** a channel holds its libraries. A waiting file goes to its channel's, one from Single link to those chosen there, and any other to the first library.
- [x] **Which libraries have it already** is kept for each waiting file. Once all have it, the file is done, also where the computer's copy stays: a library its channel gets later doesn't make it wait again.
- [x] **The computer's copy** stays while any library waits for it. When none does any more, it is removed (where that setting is on) after a sending or a change of the channel's libraries, and goes to the Recycle Bin after a Delete in To send.
- [x] **A marker file per library:** a folder that carries another library's marker (e.g. the player's folder copied to the computer) gets a new one when it becomes a library, so the two are told apart.
- [x] **Screens:** the libraries' tabs on the MP3 library screen, the Send to line in the channel editor and in Single link, the strip, and in Settings the list of libraries with Add library (folder, name, and which channels go to it) and Remove. With one library, Settings shows Add library and nothing else changes.
- [x] **The list of the files seen in each library,** kept from this step on, so that Sync (step 22) knows from its start what was deleted.
- [x] Unit tests for the pure logic: which libraries a waiting file still goes to, and when its copy on the computer may go.

**Try it:** a folder on the computer as the second library: one channel goes to both, one to each alone; send to one and later to the other; change a channel's libraries while its files wait. Then the real player beside it.

Tried in the test copy (2026-12-25; decision 98):
- **With one library,** this build beside step 20's, both started with the same data: every screen the same in its texts, places, sizes, and colors, but for Add library in Settings.
- **With two folders on the computer as libraries:** a channel that goes to both and one that goes to each alone; sending to one while the other was away, and to it later; sending to both at the same time; a file taken off one library's To send; a channel's libraries changed while its files waited; a library renamed, away, and removed; a copied folder with the other library's marker told apart; folders that are refused, each with its plain message.
- The screens in a wide and in a narrow window.

Not tried: two real players or cards at once, and the owner's own player beside a folder.

## Step 22 - Sync between two libraries
**What it adds:** a Sync tab beside the libraries' tabs: files copied and moved between two libraries by hand, and the two brought in line at a press (`SPEC.md` 8, Sync).

**Depends on:** step 21.

- [x] **Planning a Sync, pure logic, unit-tested** (in `src/shared`, as the page marks the files with it): from the two libraries' files, the lists of files seen in them, the files that wait for them, and the three choices, which files are copied where and which are deleted. The tests cover every line of the spec's table in each direction.
- [x] **The lists of files seen** also note a file that was moved away with Move, and one deleted from To send without being sent: Sync neither brings such a file back nor deletes it from the other library.
- [x] **A reading that tells when it isn't whole:** a folder that can't be read shows as an empty one today, and Sync would take its files for deleted.
- [x] **Copying between libraries** as sending does it: under an unfinished name, checked, then renamed. Move deletes the original only after that.
- [x] **The Sync tab:** the two libraries, the three choices, the line with what Sync would do, the two lists with their marks, and Copy and Move in a list's heading while files are ticked. Nothing moves when a file is ticked or a choice is changed.
- [x] **Running it:** asking before deleting, deleting first and then copying, the bar and the rows' fill, why it stopped, and keeping the computer awake. A sending, an organizing, and a Sync of the same library wait for each other.

**Try it:** two folders on the computer standing in for two libraries: new files in both, files deleted from each, and one moved, in each direction, with Sync deletions off and on. Then the real player.

Tried in the test copy (2026-12-25; decision 99), with two folders on the computer as libraries:
- **Every combination of the three choices** (3 directions, 2 scopes, Sync deletions off and on): files new on either side, deleted from either (in the app and outside it), moved, taken off a To send, and still waiting in one. Before each Sync the marks were compared with the spec's table, and after it the folders on the disk.
- **By hand:** Copy, Move, and a move back; a file there already, there in another size, and one whose place is taken; a source file gone before its turn; too little room.
- **What keeps it from running:** a library not connected, one busy with a sending or an organizing, and one with a folder that can't be read. A file that changed between the page's marks and the press is left alone.
- **The page:** nothing moves when a file is ticked or a choice is changed; windows from 640 pixels of width to a wide one, and long and Hebrew library names.
- **Long lists** (400 files in each library), which first made the page stop answering; see decision 99.
- **Closing the app in the middle of a file,** and starting it again: what was copied of the file is gone, and another program's unfinished file is left alone.
- **Unplugging in the middle of a file** (2026-12-26): of a sending, of a Sync from the library, and of a Sync into it. The app said how many files were left, nothing was lost or taken for deleted, and once it was back the unfinished copy was removed and the rest could be sent or synced. A folder under a drive letter of its own stood in for the player, and the letter was taken away: once with the open file still going on to its end, and once with reading and writing failing at once, as on a real drive.
- **With one library,** this build beside step 20's: the same but for the button Add library, and for the marks and sizes at the rows' ends, which stand in columns now.

Not tried: the real player, and two real drives at once.

## Step 23 - My Google Drive
**What it adds:** an MP3 library can be in the user's Google Drive, connected by the app itself, and shared with others by a link (`SPEC.md` 8, My Google Drive).

**Depends on:** step 21, and step 22 for copying between it and another library.

**What is known** (2026-12-25; the network filter was tested on this computer, the rest is from Google's documentation):
- The filter lets Google Drive's address (`www.googleapis.com`) through, with its own certificate in place of Google's, which the app trusts as it does elsewhere. Google's sign-in address goes through with Google's own certificate. The pages of the registration, the address that gives the permission, and the one where an upload begins were answered by Google as well (2026-12-26, asked without an account). Files go through both ways (the test upload below).
- Google's narrow permission for Drive (`drive.file`) covers only the files the app made itself, or the user opened with it. Google counts it as not sensitive ([permissions](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)). The account's free space can be read with it ([room](https://developers.google.com/workspace/drive/api/reference/rest/v3/about)).
- A desktop app signs the user in through the computer's browser, and gets Google's answer at an address on the computer itself ([sign-in](https://developers.google.com/identity/protocols/oauth2/native-app)).
- An app is registered with Google as **External** and published ("In production"), so anyone can sign in to it. With `drive.file` alone Google asks for no review, shows no warning of an unverified app, and sets no limit of 100 users ([audience](https://support.google.com/cloud/answer/15549945), [reviews](https://support.google.com/cloud/answer/13463073)). Before it is published, each person has to be listed and to sign in again every 7 days. Google's Personal mode works only with the account that registered, and can't be changed later.
- Without a check of the app's web site, Google's sign-in page doesn't show the app's name. Google's [rules](https://developers.google.com/identity/protocols/oauth2/policies) ask a production app for a home page on a web address of its own, but don't count an app as one while fewer than 100 people use it, all known to its owner. In testing mode the page does name the app, after a warning that Google hasn't verified it. Publishing was still refused (2026-12-26): "you must complete your configuration on the Branding page", where only the links to a home page, a privacy policy, and terms of service are empty.
- The id and key may not be put in a public repository (the same rules). In a desktop app Google doesn't treat the key as a secret ([sign-in](https://developers.google.com/identity/protocols/oauth2)). A sign-in not used for 6 months ends.
- All users of the app share its limits: 1,000,000 units a minute, where a listing takes 100 and an upload's request 50 ([limits](https://developers.google.com/workspace/drive/api/guides/limits)). Without a billing account nothing is ever charged; what is over a limit is slowed down.
- An upload can be sent in parts and carried on after it was cut off ([uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads)). Normal use is free, up to 750 GB of uploads a day ([limits](https://developers.google.com/drive/api/guides/limits)).
- A part is a multiple of 256 KB, but for the last one. What has arrived can be asked for, and an upload can be carried on for a week (the same page on uploads).
- Google tells a file's size and its MD5, SHA-1, and SHA-256 checksums.
- What an app writes beside a file has room for 30 entries of 124 bytes each, an entry's name and text together ([properties](https://developers.google.com/workspace/drive/api/guides/properties)). A Hebrew letter takes two bytes, so a long title or link has to be split over several entries.
- With the narrow permission alone the account's address is told, and an upload's last answer has the size and the checksums (test upload, 2026-12-26).
- **The network filter now and then blocks a file sent in one request together with its details** (`uploadType=multipart`): 4 of 150 files of 200 KB were answered with its block page and never arrived. Sent as planned here, the details first and then the file (`uploadType=resumable`), none of 190 was blocked (2026-12-26, `.dev-data/google-drive-test/test-upload-answers.mjs`). The answers are checked for the block page all the same, as those to the app's other requests are.
- The user's own listing had each of 376 files as soon as its upload was answered (the same test).

- [x] **The registration with Google,** done by the owner with the guide `docs/guides/google-drive-registration.md`. It is of the kind that lets other people sign in (`DECISIONS.md` 100). Done 2026-12-26, in testing mode, with the owner as test user.
- [ ] **Publishing the registration,** so that others can sign in without being listed, and nobody has to sign in again every 7 days. It needs the links above: the two pages are in `website/` (2026-12-31, decision 111); still to do: GitHub Pages switched on, the two addresses entered at Google, and **Publish app**. Somebody who only uses a shared library (step 24) signs in nowhere, so they don't need it. The key was seen in a screenshot, as was the API key of step 24, so both are replaced before the app is shared.
- [x] **A test upload before the rest is built:** a large file through the network filter, timed. If the filter doesn't let it through, the step stops here and the owner decides. Done 2026-12-26 with `.dev-data/google-drive-test/test-upload.mjs` (not in git), all through the filter: 100 MB uploaded in 34 seconds (3.0 MB/s, in parts of 8 MB; 2.7 in parts of 4 MB, 2.1 of 1 MB), the same by its checksums, and downloaded at 6.4 MB/s; an upload cut off in the middle of a part went on from that part's beginning.
- [x] **The registration built into the app:** what Google gives (an id and a key) is read from a file outside git when the app is built, and so is part of the installer. The repository never holds it. Without the file the app is built all the same, and doesn't offer Google Drive; a release stops and says that the file is missing.
- [x] **Kinds of library behind one interface,** as the kinds of source are: a folder, and My Google Drive; step 24 adds the third. All that is done with a library goes through it (its room, its files, putting one there, reading one, deleting one), so the screens, sending, and Sync are the same for all. A library says itself what can't be done with it (here Organize), so nothing else asks which kind it is.
- [x] **Several libraries in one Google Drive,** with one sign-in, each in a folder of its own that has the library's name.
- [x] **Signing in and out** in the user's browser. The permission is kept encrypted by Windows (Electron's `safeStorage`), and Disconnect gives it back to Google. All requests go through Electron's `net.fetch`, as the app's others do.
- [x] **Sending:** uploads in parts, carried on after a cut-off, and checked against the checksum Google gives for the file.
- [x] **Listing without fetching:** a file's album, title, and page link are written beside it in Google Drive when it is uploaded, so showing the library doesn't fetch the files. They are written where whoever has the link can read them too (`properties`, not `appProperties`).
- [x] **Its page and settings:** the account's room, deleting to the trash, a new sign-in when Google asks for one, no Organize, and My Google Drive as a choice in Add library.
- [x] **Sharing:** Share with its confirmation, then Copy link and Stop sharing, and the page's sign that the library is shared.
- [x] **Shared channels, Sync's choice, is renamed Channels in both.**
- [x] **Sync, Copy, and Move** with it, in both directions. A file that is missing from its listing is asked for by itself before it counts as deleted.

**Try it:** a channel that goes to Google Drive as well; the file in Google Drive in the browser and on another device; a file deleted there, then Sync; the connection cut off during an upload; Share, the link opened in a browser that isn't signed in, and Stop sharing. Then the installed app on another person's computer, with their account.

Tried in the test copy (2026-12-27; decision 102), with a program on the computer that answers in Google's place, as Google's documentation and the test uploads above say it does:
- **Signing in:** refused on Google's page, without the tick for Google Drive, cancelled, begun twice, ended by Google, and with another account. The permission is encrypted on the disk, and Disconnect gives it back.
- **Sending:** an upload cut off in the middle, refused for a moment, and one whose answer was lost, the last one too; the connection gone for a few seconds; the network filter's page; no room; the same file again. What wasn't refused arrived once and whole, by its checksum.
- **Its files:** listed without fetching any; a listing that is behind what was just sent or deleted; many pages of files; files put in the trash or deleted for good in the browser; names that Windows doesn't take, and two files of one name in a folder. While it can't be read whole, nothing counts as deleted.
- **The library:** renamed, its folder in the trash and made again, removed and added again, a second one in the same Google Drive, and the app started again.
- **Copy, Move, and Sync** with a folder on the computer, in both directions, with Sync deletions; and Share and Stop sharing.
- **The screens:** nothing moves when a kind of library is chosen, on signing in, or when a file is ticked; a wide and a narrow window.
- **What steps 21 and 22 tried,** once more with this build: several libraries, one alone, Sync in every combination, by hand, long lists, and unplugging in the middle of a file.

Tried with the owner's real Google Drive (2026-12-27, two runs): signing in, and again after Disconnect; a library made there, its room, and another name for it; 19 files (about 80 MB, one of them 70 MB) sent in 80 seconds with the connection cut off twice on the way, each whole by its checksum; Share and Stop sharing; and the permission given back. In the first run the connection was cut twice in the same instant, as the sending began, which stopped it with nothing sent. Since then such breaks are waited out (decision 104), tried in the test copy: cut twice at once, no connection for 3 seconds at the start and again and again during the sending, and for longer than a minute.

Not tried: the installed app on another person's computer, and the real player.

## Step 24 - Shared with me
**What it adds:** someone else's library in Google Drive, added by the link they sent, to copy from only: by hand, with Sync, or by itself (`SPEC.md` 8, Shared with me).

**Depends on:** step 23.

**What is known** (tested 2026-12-26 on this computer, through the network filter, by a program that was signed in nowhere):
- The app can turn a link to its folder on and off (`permissions`, anyone, reader). Google takes 5 to 8 seconds to let others in, and 3 to 7 to keep them out again.
- With an API key, Google's official interface lists the folder with its files' sizes, checksums, and open properties, and gives the files, whole or from the middle on, so a copy that was cut off can go on. An episode added later was there after 1 second, and one deleted by its owner was off the list after half a second.
- Changing a name, deleting, and adding were refused (401).
- **The owner's name and e-mail address are told** to whoever has the link, so Share says it before it turns the link on.
- **A folder that can't be read looks empty:** its listing is answered with no files instead of an error, before the link is on and after it is off. While the link turns on, the folder itself can be read some seconds before its files are listed, and a file asked for by itself isn't found then.
- A file in its owner's trash is still answered for, as one that is in the trash. So a deleted file can be told from one that can't be seen.
- 38 files of 1 MB one after the other were given without a refusal. **A first copy of a large library may be refused in the middle:** others report that Google takes a program that isn't signed in for a robot (403, "automated queries") after [about 38 files](https://github.com/litz-lab/scarab-infra/issues/470) or [about 60 videos, 10 GB within an hour](https://github.com/googleapis/google-api-nodejs-client/issues/2968), and goes on giving files later. This wasn't tried further here, as Google might then refuse this computer elsewhere too, as YouTube did on 2026-12-22.
- Without a key the folder can be read as well, through its web page, but Google can change that page at any time.

- [x] **A test of the link before the rest is built** (with step 23's test, on the owner's Google Drive, 2026-12-26): `.dev-data/google-drive-test/test-shared-library.mjs`, not in git. It worked; what it showed is above.
- [x] **The API key built into the app,** from a file outside git, as the registration in step 23. It is made with the guide (`docs/guides/google-drive-registration.md`), and works with Google Drive's interface only. Without it the app doesn't offer Shared with me.
- [x] **The third kind of library:** nothing can be sent to it, deleted from it, or organized in it, and it says so itself (step 23), so the channels' Send to, Send to all, and the strip leave it out. The rules about the first library (a new channel's, a file's without a channel, the last one that can't be removed) count only libraries that files can be sent to.
- [x] **Reading it:** its folders and MP3 files with their sizes and checksums, and the album, title, and page link beside them; a file without these goes by its folder's and its own name. A copy is checked against the checksum.
- [x] **Unreadable is never empty:** a file that was there before and is missing from the listing is asked for by itself. Only one in its owner's trash counts as deleted; one that isn't found is left alone on the player.
- [x] **Refused for a while:** when Google refuses a file as "automated queries", the copying stops and the page says so; Copy automatically goes on with it an hour later. Fetching it from the address a browser downloads it from, as was planned, was left out (`DECISIONS.md` 103).
- [x] **Adding it:** the link is pasted and looked up at once: the folder's name and how many files it has, or what is wrong with the link.
- [x] **Its page and tab:** its own icon, Read-only, its files by album, and Copy to.
- [x] **Sync** from it only, with the direction and the choice of files fixed.
- [x] **Copy automatically:** a Sync without deletions that starts by itself, planned with the same logic (step 22). The app looks for new files when it starts, when the other library is connected, and every hour in between.

**Try it:** a library shared from one copy of the app and added in a second one with its own data, which isn't signed in: Copy to, Sync with a folder standing in for the player, a file deleted on either side, Copy automatically as the player is plugged in, and the link turned off, on again, and off in the middle of a copy. Then the installed app on a relative's computer and network, with a first copy of a large library.

Tried in the test copy (2026-12-27; decision 103), with two copies of the app and the stand-in for Google of step 23: one shares a library, and the other, which isn't signed in to Google, copies from it.
- **Adding it:** by the link alone and by a message with the link in it, and a folder that the app didn't make. Refused with the reason: a text that is no link, a link to a file, one that isn't on, and a folder that is a library already.
- **Copying from it** by hand and with Sync, also cut off in the middle; what the player has already isn't fetched again. Sync goes only from it, and deletes from the player only with Sync deletions on. Two libraries that are read-only can't be chosen together.
- **Copy automatically:** new files come by themselves, also those that came while the player was unplugged; what was deleted from the player stays away. Without room for all of them none is copied, and they come once there is room. Also from someone's library into one's own Google Drive.
- **When it can't be read:** the link turned off in the middle of a copying and on again, no connection, and Google refusing downloads for a while. Nothing half-copied stays on the player, nothing counts as deleted, and the rest comes later.
- **Read-only:** Delete, Organize, Share, a copy to it, and a move from it are refused.
- **The screens:** nothing moves when a kind of library is chosen, when a link is pasted, or when a file is ticked; a wide and a narrow window, and four libraries.
- **What was there before:** the tries of steps 21 to 23 again. Long lists (400 files in each library) are as quick as in step 22.

Tried with the owner's real Google Drive (2026-12-27), by a second copy of the app that isn't signed in to Google: a library added by its link; its 19 files copied in 41 seconds, cut off on the way, each the same as it was sent; a new file that came by itself with Copy automatically; a file deleted by the library's owner, told as deleted; and the link turned off, after which nothing else counted as deleted.

Not tried: another computer and network, a first copy so large that Google refuses more for a while, and the real player.

## Step 25 - Stop
**What it adds:** a **Stop** button in the panel that shows a sending, a Sync, or a copy or move between libraries (`SPEC.md` 8). Steps 25 to 27 came from the owner's own try of steps 21 to 24 (2026-12-28).

**Depends on:** steps 22 to 24.

- [x] **A stop that reaches the file in the middle:** the copying of the file being written, read, uploaded, or downloaded ends at once, and so does a wait for the connection to come back. What was copied of that file is removed; in Google Drive no part of it is left.
- [x] **What was done stays:** files copied before the stop stay, the rest wait, and the page says how many weren't sent or copied. A stopped Sync or Move deletes nothing more; a moved file's original is deleted only after its copy was checked, as before.
- [x] **Send automatically is held after Stop** (the owner's word, 2026-12-28): nothing is sent to that library by itself until a Send is pressed for it, or it is connected again. The page says so.
- [x] **Copy automatically is held in the same way** after a copying that began by itself was stopped: until files are copied between the two libraries by hand, or one of them is connected again.
- [x] **The button:** in the panel, off once pressed until the copying has ended. Organize has none.

**State (2026-12-28):** built and tried in test copies of the app, with folders standing in for the player and a second library, and the stand-in for Google of step 23:
- **Stopped in the middle of a file:** a sending to a folder, an upload to Google Drive, a download from it, a Copy, a Move, and a Sync. Each ended within a fraction of a second, with no part of the file left and the files before it whole. An upload that was only waiting for the connection stopped at once too.
- **Send automatically:** after Stop nothing went by itself, also not a file downloaded meanwhile. Send sent all of it, and the next download went by itself again; so did the rest after the player was unplugged and plugged in.
- **Copy automatically:** after Stop nothing was copied by itself. After one file copied by hand the rest followed, and so it did after the other library was gone and back.
- **The button** on a library's page and on the Sync page: off after the press, gone with the panel, and ready again at the next copying.
- **What was there before:** the tries of steps 21 to 24 again.

Not tried: the real player and the real Google Drive.

## Step 26 - The folder's name in Google Drive
**What it adds:** a library in Google Drive has two names, as one in a folder has a name and a folder: the library's name in the app, and its folder's name in Google Drive (`SPEC.md` 8, My Google Drive).

**Depends on:** step 23.

- [x] **Add library** has a second field, **Folder in Google Drive**, in the place of the Google account's line, which now stands at its right. It follows Name until it is changed by hand; left empty, the folder is named as the library. A folder the app made before with that name, which no library has, is taken again, as before.
- [x] **A name that another library's folder has** is refused, with whose it is.
- [x] **Renaming the library** no longer renames its folder in Google Drive.
- [x] **The place line** of the page and of Settings names the account and the folder, as Google Drive calls it now.

**State (2026-12-28):** built and tried in a test copy of the app with the stand-in for Google of step 23: a library added with a folder name of its own, in Hebrew too, and without one; the library renamed, with the folder keeping its name; a folder name that another library has, refused; a library removed and added again by its folder's name, which found its files; and the dialog's field, which follows Name until it is typed in, and is as high as the other kinds' fields. The tries of step 23 again.

Not tried: the real Google Drive.

## Step 27 - Libraries added and set where they are shown
**What it adds:** the MP3 library screen is where libraries are added, set, and removed; Settings keeps what all libraries share (`SPEC.md` 8, Several MP3 libraries).

**Depends on:** steps 25 and 26.

- [x] **`+` at the end of the libraries' tabs** adds a library, so it is always in sight. The tabs show with one library too, and the new library's page shows once it is added.
- [x] **A gear on each library's page** opens its settings in a dialog: its name, its place, its channels, sharing, and Remove. Each change applies at once.
- [x] **Send automatically on the page's top line,** in sight also while nothing waits; a shared library has Copy automatically there. A library shared by a link says so on that line.
- [x] **Settings → MP3 library** keeps the Google account, Delete local copy after sending, and Organize, with a button that opens the MP3 library screen.

**State (2026-12-28):** built and tried in test copies of the app, with folders standing in for the player and the stand-in for Google of step 23:
- **One library:** its tab with `+`, its top line with the switch and the gear, and its settings (name, folder; no Remove for the only library).
- **Adding:** a folder and a library in Google Drive from `+`, each shown at once on its own page; a first start, where the page asks for the folder.
- **A library's settings:** renamed, its channels changed, shared and no longer shared, and removed, each from the dialog; the page's line says Shared by link meanwhile.
- **A shared library:** Copy automatically on its top line, and its settings with Remove.
- **Send automatically** switched on the top line with nothing waiting, and kept.
- **A narrow window:** the switch and the gear go under the place where the line has no room.
- **Settings → MP3 library:** the three groups that stay, and Open.
- **What was there before:** the tries of steps 21 to 26 again.

Not tried: the real player and the real Google Drive.

## Step 28 - Kolel, and easier kinds of source
**What it adds:** a channel on Kolel (kolel.org) as a source, and a video there in Single link; adding a further kind of source touches fewer places.

**Depends on:** steps 7 and 9.

**What is known** (tested 2026-12-28 on this computer, through the network filter):
- Kolel's own site reads its data from `api.kolel.org`, open to everyone: a channel by its number or name, its videos in parts, and one video. It isn't a published interface, so it can change without notice.
- Kolel keeps the videos itself, as MP4 files with their index at the start, so they are converted as they arrive. It has no sound apart from them.
- Most videos are copies from YouTube, with their YouTube ids. Of the 278 videos of the first channel tried, Kolel lacks 91: nearly all of May to December 2025, and of late April to mid-September 2026.
- A file comes at about 1 MB a second the first time and at 8 to 13 once Kolel's delivery servers have it. Neither the app nor the kind of connection makes a difference.
- yt-dlp doesn't know Kolel's channels.

- [x] **Tidying:** what the pages know of a kind is in a file of its own (`src/shared/sources/<kind>-kind-description.ts`). A new kind is a folder in `src/main/sources`, that file, and a line in each of two lists (`source-kinds.ts` in `src/shared/sources` and in `src/main/wiring`). The hints in the link boxes are made from the list. Parts that several kinds need moved out of the single kinds' folders.
- [x] **The Kolel kind of source:** links of a channel (by number or name) and of a video; name and picture; the latest 300 videos, older ones on request; sound and video.
- [x] **One episode, one row:** entries of the same id on two sources are the same episode, whatever their titles.
- [x] **A changed site is said plainly:** an answer that can't be read, or an empty one, fails with the reason, and the known list stays.
- [x] **Original titles from YouTube** (owner, 2026-12-29): YouTube gave most of the first channel's titles translated into English. Every YouTube channel and playlist now shows the titles as they were written, and lists the app already had are corrected at the next check (`DECISIONS.md` 110).

**Try it:** a channel with the rabbi's YouTube channel and his Kolel channel as its sources; an episode downloaded from each.

Tried in the test copy (2026-12-28): links by number, by name, and of a video, and ones that don't exist; the first channel from both places (31 of the 61 YouTube videos read are on Kolel too, each shown once); a channel of 3,137 videos loaded to its end, without the 72 that Kolel hides; an hour-long episode, a short MP3 file, and a video file downloaded. The changed site was tried in the unit tests only.

Original titles tried in the test copy (2026-12-29): the first channel new (61 of 61 titles in Hebrew), with 100 older episodes, and from a stored list with English titles, where a hidden episode stayed hidden; an English channel, which stayed in English; a playlist; Single link; YouTube's title address blocked, then let through. YouTube's feed of latest videos was out of order that day, so titles from it were tried in the unit tests only.

**State (2026-12-29):** tried and accepted by the owner.

## Later
Wished for by the owner (2026-12-28); not planned in steps yet, and nothing of them is built.
- **Single link only for the MP3 libraries.** Downloading any media or file from a link (step 20's direct links, video, other files) is out of place in this app: it moves to an app of its own, later in a repository of its own. That app needs an original and unique name, to be chosen with the owner.
- **Finding channels.** The user picks one of the sources the app supports and searches or browses its channels, to look at one, download from it, or add it.
- **Exporting and importing the channels of a library** (2026-12-29): a library's channels, with their settings, saved to a file and brought into another PodTrackPack. How it differs from Backup, which saves all channels without their libraries (`SPEC.md` 11), is to be settled with the owner before it is planned.

## Open points for the owner
- **The name of the downloader app** (Later, above): an original and unique one, before anything is moved out of this app.
- **Exporting a library's channels** (Later, above): what the file holds and who it is for, e.g. a relative who wants the same channels, or the same libraries on a second computer.
- **Publishing the registration with Google** (step 23): when to press **Publish app**; the home page and the privacy policy it asks for are in `website/`. It ends the sign-in every 7 days, and lets others use a Google Drive of their own. Shared with me works without it.
- **Links that were slow in the browser** (step 20): one or two of them, to measure whether fetching over several connections at once helps. Without them the step is built with one connection, and measured later.
- **The tag test on the real player** (step 3): the test files wait in `.dev-data/player-tag-test/`.
- **Parallel downloading** (step 12): measured for short and long files; it gains nothing at any size on this connection (`DECISIONS.md` 61), so the proposal is not to build it for podcasts and YouTube. Waits for the owner's word. For direct links it is measured on its own (step 20).
- **Changing tags on the player** (the owner's question, 2026-12-21): writing a file again on the computer and copying it back reads and writes the same amount as writing it again on the player, so it isn't faster; changing the tags in place is (step 13, approved 2026-12-22).
- **YouTube asks this computer to sign in** (2026-12-22, about 1:00 to sometime before the owner's next downloads): for every video, when looking a link up and when downloading. It lifted by itself. Since step 13 such downloads are held and tried again; the setting to use Firefox's sign-in is off. Whether the owner is signed in to YouTube in Firefox couldn't be checked by the agent, whose access to Firefox's sign-in files is blocked.