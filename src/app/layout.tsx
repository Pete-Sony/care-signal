import type { Metadata, Viewport } from "next";
import Link from "next/link";

import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";

import "./globals.css";

export const metadata: Metadata = {
  title: "CareSignal — Recovery support when words are hard",
  description:
    "Zero-typing, two-sided recovery communication for individuals and caregivers.",
  applicationName: "CareSignal",
  manifest: "/manifest.webmanifest",
  icons: [{ rel: "icon", url: "/icon.svg", type: "image/svg+xml" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5efe4",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <header className="site-header">
          <Link className="brand" href="/" aria-label="CareSignal home">
            <span className="brand-mark" aria-hidden="true">
              C
            </span>
            <span>
              CareSignal
              <small>Individual + caregiver coordination</small>
            </span>
          </Link>
          <span className="jurisdiction">India reference · 112</span>
        </header>
        {children}
        <footer className="site-footer">
          <p>
            CareSignal is a competition concept and communication aid—not a
            medical device, clinical service, or substitute for emergency care.
          </p>
          <p>No account · No passive monitoring · No automatic messages</p>
        </footer>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
