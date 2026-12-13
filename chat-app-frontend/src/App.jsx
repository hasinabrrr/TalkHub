
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { TOKEN_KEY, readUser } from "./lib/api";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";

function PublicRoute({ children }) {
  if (localStorage.getItem(TOKEN_KEY)) {
    const user = readUser();
    return (
      <Navigate
        to={user?.role === "admin" ? "/admin" : "/dashboard"}
        replace
      />
    );
  }

  return children;
}

function ProtectedRoute({ children }) {
  if (!localStorage.getItem(TOKEN_KEY)) {
    return <Navigate to="/" replace />;
  }

  const user = readUser();

  if (user?.role === "admin") {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

function AdminRoute({ children }) {
  if (!localStorage.getItem(TOKEN_KEY)) {
    return <Navigate to="/" replace />;
  }

  const user = readUser();

  if (user?.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PublicRoute><Login /></PublicRoute>} />

        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />

        <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
