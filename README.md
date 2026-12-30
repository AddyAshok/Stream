# Video Interview

Interviewer-controlled live video interview ka web app, 6 logon tak. React 18 + Vite + PeerJS. Koi backend, database ya environment variable nahi chahiye.

Features: host login, invite aur approval, Start/End Meeting, interviewer mute, 1-6 logon ka layout, chat, private notes, screen share, focus mode, full screen, spotlight, poori meeting ki recording (.webm).

## Local run

Node.js 20.19+ ya 22.12+ chahiye.

```bash
npm install
npm run dev
```

Terminal mein dikhne wala URL kholo (aam taur par `http://localhost:5173`).

## Build

```bash
npm run build
```

Static files `dist` folder mein banti hain. Local check ke liye `npm run preview` chalao; `dist/index.html` par double-click karne se app nahi chalega.

## Host password badalna

1. `src/config.js` mein `HOST_PASSWORD` badlo.
2. `npm run build` chalao aur naya `dist` deploy karo.

Ye sirf basic gate hai, asli security nahi: password browser ko bheji gayi JavaScript mein hota hai aur koi bhi use nikaal sakta hai. Yahan aisa password mat rakho jo kahin aur bhi use hota ho. Candidate ko password nahi chahiye.

## Netlify Drop par deploy

1. `npm run build` chalao (ya project ke saath diya hua `dist` folder use karo).
2. <https://app.netlify.com/drop> kholo aur login karo, taaki site aapke account mein bani rahe.
3. Poora `dist` folder page par drag karo.
4. Mila hua `https://...` link kholo aur room banao.

Camera aur mic sirf HTTPS ya `localhost` par chalte hain. Netlify HTTPS khud deta hai.

## Meeting kaise chalti hai

| | Interviewer | Participant |
|---|---|---|
| Meeting start / end | Haan | Nahi |
| Invite, approve, hatana | Haan | Nahi |
| Doosron ko mute / unmute | Haan | Nahi |
| Recording, spotlight, notes | Haan | Nahi |
| Apna mic aur camera, screen share, chat | Haan | Haan (interviewer ke mute karne par mic band rehta hai) |
| Meeting chhodna | End Meeting | Leave Meeting |

- Har participant ka **apna invite link** hota hai. Ek link ek waqt par ek hi device par chalta hai.
- Meeting shuru hone se pehle aaye invited log lobby mein wait karte hain aur **Start Meeting** par apne aap jud jaate hain.
- Bina invite wale ko "You have not been invited to this interview." dikhta hai. Wo request bhej sakta hai, jise interviewer Approve ya Reject karta hai.
- Interviewer ko milakar maximum 6 log. Limit `src/config.js` mein hai.
- Unmute karne se participant ka mic sirf tab chalu hota hai jab usne khud use band na kiya ho.
- Interviewer refresh kare to meeting chalti rehti hai. 60 second tak wapas na aaye to participants apne aap bahar ho jaate hain.
- **End Meeting** ke baad wahi room dobara shuru nahi hota; naya room banao.

## Permissions kahan check hoti hain (zaroor padho)

App mein **koi backend server nahi hai**. Interviewer ka browser hi meeting ka authority hai (`src/lib/hostSession.js`):

- Invite, meeting status, 6 ki limit aur mute wahin check hote hain. Participant ka badla hua app bhi inhe bypass nahi kar sakta.
- Participants ke browser sirf interviewer ki bheji list wale logon se judte hain, aur mute kiye gaye insaan ki awaaz khud band rakhte hain.

Jo ye setup nahi rok sakta: host password JavaScript mein hota hai, isliye jise room id pata ho (har invite link mein hoti hai) aur jo password nikaal le, wo interviewer ke offline hone par uski jagah room khol sakta hai. Ise rokne ke liye asli server par login chahiye.

## Testing (do ya zyada browser windows)

1. Window 1 (host): app kholo, password daalo, naam likho, **Create interview room** dabao aur camera/mic allow karo. Status **Waiting** hoga.
2. Participant ka naam likh kar **Copy invite link** dabao.
3. Window 2: link kholo, naam likho, **Join** dabao. Lobby dikhni chahiye.
4. Window 1 mein **Start Meeting** dabao. Dono mein **Ongoing** aur dono videos aane chahiye.
5. Check karo: tile par **Mute**, doosra invite, link se `&i=...` hata kar kholna (invite wala message), chat, screen share, recording, aur **End Meeting**.

Saari windows ek hi browser ki rakho; alag browsers mein camera "busy" aa sakta hai. Echo aaye to ek window ka mic band karo. Asli test alag devices aur networks par karo.

## View options

- **Hide UI** (host): sirf videos dikhte hain. Mouse hilane ya tap karne par controls aate hain. Escape ya **Show UI** se sab wapas.
- **Spotlight host** (host): sabko sirf host ka tile bada dikhta hai. **Equal tiles** se wapas.
- **Full screen**: sabke liye. iPhone par nahi chalta.

## Recording kaise kaam karti hai

- Sirf interviewer record kar sakta hai. Ek chhupe canvas par saare tiles barabar layout mein draw hote hain (30 fps tak) aur sabka audio mix hota hai. Isliye chat, buttons ya spotlight recording mein nahi aate.
- Shuru karte waqt ek chhota speed test hota hai (lagbhag 1 second tak): tez computer par 1920x1080, warna 1280x720.
- Format VP9 (na ho to VP8) + Opus. Sab participants ko banner dikhta hai.
- Stop karne ya meeting khatam hone par `interview-DATE_TIME.webm` download hoti hai.
- Recording mein halka noise filter lagta hai. Band karne ke liye `src/config.js` mein `noiseFilter: false` karo.

## Limitations

- **Free PeerJS server:** connection jodne ke liye public PeerJS server use hota hai. Uske chalne ki koi guarantee nahi. Judne ke baad video, audio aur chat seedha browsers ke beech jaate hain.
- **TURN server:** `openrelay.metered.ca` 30 December 2026 ko test mein kaam nahi kar raha tha. TURN ke bina kuch networks (office firewall, kuch mobile networks) par call nahi judegi. Fix: apna TURN server `src/config.js` ke `ICE` mein daalo aur dobara build karo.
- **Recording sirf local device par:** file usi ke computer par download hoti hai jisne record kiya, aur tab tak browser ki memory mein rehti hai. Beech mein tab band ya crash hua to recording chali jayegi. Chrome ya Edge use karo; kuch players mein `.webm` ki length ya seek bar sahi nahi dikhti.
- **Noise cancellation** browser aur device par depend karti hai. App sirf request karta hai; har jagah asar alag hoga. Headphones se sabse accha result milta hai.
- **Video quality:** do logon mein 720p/30 fps aur 2.5 Mbps tak. Har browser baaki sabko alag video bhejta hai, isliye 4 ya zyada log hone par video 360p ho jaata hai. 6 logon ke liye sabke paas accha internet (lagbhag 3 Mbps upload) aur theek-thaak computer chahiye. Kamzor camera, internet ya CPU par browser use khud kam kar deta hai.
- **Notes** sirf usi browser mein save hote hain. Zaroori notes download kar lo.
- **Achanak connection toote** (crash, internet band) to us insaan ki seat lagbhag 15 second mein khaali hoti hai.
- **Invites interviewer ke browser mein save hote hain.** Interviewer usi browser se room khole.
- Screen share mobile browsers par aam taur par nahi chalta.

## Code structure

```
src/
  config.js          password, video quality, recording aur ICE settings
  App.jsx            query params aur login se screen chunta hai
  components/        UI (LoginScreen, SetupScreen, RoomScreen, VideoTile, ChatPanel, NotesPanel, Controls, ...)
  hooks/             camera/mic, call, screen share, recording, view mode, timer
  lib/meetingCanvas.js, audioMix.js, pickRecordingSize.js  recording
  lib/hostSession.js         meeting ki authority: invites, status, limit, mute
  lib/participantSession.js  participant ka connection aur reconnect
  lib/mesh.js                sabke beech video/audio; signaling.js: PeerJS server
  lib/tileLayout.js          1-6 tiles ka layout
  lib/videoQuality.js  codec aur bitrate
  styles.css
```
# Stream
