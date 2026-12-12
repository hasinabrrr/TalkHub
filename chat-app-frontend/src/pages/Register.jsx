
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import AuthInput from "../components/auth/AuthInput";
import { api, saveSession } from "../lib/api";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handleRegister(e) {
    e.preventDefault();
    setError("");

    if (!name || !email || !password || !confirmPassword) {
      alert("Please fill in all fields");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    if (password.length < 6) {
      alert("Password must be at least 6 characters");
      return;
    }

    setBusy(true);
    try {
      const session = await api("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
      saveSession(session);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally { setBusy(false); }
  }

  return (
    <AuthLayout subtitle="Join TalkHub and start connecting.">
      <h2 className="text-2xl font-bold mb-2">
        Create your account
      </h2>

      <p className="text-slate-500 text-sm mb-7">
        Enter your details to get started.
      </p>

      <form onSubmit={handleRegister}>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <AuthInput
          label="Full name"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <AuthInput
          label="Email address"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <AuthInput
          label="Password"
          type="password"
          placeholder="Create a password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <AuthInput
          label="Confirm password"
          type="password"
          placeholder="Confirm your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <button
          type="submit"
          className="w-full bg-gradient-to-r from-[#7563e8] to-[#5035cc] hover:opacity-90 text-white font-semibold py-3 rounded-xl shadow-md shadow-purple-200 transition"
        >
          {busy ? "Creating account…" : "Create Account"}
        </button>
      </form>

      <p className="text-center text-sm text-slate-500 mt-7">
        Already have an account?{" "}
        <Link to="/" className="text-[#7563e8] font-semibold hover:text-[#5035cc]">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
