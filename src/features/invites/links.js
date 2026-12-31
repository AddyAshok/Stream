/** The same link for everyone: whoever opens it asks to join, and the host lets them in. */
export const roomLink = (roomId) => `${window.location.origin}${window.location.pathname}?r=${roomId}`;

const message = (link) => `You are invited to a video interview. Open this link to ask to join: ${link}`;

/** Digits with the country code, "" for an empty field, or null when it cannot be a number. */
export function cleanPhone(text) {
  if (!text.trim()) return "";
  const digits = text.replace(/[\s().-]/g, "").replace(/^(\+|00)/, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
export const cleanEmail = (text) => (!text.trim() ? "" : /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(text.trim()) ? text.trim() : null);

/** Without a number, WhatsApp asks whom to send it to. */
export const whatsappUrl = (phone, link) => `https://wa.me/${phone}?text=${encodeURIComponent(message(link))}`;
export const emailUrl = (email, link) => `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Video interview invitation")}&body=${encodeURIComponent(message(link))}`;
