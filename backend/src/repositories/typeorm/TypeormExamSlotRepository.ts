import { AppDataSource } from "../../config/database";
import { ExamSlot } from "../../entities/ExamSlot";
import {
  ExamSlotInput,
  IExamSlotRepository,
} from "../interfaces/IExamSlotRepository";

export class TypeormExamSlotRepository implements IExamSlotRepository {
  private repository = AppDataSource.getRepository(ExamSlot);

  async findAll(): Promise<ExamSlot[]> {
    return this.repository.find({
      order: { dayOfWeek: "ASC", startTime: "ASC" },
    });
  }

  async findById(id: string): Promise<ExamSlot | null> {
    return this.repository.findOne({ where: { id } });
  }

  async create(input: ExamSlotInput): Promise<ExamSlot> {
    const entity = this.repository.create(input);
    return this.repository.save(entity);
  }

  async update(id: string, input: ExamSlotInput): Promise<ExamSlot | null> {
    const entity = await this.repository.preload({ id, ...input });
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
