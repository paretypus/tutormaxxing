import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const figtree = localFont({
  src: [
    {
      path: "./fonts/figtree-latin.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./fonts/figtree-latin-ext.woff2",
      weight: "400 700",
      style: "normal",
    },
  ],
  variable: "--font-figtree",
  display: "swap",
});

const jakarta = localFont({
  src: [
    {
      path: "./fonts/plus-jakarta-sans-latin.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./fonts/plus-jakarta-sans-latin-ext.woff2",
      weight: "400 700",
      style: "normal",
    },
  ],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SHINE Tutoring",
    template: "%s | SHINE Tutoring",
  },
  description: "SHINE Tutoring programme management",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${jakarta.variable}`}>
      <body className={figtree.className}>{children}</body>
    </html>
  );
}
