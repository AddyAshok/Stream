# Video Interview

Interviewer aur candidate ke beech live video interview ka web app. React 18 + Vite + PeerJS. Koi backend, database ya environment variable nahi chahiye.

Features: host login, barabar video tiles, chat, private notes, screen share, focus mode, full screen, spotlight, poori meeting ki recording (.webm).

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

## Testing (do browser windows: ek host, ek candidate)

1. Window 1 (host): app kholo, password daalo, naam likho, **Create interview room** dabao aur camera/mic allow karo. Status **Waiting** hoga.
2. **Link copy karo** dabao.
3. Window 2 (candidate): link kholo, naam likho, **Join karo** dabao. Dono mein **Connected** aur do barabar tiles aane chahiye.
4. Check karo: chat, notes (sirf host), mic band karne par tile ka nishaan, screen share, **Spotlight host**, **Hide UI** (Escape se wapas), **Full screen**, recording, aur **Call khatam karo**.

Dono windows ek hi browser ki rakho; alag browsers mein camera "busy" aa sakta hai. Echo aaye to ek window ka mic band karo. Asli test do alag devices aur networks par karo.

## View options

- **Hide UI** (host): sirf videos dikhte hain. Mouse hilane ya tap karne par controls aate hain. Escape ya **Show UI** se sab wapas.
- **Spotlight host** (host): dono logon ko sirf host ka tile bada dikhta hai. **Equal tiles** se wapas.
- **Full screen**: dono ke liye. iPhone par nahi chalta.

## Recording kaise kaam karti hai

- Ek chhupe canvas par dono tiles side by side draw hote hain (30 fps tak) aur dono ka audio mix hota hai. Isliye chat, buttons ya spotlight recording mein nahi aate.
- Shuru karte waqt ek chhota speed test hota hai (lagbhag 1 second tak): tez computer par 1920x1080, warna 1280x720.
- Format VP9 (na ho to VP8) + Opus. Doosri taraf banner dikhta hai.
- Stop karne ya call khatam hone par `interview-DATE_TIME.webm` download hoti hai.
- Recording mein halka noise filter lagta hai. Band karne ke liye `src/config.js` mein `noiseFilter: false` karo.

## Limitations

- **Free PeerJS server:** connection jodne ke liye public PeerJS server use hota hai. Uske chalne ki koi guarantee nahi. Judne ke baad video, audio aur chat seedha dono browsers ke beech jaate hain.
- **TURN server:** `openrelay.metered.ca` 30 December 2026 ko test mein kaam nahi kar raha tha. TURN ke bina kuch networks (office firewall, kuch mobile networks) par call nahi judegi. Fix: apna TURN server `src/config.js` ke `ICE` mein daalo aur dobara build karo.
- **Recording sirf local device par:** file usi ke computer par download hoti hai jisne record kiya, aur tab tak browser ki memory mein rehti hai. Beech mein tab band ya crash hua to recording chali jayegi. Chrome ya Edge use karo; kuch players mein `.webm` ki length ya seek bar sahi nahi dikhti.
- **Noise cancellation** browser aur device par depend karti hai. App sirf request karta hai; har jagah asar alag hoga. Headphones se sabse accha result milta hai.
- **Video quality:** 720p/30 fps aur 2.5 Mbps tak maangi jaati hai. Kamzor camera, internet ya CPU par browser use khud kam kar deta hai.
- **Notes** sirf usi browser mein save hote hain. Zaroori notes download kar lo.
- **Refresh karne par call khatam** ho jaati hai. Dono log **Dobara join karo** se wapas aa sakte hain.
- **Room ka password nahi hai:** jiske paas candidate link hai wo join kar sakta hai. Link sirf candidate ko bhejo.
- Ek room mein ek hi candidate. Screen share mobile browsers par aam taur par nahi chalta.

## Code structure

```
src/
  config.js          password, video quality, recording aur ICE settings
  App.jsx            query params aur login se screen chunta hai
  components/        UI (LoginScreen, SetupScreen, RoomScreen, VideoTile, ChatPanel, NotesPanel, Controls, ...)
  hooks/             camera/mic, call, screen share, recording, view mode, timer
  lib/peerSession.js PeerJS connection logic
  lib/meetingCanvas.js, audioMix.js, pickRecordingSize.js  recording
  lib/videoQuality.js  codec aur bitrate
  styles.css
```
# Stream
