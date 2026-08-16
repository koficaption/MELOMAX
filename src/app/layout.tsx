import type { Metadata } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import { AppProviders } from "@/components/providers";
import { COMPANY_NAME } from "@/lib/constants";
import "./globals.css";

const sans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const display = Outfit({
  variable: "--font-display",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${COMPANY_NAME} | Tyre Management System`,
    template: `%s | ${COMPANY_NAME}`,
  },
  description:
    "Professional tyre inventory and catalogue platform for MeloMax Ventures.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
