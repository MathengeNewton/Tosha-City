import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Logger,
  Post,
  Request,
  UnauthorizedException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { AuthService } from '../auth/auth.service';
import { LoginResponseDto } from '../auth/dto/login-response.dto';
import { RefreshTokenDto } from '../auth/dto/refresh-token.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../roles/entities/role.entity';

class OwnerLoginDto {
  @ApiProperty({ example: 'admin' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ example: 'admin123' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

const OWNER_APP_ROLES = new Set([UserRole.OWNER, UserRole.ADMIN]);

function roleNames(user: { roles?: Array<{ name?: string } | string> }) {
  return (user?.roles ?? [])
    .map((r) => (typeof r === 'string' ? r : r?.name))
    .filter(Boolean) as string[];
}

function canUseOwnerApp(user: { roles?: Array<{ name?: string } | string> }) {
  return roleNames(user).some((name) => OWNER_APP_ROLES.has(name as UserRole));
}

/** Auth endpoints for the owner mobile app only — not the web dashboard. */
@ApiTags('Owner Auth')
@Controller('owner/auth')
export class OwnerAuthController {
  private readonly logger = new Logger(OwnerAuthController.name);

  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: 'Owner app login (owner/admin only)' })
  @ApiBody({ type: OwnerLoginDto })
  @ApiOkResponse({ type: LoginResponseDto })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async login(@Body() dto: OwnerLoginDto) {
    this.logger.log(`Owner app login attempt for: ${dto.username}`);
    const user = await this.authService.validateUser(dto.username, dto.password);
    if (!user) {
      throw new UnauthorizedException('Wrong username or password');
    }
    if (!canUseOwnerApp(user)) {
      throw new ForbiddenException(
        'This app is for the business owner. Ask the admin to give your account the owner role.',
      );
    }
    return this.authService.login(user);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh owner app tokens (owner/admin only)' })
  @ApiBody({ type: RefreshTokenDto })
  @ApiOkResponse({ type: LoginResponseDto })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async refresh(@Body() dto: RefreshTokenDto) {
    const result = await this.authService.refresh(dto.refresh_token);
    if (!canUseOwnerApp(result.user)) {
      throw new ForbiddenException('This app is for the business owner.');
    }
    return result;
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current owner app user' })
  me(@Request() req) {
    return {
      id: req.user.userId,
      username: req.user.username,
      roles: req.user.roles,
    };
  }
}
