/**
 * Small line icons drawn for this shop (Nix 2026-12-25: "Use icons alongside some buttons").
 * Icons are decoration only: they are hidden from screen readers and every button keeps its text
 * (on the speaker's Pause/Play button that text is visually hidden).
 */
export type IconName =
  | "cart"
  | "search"
  | "share"
  | "whatsapp"
  | "phone"
  | "mail"
  | "menu"
  | "filter"
  | "arrow"
  | "card"
  | "bank"
  | "pin"
  | "check"
  | "lock"
  | "user"
  | "speaker"
  | "mic"
  | "sliders"
  | "wrench"
  | "calendar"
  | "chat"
  | "room"
  | "pause"
  | "play";

const PATHS: Record<IconName, React.ReactNode> = {
  cart: (
    <>
      <path d="M3 4h2l2.4 11h10.2L20 7H6.3" />
      <circle cx="9" cy="19.5" r="1.4" />
      <circle cx="17" cy="19.5" r="1.4" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V4" />
      <path d="M8 8l4-4 4 4" />
      <path d="M5 12v7h14v-7" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z" />
      <path d="M9.2 8.6c0 3.3 2.9 6.2 6.2 6.2l1-1.6-2-1-1 .8a4.5 4.5 0 0 1-2.4-2.4l.8-1-1-2z" />
    </>
  ),
  phone: <path d="M6.6 3.5l2.6.4 1.2 4-2 1.4a12 12 0 0 0 6.3 6.3l1.4-2 4 1.2.4 2.6c0 1.2-1 2.1-2.2 2A16 16 0 0 1 4.5 5.7c-.1-1.2.8-2.2 2.1-2.2z" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3.5 6.5L12 13l8.5-6.5" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  filter: (
    <>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  card: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </>
  ),
  bank: <path d="M3 9l9-5 9 5M5 10v7M10 10v7M14 10v7M19 10v7M3 20h18" />,
  pin: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  speaker: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <circle cx="12" cy="14.5" r="3.6" />
      <circle cx="12" cy="7" r="1.6" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" />
    </>
  ),
  sliders: <path d="M6 3v18M12 3v18M18 3v18M4 15h4M10 8h4M16 13h4" />,
  wrench: <path d="M14.5 6.5a4 4 0 0 1 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 1-2-2zM15 4l2.5 2.5" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  room: <path d="M3 20V8l9-4 9 4v12M3 20h18M8 20v-6h8v6" />,
  pause: <path d="M8 5v14M16 5v14" />,
  play: <path d="M7 4.5v15l12-7.5z" />,
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      viewBox="0 0 24 24"
      width="1.15em"
      height="1.15em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
