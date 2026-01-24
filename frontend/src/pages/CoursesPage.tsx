import { FormEvent, useEffect, useState } from "react";
import { apiService } from "../api/ApiService";
import { Course, Department, Instructor } from "../api/types";

export const CoursesPage = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    term: 1,
    departmentId: "",
    instructorId: "",
  });

  const loadData = async () => {
    const [courseData, departmentData, instructorData] = await Promise.all([
      apiService.listCourses(),
      apiService.listDepartments(),
      apiService.listInstructors(),
    ]);
    setCourses(courseData);
    setDepartments(departmentData);
    setInstructors(instructorData);
  };

  useEffect(() => {
    loadData().catch((err) => setError((err as Error).message));
  }, []);

  const resetForm = () => {
    setSelectedId(null);
    setForm({ code: "", name: "", term: 1, departmentId: "", instructorId: "" });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      if (selectedId) {
        await apiService.updateCourse(selectedId, {
          code: form.code,
          name: form.name,
          term: form.term,
          departmentId: form.departmentId,
          instructorId: form.instructorId || null,
        });
      } else {
        await apiService.createCourse({
          code: form.code,
          name: form.name,
          term: form.term,
          departmentId: form.departmentId,
          instructorId: form.instructorId || null,
        });
      }
      await loadData();
      resetForm();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleEdit = (course: Course) => {
    setSelectedId(course.id);
    setForm({
      code: course.code,
      name: course.name,
      term: course.term,
      departmentId: course.department.id,
      instructorId: course.instructor?.id ?? "",
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Silmek istediginize emin misiniz?")) {
      return;
    }
    await apiService.deleteCourse(id);
    await loadData();
  };

  return (
    <div className="page">
      <h2>Ders Girişi / Düzenleme</h2>
      <form className="card form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Ders Kodu
            <input
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value })}
              required
            />
          </label>
          <label>
            Ders Adı
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
          </label>
          <label>
            Dönem
            <select
              value={form.term}
              onChange={(event) =>
                setForm({ ...form, term: Number(event.target.value) })
              }
              required
            >
              {Array.from({ length: 8 }, (_, index) => index + 1).map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bölüm
            <select
              value={form.departmentId}
              onChange={(event) =>
                setForm({ ...form, departmentId: event.target.value })
              }
              required
            >
              <option value="">Seçiniz</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Hoca
            <select
              value={form.instructorId}
              onChange={(event) =>
                setForm({ ...form, instructorId: event.target.value })
              }
            >
              <option value="">Seçiniz</option>
              {instructors.map((instructor) => (
                <option key={instructor.id} value={instructor.id}>
                  {instructor.firstName} {instructor.lastName}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <div className="error">{error}</div>}
        <div className="actions">
          <button type="submit">{selectedId ? "Güncelle" : "Kaydet"}</button>
          <button type="button" className="secondary" onClick={resetForm}>
            Temizle
          </button>
        </div>
      </form>

      <div className="list">
        {courses.map((course) => (
          <div key={course.id} className="list-item">
            <div>
              <strong>
                {course.code} - {course.name}
              </strong>
              <div className="muted">
                {course.department.name} | {course.term}. dönem |{" "}
                {course.instructor
                  ? `${course.instructor.firstName} ${course.instructor.lastName}`
                  : "Hoca yok"}
              </div>
            </div>
            <div className="actions">
              <button className="secondary" onClick={() => handleEdit(course)}>
                Düzenle
              </button>
              <button className="danger" onClick={() => handleDelete(course.id)}>
                Sil
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
