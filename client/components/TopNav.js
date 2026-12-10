"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, UserButton, SignInButton } from "@clerk/nextjs";
import { BrainCircuit, User, MessageSquare } from "lucide-react";

export function RadialSpikeMark({ size = 20, color = "var(--ink)" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2V22M2 12H22M4.92893 4.92893L19.0711 19.0711M4.92893 19.0711L19.0711 4.92893" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export default function TopNav() {
  const pathname = usePathname();
  const { isSignedIn, isLoaded } = useAuth();

  const navItems = [
    { label: "Interview Simulator", href: "/", icon: MessageSquare },
    { label: "AI Career Mentor", href: "/mentor", icon: BrainCircuit },
    { label: "Candidate Profile", href: "/profile", icon: User },
  ];

  return (
    <header style={{
      height: 64,
      backgroundColor: "var(--sheet)",
      borderBottom: "1px solid var(--rule)",
      position: "sticky",
      top: 0,
      zIndex: 50,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "0 24px",
    }}>
      {/* Brand logo & wordmark */}
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
          <RadialSpikeMark size={22} color="var(--ink)" />
          <span className="font-heading" style={{
            fontSize: 20,
            fontWeight: 700,
            color: "var(--ink)",
            letterSpacing: "-0.02em",
          }}>
            Hire.<span style={{ color: "var(--pen-blue)" }}>IQ</span>
          </span>
        </Link>

        {/* Navigation links */}
        <nav style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="font-ui"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "8px 14px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: 14,
                  fontWeight: 500,
                  textDecoration: "none",
                  backgroundColor: isActive ? "var(--paper)" : "transparent",
                  color: isActive ? "var(--ink)" : "var(--ink-soft)",
                }}
              >
                <Icon size={15} color={isActive ? "var(--pen-blue)" : "var(--ink-soft)"} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Right controls cluster */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>


        {/* User Auth */}
        {isLoaded && (
          isSignedIn ? (
            <UserButton afterSignOutUrl="/" />
          ) : (
            <SignInButton mode="modal">
              <button className="btn-primary" style={{ height: 36, padding: "0 16px", fontSize: 13 }}>
                Sign In
              </button>
            </SignInButton>
          )
        )}
      </div>
    </header>
  );
}
