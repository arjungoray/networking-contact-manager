import type { Metadata } from "next";
import { ORBIT_CORE_VERSION } from "@orbit/core";
import { ORBIT_UI_VERSION, orbitThemeStylesheet } from "@orbit/ui";
import { ClerkProvider } from "@clerk/nextjs";
import { Inter, Montserrat, Lato } from "next/font/google";
import { cn } from "@/lib/utils";
import "./globals.css";
import ConvexClientProvider from "./ConvexClientProvider";

const inter = Inter({ subsets: ["latin"] });
const montserrat = Montserrat({ subsets: ["latin"] });
const lato = Lato({ weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Notes App",
  description: "This is an app to take notes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-orbit-core={ORBIT_CORE_VERSION} data-orbit-ui={ORBIT_UI_VERSION}>
      <body className={cn(inter.className, montserrat.className, lato.className)}>
        <style
          // Orbit semantic tokens (light/dark via prefers-color-scheme or html[data-orbit-color-scheme])
          dangerouslySetInnerHTML={{ __html: orbitThemeStylesheet() }}
        />
        <ClerkProvider>
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
