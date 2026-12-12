import { Request, Response } from 'express';
import { getAuth } from '../../../common/interfaces/auth-context';
import { getValidated } from '../../../middleware/validation.middleware';
import { UpdateProfileDto, updateProfileSchema } from '../dto/user.dto';
import { UserService } from '../services/user.service';

export class UserController {
  constructor(private readonly users: UserService) {}

  getMe = async (_req: Request, res: Response): Promise<void> => {
    const profile = await this.users.getProfile(getAuth(res).userId);
    res.json({ success: true, data: profile });
  };

  updateMe = async (_req: Request, res: Response): Promise<void> => {
    const dto: UpdateProfileDto = getValidated(res, 'body', updateProfileSchema);
    const profile = await this.users.updateProfile(getAuth(res).userId, dto);
    res.json({ success: true, data: profile });
  };
}
