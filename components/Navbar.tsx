"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Droplets,
  House,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Mic,
  Sprout,
  X,
} from "lucide-react";
import { useAuth } from "@hooks/useAuth";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/crops", label: "Crops", icon: Sprout },
  { href: "/irrigation", label: "Irrigation", icon: Droplets },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/voice", label: "Voice", icon: Mic },
] as const;

export default function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  // close the sheet on navigation
  useEffect(() => setOpen(false), [pathname]);

  // Escape closes and returns focus to the trigger
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const links = NAV_ITEMS.map(({ href, label, icon: Icon }) => (
    <Link
      key={href}
      href={href}
      className="nav__link"
      aria-current={isActive(href) ? "page" : undefined}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden />
      {label}
    </Link>
  ));

  return (
    <header className="nav">
      <nav className="nav__bar" aria-label="Main">
        <Link href="/" className="nav__brand" aria-label="Sprout home">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-sprout text-ink">
            <Sprout size={20} strokeWidth={2} aria-hidden />
          </span>
          Sprout
        </Link>

        <div className="nav__links">{links}</div>

        {isAuthenticated ? (
          <button
            type="button"
            className="icon-btn"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={18} strokeWidth={1.75} aria-hidden />
          </button>
        ) : (
          <Link href="/#sign-in" className="btn btn--sprout !min-h-[40px] !px-4">
            <LogIn size={16} strokeWidth={2} aria-hidden />
            Sign in
          </Link>
        )}

        <button
          ref={menuBtnRef}
          type="button"
          className="icon-btn nav__menu-btn"
          aria-expanded={open}
          aria-controls="nav-sheet"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? (
            <X size={18} strokeWidth={1.75} aria-hidden />
          ) : (
            <Menu size={18} strokeWidth={1.75} aria-hidden />
          )}
        </button>
      </nav>

      {open && (
        <div id="nav-sheet" className="nav__sheet lg:hidden">
          {links}
        </div>
      )}
    </header>
  );
}
