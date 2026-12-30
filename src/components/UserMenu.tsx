import Link from "next/link";
import { auth, signOut } from "@/auth";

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
    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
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
      <span style={{ fontSize: "0.85rem", color: "var(--muted)" }} title={user.email}>
        {user.name ?? user.email}
      </span>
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
          }}
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
