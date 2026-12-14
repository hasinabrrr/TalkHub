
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
      const session = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });

      saveSession(session);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout subtitle="Join TalkHub and start connecting.">
      <div className="mb-7">
        <h2 className="text-3xl font-black mb-2 text-[#17162d] tracking-tight">
          Create your account
        </h2>

        <p className="text-[#858293] text-sm">
          Enter your details to get started.
        </p>
      </div>

      <form onSubmit={handleRegister}>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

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
          disabled={busy}
          className="w-full bg-[#17162d] hover:bg-[#292743] disabled:opacity-60 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-[#17162d]/15 transition-all duration-200 hover:-translate-y-0.5"
        >
          {busy ? "Creating account…" : "Create Account"}
        </button>
      </form>

      <p className="text-center text-sm text-[#858293] mt-8">
        Already have an account?{" "}
        <Link
          to="/"
          className="text-[#d9824e] font-bold hover:text-[#b96536] transition"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
