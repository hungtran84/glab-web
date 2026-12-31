import Link from "next/link";
import { auth, signOut } from "@/auth";
import CoinBadge from "@/components/CoinBadge";

export default async function UserMenu() {
  const session = await auth();
  const user = session?.user;

  if (!user?.email) {
    return (
      <Link className="btn" style={{ marginTop: 0, padding: "0.4rem 0.85rem" }} href="/signin">
        Sign in
      </Link>
    );
  }

  return (
    <div className="user-menu" style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexShrink: 0 }}>
      <CoinBadge />
      <Link
        href="/profile"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.5rem",
          textDecoration: "none",
          color: "var(--muted)",
          fontSize: "0.85rem",
        }}
        title={user.email}
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            width={28}
            height={28}
            referrerPolicy="no-referrer"
            style={{ borderRadius: "50%" }}
          />
        ) : null}
        <span className="user-menu-name">{user.name ?? user.email}</span>
      </Link>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button
          type="submit"
          style={{
            padding: "0.35rem 0.75rem",
            borderRadius: "6px",
            border: "1px solid var(--border)",
            background: "transparent",
            color: "var(--text)",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
