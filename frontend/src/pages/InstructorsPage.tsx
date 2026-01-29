import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiService } from "../api/ApiService";
import { Department, Instructor } from "../api/types";

export const InstructorsPage = () => {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [csvLoading, setCsvLoading] = useState(false);
  const [sortField, setSortField] = useState<"firstName" | "lastName" | "email" | "department">("firstName");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    departmentId: "",
  });

  const loadData = async () => {
    const [instructorData, departmentData] = await Promise.all([
      apiService.listInstructors(),
      apiService.listDepartments(),
    ]);
    setInstructors(instructorData);
    setDepartments(departmentData);
  };

  useEffect(() => {
    loadData().catch((err) => setError((err as Error).message));
  }, []);

  const resetForm = () => {
    setSelectedId(null);
    setForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      departmentId: "",
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone || null,
        departmentId: form.departmentId,
      };
      if (selectedId) {
        await apiService.updateInstructor(selectedId, payload);
      } else {
        await apiService.createInstructor(payload);
      }
      await loadData();
      resetForm();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleEdit = (instructor: Instructor) => {
    setSelectedId(instructor.id);
    setForm({
      firstName: instructor.firstName,
      lastName: instructor.lastName,
      email: instructor.email,
      phone: instructor.phone ?? "",
      departmentId: instructor.department.id,
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Silmek istediginize emin misiniz?")) {
      return;
    }
    await apiService.deleteInstructor(id);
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
    const startIndex = header.includes("firstname") || header.includes("first_name") ? 1 : 0;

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
        const [firstName, lastName, email, phone, departmentName] = row;
        if (!firstName || !lastName || !email || !departmentName) {
          errors.push("CSV alanlari eksik");
          continue;
        }

        const department = departments.find(
          (item) => item.name.toLowerCase() === departmentName.toLowerCase()
        );

        if (!department) {
          errors.push(`Bolum bulunamadi: ${departmentName}`);
          continue;
        }

        try {
          await apiService.createInstructor({
            firstName,
            lastName,
            email,
            phone: phone || null,
            departmentId: department.id,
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

  const handleSort = (field: "firstName" | "lastName" | "email" | "department") => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const sortedInstructors = useMemo(() => {
    const sorted = [...instructors].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "firstName":
          comparison = a.firstName.localeCompare(b.firstName, "tr");
          break;
        case "lastName":
          comparison = a.lastName.localeCompare(b.lastName, "tr");
          break;
        case "email":
          comparison = a.email.localeCompare(b.email, "tr");
          break;
        case "department":
          comparison = a.department.name.localeCompare(b.department.name, "tr");
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });
    return sorted;
  }, [instructors, sortField, sortDirection]);

  return (
    <div className="page">
      <h2>Akademisyen Bilgisi Girişi / Düzenleme</h2>
      <form className="card form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Ad
            <input
              value={form.firstName}
              onChange={(event) =>
                setForm({ ...form, firstName: event.target.value })
              }
              required
            />
          </label>
          <label>
            Soyad
            <input
              value={form.lastName}
              onChange={(event) =>
                setForm({ ...form, lastName: event.target.value })
              }
              required
            />
          </label>
          <label>
            E-posta
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
            />
          </label>
          <label>
            Telefon
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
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
              {sortedDepartments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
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

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th 
                className="sortable" 
                onClick={() => handleSort("firstName")}
                style={{ cursor: "pointer" }}
              >
                Ad {sortField === "firstName" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th 
                className="sortable" 
                onClick={() => handleSort("lastName")}
                style={{ cursor: "pointer" }}
              >
                Soyad {sortField === "lastName" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th 
                className="sortable" 
                onClick={() => handleSort("email")}
                style={{ cursor: "pointer" }}
              >
                E-posta {sortField === "email" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th>Telefon</th>
              <th 
                className="sortable" 
                onClick={() => handleSort("department")}
                style={{ cursor: "pointer" }}
              >
                Bölüm {sortField === "department" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {sortedInstructors.map((instructor) => (
              <tr key={instructor.id}>
                <td>{instructor.firstName}</td>
                <td>{instructor.lastName}</td>
                <td>{instructor.email}</td>
                <td>{instructor.phone || "-"}</td>
                <td>{instructor.department.name}</td>
                <td>
                  <div className="actions" style={{ display: "flex", gap: "8px" }}>
                    <button className="secondary" onClick={() => handleEdit(instructor)}>
                      Düzenle
                    </button>
                    <button
                      className="danger"
                      onClick={() => handleDelete(instructor.id)}
                    >
                      Sil
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card form">
        <h3>CSV ile Toplu Akademisyen Ekleme</h3>
        <p className="muted">
          Ornek baslik: firstName,lastName,email,phone,departmentName (Telefon opsiyonel)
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
