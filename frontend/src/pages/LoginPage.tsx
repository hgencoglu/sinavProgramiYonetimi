import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiService } from "../api/ApiService";
import { setToken } from "../api/auth";

export const LoginPage = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"ldap" | "local">("ldap");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await apiService.login(username, password, authMode);
      setToken(result.token);
      navigate("/schedule");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={handleSubmit}>
        <h2>Giriş</h2>
        <label>
          Giriş Tipi
          <div className="auth-mode-selector">
            <label className="radio-label">
              <input
                type="radio"
                name="authMode"
                value="ldap"
                checked={authMode === "ldap"}
                onChange={(e) => setAuthMode(e.target.value as "ldap" | "local")}
              />
              <span>LDAP ile Giriş</span>
            </label>
            <label className="radio-label">
              <input
                type="radio"
                name="authMode"
                value="local"
                checked={authMode === "local"}
                onChange={(e) => setAuthMode(e.target.value as "ldap" | "local")}
              />
              <span>LDAPsız Giriş</span>
            </label>
          </div>
        </label>
        <label>
          Kullanıcı Adı
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder={authMode === "ldap" ? "kullanici.adi" : "kullaniciadi"}
          />
        </label>
        <label>
          Şifre
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={loading}>
          {loading ? "Giriş yapılıyor..." : "Giriş"}
        </button>
      </form>
    </div>
  );
};
