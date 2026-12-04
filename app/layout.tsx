import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "InternBridge — Recruit tomorrow's talent", template: "%s · InternBridge" },
  description: "Connect companies with verified student talent. Post internships, search performance-rated candidates and hire faster.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Suspense
          fallback={<div className="flex flex-1 items-center justify-center text-sm text-muted">Loading…</div>}
        >
          {children}
        </Suspense>
      </body>
    </html>
  );
}
