import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Soundistilled", template: "%s | Soundistilled" },
  description: "Professional sound equipment, installation and event sound in Lagos, Nigeria.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
