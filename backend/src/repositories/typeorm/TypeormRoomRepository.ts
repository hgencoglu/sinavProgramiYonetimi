import { AppDataSource } from "../../config/database";
import { Room } from "../../entities/Room";
import { IRoomRepository, RoomInput } from "../interfaces/IRoomRepository";

export class TypeormRoomRepository implements IRoomRepository {
  private repository = AppDataSource.getRepository(Room);

  async findAll(): Promise<Room[]> {
    return this.repository.find({ order: { name: "ASC" } });
  }

  async findById(id: string): Promise<Room | null> {
    return this.repository.findOne({ where: { id } });
  }

  async create(input: RoomInput): Promise<Room> {
    const entity = this.repository.create({
      name: input.name,
      capacity: input.capacity,
      examCapacity: input.examCapacity ?? Math.floor(input.capacity * 0.9),
      location: input.location ?? null,
      roomType: input.roomType ?? "Derslik",
    });
    return this.repository.save(entity);
  }

  async update(id: string, input: RoomInput): Promise<Room | null> {
    const entity = await this.repository.preload({
      id,
      name: input.name,
      capacity: input.capacity,
      examCapacity: input.examCapacity ?? Math.floor(input.capacity * 0.9),
      location: input.location ?? null,
      roomType: input.roomType ?? "Derslik",
    });
    if (!entity) {
      return null;
    }
    return this.repository.save(entity);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}
