"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, UserButton, SignInButton } from "@clerk/nextjs";

export default function TopNav() {
  const pathname = usePathname();
  const { isSignedIn, isLoaded } = useAuth();

  const navItems = [
    { label: "Practice", href: "/" },
    { label: "Mentor", href: "/mentor" },
    { label: "Profile", href: "/profile" },
  ];

  return (
    <header style={{
      minHeight: 64,
      backgroundColor: "var(--sheet)",
      borderBottom: "1px solid var(--rule)",
      position: "sticky",
      top: 0,
      zIndex: 50,
    }}>
      <div
        className="nav-container"
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div className="nav-brand-group" style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <Link
            href="/"
            className="font-heading"
            style={{
              textDecoration: "none",
              fontSize: 21,
              fontWeight: 700,
              color: "var(--ink)",
              letterSpacing: "-0.02em",
              padding: "8px 0",
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            Hire.<span style={{ color: "var(--pen-blue)" }}>IQ</span>
          </Link>

          <nav aria-label="Main navigation" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="font-ui nav-link-item"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    minHeight: 44,
                    padding: "8px 12px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: 14,
                    fontWeight: isActive ? 600 : 500,
                    textDecoration: "none",
                    backgroundColor: isActive ? "var(--paper)" : "transparent",
                    color: isActive ? "var(--ink)" : "var(--ink-soft)",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          {isLoaded && (
            isSignedIn ? (
              <UserButton afterSignOutUrl="/" />
            ) : (
              <SignInButton mode="modal">
                <button type="button" className="btn-primary nav-signin-btn" style={{ padding: "8px 16px" }}>
                  Sign in
                </button>
              </SignInButton>
            )
          )}
        </div>
      </div>
    </header>
  );
}
