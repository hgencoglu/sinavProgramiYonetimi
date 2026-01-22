import { FormEvent, useEffect, useState } from "react";
import { apiService } from "../api/ApiService";
import { Department, Instructor } from "../api/types";

export const InstructorsPage = () => {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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

  return (
    <div className="page">
      <h2>Hoca Bilgisi Girişi / Düzenleme</h2>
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
              {departments.map((department) => (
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

      <div className="list">
        {instructors.map((instructor) => (
          <div key={instructor.id} className="list-item">
            <div>
              <strong>
                {instructor.firstName} {instructor.lastName}
              </strong>
              <div className="muted">
                {instructor.department.name} | {instructor.email}
              </div>
            </div>
            <div className="actions">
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
          </div>
        ))}
      </div>
    </div>
  );
};
