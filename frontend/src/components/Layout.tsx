import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { clearToken } from "../api/auth";

export const Layout = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    clearToken();
    navigate("/login");
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="logo">Sınav Programı Yönetimi</div>
        <nav className="nav">
          <NavLink to="/schedule">Program</NavLink>
          <NavLink to="/courses">Dersler</NavLink>
          <NavLink to="/exam-settings">Sınav Ayarları</NavLink>
          <NavLink to="/rooms">Derslikler</NavLink>
          <NavLink to="/instructors">Akademisyenler</NavLink>
        </nav>
        <button className="secondary" onClick={handleLogout}>
          Çıkış
        </button>
      </header>
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  );
};
