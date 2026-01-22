import { FormEvent, useEffect, useState } from "react";
import { apiService } from "../api/ApiService";
import { Room } from "../api/types";

export const RoomsPage = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", capacity: 0, location: "" });

  const loadData = async () => {
    const data = await apiService.listRooms();
    setRooms(data);
  };

  useEffect(() => {
    loadData().catch((err) => setError((err as Error).message));
  }, []);

  const resetForm = () => {
    setSelectedId(null);
    setForm({ name: "", capacity: 0, location: "" });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      if (selectedId) {
        await apiService.updateRoom(selectedId, {
          name: form.name,
          capacity: form.capacity,
          location: form.location || null,
        });
      } else {
        await apiService.createRoom({
          name: form.name,
          capacity: form.capacity,
          location: form.location || null,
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
      location: room.location ?? "",
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Silmek istediginize emin misiniz?")) {
      return;
    }
    await apiService.deleteRoom(id);
    await loadData();
  };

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
            Konum
            <input
              value={form.location}
              onChange={(event) =>
                setForm({ ...form, location: event.target.value })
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

      <div className="list">
        {rooms.map((room) => (
          <div key={room.id} className="list-item">
            <div>
              <strong>{room.name}</strong>
              <div className="muted">
                Kapasite: {room.capacity} {room.location ? `| ${room.location}` : ""}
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
    </div>
  );
};
