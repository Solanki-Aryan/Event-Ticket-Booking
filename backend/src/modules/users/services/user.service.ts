import { Role } from '../../../common/enums';
import { ConflictError, NotFoundError } from '../../../common/exceptions/app-error';
import { isUniqueViolation } from '../../../common/utils/prisma-errors';
import { PasswordHasher } from '../../../infrastructure/security/password-hasher';
import { PublicUser, UserEntity, toPublicUser } from '../entities/user.entity';
import { RegisterDto, UpdateProfileDto } from '../dto/user.dto';
import { UserRepository } from '../repositories/user.repository';

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async createUser(input: RegisterDto, role: Role = 'USER'): Promise<PublicUser> {
    const email = input.email.toLowerCase();
    if (await this.users.findByEmail(email)) throw this.emailTaken();

    const password = await this.hasher.hash(input.password);
    try {
      const user = await this.users.create({
        firstName: input.firstName,
        lastName: input.lastName,
        email,
        password,
        role,
      });
      return toPublicUser(user);
    } catch (error) {
      // Lost a race against a concurrent registration with the same e-mail.
      if (isUniqueViolation(error)) throw this.emailTaken();
      throw error;
    }
  }

  findByEmail(email: string): Promise<UserEntity | null> {
    return this.users.findByEmail(email.toLowerCase());
  }

  findById(id: string): Promise<UserEntity | null> {
    return this.users.findById(id);
  }

  async getProfile(id: string): Promise<PublicUser> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    return toPublicUser(user);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<PublicUser> {
    await this.getProfile(id);
    return toPublicUser(await this.users.updateProfile(id, dto));
  }

  private emailTaken(): ConflictError {
    return new ConflictError('EMAIL_ALREADY_EXISTS', 'An account with this e-mail already exists');
  }
}
