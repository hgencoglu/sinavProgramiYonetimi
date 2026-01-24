import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "users" })
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 150, unique: true, name: "ldap_uid" })
  ldapUid!: string;

  @Column({ type: "varchar", length: 200, name: "display_name" })
  displayName!: string;

  @Column({ type: "varchar", length: 200, nullable: true })
  email?: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;
}
