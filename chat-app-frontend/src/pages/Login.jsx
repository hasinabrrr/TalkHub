
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import AuthInput from "../components/auth/AuthInput";
import { api, saveSession } from "../lib/api";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(e) {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      alert("Please enter email and password");
      return;
    }

    setBusy(true);

    try {
      const session = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      saveSession(session);

      if (session.user.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout subtitle="Connect with people who matter.">
      <h2 className="text-2xl font-bold mb-2 text-slate-900">
        Welcome back
      </h2>

      <p className="text-slate-500 text-sm mb-7">
        Sign in to continue to your account.
      </p>

      <form onSubmit={handleLogin}>
        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="w-full">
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
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="text-right mb-6">
          <Link to="/forgot-password" className="text-sm text-[#7563e8] hover:text-[#5035cc]">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full bg-gradient-to-r from-[#7563e8] to-[#5035cc] hover:opacity-90 text-white font-semibold py-3 rounded-xl shadow-md shadow-purple-200 transition"
        >
          {busy ? "Signing in…" : "Sign In"}
        </button>
      </form>

      <p className="text-center text-sm text-slate-500 mt-7">
        Don't have an account?{" "}
        <Link to="/register" className="text-[#7563e8] font-semibold">
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
