import { FormEvent, useEffect, useMemo, useState } from "react";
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
  const [sortField, setSortField] = useState<"department" | "code" | "name" | "term" | "instructor">("code");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [form, setForm] = useState({
    departmentShortCode: "",
    courseCode: "",
    name: "",
    term: 1,
    departmentIds: [] as string[],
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
    setForm({
      departmentShortCode: "",
      courseCode: "",
      name: "",
      term: 1,
      departmentIds: [],
      instructorId: "",
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      if (form.departmentIds.length === 0) {
        setError("Bolum secimi gerekli");
        return;
      }
      if (selectedId) {
        await apiService.updateCourse(selectedId, {
          departmentShortCode: form.departmentShortCode,
          courseCode: form.courseCode,
          name: form.name,
          term: form.term,
          departmentIds: form.departmentIds,
          instructorId: form.instructorId || null,
        });
      } else {
        await apiService.createCourse({
          departmentShortCode: form.departmentShortCode,
          courseCode: form.courseCode,
          name: form.name,
          term: form.term,
          departmentIds: form.departmentIds,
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
      departmentShortCode: course.departmentShortCode,
      courseCode: course.courseCode,
      name: course.name,
      term: course.term,
      departmentIds:
        course.departments && course.departments.length > 0
          ? course.departments.map((dept) => dept.id)
          : [],
      instructorId: course.instructor?.id ?? "",
    });
  };

  const toggleDepartment = (departmentId: string) => {
    setForm((prev) => {
      const exists = prev.departmentIds.includes(departmentId);
      const departmentIds = exists
        ? prev.departmentIds.filter((id) => id !== departmentId)
        : [...prev.departmentIds, departmentId];
      return {
        ...prev,
        departmentIds,
      };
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
        const [code, name, termRaw, departmentName, instructorEmail] = row;
        if (!code || !name || !termRaw || !departmentName) {
          errors.push("CSV alanlari eksik");
          continue;
        }

        // Parse code: assume format like "BİLM-101" or "BİLM 101"
        const codeParts = code.split(/[- ]/);
        const departmentShortCode = codeParts[0]?.trim() || "";
        const courseCode = codeParts.slice(1).join("-").trim() || codeParts[0]?.trim() || "";

        if (!departmentShortCode || !courseCode) {
          errors.push(`Gecersiz ders kodu: ${code}`);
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

        try {
          await apiService.createCourse({
            departmentShortCode,
            courseCode,
            name,
            term,
            departmentIds: [department.id],
            instructorId: instructor?.id ?? null,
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

  const sortedDepartments = useMemo(
    () => [...departments].sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [departments]
  );

  const sortedInstructors = useMemo(
    () =>
      [...instructors].sort((a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(
          `${b.firstName} ${b.lastName}`,
          "tr"
        )
      ),
    [instructors]
  );

  const handleSort = (field: "department" | "code" | "name" | "term" | "instructor") => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const base = courses.filter((course) => {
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

    const sorted = [...base].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "department": {
          const deptA = (a.departments ?? []).map((d) => d.shortName || d.name).join(", ");
          const deptB = (b.departments ?? []).map((d) => d.shortName || d.name).join(", ");
          comparison = deptA.localeCompare(deptB, "tr");
          break;
        }
        case "code": {
          const codeA = `${a.departmentShortCode}-${a.courseCode}`;
          const codeB = `${b.departmentShortCode}-${b.courseCode}`;
          comparison = codeA.localeCompare(codeB, "tr", { numeric: true, sensitivity: "base" });
          break;
        }
        case "name":
          comparison = a.name.localeCompare(b.name, "tr");
          break;
        case "term":
          comparison = a.term - b.term;
          break;
        case "instructor": {
          const instA = a.instructor ? `${a.instructor.firstName} ${a.instructor.lastName}` : "";
          const instB = b.instructor ? `${b.instructor.firstName} ${b.instructor.lastName}` : "";
          comparison = instA.localeCompare(instB, "tr");
          break;
        }
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });
    return sorted;
  }, [courses, searchTerm, sortField, sortDirection]);

  return (
    <div className="page">
      <h2>Ders Girişi / Düzenleme</h2>
      <form className="card form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Bölüm Kısaltması
            <input
              value={form.departmentShortCode}
              onChange={(event) => setForm({ ...form, departmentShortCode: event.target.value })}
              required
            />
          </label>
          <label>
            Ders Kodu
            <input
              value={form.courseCode}
              onChange={(event) => setForm({ ...form, courseCode: event.target.value })}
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
            Akademisyen
            <select
              value={form.instructorId}
              onChange={(event) =>
                setForm({ ...form, instructorId: event.target.value })
              }
            >
              <option value="">Seçiniz</option>
              {sortedInstructors.map((instructor) => (
                <option key={instructor.id} value={instructor.id}>
                  {instructor.firstName} {instructor.lastName}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <div className="error">{error}</div>}
        <div className="checkbox-row">
          <div className="checkbox-title">Bölümler</div>
          <div className="checkbox-list inline-list">
            {sortedDepartments.map((department) => (
              <label key={department.id} className="checkbox-item">
                <input
                  type="checkbox"
                  checked={form.departmentIds.includes(department.id)}
                  onChange={() => toggleDepartment(department.id)}
                />
                <span>{department.name}</span>
              </label>
            ))}
          </div>
        </div>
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

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th 
                className="sortable" 
                onClick={() => handleSort("department")}
                style={{ cursor: "pointer" }}
              >
                Bölüm Kısaltması {sortField === "department" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th 
                className="sortable" 
                onClick={() => handleSort("code")}
                style={{ cursor: "pointer" }}
              >
                Ders Kodu {sortField === "code" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th 
                className="sortable" 
                onClick={() => handleSort("name")}
                style={{ cursor: "pointer" }}
              >
                Ders Adı {sortField === "name" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th 
                className="sortable" 
                onClick={() => handleSort("term")}
                style={{ cursor: "pointer" }}
              >
                Dönem {sortField === "term" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th 
                className="sortable" 
                onClick={() => handleSort("instructor")}
                style={{ cursor: "pointer" }}
              >
                Akademisyen {sortField === "instructor" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {filteredCourses.map((course) => {
              const departmentAbbrevs = (course.departments ?? [])
                .map((dept) => dept.shortName || dept.name)
                .join(", ");
              const instructorName = course.instructor
                ? `${course.instructor.firstName} ${course.instructor.lastName}`
                : "Akademisyen yok";
              return (
                <tr key={course.id}>
                  <td>{departmentAbbrevs}</td>
                  <td>{course.departmentShortCode}-{course.courseCode}</td>
                  <td>{course.name}</td>
                  <td>{course.term}</td>
                  <td>{instructorName}</td>
                  <td>
                    <div className="actions" style={{ display: "flex", gap: "8px" }}>
                      <button className="secondary" onClick={() => handleEdit(course)}>
                        Düzenle
                      </button>
                      <button className="danger" onClick={() => handleDelete(course.id)}>
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card form">
        <h3>CSV ile Toplu Ders Ekleme</h3>
        <p className="muted">
          Ornek baslik: code,name,term,departmentName,instructorEmail (Email opsiyonel)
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
