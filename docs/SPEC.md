# PodTrackPack - Specification

## 1. Purpose
One place to gather new podcast episodes from YouTube, Podcast Addict, and Apple Podcasts as tagged MP3 files for a simple MP3 player, replacing a mix of browser extensions and tagging by hand. One click on **What's new** shows what has come out on the user's channels; a second click downloads what was picked. For personal listening, on one Windows computer.

## 2. Channels and sources
- A **channel** is the user's own named group, e.g. "News" or "Health". It has:
  - a **name**
  - a **tag name**: the album its MP3 files are tagged with (the channel's name unless changed)
  - a **relevance**: how long an episode stays worth hearing, a number of days (e.g. 2 for news) or Always (e.g. health)
  - a **length** filter: at least and at most a number of minutes, for episodes from any of its sources. An episode whose source states no length is not held back by it: it shows, marked "length unknown"
  - one or more **sources**, in an order the user sets
  - **automatic download** (off unless switched on): its new episodes are downloaded without being asked, e.g. for news
- A **source** is one place that episodes come from. It is added by pasting its link, and the app recognizes its kind:
  - a YouTube channel or playlist
  - a Podcast Addict show
  - an Apple Podcasts show
  - a podcast feed address (RSS)
- The link of a single episode or video works too: it adds the show or YouTube channel it belongs to.
- Before a source is added, the app shows its name, picture, and latest episodes, so the user can see it is the right one. A new channel left without a name takes its first source's name.
- Each source has its own **filters**:
  - **Title**: contains any of the given words, and none of the words to leave out (to pick one show out of a source that carries several). Each of the two lists is looked for anywhere in the title or only at its start (e.g. "Ep." at the start takes a show's numbered episodes and leaves another show's "... Ep. 8" out). Upper and lower case don't matter; any language.
  - **Length** on this source: at least and at most a number of minutes, besides the channel's length filter (e.g. a show's full episodes among the short clips of the same YouTube channel).
  - YouTube only: Shorts (left out unless switched on) and finished live broadcasts (included unless switched off). A broadcast still running or only scheduled is listed once it has ended.
- While filters are being edited, the source's list shows at once which episodes pass and which don't.
- **An episode found on several sources of a channel shows once.** Two entries are the same episode when their titles are nearly the same, they came out within a few days of each other, and their lengths are close (where both are known). The episode's row names every source that has it, and it is downloaded from the first of them in the channel's order.
- **Hebrew** is fully supported, as is any other language: Hebrew names and titles show right to left in the app, the title filters take Hebrew words, and tags and file names keep the Hebrew as it is.
- A channel may also group different shows under one album (e.g. three health shows in "Health"); their episodes don't match each other, so all of them show.

## 3. What counts as new
- An episode is **new** while all of these hold: it passes its source's filters and the channel's length filter; it came out within the channel's relevance days; it has not been downloaded; the user has not hidden it.
- For a channel set to Always, only episodes that came out after the channel was added are new. Its earlier episodes are on the channel's page (5), where any of them can be downloaded.
- **Downloaded** and **hidden** are remembered for good, also after the MP3 file is deleted, and whichever source the episode later shows up on. Such an episode never comes back as new. It can still be downloaded again, or un-hidden, from the channel's page.

## 4. What's new
- The first screen: every new episode, grouped by channel, with its title, date, length, estimated size, and source.
- **Check now** asks all sources again; the app also checks when it starts. Until the answers arrive, the last check's list shows, with its time. A source that can't be reached is named with the reason; the others still show.
- Episodes are ticked one by one, by channel, or all at once, then **Download** or **Hide**. The total size of what is ticked shows beside the buttons.

## 5. A channel's page
- The Channels screen lists the channels, each with its picture and its number of new episodes. Choosing one shows its page, with the channels down its left side (their pictures, names, and numbers of new episodes) to go from one to another. The page shows everything on the channel that passes the filters, newest first, each marked new, downloaded, hidden, or older; earlier episodes load as the list is scrolled.
- Any episode can be downloaded from here, whatever its mark.
- The list can be narrowed to one mark, e.g. only what was downloaded.
- The channel is edited here: name, tag name, relevance, length filter, automatic download, sources, their order, and their filters. A channel or a source can be removed; what was downloaded from it stays remembered.

## 6. Downloading
- Downloads run in the background, a few at a time, while the app stays usable. Each shows its progress as one bar that only grows, through fetching and converting alike (what has arrived of the sound shows lighter behind it), with its time so far and its estimated total, e.g. "Time: 0:12 / 0:20" ("…" while there is no estimate; the time left shows when the mouse is over it). Until its file begins to arrive it says "Starting" (YouTube takes several seconds to look a video up). A finished one shows how long it took ("Completed in 0:26"). The strip along the bottom shows the downloads asked for together the same way. A slow download goes on as long as its file keeps arriving. A failed one (e.g. its connection was cut off, or nothing arrived for a minute) shows a plain reason and a Retry button, and the others go on.
- **Pause, Continue, and Cancel** are beside a download's progress wherever it shows (Downloads, What's new, a channel's page, Single link). Pause all and Continue all are on the Downloads screen and in the strip. A paused download keeps what has arrived of it and goes on from there; the time it was paused isn't counted.
- **Closing the app** in the middle of downloads loses nothing: at the next start they continue by themselves from what had arrived, and the ones the user paused stay paused. Only a podcast whose server can't send the rest of a file starts that file again.
- **Page link:** wherever an episode, a download, or a file shows and its page is known, two small buttons: Open in browser, and Copy link (it says "Copied" for a moment). They are on the What's new and channel lists (before the title), the previews of a found source and of a filter, the Downloads and Saved files rows, the Single link card, and the To send and In MP3 library rows (before the name). Without a known page there are no buttons.
  - An MP3 file carries the link in its tags (6), so its rows have it also after a restart and in the MP3 library. Files downloaded or saved before this was added don't know their page.
  - An episode whose podcast feed names no page gets the page the show's place has of it: on Podcast Addict, the episode's page there (made of the episode's sound file and the show's number); on Apple Podcasts, the episode's page as Apple's lookup gives it (a show's latest 200 episodes, and not for every show).
  - A link opens in the user's browser only when it is a web link (http or https).
- **Traffic graph:** the Downloads screen shows how fast the downloads fetch together and how much the whole computer receives, both as numbers and on one graph of the last 2 minutes that moves smoothly; pointing at it shows both at that moment. Each running download shows its own speed.
- **Keep computer awake while working** (a setting, on unless switched off): Windows doesn't put the computer to sleep while files are downloaded, sent, or organized. The screen may still turn off, and closing the lid or pressing Sleep works as always. Paused downloads, and those on hold until YouTube lets them through, don't keep it awake.
- A YouTube video's picture and sound arrive apart and are then joined: that step shows as "Merging video and audio", with its own bar.
- **When YouTube asks to sign in** (at times it does, before every video, for some hours), its downloads are put on hold, not failed. A notice on What's new and Downloads says so. They are tried again by themselves every 30 minutes for a day, or at once on Retry now. A setting, off unless switched on, lets the app use Firefox's sign-in to YouTube when YouTube asks for one (10).
- Every file ends up an MP3. A podcast's own MP3 is kept as it is (no loss of quality) unless it is above the **max bitrate** (a setting, 128 kbps unless changed, or no limit): then it is made smaller to that bitrate. YouTube sound and other formats are converted, at a bitrate chosen in Settings (128 kbps stereo unless changed), never above the max bitrate.
- **Converted as it arrives:** a file is converted and tagged while it is still arriving, so it is done soon after the last of it arrives. A file that can't be read before it is complete (e.g. an M4A file whose index comes at its end) is converted once it is complete.
- The tags are written fresh, the same way whatever the source, replacing any the file came with:
  - Album and Artist: the channel's tag name
  - Title: the episode's name, the same as its file's (below), so the player shows what the file is called
  - Date: when it came out
  - Genre: Podcast
  - Page: the link of the episode's page, where it is known, in a tag that players pass over (`purl`); the app reads it back for the file's link buttons
  - Picture: a small copy of the channel's picture
- **Normalize loudness** (a setting, off unless switched on): episodes are brought to the same loudness, so the volume needs no changing between shows. Each file is measured first, while it arrives where it can be (about half a minute for an hour of sound), and converted once it is complete. A file that is converted anyway gets the change as it is converted; a podcast's MP3 that is kept has its volume changed in steps of 1.5 dB without converting it, so it loses no quality. A file is never made so loud that its peaks are cut off.
- **Names:** an episode is named by the day it came out and its title, e.g. "07.12 Morning briefing", and its file is that name (".mp3" added) in a folder named after the tag name. The date's form is a setting: day and month (unless changed), the full date ("2026-12-07"), which keeps names in date order across months, or no date. Characters Windows doesn't allow in file names are left out of both.
- On the player, an album's episodes should be in the order they came out. Open: the files carry no track number, and names that start with the day and month are in date order only within a month. The tag test on the real player (plan, step 3) settles how the order is written.

## 7. Single link
- For downloading one item without adding a source: the user pastes the link of one YouTube video, or of one episode on Apple Podcasts or Podcast Addict (either form of Podcast Addict's episode links: the one its site shows in the address bar, and the one copied from an episode's link).
- The app shows its title, length, and estimated size. The user saves it as **Audio** or, for a YouTube video, as **Video**.
- Audio is saved in one of three ways:
  - **For MP3 library:** the user chooses the album it is tagged with: the show's name as found, one of the channels' tag names, or a name typed in. It is then downloaded, converted, tagged, and sent to the MP3 library as any other episode (6, 8), and remembered as downloaded.
  - **MP3 file:** an MP3 with the tags the user fills in: title (which also names the file), artist, album, date, and whether the item's picture is stored as its cover.
  - **Original audio:** the source's own sound as it comes, without converting or new tags. For YouTube the user picks one of the forms it offers (e.g. Opus or M4A, at their qualities), each with its estimated size; for a podcast it is the show's own file.
- **Video** is saved as an MP4 file in the quality chosen from the ones YouTube offers for it (e.g. 360p, 720p, 1080p), each with its estimated size.
- The MP3 file and the original audio are saved in an audio folder on the computer, and a video in a videos folder; both folders are chosen in Settings. These files are named by their titles, aren't sent to the MP3 library or remembered as downloaded, and never replace a file that is there already. The audio folder can't be inside the folder where files wait for the MP3 library.
- How the download goes shows under its button, as on the Downloads screen.

## 8. The MP3 library
- The **MP3 library** is the folder the MP3 files are sent to, which the app keeps in step with itself: e.g. an MP3 player's Podcasts folder, a memory card, or a folder on the computer. The user picks its folder once. From then on the app knows it when it is plugged in, whatever drive letter Windows gives it.
- Finished downloads wait in a folder on the computer. **Send to MP3 library** copies what is waiting (all of it, or only the files ticked) into the MP3 library's folder, then removes the computer's copies (a setting). A copy is removed from the computer only after its copy in the MP3 library was checked. Sending is the user's choice: **Send** sends files now, while the MP3 library is connected; a file with **Send automatically** switched on is sent by itself once it is downloaded and the MP3 library is connected. A setting of the same name (off by default) switches it on for every file.
- A strip along the bottom of the window shows the downloads in progress and the MP3 library: connected or not, its free space, how many files wait, and how far a sending or an organizing is. The app warns before sending more than fits, and a warning sign on the strip says when the files to send don't all fit.
- **Room:** a bar at the top of the MP3 library screen shows what is used of the MP3 library's drive and, in blue, what the files to send would add. A line under it says the same in numbers: at the left `Used 4.50 / 7.79 GB · 3.28 GB free`, at the right `After sending all: 3.15 GB free`.
  - While no file is ticked, "After sending" counts all files to send. While files are ticked, it counts them and the ones with Send automatically on, which go by themselves in any case, and says `After sending selected + automatic` (`After sending selected` when no other file is sent automatically).
  - On the bar, strong blue is what goes next (the ticked and the automatically sent files), and light blue the other files to send.
  - Pointing at the bar shows the free space after sending all, the selected, and the automatically sent files.
  - During a sending, `After sending` is about the files being sent and stays the same from start to end, while the gray part grows with the copying until it reaches it.
  - Downloads still coming count by their estimated size, marked `~`; failed ones don't count.
  - What doesn't fit is red, with how much is missing, e.g. `After sending all: 300 MB over`.
  - While the MP3 library isn't connected, its last known room shows dimmed, with when it was read, e.g. `As of 24.12, 14:05`. It is kept when the app closes.
  - For a folder on the computer, the room is its drive's.
- While files are sent to the MP3 library or organized in it, a panel at the top of the MP3 library screen shows how far that is: a wide bar that fills as the files are copied (or rewritten for their tags), its time so far and estimated total, which file of how many, and for a sending how much of how much.
- The **MP3 library screen** lists files by album, with sizes, in two lists, each with its own heading and its own scrolling. Two buttons at the screen's top choose whether the lists are **stacked** (as described here) or **side by side**; the choice is remembered:
  - **To send** (on top, while files wait or are being downloaded for the MP3 library, whether it is connected or not): the files that will be sent. Files can be deleted from the computer without sending; deleted ones go to the Recycle Bin, after a confirmation. The list is as tall as its files need, at most 40% of the height while the MP3 library's list shows below it.
  - **In MP3 library** (the rest of the height): the sound files in its folder (not hidden or system files). An album that will receive files says how many, e.g. "+2". Files are deleted from the MP3 library after a confirmation. While it isn't connected, a line in its place says so.
  - **Side by side:** To send at the left and In MP3 library at the right, half the width each; a list without files leaves its width to the other. A row's buttons show only while the mouse is on it (or the keyboard focus in it), and a file sent automatically keeps the blue icon. In a window with less than about 950 pixels of width the lists are stacked, and stand side by side again once there is room.

  The album is the one in a file's tags, as a player itself groups them; a file without one shows under its folder's name. Each album can be collapsed, and an album that is a channel's tag name shows the channel's picture.
- **Downloads still coming show in To send:**
  - A download for the MP3 library has a row under its album from the moment it is asked for: dimmed, named by its title, with a download icon in place of its Send button. The row fills with grey as far as the download is, and says `Starting`, `42%`, `Queued`, `Converting`, `Paused`, `On hold`, or `Failed` where a file has its size (why it failed or is on hold shows on hover).
  - Pause and Continue are on the row beside where it stands, Retry on a failed one, and Cancel where a file has Delete.
  - When the download finishes, the fill glows and the row becomes the file's own: it takes the file's name and size, keeps its tick and its Send automatically switch, and glides to its place by name in its album.
  - The headings count them, e.g. `3 files · 149 MB · 2 downloading · 1 failed`.
- **A file's buttons, and the ticked files':**
  - Every row of To send has three buttons after its tick box: **Send** (now), the **Send automatically** switch (lit while on), and **Delete**. A row in the MP3 library has Delete.
  - While rows are ticked, the list's heading turns, in its place, into what can be done with them: how many they are, the same buttons for all of them, and one that unticks them. Nothing else moves. Side by side in a narrow window, these buttons are icons. Send automatically switches it on for all the ticked files, or off when it is on for all of them. Send and Delete act on the ticked files that are downloaded.
  - **Send all**, in To send's heading while nothing is ticked, sends every waiting file now. No Send changes a file's Send automatically. Send is off while the MP3 library isn't connected, and while a sending or an organizing runs.
- **Send automatically:**
  - A file with it on is sent by itself once it is downloaded and the MP3 library is connected: at once when both already are. During such a sending, a file whose switch is turned off before its turn is left out.
  - It is kept per file when the app closes.
  - The **Send automatically** setting has a switch in To send's heading too, while nothing is ticked. Switching it applies to the files in the list: on turns it on for them all, off for none; single files can be switched afterwards.
  - Files are sent by themselves only when they all fit in the MP3 library; otherwise nothing is sent and the screen says so.
- **A sending shows on the files' own rows:**
  - The file being copied fills with blue in To send, from left to right. At the same time it appears at its place in its album in the MP3 library, dimmed, and fills with green.
  - When it is copied, its To send row glows and fades away, and the rows below slide up; To send shrinks with them and closes after the last file. Its row in the MP3 library glows green, then keeps a soft green with a green left edge, and a "New" mark until the next sending starts or the app closes.
  - A collapsed album shows the fill on its heading, and afterwards how many of its files are new, e.g. "2 new".
  - A file that can't be copied has its fill taken back and stays in To send; its half-arrived row leaves the MP3 library's list, and the screen's top line says why the sending stopped.
  - Each list scrolls by itself to the file being copied. A list the user scrolls is left where it is: it follows again from the next file once it was left alone for 5 seconds.
- **Folders match albums:** sending puts each file in the folder named after its album.
- **Organize** on the MP3 library screen brings the files in line with its rules, set in Settings. Each file it would change is marked beforehand with what it would do:
  - a file whose folder and album differ (e.g. loose in the Podcasts folder) is moved into its album's folder, unless the rule says to tag it with its folder's name, or to leave it
  - a file without an album, in a folder, is tagged with the folder's name (a switch, on unless switched off); one directly in the MP3 library's folder stays where it is
  - a file whose title and name differ gets its name as title, unless the rule says to rename the file to its title, or to leave it
  - a file without a title gets its name as title (a switch, off unless switched on)
- Only MP3 files' tags are changed. The app's MP3 files have room in their tags, so a title or an album is changed in place, in a moment. A file without that room is written again, with room, which takes about as long as sending it. Organize and sending wait for each other.
- The app doesn't track what was heard on the player.

## 9. Saved files
- The **Saved files** screen lists what the app downloaded outside the MP3 library (Single link's MP3 files, original audio, and videos), newest first, for as long as each file is where it was saved. Each shows its title, form and quality, size, and the day it was saved; the list can be narrowed to audio or video.
- Only the app's own downloads are listed, not other files in the same folders. Files in a folder chosen before stay listed after another one is chosen in Settings. A file that was deleted, moved, or renamed in Windows leaves the list. One whose drive isn't connected is left out until it is.
- Each file can be played (in the computer's usual program for it), shown in its folder, removed from the list (the file stays; Undo is offered for a few seconds), or deleted (to the Recycle Bin). Ticked files can be removed from the list or deleted together.

## 10. Limits
- Only what is public is fetched. The app signs in nowhere, except to YouTube with Firefox's sign-in, when that setting is on and YouTube asks for one. Videos that need an account (members only, age-restricted) and shows that exist only inside Apple's app can't be downloaded.
- YouTube may restrict an account that programs like the app's helper use, so the YouTube sign-in setting is off unless switched on, and a spare account is safer for it. Firefox may have to be closed for its sign-in to be read.
- Everything is fetched through this computer's network filter, as a browser does. What the filter blocks fails with a plain message.
- YouTube videos are fetched as a browser opens them: the app reads the video's plain page first, so the filter sees the same requests as a browser's. A video the filter blocks fails with a plain message.
- YouTube's lists give an older video's date only roughly ("3 weeks ago"); the exact date is known for a channel's latest videos and for anything downloaded.
- YouTube changes its site often. The app keeps the helper program it downloads with up to date by itself, and says so plainly when YouTube downloads are broken until the next update.
- An MP3 player used as the MP3 library must show in Windows as a drive with a letter (the owner's does).
- Whether Hebrew shows correctly on the player's own screen depends on the player, not on the app.

## 11. Platform and look
- A Windows desktop app on the same platform as Breather (Electron, React, TypeScript), with Breather's look: dark, simple, the same tables, lists, and settings pages.
- The text on the screens is compact and professional: short labels and the usual terms.
- Sizes are written as Windows writes them, so the two can be compared: three digits, cut off rather than rounded, e.g. `72.4 MB`, `131 MB`, `3.28 GB`.
- Screens, as tabs in one window: What's new, Channels, Single link, Downloads, MP3 library, Saved files, Settings.
- Settings, in categories down the screen's left side as in Breather (Downloads, MP3 library, Checking, Helper programs, Backup, About): the folder downloads wait in, the audio folder, the videos folder, the MP3 library's folder, the max bitrate, the bitrate of converted sound, loudness, the date's form in names, how many downloads run at a time, keeping the computer awake, the YouTube sign-in through Firefox, checking at start, the two sending choices, Organize's rules (8), and installing updates automatically.
- **Backup** (in Settings): the channels and the list of what was downloaded or hidden can be saved to a file and brought back. Bringing it back replaces the channels and adds to what is remembered. The settings are not part of it.
- Nothing else has to be installed: the app fetches the two helper programs it works with (yt-dlp and ffmpeg) by itself the first time they are needed, and keeps yt-dlp up to date.
- **The installed app updates itself,** as Breather does: it looks for a newer version a minute after it starts and every 4 hours, downloads it in the background, and installs it when the app is closed, or at once on "Restart now" (the app then starts again).
  - Settings, About shows the version in use and where the updates are at (e.g. "Up to date. Checked at 14:05.", "Version 0.1.1 ready. Installs on quit."), with the button that fits: **Check for updates**, **Download and install**, or **Restart now**, and **What's new** for a newer version (its release's notes).
  - **Install updates automatically** (a setting, on unless switched off). Off: the app looks only on Check for updates, and downloads only on Download and install.
  - The versions are the releases of the app's GitHub repository. `npm run release` publishes one: the installer and the files the installed app reads.
  - Only the installed app updates: not the development app or the portable exe.
  - The installed app keeps its data in the Windows user's app data folder, apart from development's.
