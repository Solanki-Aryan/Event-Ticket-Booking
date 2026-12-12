import { PrismaClient } from '../../../generated/prisma/client';
import { Role } from '../../../common/enums';
import { UserEntity } from '../entities/user.entity';

export interface CreateUserData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: Role;
}

export interface UserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  create(data: CreateUserData): Promise<UserEntity>;
  updateProfile(id: string, data: { firstName?: string; lastName?: string }): Promise<UserEntity>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<UserEntity | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<UserEntity | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  create(data: CreateUserData): Promise<UserEntity> {
    return this.prisma.user.create({ data });
  }

  updateProfile(id: string, data: { firstName?: string; lastName?: string }): Promise<UserEntity> {
    return this.prisma.user.update({ where: { id }, data });
  }
}
