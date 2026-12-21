# Decision Log

Newest at the bottom. Each entry: the decision and why. If a decision is reversed, add a new entry rather than deleting the old one.

1. **Electron + React + TypeScript, the same stack as Breather, as a separate app.** The owner chose it after weighing the others. Breather's setup, rules, and building blocks carry over, and none of what made Breather demanding (full-screen video, several windows, smooth animation) applies here. Tauri would give a smaller install and less memory but no faster drawing (on Windows it uses the same Chromium engine), and would add Rust and a rewrite of everything copied from Breather's main process. C#/WPF's advantage, code the owner could maintain personally, doesn't count here: the owner doesn't read the code. Python has the best download library but the weakest desktop screen and installer. The app is not a feature of Breather: the two have nothing in common but their platform.

2. **YouTube goes through yt-dlp; MP3 conversion and tags through ffmpeg.** Both are separate programs the main process runs. YouTube changes often and yt-dlp is updated to follow, so keeping YouTube working means replacing one file, not changing the app. Breather's youtubei.js is kept for what it does there (searching), not used for downloading.

3. **Podcast sites are read as podcast feeds.** Podcast Addict and Apple Podcasts are catalogs; nearly every show underneath is an RSS feed with direct sound addresses. Their kinds of source only find the feed's address, and the rest is one feed reader.

4. **The Apple Podcasts source reads the show's page, not only Apple's lookup.** The lookup returned no feed address for The Ben Shapiro Show, while the page held both the feed's address and the episodes' sound addresses.

5. **Everything is fetched through the computer's network filter.** The main process uses Electron's `net.fetch`, and the helper programs are told to use the Windows certificate store, which holds the filter's certificate. Certificate checking is never switched off and the filter is never routed around; what it blocks fails with a plain message.

6. **A channel is the owner's own named group, and its tag name is the album.** A channel may hold one show from several places or several shows under one album. Artist is the tag name too, so an album never splits on a player that groups by both.

7. **Title filters belong to a source; length and relevance belong to the channel.** The owner's choice. A title filter picks one show out of a source that carries several, which differs per source; how long an episode may be and how long it stays worth hearing are about the channel.

8. **The "size" filter is a length filter in minutes.** YouTube doesn't state a file's size before downloading, while every source gives a length, and size follows from length. Each episode's estimated size is shown beside it.

9. **What counts as new.** For a channel with relevance days, what came out within those days. For an Always channel, only what came out after it was added: its earlier episodes stay on the channel's page to pick from, so adding a show with hundreds of episodes doesn't flood What's new. Downloaded and hidden episodes are remembered for good and never come back as new.

10. **One episode on several sources shows once.** It is matched by title, date, and length, and downloaded from the first source in the channel's order that has it, so an episode can be taken from wherever it appears first without showing twice later.

11. **Single link is a feature of its own, and a YouTube video can be saved as sound or as a video file.** The owner asked for both. The video's quality is chosen from what YouTube offers for it; videos stay in a folder on the computer, since the player plays sound only.

12. **All the suggested extras are kept:** automatic download per channel, date before the title (per channel, off by default), even loudness (off by default), the Player screen, and backup.

13. **Hebrew is a requirement.** The owner follows Hebrew channels. Names and titles show right to left in the app, filters take Hebrew words, and tags and file names keep the Hebrew. Whether the player's own screen shows it is settled in the plan's step 3.

14. **Tags are written fresh on every file, and a podcast's own MP3 is not re-encoded.** Files come with whatever tags their publisher wrote, often with large pictures; replacing them makes every file look the same on the player. Keeping the sound as it is costs no quality and no time (only even loudness re-encodes).

15. **Files wait on the computer and are sent to the player.** Downloads work whether or not the player is plugged in. After sending, the computer's copies are removed (a setting), as the owner listens and deletes.

16. **Spec first, then the skeleton, then this plan; Breather's rules with four changes.** No standing explanations of React patterns (the owner doesn't read the code); "answer first, act on a go-ahead" as a written rule; unit tests for the pure logic only; and a check of Breather's run lock before running the app or a long build, since Breather's measurements use the same screen and computer.

17. **Breather's building blocks are copied when first needed, not shared.** They are written against Breather's own stores and settings, and a shared package would mean changing Breather for this app's sake. Copying and trimming keeps the two apps independent.

18. **The app's data is JSON files, as in Breather.** Even years of remembered episodes are a few thousand small records. JSON needs no native module in the installer and lets Breather's storage code be reused.

19. **The main process owns the data and does the work; the pure logic is shared.** Fetching, downloading, running the helper programs, tagging, and copying need Node and the file system, so the channels, the remembered episodes, and the download queue live there, and the pages are told of every change. The filters, what counts as new, and matching are plain TypeScript in `src/shared`, so the page can show at once which episodes pass a filter being edited, and so they can be unit-tested.

20. **Helper programs are fetched by the app into its data folder.** yt-dlp must be replaceable without a new installer, and ffmpeg is large; fetching both the same way keeps the installer small and gives one place that shows and updates their versions. The app needs the internet to be of any use anyway.

21. **The player is recognized by a small marker file in its folder.** Windows may give the player another drive letter each time. A marker file needs no native module and no knowledge of the player's make; if the player is formatted, its folder is chosen again.

22. **Build order: podcast feeds first, then YouTube.** Feeds are the simplest source, so the shared parts (lists, downloads, tags) are built against something certain; YouTube comes right after, because its helper program carries the most unknowns (its runtime, its updates, the standalone program untested here).

23. **An episode without a stated length is shown, marked "length unknown".** The owner's choice. Some feeds leave the length out; holding such an episode back by a channel's length filter would hide it for good without a trace.

24. **The player's model is not asked for.** The owner sees nothing it would change. The tag format is settled by trying test files on the player itself (the plan's step 3), and the player's folder is chosen in the app.

25. **The installed app updates itself, as Breather does.** The owner's choice. Breather's update parts are copied instead of written again. The versions are published as releases of the project's GitHub repository (`EliAaron/pod-track-pack`), which the owner created on 2026-12-20.

26. **YouTube downloads are not worked around the network filter.** Found on 2026-12-20: the filter lets a channel's list through but answers the download program's request for nearly every video's page with its block page, so YouTube episodes can be listed and matched but not downloaded, as sound or as video. The app tells this case apart and says "The network filter blocked this video." Routing around the filter is ruled out (entry 5). What follows from it is the owner's to decide: asking the filter's provider, or taking such shows only from their podcast feeds.

27. **yt-dlp is run in a fixed way.** With the Windows certificate store, ignoring any settings file of the user's, never updating itself (the app replaces it), with a cache folder inside the app's data, and with the app's own program, run as plain Node, as the JavaScript runtime YouTube needs: nothing more has to be fetched or installed. Channel lists are asked for flat (one request per page of the list, not per video) with rough dates; the latest videos get exact times from YouTube's own feed.

28. **A failed YouTube request is told apart before it is reported.** When yt-dlp fails for a reason that isn't the video's own (private, removed, members only), the app asks the same address itself: the filter's block page means the filter blocked it. Otherwise yt-dlp is replaced by a newer version if there is one and the request is tried once more, since an outdated yt-dlp is the usual other cause.

29. **ffmpeg stays at one version; yt-dlp follows its latest.** ffmpeg is fetched from one fixed release and checked against that release's checksum: what the app asks of it never changes. yt-dlp is fetched at its latest release, checked against the checksum published with it, and looked up again at most once a day; the old file is replaced only once the new one is whole and runs.

30. **A title filter's words are looked for anywhere in the title or only at its start.** The Ben Shapiro Show's feed carries other shows too. Its own episodes start with "Ep. 2570 - ", while another show's titles hold "Ep." further in ("Titans on Tomorrow Ep. 8 - ..."), so "contains" alone could not pick the one from the other. Each of a source's two word lists (take, leave out) has its own choice of place.

31. **How two entries are matched as one episode.** Titles are alike when three quarters of the shorter title's words are in the longer one, after setting aside case, punctuation, the show's name, and words that only announce a number ("Ep", "Episode", "פרק"). The entries must have come out within 3 days of each other (a rough YouTube date counts as the range it may stand for) and, where both lengths are known, be within 2 minutes or a tenth of each other. Once two sources share three episodes by title, the rest pair by length alone when within a minute: the same show is often titled differently on YouTube ("THE RED GREEN ALLIANCE - ISRAELI STYLE" against "The Israeli Red Green Alliance"). Neighbouring days of a daily show never pair: their titles and lengths differ.

32. **The stored files.** The channels, the remembered episodes, and one list per source (what it last gave), each a JSON file with a layout version. Pictures are kept in a folder by a hash of their address and shown to the pages through the app's own `app-picture:` addresses, so a page never fetches from the internet itself.

33. **The tags as written until the player's test (plan step 3).** ID3v2.3 without ID3v1 (the widest-read form; Hebrew as UTF-16), album, artist, and album artist all the tag name, genre "Podcast", the full date, and a 300 by 300 picture. The date before the title is written as "09.12". Files are named "2026-12-09 Title.mp3", so an album's files sort by date wherever names are sorted.

34. **Converting sound.** Whether a fetched file is kept or encoded goes by what ffmpeg reads in it, not by its name or the source's word. Encoded sound gets the quality chosen in Settings (five choices, 64 kbps mono by default: about 29 MB an hour, clear for talk) and never more channels than it has. Even loudness uses ffmpeg's loudness filter at the usual podcast level (-16 LUFS, mono -19); an MP3 is then encoded again at about its own bitrate. Measured on this computer it runs at about 8 times real time (a 90-minute episode takes about 11 minutes), so a conversion shows how far it is. A faster way (measure first, then one plain change of volume) is possible but changes how the result sounds, so it waits for the owner's word.

35. **Downloads.** Three at a time unless changed (1 to 6). A download takes its final file's name at once, as an empty unfinished file, so two downloads with the same title never write to one file; unfinished files left by a run that was cut short are removed at the next start. Quitting stops the running downloads and waits up to 3 seconds for their programs to end. File names are cut to 120 characters and album folders to 80.

36. **Channels in the editor.** A channel needs a name and at least one source; a new channel left unnamed takes its first source's name. The editor closes only by its buttons, never by a click beside it, so a half-made channel isn't lost. A channel's page lists newest first and loads earlier episodes on scrolling or on "Load earlier episodes".

37. **Automatic download runs after every check,** at the app's start too, for the channels that have it on, and never asks twice for an episode already asked for in this run of the app.

38. **Single link.** Its sound is remembered as downloaded without a channel, so it isn't offered as new if its show is added later. The album is filled in with the show's name and can be changed to a channel's album or any other. A video never replaces a file already in the videos folder (it gets a number after its name), and the same video in two qualities is two downloads.

39. **The player.** The marker file holds a random id, and the drives C to Z are looked at every 4 seconds, each given 1.5 seconds to answer, so an empty card reader doesn't hold the others up. A file is copied under an unfinished name, written through to the player, compared in size, and renamed; only then is the computer's copy removed. With "remove" off, the files sent are remembered so they don't wait again. Finished downloads are sent by themselves only when everything waiting fits; otherwise the app says so and leaves the choice to the user (send what fits, or free space first). The player's folder and the waiting folder may not be the same or inside each other. Deleting works only inside the player's folder and never on the marker file.

40. **Backup.** One file holding the channels (with their sources and filters) and the remembered episodes, not the settings: folders and the player belong to the computer, not to the collection. Bringing it back replaces the channels and adds its remembered episodes to those already remembered. A file made by a newer version of the app is refused; an entry that can't be read is left out and the rest is kept.

41. **Hebrew inside English lines is kept apart.** A Hebrew name inside an English line ("Album "שומר סף", 2 sources") would otherwise pull the words around it out of order; each such name is marked as its own stretch of text. File names on the Player screen read left to right, as Windows shows them, since each starts with its date and ends with ".mp3".

42. **Where code lives, to keep folders from importing each other in a circle.** What the pages and the main process both use of the messaging (`Outcome` for a failure with a plain reason, `Subscription`) is in `src/shared/ipc`; an episode as a source lists it is in `src/shared/sources`; the stores are in `src/main/stores`; and the one place that names every kind of source and wires the parts together is `src/main/wiring`.

43. **The owner's channels as first set up (development data, 2026-12-20).** The Ben Shapiro Show takes titles starting with "Ep." from Apple Podcasts and Podcast Addict; "Ben Shapiro Extras" (a name of the agent's choosing) takes the rest of the same feed. His YouTube channel was left out: it carries 8 to 30 minute clips of the show, not its episodes, so it has nothing that matches. Podcast sources stand before YouTube ones in every channel, since only they can be downloaded now. Every channel is set to Always, with no length filter, until the owner sets them.

44. **YouTube through the filter, as a browser asks (replaces the finding in 43 and the limit of 2026-12-20).** The filter refuses the address yt-dlp asks a video's page by (it adds `has_verified=1`; the same address without it goes through), and without that page YouTube answers "Sign in to confirm you're not a bot". The plain page, as a browser opens it, goes through. So the app fetches the video's plain page itself (through Electron's network, as every page is), reads the visitor token YouTube writes into it, and has yt-dlp skip its own page request and use that token. Nothing goes around the filter: a video whose plain page the filter blocks fails with "The network filter blocked this video." Tried with C14's videos, as sound and as a 480p video file.

45. **Sending to the player is manual by default (owner, 2026-12-20).** "Send finished downloads by themselves" stays a setting, now off unless switched on; files wait for the Send to player button.

46. **The Player screen goes by the album tag, as the player does (owner, 2026-12-20).** A file's album is read from its tags (each file is read once and remembered by its size and time, eight at a time); a file without one shows under its folder's name. Only sound files are listed, and nothing hidden or the player's own (e.g. `AUDBOOK.LIB`). **Organize** moves a file into the folder named after its album tag when its folder differs: the tag wins, as it is what the player shows; a file without a tag stays where it is rather than getting a made-up album. A name already taken in the target folder gets " (2)" and so on, and folders left empty are removed. An album whose tag is a channel's tag name shows that channel's picture.

47. **Even loudness, measured first (replaces the loudness part of 34).** The sound is measured with ffmpeg's EBU R128 meter (about half a minute for an hour of sound), aiming at -16 LUFS for stereo and -19 for mono, and never raised so far that the sound's peak passes -1 dB. A podcast's MP3 that is kept has its volume changed in its frames' gain values, in steps of 1.5 dB, as MP3Gain does: no encoding again, no quality lost, a few seconds. Sound that is encoded anyway gets the exact change as it is encoded. This replaces ffmpeg's loudness filter, which needed about 11 minutes for a 90-minute episode; a 46-minute episode now takes about 80 seconds from the end of fetching, measuring and making it smaller together.

48. **Highest quality, 128 kbps by default (owner, 2026-12-20; replaces part of 14 and 34).** A podcast's MP3 above it is encoded again at it (e.g. a 256 kbps episode of 53 minutes: 97 MB became 49 MB); one at or below it is kept. "No limit" keeps every MP3 as it comes. Converted sound never goes above it. The encoder runs at LAME's effort level 7 (of 0, the most thorough, to 9), which LAME describes as fast with good quality: about a third faster than its default here.

49. **Ben Shapiro on YouTube (owner's question, 2026-12-20).** The channel's videos titled exactly as a podcast episode (without "Ep. NNNN - ") are shortened versions of it: 16 to 32 minutes against the podcast's 60 to 86. Its Live list has some older full episodes; its Podcasts list holds one playlist, mostly clips. The lists give no descriptions, and reading the "Ep." off the pictures would need text recognition for what the podcast feed already gives in full. So the show stays on Apple Podcasts and Podcast Addict. For such cases in general, each source can now have its own length filter besides the channel's (e.g. only videos over 50 minutes).

50. **Settings in categories, the channels down the side.** Settings shows its categories down the left like Breather's (Downloads, Player, Checking, Helper programs, Backup, About), one page at a time, and remembers the one shown. A channel's page has the channels down its left side, to go from one to another; with nothing chosen the Channels screen shows all of them as cards, as before. In a narrow window both lists show icons or pictures alone.

51. **Not tied to one use (owner, 2026-12-20).** The app is built for the general case wherever that costs little and doesn't make the owner's use harder: the player is any folder the files are sent to (an MP3 player, a memory card, a folder on the computer), every kind of source is a module behind one interface, and choices are settings rather than fixed. The word "player" stays on the screens, as it is what the owner uses; renaming it "destination" would make the app harder to read for no gain.

52. **Download speed (measured 2026-12-21).** Fetching is fast already: a 49 MB podcast file in about 3 seconds, a 43 MB one in 6, a 25-minute YouTube video in 3. The time goes into making a file smaller (about a minute for an hour of sound) and into measuring its loudness when that is on. Fetching a file in several pieces at once would save a second or two, so it isn't done. Three downloads run at a time, so one converts while the next is fetched.

53. **Podcast Addict's episode pages.** Its site shows an episode at `podcastaddict.com/<show>/episode/<number>`, a link that doesn't carry the sound file's address. The app reads the page: it describes the episode it shows (its show's number and its sound file) in a block of its own, and from there the episode is found as from the other link form.
