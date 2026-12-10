import { Schibsted_Grotesk, Source_Serif_4, Caveat, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import ToastContainer from "@/components/Toast";
import OnboardingModal from "@/components/OnboardingModal";

const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-body",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-hand",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata = {
  title: "Hire.IQ — Interview Practice & Marked Answer Debriefs",
  description:
    "Practice technical and behavioral interviews with rubric-based 0-10 scoring, code workspace, and voice support.",
};

const clerkAppearance = {
  variables: {
    colorPrimary: "#1F4FD8",
    colorText: "#111827",
    colorTextSecondary: "#4B5563",
    colorBackground: "#FFFFFF",
    colorInputBackground: "#FFFFFF",
    colorInputText: "#111827",
    fontFamily: "var(--font-body), Georgia, serif",
    fontFamilyButtons: "var(--font-heading), -apple-system, BlinkMacSystemFont, sans-serif",
    borderRadius: "4px",
  },
};

export default function RootLayout({ children }) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <html
        lang="en"
        className={`${schibsted.variable} ${sourceSerif.variable} ${caveat.variable} ${ibmMono.variable} h-full antialiased`}
      >
        <body className="min-h-full flex flex-col">
          {children}
          <ToastContainer />
          <OnboardingModal />
        </body>
      </html>
    </ClerkProvider>
  );
}
