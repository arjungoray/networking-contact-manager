import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ORBIT_APP_NAME } from "@packages/core";
import { Inter, Montserrat, Lato } from "next/font/google";
import { cn } from "@/lib/utils";
import "./globals.css";
import { CommandPaletteProvider } from "@/components/command/OrbitCommandPalette";
import { GlobalLogInteractionBridge } from "@/components/GlobalLogInteractionBridge";
import { OrbitAnalyticsInit } from "@/components/OrbitAnalyticsInit";
import ConvexClientProvider from "./ConvexClientProvider";

const inter = Inter({ subsets: ["latin"] });
const montserrat = Montserrat({ subsets: ["latin"] });
const lato = Lato({ weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: ORBIT_APP_NAME,
  description: "Notes and relationships — Orbit",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={cn(inter.className, montserrat.className, lato.className)}
      >
        <ClerkProvider>
          <ConvexClientProvider>
            <OrbitAnalyticsInit />
            <CommandPaletteProvider>
              <GlobalLogInteractionBridge />
              {children}
            </CommandPaletteProvider>
          </ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
