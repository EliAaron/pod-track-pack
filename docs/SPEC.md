# PodTrackPack - Specification

Parts marked *(step …)* are planned and not built yet: the number is the step of `PLAN.md` that builds them. The mark is removed once the step is done. Nothing is marked now.

## 1. Purpose
One place to gather new podcast episodes from YouTube, Podcast Addict, Apple Podcasts, and Kolel as tagged MP3 files for a simple MP3 player, replacing a mix of browser extensions and tagging by hand. One click on **What's new** shows what has come out on the user's channels; a second click downloads what was picked. For personal listening, on one Windows computer.

## 2. Channels and sources
- A **channel** is the user's own named group, e.g. "News" or "Health". It has:
  - a **name**
  - a **tag name**: the album its MP3 files are tagged with (the channel's name unless changed)
  - a **relevance**: how long an episode stays worth hearing, a number of days (e.g. 2 for news) or Always (e.g. health)
  - a **length** filter: at least and at most a number of minutes, for episodes from any of its sources. An episode whose source states no length is not held back by it: it shows, marked "length unknown"
  - one or more **sources**, in an order the user sets
  - **automatic download** (off unless switched on): its new episodes are downloaded without being asked, e.g. for news
  - the **MP3 libraries** its files go to, where there is more than one (8)
- A **source** is one place that episodes come from. It is added by pasting its link, and the app recognizes its kind:
  - a YouTube channel or playlist
  - a Podcast Addict show
  - an Apple Podcasts show
  - a Kolel channel (kolel.org, a site of Torah lessons on video)
  - a podcast feed address (RSS)
- The link of a single episode or video works too: it adds the show or channel it belongs to.
- Before a source is added, the app shows its name, picture, and latest episodes, so the user can see it is the right one. A new channel left without a name takes its first source's name.
- Each source has its own **filters**:
  - **Title**: contains any of the given words, and none of the words to leave out (to pick one show out of a source that carries several). Each of the two lists is looked for anywhere in the title or only at its start (e.g. "Ep." at the start takes a show's numbered episodes and leaves another show's "... Ep. 8" out). Upper and lower case don't matter; any language.
  - **Length** on this source: at least and at most a number of minutes, besides the channel's length filter (e.g. a show's full episodes among the short clips of the same YouTube channel).
  - YouTube only: Shorts (left out unless switched on) and finished live broadcasts (included unless switched off). A broadcast still running or only scheduled is listed once it has ended.
- While filters are being edited, the source's list shows at once which episodes pass and which don't.
- **An episode found on several sources of a channel shows once.** Two entries are the same episode when their titles are nearly the same, they came out within a few days of each other, and their lengths are close (where both are known). A YouTube video and its copy on Kolel are matched by the video's YouTube id, whatever their titles say. The episode's row names every source that has it, and it is downloaded from the first of them in the channel's order.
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
- The channel is edited here: name, tag name, relevance, length filter, automatic download, sources, their order, and their filters; with several MP3 libraries also which of them it goes to. A channel or a source can be removed; what was downloaded from it stays remembered.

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
- For downloading one item without adding a source: the user pastes the link of one YouTube or Kolel video, or of one episode on Apple Podcasts or Podcast Addict (either form of Podcast Addict's episode links: the one its site shows in the address bar, and the one copied from an episode's link).
- The app shows its title, length, and estimated size. The user saves it as **Audio** or, for a YouTube or Kolel video, as **Video**.
- Audio is saved in one of three ways:
  - **For MP3 library:** the user chooses the album it is tagged with: the show's name as found, one of the channels' tag names, or a name typed in. It is then downloaded, converted, tagged, and sent to the MP3 library as any other episode (6, 8), and remembered as downloaded. With several MP3 libraries, ticks choose which of them it goes to; they start as those of the channel whose album is chosen, otherwise with the first library alone. Ticks set by hand stay when another album is chosen.
  - **MP3 file:** an MP3 with the tags the user fills in: title (which also names the file), artist, album, date, and whether the item's picture is stored as its cover.
  - **Original audio:** the source's own sound as it comes, without converting or new tags. For YouTube the user picks one of the forms it offers (e.g. Opus or M4A, at their qualities), each with its estimated size; for a podcast it is the show's own file. Kolel has no sound apart from its videos, so there it isn't offered.
- **Video** is saved as an MP4 file in the quality chosen from the ones YouTube offers for it (e.g. 360p, 720p, 1080p), each with its estimated size. Kolel has each video in one quality, its original file.
- The MP3 file and the original audio are saved in an audio folder on the computer, and a video in a videos folder; both folders are chosen in Settings. These files are named by their titles, aren't sent to the MP3 library or remembered as downloaded, and never replace a file that is there already. The audio folder can't be inside the folder where files wait for the MP3 library.
- **Any other file:** the link of a file of any type, e.g. a ZIP or an installer, downloads the file as it is.
  - The app shows the file's name, type, and size, as its server states them, before it is downloaded. A name the server doesn't state is taken from the link.
  - It is saved in the folder for other files, chosen in Settings ("Downloads\PodTrackPack" unless changed). The rules are those of the MP3 file and the original audio above: it never replaces a file that is there already, isn't sent to the MP3 library or remembered as downloaded, and the folder can't be inside the one where files wait for the MP3 library.
  - It is a download as any other (6), with Pause, Continue, Cancel, and Retry, and carries on after the app was closed. Where the server can't send the rest of a file, the file starts again.
  - It is marked as coming from the internet, as browsers mark what they download, so Windows still warns before an unknown program is started.
  - A link that gives a web page or a podcast feed instead gets a plain message that says so.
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
- **Stop,** a button in the panel of a sending, ends it at once. What was copied of the file in the middle is removed, the files sent before it stay sent, and the rest stay in To send. The screen's top line says how many files weren't sent. Organize has no Stop.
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
  - The **Send automatically** setting has a switch on the page's top line, at the right, in sight also while no file waits. Switching it applies to the files in the list: on turns it on for them all, off for none; single files can be switched afterwards.
  - Files are sent by themselves only when they all fit in the MP3 library; otherwise nothing is sent and the screen says so.
  - After **Stop** (below) nothing is sent by itself to that MP3 library until a Send is pressed for it, or it is connected again, e.g. the player is plugged in again. The screen says so. The files keep their Send automatically.
- **A sending shows on the files' own rows:**
  - The file being copied fills with blue in To send, from left to right. At the same time it appears at its place in its album in the MP3 library, dimmed, and fills with green.
  - When it is copied, its To send row glows and fades away, and the rows below slide up; To send shrinks with them and closes after the last file. Its row in the MP3 library glows green, then keeps a soft green with a green left edge, and a "New" mark until the next sending starts or the app closes.
  - A collapsed album shows the fill on its heading, and afterwards how many of its files are new, e.g. "2 new".
  - A file that can't be copied has its fill taken back and stays in To send; its half-arrived row leaves the MP3 library's list, and the screen's top line says why the sending stopped.
  - A copying that is cut off, as the library is unplugged or the app closed in the middle of a file, leaves no broken file: what was copied of it is removed when the library is next connected.
  - Each list scrolls by itself to the file being copied. A list the user scrolls is left where it is: it follows again from the next file once it was left alone for 5 seconds.
- **Folders match albums:** sending puts each file in the folder named after its album.
- **Organize** on the MP3 library screen brings the files in line with its rules, set in Settings. Each file it would change is marked beforehand with what it would do:
  - a file whose folder and album differ (e.g. loose in the Podcasts folder) is moved into its album's folder, unless the rule says to tag it with its folder's name, or to leave it
  - a file without an album, in a folder, is tagged with the folder's name (a switch, on unless switched off); one directly in the MP3 library's folder stays where it is
  - a file whose title and name differ gets its name as title, unless the rule says to rename the file to its title, or to leave it
  - a file without a title gets its name as title (a switch, off unless switched on)
- Only MP3 files' tags are changed. The app's MP3 files have room in their tags, so a title or an album is changed in place, in a moment. A file without that room is written again, with room, which takes about as long as sending it. Organize and sending wait for each other.
- The app doesn't track what was heard on the player.

### Several MP3 libraries
- There can be any number of MP3 libraries, e.g. an MP3 player and a memory card. Each has a name, a place (e.g. its folder), and its own Send automatically. The first is called "MP3 library" until it is given another name, and the screens call each library by its name.
- **Libraries are added, set up, and removed on the MP3 library screen,** where their files are:
  - **`+`**, at the end of the libraries' tabs, adds a library (**Add library**); the new library's page shows at once. The tabs show with one library too.
  - **The top line of a library's page** says where it is (e.g. its folder, or `Not connected`), and has at its right its Send automatically switch and a **gear**.
  - **The gear opens the library's settings** in a dialog: its name, its place, its channels (with several libraries), sharing (a library in Google Drive), and **Remove library**. Each change applies at once.
- **Add library** offers these kinds of library:

  | Kind | What it is | What it needs |
  |---|---|---|
  | **Folder** | An MP3 player, a memory card, or a folder on the computer | Its folder |
  | **My Google Drive** | The user's own library in their Google Drive | Signing in to Google |
  | **Shared with me** | Someone else's library in Google Drive, to copy from only | The link they sent |

- **A channel says which libraries its files go to:** a **Send to** line in its editor has a tick for each library; at least one is ticked. A new channel starts with the first library ticked. When a library is added, the app asks once which channels go to it, in one list. In the library's settings its channels can be changed in such a list too; a channel that goes to no other library stays ticked there.
- **Each library has its own page** on the MP3 library screen, which works as described above: its room, its To send, what is in it, Send, and Organize. Tabs at the screen's top choose the library. A tab shows the library's name, a light that is lit while it is connected (a cloud for one in Google Drive), how many files wait for it, and a warning sign when they don't all fit.
- **An episode is downloaded once,** however many libraries it goes to. It shows in the To send of each of them until that library has it.
- **The computer's copy** is removed (where that setting is on) only once every library it goes to has it. So the files of a library that is seldom connected wait on the computer.
- **Libraries are independent:** each is sent to and organized on its own, also at the same time as another. A file deleted from one stays in the others.
- **Deleting a file from a library's To send** takes it off that list only, and the confirmation names the libraries that still get it. The file goes to the Recycle Bin once no library waits for it.
- **Changing a channel's libraries** applies to its new downloads and to its files that still wait. What was sent already is neither copied nor removed.
- **Removing a library** makes the app forget it; its files stay where they are. A channel that went to it alone goes to the first library from then on. The last library can't be removed.
- The strip along the window's bottom shows each library's light, name, and number of files waiting, and how far a sending to it is. Its button, **Send to all**, sends the waiting files to every connected library.
- Organize's rules and the removing of the computer's copies are set once for all libraries.
- The folders of two libraries can't be the same or inside each other.

### Sync
- With two or more libraries, a **Sync** tab stands beside theirs. It shows two libraries, each chosen from a list, with their files side by side by album (one above the other in a narrow window).
- **By hand:** ticked files are copied or moved to the other library with **Copy** and **Move**, in their list's heading. Move deletes the original only after its copy was checked. A file that the other library has already isn't copied again; one that it has in another size is replaced there.
- **Sync** brings the two libraries in line. It runs when the user presses it, never by itself. Three choices say what it does, and they are remembered:
  - **Direction:** whose changes count, a change being a new file or a deleted one. `→` carries the left library's changes to the right one, `←` the right one's to the left, and `⇄` (unless changed) carries both. E.g. with `→`, a file new on the left is copied to the right, one deleted on the left is deleted on the right (with Sync deletions on), and what changed on the right is left alone.
  - **Files:** **Channels in both** (unless changed), the files of the channels that go to both libraries; or **All files**.
  - **Sync deletions** (a switch, off unless switched on).
- What happens to a file that only one of the two libraries has, where the direction carries that change:

  | The other library | Sync deletions off | Sync deletions on |
  |---|---|---|
  | never had it | It is copied there | It is copied there |
  | had it, and it was deleted there | It stays | It is deleted here too |
  | had it, and it was moved here with Move | It stays | It stays |
  | was to get it, and it was deleted from its To send | It stays | It stays |

  So a deleted or moved file never comes back by itself. It can be copied back by hand.
- **How the app knows what was deleted:** for each library it keeps a list of the files it has seen there. A file on the list that is gone was deleted, in the app or elsewhere, e.g. on the player itself. A file the app has no record of counts as new, so in doubt it is copied, never deleted.
  - Two files are the same when their album and name are, whatever their sizes. A file that gets another name or album, by Organize or outside the app, counts as one deleted and one new.
  - A library that gets another folder starts with an empty list.
- A file that waits in a library's To send isn't copied there by Sync: sending brings it.
- **Shown beforehand:** each file that Sync would copy or delete is marked with that, and a line says how many of each. The marks follow the choices at once. When the files to copy don't all fit, the line says in which library and by how much, and Sync asks before it copies the ones that do.
- Before it deletes anything, Sync asks, saying how many files it deletes from which library. It deletes first, which makes room, and then copies. From a folder files are deleted for good, as with Delete; from Google Drive they go to its trash.
- Both libraries have to be connected. When a part of one can't be read, Sync says so and doesn't run, since files that only can't be seen would look deleted. A file whose place in the other library is taken by one of another album isn't copied, and the page says so.
- How far a Sync, a Copy, or a Move is shows as a sending does, with a bar at the top and on the files' rows, and the computer is kept awake meanwhile (6). One that stops leaves what it has done. It waits for a sending or an organizing of the same libraries, and they for it.
- **Stop,** in that panel, ends a Sync, a Copy, or a Move at once, as it ends a sending: no part of the file in the middle is left, nothing more is copied or deleted, and both libraries' pages say how many files weren't copied. A file that was being moved stays where it was.

### My Google Drive
- An MP3 library can be in the user's **Google Drive** instead of a folder. The app connects to Google Drive itself; Google's own program for Windows (Drive for desktop) isn't needed.
- **Signing in:** once, on Google's page in the user's browser. The app never sees the password. It keeps the permission Google gives it on this computer, encrypted; **Disconnect** in Settings gives the permission back. The app works with one Google account at a time.
- **The app reaches only the files it put there itself,** not the rest of the user's Drive. Each library has a folder of its own there, with a folder for each album. The folder has its own name, **Folder in Google Drive** in Add library, as a library in a folder has a name and a folder: it is the library's name unless another is typed, and it stays when the library is renamed. A folder the app made before, e.g. on another computer, is taken again by its name; a name that another library's folder has is refused. The library's page says which account and folder it is in, e.g. `Google Drive · name@gmail.com · Podcasts`. Files added to it by hand, e.g. in the browser, don't show in the app.
- **There can be several,** with one sign-in, each with its own channels (Send to), e.g. one for the user and one to share with someone.
- It counts as connected while the app is signed in and Google Drive can be reached. When Google asks for a new sign-in, the library's page says so, with a button for it. When the library's folder isn't there any more, as it was deleted in Google Drive or the app is signed in to another account, the page says that, with a button that makes a new one.
- **Sent means uploaded:** a file counts as sent once it is in Google Drive and was checked there. After a break in the connection of up to about a minute the sending goes on from where it was, in the middle of a file as between two files. After a longer one it stops: no broken file is left, and what wasn't sent stays in To send.
- Its room is the Google account's, which Gmail and Google Photos use too.
- Files deleted from it go to Google Drive's trash, where they take up the account's room until Google Drive empties it, or the user does.
- It has no Organize: the app itself names and tags what it puts there.
- **Sharing:** **Share** in the library's settings, after a confirmation, turns on a link to the library's folder and copies it, to be sent to someone. Whoever has the link can see and download the library's files, also those that come later, without signing in to Google. They can't change anything, and see nothing else of the user's Google Drive; they do see the name and e-mail address of the Google account, which the confirmation says. From then on the settings say that the library is shared, with **Copy link** and **Stop sharing**, and the page's top line says **Shared by link**. Either way Google takes some seconds. Shared again, the library has the same link. A library that is removed from the app stays as it is in Google Drive, shared as before.
- **Other people can use it too:** each signs in with their own Google account, and has their files in their own Google Drive. They need no registration: the app is registered with Google once, by its owner, and the registration is part of the installer. An app built without it doesn't offer Google Drive.

### Shared with me
- A library that someone else shares from their Google Drive (Share, above). E.g. one person fetches a channel's episodes into their Google Drive, and a relative, whose network blocks that channel, copies them from there to an MP3 player.
- **Adding it:** the user pastes the link they were sent, once. Nobody signs in to Google for it. The library gets the folder's name, which can be changed. Any Google Drive folder shared by a link will do, also one that this app didn't make: its MP3 files show under their folders' names.
- **It is read-only.** Its tab has an icon of its own, and its page says **Read-only** and who shares it. The page shows its files by album; ticked files are copied to another library with **Copy to**. It has no To send, Send, Delete, Organize, or room, and it isn't among a channel's Send to ticks.
- **Sync** goes only from it to the other library, so its direction can't be changed, and takes all its files, as it has no channels here. The rest is as with any library: a file deleted from the MP3 player doesn't come back, and one that the other person deletes from their library is deleted from the player only with Sync deletions on.
- **Copy automatically** (a switch on the page's top line, off unless switched on, with the library to copy to): new files are copied by themselves whenever both libraries are connected, e.g. when the MP3 player is plugged in. It does what a Sync without deletions does, so it deletes nothing, and brings back no file that was deleted from the player. As with Send automatically, files are copied by themselves only when they all fit; otherwise the page says so. After **Stop** on a copying that began by itself, nothing is copied by itself between the two libraries until files are copied between them by hand, or one of them is connected again; then the rest follows.
- **When it can't be read,** as the link was turned off, the folder deleted, or there is no network, the page says so. It then counts as not connected, and nothing is copied.
- **A file that is missing from it counts as deleted only when Google says so of that file,** as a library whose link was turned off, or turned on a moment ago, looks empty.
- Google may stop giving files for a while after many of them. The page then says so, and the rest is copied later: by itself with Copy automatically, otherwise at the next Sync.

## 9. Saved files
- The **Saved files** screen lists what the app downloaded outside the MP3 library (Single link's MP3 files, original audio, and videos), newest first, for as long as each file is where it was saved. The files of other links (7) are listed too. Each shows its title, form and quality, size, and the day it was saved; the list can be narrowed to audio, video, or other files.
- Only the app's own downloads are listed, not other files in the same folders. Files in a folder chosen before stay listed after another one is chosen in Settings. A file that was deleted, moved, or renamed in Windows leaves the list. One whose drive isn't connected is left out until it is.
- Each file can be played or opened (in the computer's usual program for it), shown in its folder, removed from the list (the file stays; Undo is offered for a few seconds), or deleted (to the Recycle Bin). Ticked files can be removed from the list or deleted together.

## 10. Limits
- Only what is public is fetched. The app signs in nowhere, except to YouTube with Firefox's sign-in, when that setting is on and YouTube asks for one, and to the user's own Google Drive, when they make it an MP3 library. A library shared by a link is read without signing in. Videos that need an account (members only, age-restricted) and shows that exist only inside Apple's app can't be downloaded.
- A file that its site gives only to signed-in users can't be downloaded by its link: the app doesn't have the browser's sign-ins.
- YouTube may restrict an account that programs like the app's helper use, so the YouTube sign-in setting is off unless switched on, and a spare account is safer for it. Firefox may have to be closed for its sign-in to be read.
- Everything is fetched through this computer's network filter, as a browser does. What the filter blocks fails with a plain message.
- YouTube videos are fetched as a browser opens them: the app reads the video's plain page first, so the filter sees the same requests as a browser's. A video the filter blocks fails with a plain message.
- YouTube's lists give an older video's date only roughly ("3 weeks ago"); the exact date is known for a channel's latest videos and for anything downloaded.
- YouTube translates the titles of some channels. The app shows every episode's original title, as the channel wrote it, whatever its language. Where the original can't be had at the moment, YouTube's title shows until a later check gets it. A channel's own name is the one YouTube gives.
- Kolel gives only whole videos, so an episode's download there is about 3 to 4 times as large as YouTube's sound of it, and a file that few have fetched comes slowly (about 1 MB a second). It lacks some of the videos of the YouTube channels it copies, doesn't tell Shorts from other videos (the length filter leaves them out), and gives a copied video's day without the hour. Videos that Kolel shows only to signed-in users aren't listed.
- When Kolel's site changes so that the app can't read it, the source says so and its last list stays.
- YouTube changes its site often. The app keeps the helper program it downloads with up to date by itself, and says so plainly when YouTube downloads are broken until the next update.
- An MP3 player used as the MP3 library must show in Windows as a drive with a letter (the owner's does).
- Whether Hebrew shows correctly on the player's own screen depends on the player, not on the app.

## 11. Platform and look
- A Windows desktop app on the same platform as Breather (Electron, React, TypeScript), with Breather's look: dark, simple, the same tables, lists, and settings pages.
- The text on the screens is compact and professional: short labels and the usual terms.
- Sizes are written as Windows writes them, so the two can be compared: three digits, cut off rather than rounded, e.g. `72.4 MB`, `131 MB`, `3.28 GB`.
- Screens, as tabs in one window: What's new, Channels, Single link, Downloads, MP3 library, Saved files, Settings.
- Settings, in categories down the screen's left side as in Breather (Downloads, MP3 library, Checking, Helper programs, Backup, About): the folder downloads wait in, the folders for audio, videos, and other files, the MP3 library's folder, the max bitrate, the bitrate of converted sound, loudness, the date's form in names, how many downloads run at a time, keeping the computer awake, the YouTube sign-in through Firefox, checking at start, the two sending choices, Organize's rules (8), and installing updates automatically. The MP3 library category holds what all libraries share: removing the computer's copies, Organize's rules, and the Google account, with signing in and Disconnect. The libraries themselves are set up on the MP3 library screen (8), which a button there opens.
- **Backup** (in Settings): the channels and the list of what was downloaded or hidden can be saved to a file and brought back. Bringing it back replaces the channels and adds to what is remembered. The settings are not part of it, and neither are the MP3 libraries: a channel brought back whose libraries aren't there goes to the first one.
- Nothing else has to be installed: the app fetches the two helper programs it works with (yt-dlp and ffmpeg) by itself the first time they are needed, and keeps yt-dlp up to date.
- **The installed app updates itself,** as Breather does: it looks for a newer version 10 seconds after it starts and every 4 hours, downloads it in the background, and installs it when the app is closed, or at once on "Restart now" (the app then starts again).
  - Settings, About shows the version in use and where the updates are at (e.g. "Up to date. Checked at 14:05.", "Version 0.1.1 ready. Installs on quit."), with the button that fits: **Check for updates**, **Download and install**, or **Restart now**, and **What's new** for a newer version (its release's notes).
  - **Install updates automatically** (a setting, on unless switched off). Off: the app looks only on Check for updates, and downloads only on Download and install.
  - The versions are the releases of the app's GitHub repository. `npm run release` publishes one: the installer and the files the installed app reads.
  - Only the installed app updates: not the development app or the portable exe.
  - The installed app keeps its data in the Windows user's app data folder, apart from development's.
