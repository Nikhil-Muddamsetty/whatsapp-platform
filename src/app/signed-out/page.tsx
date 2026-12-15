export default function SignedOut() {
  return (
    <main className="notice">
      <h1>You're signed out</h1>
      <a href="/api/auth/login">Sign in again</a>
    </main>
  );
}
