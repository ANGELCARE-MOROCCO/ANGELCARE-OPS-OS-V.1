import type { Metadata } from "next";
import "./globals.css";
import GlobalLocalStoragePersistenceBridge from "@/components/persistence/GlobalLocalStoragePersistenceBridge";
import DesktopRuntimeBridge from "@/components/desktop/DesktopRuntimeBridge";

export const metadata: Metadata = {
  metadataBase: new URL("https://angelcarehub.com"),
  title: "AngelCare — The all-in-one childhood ecosystem",
  description: "An innovative B2C and B2B ecosystem for childhood from birth, connecting families, professionals and organizations with care, learning, equipment, training and digital solutions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">
        {children}
        <GlobalLocalStoragePersistenceBridge />
        <DesktopRuntimeBridge />
      </body>
    </html>
  )
}
