import type { Metadata } from "next";
import "./globals.css";
import UserMenu from "@/components/UserMenu";

export const metadata: Metadata = {
  title: "g-lab | Kubernetes Lab Simulator",
  description: "Hands-on Kubernetes labs powered by vCluster on GKE Autopilot",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "0.75rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <UserMenu />
        </header>
        {children}
      </body>
    </html>
  );
}
