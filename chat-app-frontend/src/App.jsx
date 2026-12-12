import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { TOKEN_KEY } from "./lib/api";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

function PublicRoute({ children }) {
  return localStorage.getItem(TOKEN_KEY) ? <Navigate to="/dashboard" replace /> : children;
}

function ProtectedRoute({ children }) {
  return localStorage.getItem(TOKEN_KEY) ? children : <Navigate to="/" replace />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
