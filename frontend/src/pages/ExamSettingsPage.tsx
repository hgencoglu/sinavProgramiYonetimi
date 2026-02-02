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
  const [searchTerm, setSearchTerm] = useState("");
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

  const sortedCourses = useMemo(
    () =>
      [...courses].sort((a, b) => {
        const codeA = `${a.departmentShortCode}-${a.courseCode}`;
        const codeB = `${b.departmentShortCode}-${b.courseCode}`;
        return codeA.localeCompare(codeB, "tr", { numeric: true, sensitivity: "base" });
      }),
    [courses]
  );

  const selectedCourse = sortedCourses.find((course) => course.id === selectedCourseId);

  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const base = sortedCourses.filter((course) => {
      if (!query) {
        return true;
      }
      const departmentNames = course.departments?.map((dept) => dept.name) ?? [];
      const fullCode = `${course.departmentShortCode}-${course.courseCode}`;
      return [
        fullCode,
        course.departmentShortCode,
        course.courseCode,
        course.name,
        ...departmentNames,
        course.instructor?.firstName,
        course.instructor?.lastName,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
    return base;
  }, [sortedCourses, searchTerm]);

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
              {sortedCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.departmentShortCode}-{course.courseCode} - {course.name}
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
        <div className="checkbox-row">
          <div className="checkbox-title">Derslik Türü</div>
          <div className="checkbox-list inline-list">
            <label className="checkbox-item">
              <input
                type="checkbox"
                checked={form.requiredRoomType === ""}
                onChange={() => setForm({ ...form, requiredRoomType: "" })}
              />
              <span>Herhangi</span>
            </label>
            {roomTypes.map((type) => (
              <label key={type} className="checkbox-item">
                <input
                  type="checkbox"
                  checked={form.requiredRoomType === type}
                  onChange={() => setForm({ ...form, requiredRoomType: type })}
                />
                <span>{type}</span>
              </label>
            ))}
          </div>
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

      <div className="search-bar">
        <span className="search-icon">🔍</span>
        <input
          className="search-input"
          placeholder="Ders, kod, bölüm veya akademisyen ara"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
        />
      </div>

      <div className="list">
        {filteredCourses.map((course) => (
          <div key={course.id} className="list-item">
            <div>
              <strong>
                {course.departmentShortCode}-{course.courseCode} - {course.name}
              </strong>
              <div className="muted">
                {(course.departments ?? []).map((dept) => dept.name).join(", ")} |{" "}
                {course.term}. dönem |{" "}
                {course.instructor
                  ? `${course.instructor.firstName} ${course.instructor.lastName}`
                  : "Akademisyen yok"}
              </div>
            </div>
            <div className="actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedCourseId(course.id)}
              >
                Düzenle
              </button>
            </div>
          </div>
        ))}
        {filteredCourses.length === 0 && <div className="card">Kayıt bulunamadı.</div>}
      </div>
    </div>
  );
};
