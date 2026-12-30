import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import UserMenu from "@/components/UserMenu";

export const metadata: Metadata = {
  title: "KubeLab | Kubernetes Practice Labs",
  description: "Hands-on CKA and CKS Kubernetes practice environments",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "0.75rem 1.5rem",
            borderBottom: "1px solid var(--border)",
            background: "rgba(19, 27, 46, 0.85)",
            backdropFilter: "blur(8px)",
            position: "sticky",
            top: 0,
            zIndex: 20,
          }}
        >
          <Link
            href="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              fontWeight: 700,
              fontSize: "1.05rem",
              color: "var(--text)",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 26,
                height: 26,
                borderRadius: 6,
                background: "var(--accent)",
                color: "#061322",
                fontWeight: 800,
                fontSize: "0.85rem",
              }}
            >
              K
            </span>
            KubeLab
          </Link>
          <UserMenu />
        </header>
        {children}
      </body>
    </html>
  );
}
