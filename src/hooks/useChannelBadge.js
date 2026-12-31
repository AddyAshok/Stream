import { useEffect, useState } from "react";
import { cleanBadge, loadBadge, paintBadge, saveBadge } from "../lib/channelBadge.js";

/** Host only. badge is null for participants, while hidden, and while there is no name or logo. */
export function useChannelBadge(roomId, isHost) {
  const [settings, setSettings] = useState(() => (isHost ? loadBadge(roomId) : null));
  const [picture, setPicture] = useState(null);

  useEffect(() => {
    if (!settings) return;
    let isOld = false;
    paintBadge(settings).then((made) => !isOld && setPicture(made), () => {});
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
