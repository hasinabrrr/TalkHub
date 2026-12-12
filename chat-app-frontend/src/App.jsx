import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { TOKEN_KEY } from "./lib/api";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={localStorage.getItem(TOKEN_KEY) ? <Navigate to="/dashboard" replace /> : <Login />} />
        <Route path="/register" element={localStorage.getItem(TOKEN_KEY) ? <Navigate to="/dashboard" replace /> : <Register />} />
        <Route path="/dashboard" element={localStorage.getItem(TOKEN_KEY) ? <Dashboard /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
