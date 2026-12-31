import { useEffect, useState } from "react";
import { cleanBadge, loadBadge, paintBadge, saveBadge } from "../lib/channelBadge.js";
import { STR } from "../strings.js";

/**
 * Host only. badge is null for participants and while hidden. Without a name and logo it is only an
 * example (isExample) that shows the host where the badge goes; it must not get into a recording.
 */
export function useChannelBadge(roomId, isHost) {
  const [settings, setSettings] = useState(() => (isHost ? loadBadge(roomId) : null));
  const [picture, setPicture] = useState(null);

  useEffect(() => {
    if (!settings) return;
    let isOld = false;
    const isExample = !settings.name.trim() && !settings.logo;
    const look = isExample ? { ...settings, name: STR.channelBadge.example } : settings;
    paintBadge(look).then((made) => !isOld && setPicture(made && { ...made, isExample }), () => {});
    return () => {
      isOld = true;
    };
  }, [settings?.name, settings?.logo, settings?.background, settings?.color, settings?.shape]);

  function change(patch) {
    const next = cleanBadge({ ...settings, ...patch });
    setSettings(next);
    saveBadge(roomId, next);
  }

  return { settings, change, badge: settings?.show && picture ? { ...settings, ...picture } : null };
}
