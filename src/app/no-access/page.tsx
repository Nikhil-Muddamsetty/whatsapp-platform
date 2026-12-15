export default function NoAccess() {
  return (
    <main className="notice">
      <h1>No access yet</h1>
      <p className="muted">
        You're signed in, but your account has no role in the inbox, or your role doesn't allow this. Ask your
        company's Owner or Admin to give you one.
      </p>
      <form action="/api/auth/logout" method="post">
        <button>Sign out</button>
      </form>
    </main>
  );
}
