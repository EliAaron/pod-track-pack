# Registering the app with Google

Google lets only apps that are registered with it connect to Google Drive. You register PodTrackPack once, as its developer. Everyone you give the app to then only signs in with their own Google account, and gets their files in their own Google Drive. It is free.

**Don't use Google's "Personal" page** (`…/auth/overview/personal`). A registration made there works only with your own account, and can't be changed later. If you made one already, leave it and start here with a new project.

## Steps

Do them in this order, signed in with the Google account that should own the registration. Check the picture at the top right.

1. **Make a project:** open <https://console.cloud.google.com/projectcreate>, enter `PodTrackPack` as the name, and press **Create**.
   - On a first visit Google asks you to accept its terms, and may ask for two-step verification.
   - No payment details are needed. If Google insists on them, stop and tell the agent.
   - In all the next steps, check that `PodTrackPack` is the project chosen at the top of the page.
2. **Switch Google Drive on:** open <https://console.cloud.google.com/apis/enableflow;apiid=drive.googleapis.com> and press **Enable**.
3. **Describe the app:** open <https://console.cloud.google.com/auth/overview> and press **Get started**.
   - **App name:** `PodTrackPack`. **User support email:** yours. People who sign in can see this address.
   - **Audience:** **External**.
   - **Contact information:** your address. Google writes there about the registration.
   - Agree to the policy, then press **Continue** and **Create**.
4. **Choose the permission:** open <https://console.cloud.google.com/auth/scopes> and press **Add or remove scopes**.
   - Find `drive.file` and tick the line that ends in exactly `/auth/drive.file`, and no other. Press **Update**.
   - It should now be listed under the **non-sensitive** ones. Press **Save**.
5. **Open it to others:** open <https://console.cloud.google.com/auth/audience>.
   - **Publish app** stays off until the **Branding** page has links to a home page and a privacy policy. Until then the app is in testing mode: under **Test users**, press **Add users** and enter the address of each person who may sign in, your own too. Each has to sign in again every 7 days.
   - Once the links are there, press **Publish app** and confirm. The status is then **In production**, and nobody has to be listed.
   - Don't add a logo: that starts a review by Google.
   - If Google asks for a review here, stop and tell the agent.
6. **Get the file:** open <https://console.cloud.google.com/auth/clients> and press **Create client**.
   - **Application type:** **Desktop app**. **Name:** `PodTrackPack`. Leave "Use this client for an AI-powered agent" off. Press **Create**.
   - Download the JSON file from the window that opens, before you close it. Google shows the key in it only this once.
7. **Put the file** in the project's folder `.dev-data\google-drive-test\`, under any name, and keep a second copy somewhere safe. That folder isn't in git. Never put the file in a folder that is: the repository is public.
8. **Make the key for shared libraries:** open <https://console.cloud.google.com/apis/credentials>, press **Create credentials**, and choose **API key**.
   - **Name:** `PodTrackPack shared folders`. In the list of APIs tick only **Google Drive API**. Leave **Application restrictions** on **None**, and press **Create**.
   - Save the key in a text file named `api-key.txt` in the same folder as the file of step 7.
   - It lets the app read folders that somebody shared by a link, without signing in. It opens nobody's Google Drive.

## What comes next

Tell the agent that the file is there. The agent then runs a test: your browser opens on Google's sign-in page, where you agree that the app may use the files it puts in your Drive. The test uploads a file of 100 MB through the network filter, checks it, and deletes it again. If that works, the rest of the step is built.

## Good to know

- **What the app can reach:** only files it put in a person's Drive itself. Neither you nor the app sees anyone's password, and nobody sees another person's files.
- **What people see:** in testing mode Google warns that it hasn't verified the app; **Continue** goes on. Once published, its page shows an app's name only after a check of the app's own web site.
- **How many people:** up to 100 in testing mode. For strangers, Google's rules ask for a home page and a privacy policy on a web address you own.
- **The key goes into the installer,** as with other desktop apps, so somebody could take it out. It opens nobody's Drive, but it would let another program present itself to Google as PodTrackPack. It can be replaced with **Add secret** on the page of step 6; the app then needs a new version.
- **The key for shared libraries is in the installer too.** Somebody who takes it out can read no more than what is shared by a link anyway, but uses up the app's share of requests. It is replaced by making another one and deleting the old one, which also needs a new version of the app.
- **Taking the permission back:** each person can, at any time, at <https://myaccount.google.com/permissions>.
- **A registration that nobody uses for six months is deleted.** Google writes to you 30 days before.

Google's own pages: [who can use an app](https://support.google.com/cloud/answer/15549945), [when no review is needed](https://support.google.com/cloud/answer/13463073), [its rules](https://developers.google.com/identity/protocols/oauth2/policies), [the key](https://support.google.com/cloud/answer/15549257).
