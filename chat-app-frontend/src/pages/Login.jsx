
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
      <div className="mb-7">
        <h2 className="text-3xl font-black mb-2 text-[#17162d] tracking-tight">
          Welcome back!
        </h2>

        <p className="text-[#858293] text-sm">
          Sign in to continue to your account.
        </p>
      </div>

      <form onSubmit={handleLogin}>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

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

        <div className="text-right mb-6 -mt-1">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-[#d9824e] hover:text-[#b96536] transition"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full bg-[#17162d] hover:bg-[#292743] disabled:opacity-60 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-[#17162d]/15 transition-all duration-200 hover:-translate-y-0.5"
        >
          {busy ? "Signing in…" : "Sign In"}
        </button>
      </form>

      <p className="text-center text-sm text-[#858293] mt-8">
        Don't have an account?{" "}
        <Link
          to="/register"
          className="text-[#d9824e] font-bold hover:text-[#b96536] transition"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
