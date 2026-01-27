import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiService } from "../api/ApiService";
import { Course, ExamSetting, Room } from "../api/types";

const defaultDuration = 60;

export const ExamSettingsPage = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [settings, setSettings] = useState<ExamSetting[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [form, setForm] = useState({
    durationMinutes: defaultDuration,
    requiredRoomType: "",
    studentCount: 0,
  });

  const loadData = async () => {
    const [courseData, roomData, settingData] = await Promise.all([
      apiService.listCourses(),
      apiService.listRooms(),
      apiService.listExamSettings(),
    ]);
    setCourses(courseData);
    setRooms(roomData);
    setSettings(settingData);
  };

  useEffect(() => {
    loadData().catch((err) => setError((err as Error).message));
  }, []);

  const roomTypes = useMemo(() => {
    const types = new Set<string>();
    rooms.forEach((room) => {
      if (room.roomType) {
        types.add(room.roomType);
      }
    });
    return Array.from(types);
  }, [rooms]);

  useEffect(() => {
    if (!selectedCourseId && courses.length > 0) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  useEffect(() => {
    if (!selectedCourseId) {
      return;
    }
    const current = settings.find((item) => item.courseId === selectedCourseId);
    if (current) {
      setForm({
        durationMinutes: current.durationMinutes,
        requiredRoomType: current.requiredRoomType ?? "",
        studentCount: current.studentCount,
      });
    } else {
      setForm({
        durationMinutes: defaultDuration,
        requiredRoomType: "",
        studentCount: 0,
      });
    }
  }, [selectedCourseId, settings]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!selectedCourseId) {
      setError("Ders seçiniz");
      return;
    }
    if (!Number.isFinite(form.durationMinutes) || form.durationMinutes <= 0) {
      setError("Sınav süresi geçerli olmalıdır");
      return;
    }
    if (!Number.isFinite(form.studentCount) || form.studentCount < 0) {
      setError("Öğrenci sayısı geçerli olmalıdır");
      return;
    }
    try {
      await apiService.upsertExamSetting({
        courseId: selectedCourseId,
        durationMinutes: Math.floor(form.durationMinutes),
        requiredRoomType: form.requiredRoomType || null,
        studentCount: Math.floor(form.studentCount),
      });
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const selectedCourse = courses.find((course) => course.id === selectedCourseId);

  return (
    <div className="page">
      <h2>Sınav Ayarları</h2>
      <form className="card form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Ders
            <select
              value={selectedCourseId}
              onChange={(event) => setSelectedCourseId(event.target.value)}
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} - {course.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sınav Süresi (dk)
            <input
              type="number"
              min={1}
              value={form.durationMinutes}
              onChange={(event) =>
                setForm({ ...form, durationMinutes: Number(event.target.value) })
              }
            />
          </label>
          <label>
            Derslik Türü
            <select
              value={form.requiredRoomType}
              onChange={(event) =>
                setForm({ ...form, requiredRoomType: event.target.value })
              }
            >
              <option value="">Herhangi</option>
              {roomTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label>
            Öğrenci Sayısı
            <input
              type="number"
              min={0}
              value={form.studentCount}
              onChange={(event) =>
                setForm({ ...form, studentCount: Number(event.target.value) })
              }
            />
          </label>
        </div>
        {selectedCourse && (
          <p className="muted">
            Seçili ders: {(selectedCourse.departments ?? [])
              .map((dept) => dept.name)
              .join(", ")}{" "}
            | {selectedCourse.term}. dönem
          </p>
        )}
        {error && <div className="error">{error}</div>}
        <div className="actions">
          <button type="submit">Kaydet</button>
        </div>
      </form>

      <div className="list">
        {settings.map((setting) => (
          <div key={setting.id} className="list-item">
            <div>
              <strong>
                {setting.course?.code ?? "Ders"} - {setting.course?.name ?? ""}
              </strong>
              <div className="muted">
                Süre: {setting.durationMinutes} dk | Öğrenci: {setting.studentCount}
                {setting.requiredRoomType ? ` | Tür: ${setting.requiredRoomType}` : ""}
              </div>
            </div>
            <div className="actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedCourseId(setting.courseId)}
              >
                Düzenle
              </button>
            </div>
          </div>
        ))}
        {settings.length === 0 && <div className="card">Kayıt bulunamadı.</div>}
      </div>
    </div>
  );
};
