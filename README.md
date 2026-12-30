# Video Interview

Interviewer-controlled video meetings for up to 6 people, built with React 18, Vite and PeerJS. It is a static site: no backend, database or environment variables.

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
2. Invited people wait in the lobby until **Start Meeting**. People without an invite can only send a request, which the interviewer approves or rejects.
3. If the interviewer refreshes, the meeting continues. If they are gone for 60 seconds, everyone leaves. **End Meeting** disconnects everyone for good.

## Layout, spotlight and screen share

- **Equal grid:** every tile is 16:9 and exactly the same size. Laptop video fills its tile, cropped from the centre. An incomplete last row is centred.
- **Phones:** upright phone video is shown in full, never cut, in the middle of the same 16:9 tile, over a blurred copy of itself (the default). A phone held sideways fills the tile. Browsers that cannot blur show it on black instead.
- **Phone video style:** phone users have a small menu in the controls: **Blur** (default), **Letterbox** (on black) or **Crop** (fills the tile, cuts top and bottom). The choice is remembered on that phone, and everyone and the recording see the same look.
- **Turn-sideways hint:** a phone held upright shows a small banner suggesting landscape. It hides when the phone is turned; closing it with X hides it for the session.
- **Phone screens:** on a phone screen everyone fits without scrolling; chat is below the videos.
- **Spotlight** (on every tile) makes one person large and moves the others to a strip. It is personal: only your own view changes. **Unspotlight** goes back to the grid.
- **Share screen:** one person at a time. Everyone else sees the screen large, with "<Name> is sharing their screen", and the presenter's camera stays in the strip. The presenter sees the normal grid. The grid returns when sharing stops.
- **Full screen** above the shared screen works on desktop and mobile. On iPhone it fills the page instead of using the browser's full screen mode.
- **Screen audio** is sent when the browser offers it: in Chrome and Edge, share a tab and tick the audio option.

## Noise reduction

Always on, with no setting. The browser's echo cancellation, noise suppression and automatic gain are requested for everyone. The app then removes low rumble (below about 100 Hz) and evens out loud and quiet voices. If a browser does not support part of this, it is skipped silently. **How well noise is removed depends on the browser and the device.** Headphones give the best result.

## Recording and YouTube

- The interviewer presses **Start recording**; everyone sees a notice. The file `interview-DATE_TIME.webm` downloads when recording stops or the meeting ends.
- It contains all tiles, the shared screen if there is one, everyone's voice and the screen audio. Buttons and chat are never recorded.
- **People > Recording** has two options:
  - **Quality:** Auto runs a speed test of about a second and picks 1920x1080 or 1280x720. Choosing 1920x1080 on a slow computer can make the recording stutter.
  - **Record spotlight view:** the recording follows the interviewer's spotlight instead of the equal grid.
- **Upload to YouTube:** go to <https://studio.youtube.com>, choose **Create > Upload videos** and select the `.webm` file. It is already 16:9, so no conversion is needed. Get everyone's permission before publishing.
- To capture with another screen recorder, press **Hide UI**. The buttons disappear when the mouse is still.

## Testing with a laptop and a phone

The phone needs HTTPS, so test on the deployed site.

1. **Laptop:** open the site, log in, create a room and allow camera and mic. Create one invite and send that link to the phone.
2. **Phone:** open the link in Chrome (Android) or Safari (iPhone), enter a name and wait in the lobby.
3. **Laptop:** press **Start Meeting**. Both tiles should be the same size.
4. Upright, the phone tile should show a sharp person over a blurred background. Turn the phone sideways: the hint disappears and the video fills the tile without blur.
5. Share the laptop's screen. On the phone, press **Full screen** above it, then exit.
6. Press **Spotlight** on the phone. The laptop's view must not change.
7. Record for a minute, stop, and play the file.

Keep the devices apart or use headphones to avoid echo. Try the phone on mobile data as well: that is the harder network case. For a quick check on one computer, use several windows of the same browser.

## Where permissions are enforced

There is **no server**. The interviewer's browser is the authority (`src/lib/hostSession.js`): it checks invites, meeting status, the 6-person limit, mutes and who may present, so a modified participant app cannot skip them. Other participants connect only to people on the interviewer's list, and silence anyone the interviewer has muted.

What this cannot prevent: someone who has an invite link and extracts the host password could open the room as host while the interviewer is offline. Only a real login server fixes that.

## Known limits

- **Free PeerJS server:** used to connect people, without any uptime guarantee. After that, media and chat go directly between browsers.
- **TURN server:** `openrelay.metered.ca` was not working when tested on 30 December 2026. Without TURN, some office and mobile networks cannot connect. Put your own server in `ICE` in `src/config.js` and build again.
- **Mobile screen share:** phone browsers generally cannot share their screen. They can watch one.
- **Recordings are saved locally,** on the interviewer's computer only, and stay in browser memory until they are stopped. If the tab crashes, the recording is lost. Use Chrome or Edge. Some players show the wrong length for `.webm` files.
- **Upload speed:** everyone sends video directly to everyone else. Six people need about 3 Mbps upload each, and the presenter needs more. With 4 or more people, cameras are sent at 360p.
- **Lost connections:** after a crash or network loss, a seat becomes free in about 15 seconds.
- **Invites and notes** are stored in the interviewer's browser. Reopen the room in the same browser.

## Code

```
src/
  config.js                  password, quality, mic, recording and ICE settings
  App.jsx                    picks the screen from the URL and login state
  components/                UI
  hooks/                     camera/mic, meeting, screen share, spotlight, recording
  lib/hostSession.js         the meeting authority
  lib/participantSession.js  participant connection and reconnecting
  lib/mesh.js                camera and mic between everyone
  lib/screenLinks.js         screen share connections
  lib/tileLayout.js          layout maths for the screen and the recording
  lib/tileLook.js            how phone video sits in its tile
  lib/micProcessor.js        voice clean-up
  lib/meetingCanvas.js       recording picture (canvasTiles.js draws each tile)
```
