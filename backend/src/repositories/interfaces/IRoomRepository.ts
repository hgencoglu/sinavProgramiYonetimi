import { Room } from "../../entities/Room";

export interface RoomInput {
  name: string;
  capacity: number;
  examCapacity?: number | null;
  location?: string | null;
  roomType?: string | null;
}

export interface IRoomRepository {
  findAll(): Promise<Room[]>;
  findById(id: string): Promise<Room | null>;
  create(input: RoomInput): Promise<Room>;
  update(id: string, input: RoomInput): Promise<Room | null>;
  delete(id: string): Promise<boolean>;
}
