import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { REFRESH_TOKEN_TYPE } from './auth.constants';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private jwtService: JwtService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async validateUser(username: string, password: string): Promise<any> {
    this.logger.debug(`Searching for user: ${username}`);

    const user = await this.userRepo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'roles')
      .leftJoinAndSelect('user.branch', 'branch')
      .where('user.username = :username OR user.email = :email', {
        username,
        email: username,
      })
      .addSelect('user.password')
      .getOne();

    if (user && (await bcrypt.compare(password, user.password))) {
      this.logger.debug(`Password matched for user: ${user.username}`);
      const { password: _pw, ...result } = user;
      return result;
    }

    this.logger.warn(`User not found or invalid password for: ${username}`);
    return null;
  }

  async login(user: any) {
    const payload = {
      username: user.username,
      sub: user.id,
      roles: user.roles,
      branchId: user.branchId ?? user.branch?.id ?? null,
      branch: user.branch ?? null,
    };
    return {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(
        { sub: user.id, type: REFRESH_TOKEN_TYPE },
        { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '30d') as any },
      ),
      user: {
        id: user.id,
        username: user.username,
        roles: user.roles,
        email: user.email,
        branchId: user.branchId ?? user.branch?.id ?? null,
        branch: user.branch ?? null,
      },
    };
  }

  /** Swap a valid refresh token for a fresh access + refresh token (used by the owner mobile app). */
  async refresh(refreshToken: string) {
    let payload: { sub?: number; type?: string };
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }
    if (payload.type !== REFRESH_TOKEN_TYPE || !payload.sub) {
      throw new UnauthorizedException('Not a refresh token');
    }
    const user = await this.userRepo.findOne({
      where: { id: payload.sub },
      relations: ['roles'],
    });
    if (!user) throw new UnauthorizedException('User no longer exists');
    return this.login(user);
  }

  async register(username: string, password: string, roles: string[]) {
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = this.userRepo.create({
      username,
      password: hashedPassword,
      roles: roles.map((role) => ({ name: role })),
    });
    return this.userRepo.save(newUser);
  }

  async resetPassword(usernameOrEmail: string, password: string): Promise<{ message: string }> {
    const user = await this.userRepo.findOne({
      where: [{ username: usernameOrEmail }, { email: usernameOrEmail }],
    });
    if (!user) {
      throw new Error('User not found');
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    await this.userRepo.save(user);
    return { message: 'Password has been reset successfully' };
  }

  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'password', 'username', 'email'],
    });

    if (!user) {
      throw new Error('User not found');
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await this.userRepo.save(user);

    return { message: 'Password changed successfully' };
  }
}
