export type NavIconName =
  | "home"
  | "calendar"
  | "user"
  | "days"
  | "check"
  | "more"
  | "book"
  | "users"
  | "pair"
  | "inbox";

const PATHS: Record<NavIconName, string> = {
  home: "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z",
  calendar: "M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16",
  user: "M12 8a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 12 8z M5 19.2c.8-3.4 3.4-5 7-5s6.2 1.6 7 5",
  days: "M4 5h16v15H4z M8 3v4 M16 3v4 M8 14h8",
  check: "M5 12.5 9.5 17 19 7.5",
  more: "",
  book: "M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5z M5 5.5v16",
  users: "M9 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M4 19c.6-3 2.6-4.5 5-4.5S13.4 16 14 19 M17 9a2.4 2.4 0 1 0 0-4.8A2.4 2.4 0 0 0 17 9z M16.2 14.6c1.8.3 3.2 1.6 3.8 4.4",
  pair: "M8 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M16 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M4.5 18c.5-2.4 2-3.6 3.5-3.6S11 15.6 11.5 18 M12.5 18c.5-2.4 2-3.6 3.5-3.6s3 1.2 3.5 3.6",
  inbox: "M4 13h4l2 3h4l2-3h4v6H4z M4 13 6.5 5h11L20 13",
};

export function NavIcon({ name }: { name: NavIconName }) {
  if (name === "more") {
    return (
      <svg className="app-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (name === "calendar" || name === "days") {
    return (
      <svg className="app-icon" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3v4M16 3v4" />
        {name === "calendar" ? <path d="M4 10h16" /> : <path d="M8 14h8" />}
      </svg>
    );
  }

  return (
    <svg className="app-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
