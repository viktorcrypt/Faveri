import type { Metadata } from "next";
import { SiteChrome } from "@/components/SiteChrome";
import { Providers } from "@/app/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Faveri",
  description: "Launch, verify, and manage user-owned onchain contracts through a guided Arc USDC workflow."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteChrome />
          {children}
        </Providers>
      </body>
    </html>
  );
}
