# W3.1 — App shell: layout, top nav, page container

**Phase:** P3
**Depends on:** W2.1, W2.2, W2.3, W2.4 (P2 complete)
**Parallel-safe within phase:** sole item

## Goal

Wrap the app in a polished, screen-shareable shell. After this item, every route renders inside a consistent layout with a top nav (brand mark + four links + theme toggle), and `<PageContainer>` is available for P4 pages to use as a standard wrapper.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 6, 7, 11)
- `docs/redesign/contracts.md` (C6 — app shell components)
- `src/app/layout.tsx` (existing — already has Inter + Fraunces fonts and ThemeProvider)
- `src/components/theme-provider.tsx` (existing — keep, includes `d` hotkey)
- `src/components/ui/sonner.tsx` (existing — Toaster lives here)

## Files this item creates / edits

- `src/app/layout.tsx` (edit — mount AppHeader + Toaster, wrap children in `<main>`)
- `src/components/app-header.tsx` (create — exports per C6)
- `src/components/page-container.tsx` (create — exports per C6)
- `src/components/theme-toggle.tsx` (create — small button using `next-themes`)

## Implementation notes

### `src/components/app-header.tsx`

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/bookings", label: "Bookings" },
  { href: "/pets", label: "Pets" },
  { href: "/rooms", label: "Rooms" },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  return (
    <header className="border-border bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="font-serif text-xl font-semibold tracking-tight"
        >
          Paw &amp; Parcel
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1">
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-muted-foreground hover:bg-secondary hover:text-foreground rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active && "bg-secondary text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="ml-2">
            <ThemeToggle />
          </div>
        </nav>
      </div>
    </header>
  );
}
```

### `src/components/page-container.tsx`

```tsx
import type { ReactNode } from "react";

export function PageContainer({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-foreground font-serif text-3xl font-semibold tracking-tight">
            {title}
          </h1>
          {description ? (
            <p className="text-muted-foreground mt-1 text-sm">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {children}
    </div>
  );
}
```

### `src/components/theme-toggle.tsx`

Use `next-themes` (already in deps). Show a sun/moon `lucide-react` icon. Toggle on click. Use a `<Button variant="ghost" size="icon">` from shadcn. Add `aria-label="Toggle theme"`.

> Naming gotcha: the theme provider already binds the `d` key to toggle theme — that's a power-user shortcut. The button is the discoverable surface.

### Edit `src/app/layout.tsx`

Mount the header and toaster inside the body. Final shape:

```tsx
import type { Metadata } from "next";
import { Inter, Fraunces } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AppHeader } from "@/components/app-header";
import { Toaster } from "@/components/ui/sonner";

const fontSans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const fontSerif = Fraunces({ subsets: ["latin"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "Paw & Parcel — Pet Hotel Manager",
  description: "Boutique pet hotel management",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fontSans.variable} ${fontSerif.variable} bg-background`}
    >
      <body className="min-h-dvh font-sans antialiased">
        <ThemeProvider>
          <AppHeader />
          <main>{children}</main>
          <Toaster richColors closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
```

> The brand "Paw & Parcel" is a suggestion — feel free to substitute, but pick one and use it consistently across all P4 / P5 deliverables.

## Acceptance criteria

- [x] `src/components/app-header.tsx` exports `AppHeader` matching C6
- [x] `src/components/page-container.tsx` exports `PageContainer` matching C6
- [x] `src/components/theme-toggle.tsx` renders a button with `aria-label="Toggle theme"` that toggles light/dark via `next-themes`
- [x] `src/app/layout.tsx` renders `<AppHeader />`, `<main>{children}</main>`, and `<Toaster />` inside `<ThemeProvider>`
- [x] Visiting `/` in `pnpm dev` shows the top nav with all four links; the active link has `aria-current="page"`
- [x] Clicking the theme toggle flips light/dark and persists across reload
- [x] No console errors on initial load
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes

## Out of scope

- Do **not** build the dashboard / bookings / pets / rooms page bodies — those are P4
- Do **not** add a sidebar — top nav only, per the brief's screenshots-friendly polish goal
- Do **not** add authentication — the brief explicitly excludes auth
- Do **not** modify `src/app/globals.css` or theme tokens — theme is fixed
- Do **not** remove the `d`-key hotkey in `theme-provider.tsx`
