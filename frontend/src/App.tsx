import { Navigate, Route, Routes } from "react-router-dom";
import { getToken } from "./api/auth";
import { Layout } from "./components/Layout";
import { CoursesPage } from "./pages/CoursesPage";
import { ExamSettingsPage } from "./pages/ExamSettingsPage";
import { InstructorsPage } from "./pages/InstructorsPage";
import { LoginPage } from "./pages/LoginPage";
import { RoomsPage } from "./pages/RoomsPage";
import { SchedulePage } from "./pages/SchedulePage";

const RequireAuth = ({ children }: { children: JSX.Element }) => {
  const token = getToken();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/schedule" replace />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="exam-settings" element={<ExamSettingsPage />} />
        <Route path="rooms" element={<RoomsPage />} />
        <Route path="instructors" element={<InstructorsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/schedule" replace />} />
    </Routes>
  );
}
