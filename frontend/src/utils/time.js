/** "just now", "5 min ago", "3 h ago", "Yesterday", "12 Dec". */
export function timeAgo(value, now = Date.now()) {
  const sec = Math.max(0, Math.floor((now - new Date(value).getTime()) / 1000));
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} h ago`;
  if (sec < 172800) return "Yesterday";
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export const clockTime = (minutes) => {
  const m = Math.round(minutes);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m} min`;
};
