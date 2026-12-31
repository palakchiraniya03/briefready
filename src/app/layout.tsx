import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const font = Schibsted_Grotesk({ variable: "--font-app", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BriefReady: turn a client message into a clear brief",
  description:
    "Paste a client's project request. See what is confirmed, unclear or missing, edit a draft brief and copy the questions to ask.",
};

export const viewport: Viewport = { themeColor: "#ffe04d", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
