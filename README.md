# Video Interview

Interviewer aur candidate ke beech live video interview ka web app. React 18 + Vite + PeerJS. Koi backend, database ya environment variable nahi chahiye.

Features: video/audio call, chat, private notes, screen share, recording (.webm).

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

## Netlify Drop par deploy

1. `npm run build` chalao (ya project ke saath diya hua `dist` folder use karo).
2. <https://app.netlify.com/drop> kholo aur login karo, taaki site aapke account mein bani rahe.
3. Poora `dist` folder page par drag karo.
4. Mila hua `https://...` link kholo aur room banao.

Camera aur mic sirf HTTPS ya `localhost` par chalte hain. Netlify HTTPS khud deta hai.

## Testing (do browser tabs)

1. Tab 1: app kholo, naam daalo, **Interview room banao** dabao, camera/mic allow karo. Status **Waiting** hoga.
2. **Link copy karo** dabao.
3. Tab 2: link kholo, candidate ka naam daalo, **Join karo** dabao. Dono tabs mein **Connected** aana chahiye.
4. Check karo: chat (Enter se), notes (sirf Tab 1 mein), screen share, recording (doosri taraf banner aur `.webm` download), aur **Call khatam karo**.

Ek hi computer par echo aaye to ek tab ka mic band karo ya headphones lagao. Asli test do alag devices aur do alag networks (jaise WiFi aur mobile data) par karo.

## Limitations

- **Free PeerJS server:** connection jodne ke liye public PeerJS server use hota hai. Uske chalne ki koi guarantee nahi. Judne ke baad video, audio aur chat seedha dono browsers ke beech jaate hain.
- **TURN server:** `openrelay.metered.ca` 30 December 2026 ko test mein kaam nahi kar raha tha. TURN ke bina kuch networks (office firewall, kuch mobile networks) par call nahi judegi. Fix: apna TURN server `src/lib/config.js` ke `ICE` mein daalo aur dobara build karo.
- **Recording sirf local device par:** file usi ke computer par download hoti hai jisne record kiya. Usmein doosre person ka video aur dono ka audio hota hai. Chrome ya Edge use karo; kuch players mein `.webm` ki length ya seek bar sahi nahi dikhti.
- **Notes** sirf usi browser mein save hote hain. Zaroori notes download kar lo.
- **Refresh karne par call khatam** ho jaati hai. Dono log **Dobara join karo** se wapas aa sakte hain.
- **Room ka password nahi hai:** jiske paas link hai wo join kar sakta hai, aur link mein `&h=1` jodkar interviewer bhi ban sakta hai. Link sirf candidate ko bhejo.
- Ek room mein ek hi candidate. Screen share mobile browsers par aam taur par nahi chalta.

## Code structure

```
src/
  App.jsx            query params se screen chunta hai
  components/        UI (SetupScreen, RoomScreen, VideoTile, ChatPanel, NotesPanel, Controls, ...)
  hooks/             camera/mic, call, screen share, recording, timer
  lib/peerSession.js PeerJS connection logic
  lib/config.js      ICE servers aur timeouts
  styles.css
```
# Stream
