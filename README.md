# Video Interview

Interviewer-controlled video meetings for up to 6 people, built with React 18, Vite and PeerJS. It is a static site: no backend and no database. Connection settings (TURN) come from a `.env` file at build time.

## Run and build

Needs Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev      # local development, usually http://localhost:5173
npm run build    # writes the static site to dist/
npm run preview  # check the built site locally
```

Double-clicking `dist/index.html` does not work; it has to be served.

## Deploy to Netlify Drop

1. Run `npm run build`, or use the `dist` folder that comes with the project.
2. Open <https://app.netlify.com/drop> and log in, so the site stays in your account.
3. Drag the whole `dist` folder onto the page.
4. Open the `https://...` link and create a room. Camera and mic need HTTPS (Netlify provides it) or `localhost`.

**Host password:** change `HOST_PASSWORD` in `src/config.js`, then build and deploy again. It is only a basic gate: it ships inside the site's JavaScript, so anyone technical can read it. Do not reuse a password from somewhere else.

## How a meeting works

| | Interviewer | Participant |
|---|---|---|
| Start and end the meeting | Yes | No |
| Invite, approve, remove, mute others | Yes | No |
| Record, private notes | Yes | No |
| Own mic and camera, screen share, chat, spotlight | Yes | Yes (the mic stays off while muted by the interviewer) |

1. The interviewer logs in, creates a room, types a name and presses **Copy invite link**. Every person gets their own link, which works on one device at a time.
2. Invited people press **Join** and wait until **Start Meeting**. People without an invite can only send a request, which the interviewer approves or rejects.
3. If the interviewer refreshes, the meeting continues. If they are gone for 60 seconds, everyone leaves. **End Meeting** disconnects everyone for good.

## Joining

A participant first sees a lobby with their name, a mic switch and a camera switch. Nothing connects before **Join**.

- **Mic and camera are off** when joining, for the interviewer too. The interviewer is asked for each one only when turning it on. For a participant, Join asks for the mic (it stays off) and the camera is asked for when it is turned on. Starting a recording never turns them on.
- **Nothing blocks joining.** With the mic blocked, the person listens. If the browser's question is not answered, **Join without mic** goes on.
- **Host not there yet:** the page says so and joins by itself when the host starts.
- **Problems:** each attempt has 15 seconds, and there are 3 attempts. The reason and a **Retry** button show after the first failure. After the third, trying stops until Retry is pressed or the internet comes back.
- **Copy details for support** copies where joining failed: `permission`, `turn`, `signaling` (connection server), `room` (host not found), `ice` (network blocks the call), `reply` or `media`. The same lines are in the browser console. Invite tokens are not included.
- **In-app browsers** (WhatsApp, Instagram, Facebook, LinkedIn and others) show a tip with **Copy link**.

### Invite button

**Invite** in the header opens a popup with the room link: copy it, share it on WhatsApp, or send it by email. The app only opens the other app; the person presses Send. The link is the same for everyone, and whoever opens it asks to join and waits for the interviewer. The interviewer's own invite links by name work as before and need no approval.

The interviewer always has the button and sets **Invite permissions** in the popup: only host (normal), selected participants, or all. Others do not get the button at all. The interviewer's app checks every request (`src/features/invites/rules.js`). The list of sent invites has the name, WhatsApp or email, and the time; it is kept in memory until the call ends or the interviewer refreshes. Phone numbers and addresses never leave the popup.

### When two participants cannot reach each other

Everyone connects directly to everyone else. If a network blocks that between two participants, the interviewer's app passes on their video, sound and shared screen after about 6 seconds, and keeps trying the direct way. This needs extra upload and processing power on the interviewer's computer, so passed-on video gets smaller as more people need it (`RELAY_VIDEO` in `src/config.js`). A TURN server avoids the extra load.

### Tiles and lost connections

- Everyone in the meeting has one tile from the moment they join. Without a picture it shows their initials, name, and mic/camera off icons.
- If someone's internet drops, their tile goes away after some seconds and returns by itself when the internet is back, without a refresh. The page keeps trying as long as their own internet is down. If only the interviewer is missing for 60 seconds, the call ends.

- The mic and camera buttons are icons. While one is on, the button and that person's tile glow in the person's color. The person talking gets a stronger glow and a moving border line; other tiles stay still. **People** shows everyone's mic and camera.
- If the browser holds back the sound, **Tap to enable audio** appears.

### Debug panel

Press **Shift+D** in the room, or add `&debug=1` to the address. It shows each person's mic, camera, connection (direct, TURN, or through the interviewer) and whether their video and sound are really playing. Problems are in red capitals, such as PAUSED, FROZEN or NOT RECEIVED. **Copy** copies everything, including people's names, for support.

### TURN server (environment variables)

Without a TURN server, people on strict office Wi-Fi or some mobile networks **cannot join**. Copy `.env.example` to `.env`, fill in A or B, and build again.

| Variable | Value |
|---|---|
| `VITE_TURN_URLS`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` | A: fixed credentials; addresses separated by commas. Include a `turns:...:443?transport=tcp` address |
| `VITE_TURN_CREDENTIALS_URL` | B: address that returns ICE servers as JSON |
| `VITE_PEER_SERVER` | Optional: your own PeerJS server |

The build stops if A is only half filled in, and warns if neither is set. Dragging `dist` to Netlify Drop uses the values from the build; variables set in the Netlify dashboard have no effect on it. The values are visible in the page's JavaScript.

## Layout, spotlight and screen share

### Layout by number of people

The room and the 16:9 recording follow the same rules. All frames are the same size, 16:9 with 4 or more people, and they resize when someone joins or leaves.

| People | Layout |
|---|---|
| 2 | Side by side (one above the other on an upright phone), each filling half of the area; the sides of laptop video are cropped to fit |
| 3 | Side by side, each a third of the width and as high as with 2 people (stacked on an upright phone, together filling the height); laptop video is cropped to fit |
| 4 to 6 | Equal grid; an incomplete last row is centred |

Laptop video fills its frame, cropped from the centre. On a phone screen everyone fits without scrolling; chat opens as a sheet from the bottom. The 9:16 reel is always stacked.

### Changing tile sizes and hiding tiles

Drag the line between two tiles (or focus it and use the arrow keys), use the **...** menu on a tile, or press **Layout**. This works in the normal grid, not with a spotlight or a shared screen.

| People | Smallest and largest tile |
|---|---|
| 2 | 30% to 70% of the width (of the height when stacked) |
| 3 | 20% to 50% of the width (of the height when stacked) |
| 4 | 15% to 40% of the area |
| 5 and 6 | 10% to 40% of the area |

- **Interviewer:** the layout is also used by both recordings. **Hide from video** takes a tile out of the recordings only, and the others fill the picture. Their sound is left out too, unless **Include audio of hidden participants** is on. **Apply layout to everyone** shows the sizes to all participants. A list under **Layout** shows when tiles were removed or added back; it lasts for the call or until the interviewer refreshes.
- **Participants:** sizes and **Hide from my view** change only their own screen. They stay in that tab and are never sent. Their own sizes win over the shared ones until **Reset layout**.
- Sizes are kept for each number of people and only for the same people, so someone new starts with the normal layout. A person's shared screen is a tile of its own and is hidden separately.
- While recording, participants see "This call is being recorded" for 7 seconds at the start and whenever someone joins, and a REC sign the whole time.
- The participants' apps receive the list of hidden tiles, but do not show it. Code: `src/features/layout/`.

### Phone fit modes (phone held upright)

Phone users have a small menu in the controls. The choice is remembered on that phone and everyone sees it.

- **Blur** (default): the full picture over a blurred copy of itself. Browsers that cannot blur show it on black.
- **Letterbox:** the full picture on black.
- **Crop:** fills the frame, cutting off the top and bottom.

### Landscape mode (phone held sideways)

The video fills its 16:9 frame without any fit mode, on every screen, and the menu is hidden. Turning the phone upright brings the chosen mode back. This needs auto-rotate to be on. During a call, a small banner suggests turning an upright phone; closing it with X hides it for that call.

### Full-screen view

Press **Full screen** on any tile (a corner icon on small tiles) to see that person as large as your screen allows, in 16:9. Press Escape or **Exit full screen** to go back. Only your own screen changes. Not available while recording 16:9. If the browser refuses full screen, for example on iPhone, the video fills the page instead.

### Spotlight and screen share

- **Spotlight** (on every tile) makes one person large and moves the others to a strip. It is personal: only your own view changes. **Unspotlight** goes back to the grid.
- **Audio** (in the toolbar) changes only what you hear: speaker, volume for everyone and for each person, **Mute all** (key M) and **Silent** (key S). The speaker icon on a tile mutes that person for you. The speaker and the main volume are remembered in this browser; the rest resets when the call ends. Recordings always keep everyone at full volume. Where the browser cannot choose the speaker, a note is shown instead.
- **Share screen:** several people can share at the same time. Each shared screen gets a large tile labelled "Screen sharing: <Name>", with a white line around it. People move to a strip below or beside it, whoever is sharing first. The presenter sees "You are sharing your screen" with **Stop sharing**, and their own share as a tile (a note instead of the picture when it is the whole screen, which would repeat inside itself). The normal grid returns when nobody shares. Every extra share costs each person more internet and CPU.
- **Hide UI** (everyone) hides the toolbar, names and buttons on your own screen, also in full screen. A tap or click shows them for 3 seconds; **Show UI** or Escape turns it off.
- **Full screen** above the shared screen works on desktop and mobile. On iPhone it fills the page instead of using the browser's full screen mode.
- **Sharing from a phone:** **Share** offers photos or screenshots (with Back and Next) and a video with its sound. **Whole screen** also appears if the iPhone's browser supports screen capture. Android browsers do not let websites capture the screen; for that, join from a computer.
- **Screen audio** is sent when the browser offers it: in Chrome and Edge, share a tab and tick the audio option.

## Noise reduction

Always on, with no setting. The browser's echo cancellation, noise suppression and automatic gain are requested for everyone. On computers, the app then removes low rumble (below about 100 Hz) and evens out loud and quiet voices. Phones and tablets send the mic directly: they clean the voice themselves, and pausing this step would make the person silent. If a browser does not support part of this, it is skipped silently. **How well noise is removed depends on the browser and the device.** Headphones give the best result.

## Recording: 16:9 and 9:16

Only the interviewer can record. Everyone else sees a "being recorded" notice.

| Button | What it records | File |
|---|---|---|
| **Record 16:9** | 1920x1080 at 30 frames per second, the layout of the preview, for YouTube and laptops | `meeting-16x9-YYYY-MM-DD-HHMM` |
| **Record 9:16** | 1080x1920, people stacked from top to bottom, for Instagram Reels | `reel-9x16-YYYY-MM-DD-HHMM` |
| **Record both** | Both, starting at the same moment | both files |

- While recording, each button shows its own timer and stops only its own file. **Stop all** stops both. Ending the meeting saves both.
- A shared screen takes the main area in 16:9, with people in a strip. In 9:16 it takes the top 40%.
- In 9:16, everyone is shown in full over a blurred copy of their video. With 5 or 6 people, the reel uses two columns.
- Both files have the same sound: everyone's voice, plus screen audio.
- **Format:** MP4 when the browser can record it (current Chrome and Edge), otherwise WebM.
- **People > Recording** has the reel settings: quality (1080p, 720p or Auto), time limit (90 seconds or 3 minutes) and **Record spotlight view**, which makes the person in the interviewer's spotlight larger.
- **Slow computer:** two recordings at once need a lot of processing power. If drawing the reel stays below 20 frames per second for 5 seconds, a warning appears. Stop one format, or use 720p for the reel.

### Record 16:9: how it works

Press **Record 16:9**. The button shows "Starting..." for a moment, then the timer. The room stays as it is, and you can use other tabs meanwhile.

- **Picture:** always 1920x1080 at 30 frames per second, about 8 Mbps, whatever the size of your window. Every person is drawn from their own full-size video, in a worker (`src/lib/wideStage.worker.js`). If someone's video stands still, their last picture stays.
- **Sound:** everyone in the recording, mixed directly.
- **What is in the video:** the 16:9 preview, including the interviewer's own spotlight and a shared screen.
- **File:** encoded by the graphics chip where possible and written as MP4 (`src/lib/wideRecorder.js`). A browser without this uses its own recorder instead.
- **Browsers:** Chrome or Edge on a laptop or desktop. Phones show a message instead; they can still record 9:16.
- **The older way,** a capture of this tab, is still there: set `RECORD_THIS_TAB` to true in `src/config.js`.

Each person has their own animated gradient border (`src/lib/tileThemes.js`), on the page and in both recordings.

### Preview

**Preview** shows both formats live, before or during a recording. Press X or Escape to close it.

**16:9:** click a tile and drag its sides, or move them with the arrow keys. The list below has the exact width and height in percent, **Hide from video** and **Reset preview layout**. The Layout button in the toolbar shows the same list. Changes go to the video at once, also during a recording. Nobody's live view changes.

- Width: 30 to 70% with 2 people, 20 to 50% with 3. Height: 20 to 80%, or 100% for a full-height tile.
- With 2 or 3 people, a height below 100% moves another tile above or below; 100% puts it back.
- With 4 or more, a row has one height, and each tile keeps 15 to 40% (4 people) or 10 to 40% (5 or 6) of the picture's area.
- The video follows whichever was changed last: the room's tile sizes or the preview. The code is in `src/features/layout/frame.js`.

These settings change only the 9:16 reel:

- **Layout:** Equal, or Active speaker (the person talking is larger).
- **Frame size:** Small (60%), Medium (80%), Max (100%), or any size from 50% to 100% with the slider or by typing it. The background shows around smaller frames.
- **Background:** none (black), three colors or your own image, with a transparency slider for the tiles.
- **Phone tiles:** Blur (default), Letterbox or Crop for all upright phones.
- **Name badges:** on or off.

The preview and the reel use the same layout code (`src/lib/drawLayout.js`), so what you see is what gets recorded. Changes also apply to a reel that is already recording. While nobody has joined, gray tiles show who is invited. Settings and the image are not saved after a refresh.

### Upload

- **YouTube (16:9 file):** open <https://studio.youtube.com>, choose **Create > Upload videos** and select the file.
- **Instagram Reels (9:16 file):** send the file to your phone, open Instagram, tap **+ > Reel** and pick it. On a computer, use **Create** on instagram.com. Instagram may not accept WebM; convert it to MP4 first.
- Get everyone's permission before publishing.
- To capture with another screen recorder, press **Hide UI**. The buttons disappear when the mouse is still.

## On phones and tablets

The control bar has **Mic, Camera, Share, React, Chat, More** and **Leave**. **More** has the rest: Add person, Audio, Layout, recording,
Preview, Hide UI, full screen and the phone fit mode. Every popup opens as a sheet from the bottom with an X. Each tile has one **...** button
with mute, spotlight, full screen and layout. Tablets keep the computer's layout with larger buttons and the same **...** menu.

The text under the mic shows its state: Mic on, Mic off, Allow mic, Blocked, Mic busy, Paused or Muted. If it does not work, a sheet
explains why, with steps for that browser and **Try again**. WhatsApp, Instagram and similar apps often block the mic in their own browser;
open the link in Chrome or Safari then.

Four people or more fill the phone's screen (two by two when upright, side by side when turned). Recordings are not affected.

The code is in `src/features/mobile/`: `mobile.css` has all the styles, `MicHelp.jsx` the steps, and `useScreen.js` decides what is a phone.

## Testing with a laptop and a phone

The phone needs HTTPS, so test on the deployed site.

1. **Laptop:** open the site, log in, create a room, then turn on the mic and camera and allow them. Create one invite and send that link to the phone.
2. **Phone:** open the link in Chrome (Android) or Safari (iPhone), enter a name, press **Join**, and turn on the mic and camera.
3. **Laptop:** press **Start Meeting**. Both tiles should be the same size.
4. Upright, the phone tile should show a sharp person over a blurred background. Turn the phone sideways: the hint and the fit menu disappear and the video fills the tile without blur on both devices. Press **Full screen** on the phone's tile on the laptop.
5. Share the laptop's screen. On the phone, press **Full screen** above it, then exit.
6. Press **Spotlight** on the phone. The laptop's view must not change.
7. Press **Record both** for a minute, share a screen for part of it, press **Stop all**, and play both files on the laptop and the phone.

Keep the devices apart or use headphones to avoid echo. Try the phone on mobile data as well: that is the harder network case. For a quick check on one computer, use several windows of the same browser.

## Where permissions are enforced

There is **no server**. The interviewer's browser is the authority (`src/lib/hostSession.js`): it checks invites, meeting status, the 6-person limit, mutes and who may present, so a modified participant app cannot skip them. Other participants connect only to people on the interviewer's list, and silence anyone the interviewer has muted.

What this cannot prevent: someone who has an invite link and extracts the host password could open the room as host while the interviewer is offline. Only a real login server fixes that.

## Known limits

- **Free PeerJS server:** used to connect people, without any uptime guarantee. After that, media and chat go directly between browsers.
- **TURN server:** none is included; the free public ones no longer work. See "TURN server" above.
- **Mobile screen share:** live capture of the whole screen is not possible in Android browsers; photos, screenshots and videos can be shared instead; see "Spotlight and screen share".
- **Recordings are saved locally,** on the interviewer's computer only, and stay in browser memory until they are stopped. If the tab crashes, the recording is lost. Use Chrome or Edge. Some players show the wrong length for `.webm` files.
- **Allow several downloads:** the first time both files are saved, the browser may ask for permission. Choose Allow.
- **Upload speed:** everyone sends video directly to everyone else. With 2 people on strong computers, cameras are sent at 1080p, up to 4.5 Mbps. With 3 or 4 people, on phones and on weaker computers they are sent at 720p, up to 2.5 Mbps to each person. The app lowers the quality by itself when a computer is too busy, and raises it again later (`src/lib/callQuality.js`). With 4 people everyone needs up to 7.5 Mbps upload. With 5 or 6 people, cameras are sent at 360p, about 3 Mbps in total. The presenter needs more.
- **Lost connections:** after a crash or network loss, a seat becomes free in about 15 seconds.
- **Invites and notes** are stored in the interviewer's browser. Reopen the room in the same browser.

## Video editor

After **End Meeting**, the interviewer sees **Call ended** with **Edit for YouTube** and **Edit for Instagram**. The call's recordings are already on the timeline (they are also downloaded as before). Saved projects: **Video editor** on the start page. The editor needs the host password, like the rest of the interviewer's pages.

Everything runs in the browser; no video is uploaded. Switching between YouTube and Instagram keeps all edits.

| Format | Size | Limit | Export |
|---|---|---|---|
| YouTube 16:9 | 1920x1080 or 4K | none | 30 or 60 fps, 10 to 60 Mbps, AAC 192 kbps |
| YouTube Shorts | 1080x1920 | warning over 60 s | 30 or 60 fps, 10 or 15 Mbps, AAC 192 kbps |
| Reels | 1080x1920 | warning over 90 s | 30 fps, 8 Mbps, AAC 128 kbps |
| Feed | 1080x1350 or 1080x1080 | warning over 90 s | 30 fps, 5 or 6 Mbps, AAC 128 kbps |
| Stories | 1080x1920 | cut into slides of 60 s | 30 fps, 8 Mbps, AAC 128 kbps |

- **Browser:** Chrome or Edge on a laptop. Export needs H.264 and AAC encoding; the editor says so if they are missing.
- **Storage:** projects and media are kept only in this browser. Clearing its data deletes them. There is no share link, because the app has no server; on devices that support it, **Share the file** opens the system share menu.
- **Captions** use Whisper on this computer. The first use downloads the speech model (about 45 or 80 MB) from huggingface.co. Only the model is downloaded; the sound is not sent.
- **Background blur and face crop** use MediaPipe. Its files are in `public/vision`. They analyse a clip once, up to 5 minutes for the background.
- **Music** is generated by the app (`src/editor/engine/music.js`), so it needs no license.
- **Limits per format** are in `src/editor/engine/presets.js`. Platforms change them, so check there first.

- **Reactions** (tab on the right, row under the tracks): animated emojis at chosen moments, up to 200 per project. They are saved in the project's own `reactions` field and have their own undo. The export has **Include reactions** (on) and **Include reaction sounds** (off). Sizes are pixels of a 1080p video. **Suggest from chat** needs a `chat` field in the project, which the app does not write yet. Code: `src/features/editor-reactions/`.

## Code

```
src/
  strings.js                 all English text on screen, in one place
  config.js                  password, quality, mic, recording and connection settings
  App.jsx                    picks the screen from the URL and login state
  components/                UI
  hooks/                     camera/mic, meeting, screen share, spotlight, recording
  lib/hostSession.js         the meeting authority
  components/Lobby.jsx       before joining: name, mic, camera
  components/RoomEntry.jsx   lobby first, then the room
  hooks/useLocalMedia.js     my mic and camera, permissions
  lib/participantSession.js  participant connection, attempts and retry
  lib/signaling.js           connection to the PeerJS server
  lib/iceServers.js          STUN and TURN settings
  lib/blankTracks.js         silence and black picture while mic or camera is off
  lib/joinLog.js             where joining got to or failed
  lib/mesh.js                camera and mic between everyone
  lib/relay.js               host passes video on when participants cannot connect directly
  lib/screenLinks.js         screen share connections
  lib/tileLayout.js          layout maths for the screen and the recording
  lib/tileLook.js            how phone video sits in its tile
  lib/micProcessor.js        voice clean-up
  lib/drawLayout.js          one frame of the reel or a preview
  lib/tileThemes.js          each person's border colors
  lib/canvasFrame.js         border in the 9:16 reel
  lib/recordLayout.js        where tiles go in 16:9 and 9:16
  lib/canvasTiles.js         draws each tile
  components/CallEnded.jsx   choice after the call
  editor/EditorPage.jsx      video editor; ui/ has its screens
  editor/engine/model.js     every edit (split, trim, move...)
  editor/engine/compose.js   draws one moment, for the preview and the export
  editor/engine/mixer.js     mixes the sound, for the preview and the export
  editor/engine/editor.worker.js  reads files and exports, off the page
  editor/recordings.js       keeps a copy of call recordings for the editor
  lib/callAudio.js           plays everyone's sound (volume, mute, speaker)
  lib/wideStage.js           16:9 recording: everyone's video to the worker that draws and encodes
  lib/wideRecorder.js        16:9 recording: picture and sound into an MP4 file
  lib/tabCapture.js          the older 16:9 way: captures the videos in this tab
  lib/formatRecorder.js      one recording: MediaRecorder and download
```

## Reactions

The Chat tab has two modes, for each person separately. In **React**, an emoji floats over everyone's videos with a short
sound. In **Chat** (the default), it is sent as a normal chat message. While the host records, nobody sees or hears floating
reactions. The host's settings button (Chat tab) opens **Reaction settings**: turn either mode off, let only the host react,
block single participants, and include the chat in recordings (normally off). The settings are saved with the room in the
host's browser, and the host's app checks every reaction against them (at most one per person every 300 ms). The code is in `src/features/reactions/`.

### Host Specials

**Specials** in the same place (host only) opens large effects for everyone: food, celebrations, surprises, a storm and heavy rain,
two dancers, and 33 emotions with a drawn boy. Each one appears once over the whole stage, with a banner and a short gold glow on the
host's tile. They work whatever the reaction settings are, also during a recording, and are never in the video. Someone with their
sound off sees them without sound. With "reduce motion" turned on in the system, nothing shakes or flashes, and there are fewer
sparks and less rain. Only the host's app can send them; the same message from a participant is ignored.

The code is in `src/features/specials/`: `specials.js` has the list, `Character.jsx` the drawings (one line per emotion), and
`sounds.js` every sound in one table. All sounds are made in the browser; to use a recording, put its address into that table.

## Flip camera
- **Flip camera** is next to the camera button (phones: in **More**). It appears once the camera was on and the device has more than one camera. Everyone may use it.
- Phones and tablets change between front and back, laptops go through their cameras. Only the video track changes; the connection, mic, chat and layout stay.
- You see your front camera like a mirror, but not your back camera. Others never see a mirrored picture.
- If the other camera does not work, the old one goes on and a message offers **Try again**. Most phones can open only one camera at a time, so there the old one is stopped first and opened again if needed.

## Filters
- The host has a **Filters** button (phones: in **More**) with two parts: **Who can use filters** (Allowed or Blocked for each person, **Allow all**, **Block all**) and the host's own filters. At first nobody is allowed. Allow all is for everyone who is in the call now.
- A participant sees the button only while allowed. Blocking someone hides the button and removes their filter at once.
- **How the permission is enforced:** the host's app keeps everyone's filter and sends it with the member list, and each app draws only what is in that list (`src/features/filters/rules.js`). So an edited app cannot put a filter on anyone. Like any video app, this cannot stop someone from changing their own camera picture with another program.
- Filters are drawn by the device that **shows** the video. The video that is sent, its quality and its data use do not change.
- **Recordings:** filters are in the 16:9 and 9:16 recordings. **Show filters in recordings** in the host's panel turns that off, also during a recording.
- **Blur background** is different: it is made on the person's own computer before sending, so nobody gets the clear background, and it is always in the recording. It is offered only on strong computers with Chrome or Edge. When it pauses, the clear background can be seen again.
- **Slow devices:** filters first work at a smaller size. Below 20 pictures per second for more than 3 seconds they pause on that device, with a message. Choosing a filter tries again. Blur background is then no longer offered in that tab.
- Sunglasses and the party hat have a fixed place; they do not follow the face.

## Enhance pack and Natural pack 2

- Two more tabs in the **Filters** window: 20 looks (10 cinematic, 10 for the skin) and 17 natural corrections, each with an **Intensity** from 0 to 100. One from each pack at a time; also together with the other filters. The limit at 100 is fixed in `src/features/looks/shaders.js`.
- **Host control:** the same list **Who can use filters**. In the tabs also a line for each participant, **Turn off Enhance and Natural for everyone** (chosen looks are hidden and come back when it is on again) and the two colors of **Gradient tint**. The rules run in the host's app (`src/features/looks/rules.js`).
- **Where it is made:** once, on the person's own device, before the video is sent, with the same size and quality settings. Nothing goes to a server.
- **Devices:** all browsers with WebGL 2, also iPhone. Fast devices with Chrome or Edge find the face and person, so skin looks change only the skin. Other devices get everything, with those looks marked **Basic**: gentle, on the whole picture. Weak devices (under 4 processor threads or 4 GB) get the 20 looks and 5 of the corrections; a button explains why.
- **Too slow:** under 20 pictures per second for 3 seconds because of the device, and the packs stop with a message. When the call needs the power, they stop after the background and the AR filter.
- **Recordings:** they look like the call. With **Show filters in recordings** off, the packs are off for everyone **while recording, in the call too**, and come back afterwards.
- To add a look: a line in `src/features/looks/list.js`, its drawing in `shaders.js` and a small picture in `public/looks`.

## AR filters

- In the **Filters** window, tab **AR filters**: 26 filters in 7 groups that follow the face. One at a time per person, with an **Intensity** from 0 (nothing) to 100. Face shape changes are at most 20 percent, also at 100. All drawings are our own code (`src/features/ar/art.js`, `painter.js`).
- **Host control:** the same list **Who can use filters** as for the other filters. In the tab also **Turn off AR for everyone** (the host too; filters do not come back by themselves) and **Highest intensity** for each allowed person. The rules run in the host's app (`src/features/ar/rules.js`), so the app of a blocked person cannot turn one on. Like any video app, this cannot stop someone from changing their own camera picture with another program.
- **Where it is made:** once, on the person's own device, in a worker, before the video is sent. Nobody else's device has extra work, and no picture goes to a server. It can be used together with a background and a Fun filter.
- **Recordings:** AR filters are in them. With **Show filters in recordings** off, AR filters are off for everyone **while recording, in the call too**, and come back afterwards.
- **Devices:** Chrome and Edge. Computers need 4 processor threads, phones and tablets 8, and 4 GB of memory for all 26. Weaker devices get the 13 that only need a few points of the face; a button explains why the others are missing.
- **Too slow:** below 15 pictures per second for 3 seconds the filter stops with a message. When the call needs the power, the background stops first, then the AR filter, with a pause between them.
- **Reactions** (smile, wide eyes, raised eyebrows) start when the expression begins, then wait at least 1.6 seconds. Wide eyes are compared with the person's normal eyes, so it needs a few seconds first.
- To add a filter: a line in `src/features/ar/list.js` and a drawing in `art.js`. The face is found with Google's MediaPipe models in `public/vision` (Apache 2.0).

## Backgrounds

- **Background** in the bar (phones: in **More**) puts a scene or **Blur** behind the person. The host sees **Who can change background** (Allowed or Blocked for each person, **Allow all**, **Block all**); at first nobody is allowed, and others do not see the button.
- **How the permission is enforced:** as with filters, in the host's app (`src/features/backgrounds/rules.js`). The app of a blocked person cannot turn one on, and blocking brings the normal camera back at once. Like any video app, this cannot stop someone from changing their own camera picture with another program.
- **Where it is made:** on the person's own device, in a worker (`background.worker.js`), before the video is sent. No picture goes to a server and nobody receives the real room. Size, quality and data use of the call stay the same. Filters are drawn on top as before. While a background is on, the filter "Blur background" waits.
- **Devices:** Chrome and Edge. Computers with at least 4 processor threads and 4 GB of memory get the scenes; phones and weaker computers get Blur. Firefox, Safari and iPhones cannot do it; there the panel says so.
- **Too slow:** below 15 pictures per second for 3 seconds, or when the call or the filters need the power, the background is the first thing to stop, with the message "Background paused to keep the video smooth."
- **Recordings:** backgrounds are in the recordings. If the host turns **Show backgrounds in recordings** off, everyone sends the normal camera **while recording, so the real room is visible in the call too**; the people concerned get a message. The background comes back afterwards.
- **Scenes:** our own drawings in `public/backgrounds` (5 to 43 KB each; only the chosen one is loaded), small ones in `public/backgrounds/small`. To add one, add both files and a line in `src/features/backgrounds/list.js`.
- The person is found with Google's MediaPipe models in `public/vision` (Apache 2.0): the wide one on computers, the square one on phones. It runs on the processor, because preparing the graphics chip stopped all videos for about 5 seconds.

## Channel badge

The host can put a YouTube channel name and logo on every tile: side panel > People > **Channel badge**.
Until a name is typed, the host sees an example badge that is never recorded.
Only the host sees it, and it is part of the host's 16:9 and 9:16 recordings. Nothing about it is sent to
participants. The settings are saved for each room in the host's browser, and a new room starts with the last ones.
Show or hide, the name and the logo are locked while recording. In recordings the badge moves inwards on tiles at the
edge of the video, so cutting the edges off does not remove it.

## Record class

"Record class" on the start screen records your screen with your camera in a corner. It is separate from the interview room: all its code is in `src/features/class-recording/`, with its own streams, recorder and text.

- Works in Chrome and Edge on a computer. Phones cannot share their screen from a browser.
- The video is 1920x1080 WebM (VP9, 10 Mbps), or MP4 (H.264) if the browser can record it. It stays on this computer; download it before leaving the page.
- Sound: your mic, plus the sound of the shared tab when you share a browser tab with tab audio on. The mic is off at the start; the app asks before it records without voice.
- Before recording it checks the speed of the computer for a few seconds. A slow computer records in 1280x720 instead of freezing, and a message says so.
- If the tab is closed during a class, "Record class" offers to restore it next time in the same browser.
- To remove the button, build with `VITE_CLASS_RECORDING=off`.
