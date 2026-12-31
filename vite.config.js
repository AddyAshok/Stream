import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/** Stops a build with half-filled settings; a missing TURN server is only a warning. */
function checkEnv(env) {
  const { VITE_TURN_URLS: urls, VITE_TURN_USERNAME: user, VITE_TURN_CREDENTIAL: password, VITE_TURN_CREDENTIALS_URL: address, VITE_PEER_SERVER: peer } = env;
  if ([urls, user, password].some(Boolean) && ![urls, user, password].every(Boolean)) {
    throw new Error("TURN settings are incomplete: set VITE_TURN_URLS, VITE_TURN_USERNAME and VITE_TURN_CREDENTIAL together in .env");
  }
  const badUrl = (urls || "").split(",").map((u) => u.trim()).find((u) => u && !/^turns?:/.test(u));
  if (badUrl) throw new Error(`VITE_TURN_URLS: "${badUrl}" must start with turn: or turns:`);
  for (const [name, value] of [["VITE_TURN_CREDENTIALS_URL", address], ["VITE_PEER_SERVER", peer]]) {
    if (value && !/^https:\/\/|^http:\/\/localhost/.test(value)) throw new Error(`${name} must start with https://`);
  }
  if (!urls && !address) {
    console.warn("\nWARNING: no TURN server is set (.env). People on strict office Wi-Fi or mobile networks may not be able to join. See .env.example.\n");
  }
}

export default defineConfig(({ mode, command }) => {
  if (command === "build") checkEnv(loadEnv(mode, process.cwd(), "VITE_"));
  return {
    // Relative paths, taaki dist folder kisi bhi static host par bina setup ke chale.
    base: "./",
    plugins: [react()],
  };
});
