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

25. **The installed app updates itself, as Breather does.** The owner's choice. Breather's update parts are copied instead of written again. It needs a place to publish versions, which is settled with the owner in the plan's step 11; the project has only a local repository so far.
