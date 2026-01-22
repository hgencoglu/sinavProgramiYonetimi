import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "users" })
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  ldapUid!: string;

  @Column()
  displayName!: string;

  @Column({ nullable: true })
  email?: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;
}
