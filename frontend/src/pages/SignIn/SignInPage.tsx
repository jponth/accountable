import { type FormEvent, useRef, useState } from "react";
import { SignInError, signIn } from "../../api/auth";
import { LocalModeTag } from "../../components/LocalModeTag";
import styles from "./SignIn.module.css";

/** AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-13, LAY-07. Shown at whatever URL was asked for. */
export function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (failure) {
      setError(failure instanceof SignInError ? failure.message : "Sign-in failed");
      setPassword("");
      setBusy(false);
      passwordRef.current?.focus();
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <form className={styles.panel} onSubmit={submit} aria-labelledby="sign-in-heading">
          <div className={styles.brandRow}>
            <h1 id="sign-in-heading" className={styles.brand}>
              Accountable<span className={styles.dot}>.</span>
              <span className="visually-hidden"> sign in</span>
            </h1>
            <LocalModeTag />
          </div>
          <p className={styles.tagline}>Sign in to your team's CRM</p>
          <label className={styles.field}>
            <span className={styles.label}>Email</span>
            <input
              className="input"
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Password</span>
            <input
              ref={passwordRef}
              className="input"
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className={`small ${styles.note}`}>Ask your team's admin to add you.</p>
      </div>
    </main>
  );
}
