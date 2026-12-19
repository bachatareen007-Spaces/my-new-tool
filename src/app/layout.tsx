import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stick-Figure Shorts Studio",
  description: "Generate viral stick-figure science & story Shorts with Remotion",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
