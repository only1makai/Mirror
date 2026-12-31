"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Five tabs, on the bottom on a phone and down the side on a laptop (the
// switch is CSS only, see .tabbar). `match` lists every route that belongs to
// a tab, so a page with no tab of its own still shows where you are.
const TABS = [
  {
    href: "/",
    label: "Today",
    match: ["/", "/goal"],
    icon: "M4 12.5l5 5L20 6.5",
  },
  {
    href: "/capture",
    label: "Scan",
    match: ["/capture", "/reading", "/spot"],
    icon: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 9a3 3 0 100 6 3 3 0 000-6z",
  },
  {
    href: "/look",
    label: "Your look",
    match: [
      "/look",
      "/you/hair",
      "/you/barber",
      "/you/beard",
      "/you/shape",
      "/you/brows",
      "/you/glasses",
      "/you/teeth",
    ],
    icon: "M8 7a2.5 2.5 0 10-5 0 2.5 2.5 0 005 0zM8 17a2.5 2.5 0 10-5 0 2.5 2.5 0 005 0zM7.7 8.4L20 17M7.7 15.6L20 7",
  },
  {
    href: "/you",
    label: "You",
    match: ["/you", "/account"],
    icon: "M12 4a4 4 0 100 8 4 4 0 000-8zM4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5",
  },
  {
    href: "/compare",
    label: "Progress",
    match: ["/compare"],
    icon: "M4 5h7v14H4zM13 5h7v14h-7z",
  },
];

export default function TabBar() {
  const path = usePathname();
  // Your look's pages live under /you, so the longest match wins.
  const current = TABS.flatMap((t) => t.match.map((m) => ({ t, m })))
    .filter(({ m }) => path === m || (m !== "/" && path.startsWith(`${m}/`)))
    .sort((a, b) => b.m.length - a.m.length)[0]?.t;
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => {
        const active = t === current;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={active ? "active" : ""}
            aria-current={active ? "page" : undefined}
          >
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={t.icon} />
            </svg>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
