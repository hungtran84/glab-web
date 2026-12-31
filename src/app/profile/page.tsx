import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ProfileView from "@/components/ProfileView";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/signin?callbackUrl=%2Fprofile");
  }

  return (
    <main className="container" style={{ maxWidth: "980px", paddingTop: "1.5rem", paddingBottom: "3rem" }}>
      <div style={{ marginBottom: "1rem" }}>
        <Link href="/" style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
          &larr; Back to Lab Catalog
        </Link>
      </div>
      <ProfileView />
    </main>
  );
}
