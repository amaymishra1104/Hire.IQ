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

export default function RootLayout({ children }) {
  return (
    <ClerkProvider>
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
