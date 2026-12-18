import { useState } from "react";
import { Link, useParams } from "react-router";
import { resetPassword } from "../services/auth.api";
import "../auth.form.scss";

export default function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setLoading(true);
    try { const data = await resetPassword(token, password); setMessage(data.message); }
    catch (err) { setError(err.response?.data?.message || "Could not reset your password. The link may have expired."); }
    finally { setLoading(false); }
  }

  return <main><div className="form-container">
    <h1>Choose a new password</h1>
    {message && <p role="status">{message} <Link to="/login">Log in</Link></p>}
    {error && <p role="alert">{error}</p>}
    {!message && <form onSubmit={handleSubmit}>
      <div className="input-group"><label htmlFor="password">New password</label><input id="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
      <div className="input-group"><label htmlFor="confirmation">Confirm password</label><input id="confirmation" type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required /></div>
      <button className="button primary-button" disabled={loading}>{loading ? "Updating…" : "Reset password"}</button>
    </form>}
    {!message && <p><Link to="/login">Back to login</Link></p>}
  </div></main>;
}
