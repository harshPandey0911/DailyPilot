import { Navigate, Route, Routes } from "react-router-dom";
import AuthLayout from "./components/auth/AuthLayout.jsx";
import Login from "./pages/auth/Login.jsx";
import Signup from "./pages/auth/Signup.jsx";
import VerifyProfile from "./pages/auth/VerifyProfile.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import UserProfile from "./pages/UserProfile.jsx";
import SearchPeople from "./pages/SearchPeople.jsx";
import FoodScanner from "./pages/FoodScanner.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
      </Route>
      <Route path="/verify-profile" element={<VerifyProfile />} />
      {/* one Dashboard stays mounted while the URL changes between its tabs */}
      <Route element={<Dashboard />}>
        {["/home", "/workout", "/activity", "/notifications", "/profile"].map((path) => <Route key={path} path={path} element={null} />)}
      </Route>
      <Route path="/search" element={<SearchPeople />} />
      <Route path="/u/:username" element={<UserProfile />} />
      <Route path="/scan" element={<FoodScanner />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
