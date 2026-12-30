import { useState } from "react";
import { cleanFit } from "../lib/tileLook.js";
import { readStore, writeStore } from "../lib/utils.js";

const KEY = "phone-fit";

/** This phone's own video style, remembered for the next meeting. */
export function usePhoneFit() {
  const [fit, setFit] = useState(() => cleanFit(readStore(KEY)));
  function change(mode) {
    writeStore(KEY, mode);
    setFit(mode);
  }
  return [fit, change];
}
