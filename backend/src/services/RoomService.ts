import { Room } from "../entities/Room";
import { IRoomRepository, RoomInput } from "../repositories/interfaces/IRoomRepository";

export class RoomService {
  constructor(private repository: IRoomRepository) {}

  list(): Promise<Room[]> {
    return this.repository.findAll();
  }

  get(id: string): Promise<Room | null> {
    return this.repository.findById(id);
  }

  create(input: RoomInput): Promise<Room> {
    return this.repository.create(input);
  }

  update(id: string, input: RoomInput): Promise<Room | null> {
    return this.repository.update(id, input);
  }

  delete(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }
}
