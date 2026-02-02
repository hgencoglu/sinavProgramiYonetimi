import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiService } from "../api/ApiService";
import { Room } from "../api/types";

export const RoomsPage = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [csvLoading, setCsvLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    capacity: 0,
    examCapacity: 0,
    location: "",
    roomType: "Derslik",
  });

  const loadData = async () => {
    const data = await apiService.listRooms();
    setRooms(data);
  };

  useEffect(() => {
    loadData().catch((err) => setError((err as Error).message));
  }, []);

  const resetForm = () => {
    setSelectedId(null);
    setForm({ name: "", capacity: 0, examCapacity: 0, location: "", roomType: "Derslik" });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      if (selectedId) {
        await apiService.updateRoom(selectedId, {
          name: form.name,
          capacity: form.capacity,
          examCapacity: form.examCapacity,
          location: form.location || null,
          roomType: form.roomType,
        });
      } else {
        await apiService.createRoom({
          name: form.name,
          capacity: form.capacity,
          examCapacity: form.examCapacity,
          location: form.location || null,
          roomType: form.roomType,
        });
      }
      await loadData();
      resetForm();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleEdit = (room: Room) => {
    setSelectedId(room.id);
    setForm({
      name: room.name,
      capacity: room.capacity,
      examCapacity: room.examCapacity,
      location: room.location ?? "",
      roomType: room.roomType ?? "Derslik",
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Silmek istediginize emin misiniz?")) {
      return;
    }
    await apiService.deleteRoom(id);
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
    const startIndex = header.includes("name") ? 1 : 0;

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
          const [name, capacityRaw, examCapacityRaw, location, roomTypeRaw] = row;
          if (!name || !capacityRaw) {
            errors.push("CSV alanlari eksik");
            continue;
          }

          const capacity = Number(capacityRaw);
          if (!Number.isFinite(capacity) || capacity < 0) {
            errors.push(`Gecersiz kapasite: ${capacityRaw}`);
            continue;
          }

          const examCapacity = examCapacityRaw ? Number(examCapacityRaw) : Math.floor(capacity * 0.9);
          if (!Number.isFinite(examCapacity) || examCapacity < 0) {
            errors.push(`Gecersiz sinav kapasitesi: ${examCapacityRaw}`);
            continue;
          }

          const roomType = roomTypeRaw || "Derslik";
          try {
            await apiService.createRoom({
              name,
              capacity,
              examCapacity,
              location: location || null,
              roomType,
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

  const sortedRooms = useMemo(
    () => [...rooms].sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [rooms]
  );

  return (
    <div className="page">
      <h2>Derslik Girişi / Düzenleme</h2>
      <form className="card form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Derslik Adı
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
          </label>
          <label>
            Kapasite
            <input
              type="number"
              min={0}
              value={form.capacity}
              onChange={(event) =>
                setForm({ ...form, capacity: Number(event.target.value) })
              }
              required
            />
          </label>
          <label>
            Sınav Kapasitesi
            <input
              type="number"
              min={0}
              value={form.examCapacity}
              onChange={(event) =>
                setForm({ ...form, examCapacity: Number(event.target.value) })
              }
              required
            />
          </label>
          <label>
            Konum
            <input
              value={form.location}
              onChange={(event) =>
                setForm({ ...form, location: event.target.value })
              }
            />
          </label>
          <label>
            Derslik Türü
            <select
              value={form.roomType}
              onChange={(event) => setForm({ ...form, roomType: event.target.value })}
            >
              <option value="Derslik">Derslik</option>
              <option value="Bilgisayar Laboratuvari">Bilgisayar Laboratuvarı</option>
              <option value="Atolye">Atölye</option>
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
        {sortedRooms.map((room) => (
          <div key={room.id} className="list-item">
            <div>
              <strong>{room.name}</strong>
              <div className="muted">
                Kapasite: {room.capacity} | Sınav Kapasitesi: {room.examCapacity} | {room.roomType}
                {room.location ? ` | ${room.location}` : ""}
              </div>
            </div>
            <div className="actions">
              <button className="secondary" onClick={() => handleEdit(room)}>
                Düzenle
              </button>
              <button className="danger" onClick={() => handleDelete(room.id)}>
                Sil
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="card form">
        <h3>CSV ile Toplu Derslik Ekleme</h3>
        <p className="muted">
          Ornek baslik: name,capacity,examCapacity,location,roomType (Sınav kapasitesi, konum ve tur opsiyonel)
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
