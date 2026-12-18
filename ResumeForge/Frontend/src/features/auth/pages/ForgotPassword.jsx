import { useState } from "react";
import { Link } from "react-router";
import { requestPasswordReset } from "../services/auth.api";
import "../auth.form.scss";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); setError(""); setMessage(""); setLoading(true);
    try {
      const data = await requestPasswordReset(email);
      setMessage(data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Could not process the request. Please try again.");
    } finally { setLoading(false); }
  }

  return <main><div className="form-container">
    <h1>Reset your password</h1>
    <p>Enter the email address on your account. If it exists, we’ll send reset instructions.</p>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    <form onSubmit={handleSubmit}>
      <div className="input-group"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
      <button className="button primary-button" disabled={loading}>{loading ? "Sending…" : "Send reset instructions"}</button>
    </form>
    <p><Link to="/login">Back to login</Link></p>
  </div></main>;
}
