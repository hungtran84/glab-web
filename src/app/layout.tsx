import type { Metadata } from "next";
import "./globals.css";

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
      <body>{children}</body>
    </html>
  );
}
