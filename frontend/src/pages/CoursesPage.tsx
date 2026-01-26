import { FormEvent, useEffect, useState } from "react";
import { apiService } from "../api/ApiService";
import { Course, Department, Instructor } from "../api/types";

export const CoursesPage = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [csvLoading, setCsvLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    term: 1,
    departmentId: "",
    instructorId: "",
    studentCount: 0,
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
    setForm({ code: "", name: "", term: 1, departmentId: "", instructorId: "", studentCount: 0 });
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
          studentCount: form.studentCount || null,
        });
      } else {
        await apiService.createCourse({
          code: form.code,
          name: form.name,
          term: form.term,
          departmentId: form.departmentId,
          instructorId: form.instructorId || null,
          studentCount: form.studentCount || null,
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
      studentCount: course.studentCount ?? 0,
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Silmek istediginize emin misiniz?")) {
      return;
    }
    await apiService.deleteCourse(id);
    await loadData();
  };

  const parseCsvLines = (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return [];
    }

    const header = lines[0].toLowerCase();
    const startIndex = header.includes("code") ? 1 : 0;

    return lines.slice(startIndex).map((line) =>
      line
        .split(/[;,]/)
        .map((value) => value.trim())
        .filter(Boolean)
    );
  };

  const isDuplicateError = (message: string) => {
    const lowered = message.toLowerCase();
    return lowered.includes("duplicate") || lowered.includes("unique");
  };

  const handleCsvImport = async () => {
    setCsvError(null);
    if (!csvText.trim()) {
      setCsvError("CSV içerigi bos olamaz");
      return;
    }

    const rows = parseCsvLines(csvText);
    if (rows.length === 0) {
      setCsvError("CSV satirlari bulunamadi");
      return;
    }

    setCsvLoading(true);
    try {
      const errors: string[] = [];
      for (const row of rows) {
        const [code, name, termRaw, departmentName, instructorEmail, studentCountRaw] = row;
        if (!code || !name || !termRaw || !departmentName) {
          errors.push("CSV alanlari eksik");
          continue;
        }

        const term = Number(termRaw);
        if (!Number.isInteger(term) || term < 1 || term > 8) {
          errors.push(`Gecersiz donem: ${termRaw}`);
          continue;
        }

        const department = departments.find(
          (item) => item.name.toLowerCase() === departmentName.toLowerCase()
        );

        if (!department) {
          errors.push(`Bolum bulunamadi: ${departmentName}`);
          continue;
        }

        const instructor = instructorEmail
          ? instructors.find(
              (item) => item.email.toLowerCase() === instructorEmail.toLowerCase()
            )
          : null;

        const studentCount = studentCountRaw ? Number(studentCountRaw) : null;
        if (studentCount !== null && (!Number.isInteger(studentCount) || studentCount < 0)) {
          errors.push(`Gecersiz ogrenci sayisi: ${studentCountRaw}`);
          continue;
        }

        try {
          await apiService.createCourse({
            code,
            name,
            term,
            departmentId: department.id,
            instructorId: instructor?.id ?? null,
            studentCount: studentCount,
          });
        } catch (err) {
          const message = (err as Error).message;
          if (!isDuplicateError(message)) {
            errors.push(message);
          }
        }
      }

      await loadData();
      setCsvText("");
      if (errors.length > 0) {
        setCsvError(errors.slice(0, 5).join(" | "));
      }
    } catch (err) {
      setCsvError((err as Error).message);
    } finally {
      setCsvLoading(false);
    }
  };

  const handleCsvFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    setCsvText(text);
  };

  const filteredCourses = courses.filter((course) => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return [
      course.code,
      course.name,
      course.department.name,
      course.instructor?.firstName,
      course.instructor?.lastName,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
  });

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
            Akademisyen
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
        {error && <div className="error">{error}</div>}
        <div className="actions">
          <button type="submit">{selectedId ? "Güncelle" : "Kaydet"}</button>
          <button type="button" className="secondary" onClick={resetForm}>
            Temizle
          </button>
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
                {course.code} - {course.name}
              </strong>
              <div className="muted">
                {course.department.name} | {course.term}. dönem |{" "}
                {course.instructor
                  ? `${course.instructor.firstName} ${course.instructor.lastName}`
                  : "Akademisyen yok"}
                {course.studentCount !== null && course.studentCount !== undefined && (
                  <> | {course.studentCount} öğrenci</>
                )}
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

      <div className="card form">
        <h3>CSV ile Toplu Ders Ekleme</h3>
        <p className="muted">
          Ornek baslik: code,name,term,departmentName,instructorEmail,studentCount (Email ve öğrenci sayısı opsiyonel)
        </p>
        <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
        <textarea
          className="csv-input"
          rows={8}
          placeholder="CSV icerigini buraya yapistirabilirsiniz"
          value={csvText}
          onChange={(event) => setCsvText(event.target.value)}
        />
        {csvError && <div className="error">{csvError}</div>}
        <button type="button" onClick={handleCsvImport} disabled={csvLoading}>
          {csvLoading ? "Kaydediliyor..." : "Kaydet"}
        </button>
      </div>
    </div>
  );
};
