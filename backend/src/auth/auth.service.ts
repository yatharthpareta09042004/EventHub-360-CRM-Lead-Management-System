import { Injectable, ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DEFAULT_PIPELINE_STAGES, DEFAULT_TENANT_ROLES } from '../common/bootstrap.service';
import { getJwtRefreshSecret, getJwtSecret } from '../common/config';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const { email, password, firstName, lastName, phone, companyName, subdomain } = dto;
    const normalizedSubdomain = subdomain.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const existingTenant = await this.prisma.tenant.findUnique({
      where: { subdomain: normalizedSubdomain },
    });
    if (existingTenant) {
      throw new ConflictException('Subdomain is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    return await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: companyName,
          subdomain: normalizedSubdomain,
          plan: 'Professional',
        },
      });

      const company = await tx.company.create({
        data: {
          tenantId: tenant.id,
          name: companyName,
        },
      });

      const branch = await tx.branch.create({
        data: {
          companyId: company.id,
          name: 'Main HQ',
        },
      });

      let adminRole: any;
      for (const r of DEFAULT_TENANT_ROLES) {
        const createdRole = await tx.role.create({
          data: {
            tenantId: tenant.id,
            name: r.name,
            description: r.description,
          },
        });
        if (r.name === 'Admin') {
          adminRole = createdRole;
        }
      }

      for (let i = 0; i < DEFAULT_PIPELINE_STAGES.length; i++) {
        await tx.pipelineStage.create({
          data: {
            companyId: company.id,
            name: DEFAULT_PIPELINE_STAGES[i],
            sortOrder: i + 1,
          },
        });
      }

      await tx.property.create({
        data: {
          companyId: company.id,
          name: `${companyName} Main Property`,
        },
      });

      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          companyId: company.id,
          branchId: branch.id,
          email,
          passwordHash,
          firstName,
          lastName,
          phone,
        },
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: adminRole.id,
        },
      });

      const tokens = await this.generateTokens(user, ['Admin']);

      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          roles: ['Admin'],
          tenantId: tenant.id,
          companyId: company.id,
        },
        ...tokens,
      };
    });
  }

  async login(dto: LoginDto) {
    const { email, password } = dto;

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user || user.deletedAt || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const roles = user.userRoles.map((ur) => ur.role.name);
    const tokens = await this.generateTokens(user, roles);

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        entity: 'User',
        entityId: user.id,
        action: 'Login',
        ipAddress: '127.0.0.1',
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles,
        tenantId: user.tenantId,
        companyId: user.companyId,
      },
      ...tokens,
    };
  }

  async refresh(dto: RefreshTokenDto) {
    try {
      const payload = this.jwtService.verify(dto.refreshToken, {
        secret: getJwtRefreshSecret(),
      });
      if (!payload?.sub) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: BigInt(payload.sub) },
        include: {
          userRoles: { include: { role: true } },
        },
      });

      if (!user || user.deletedAt || !user.isActive) {
        throw new UnauthorizedException('User account is inactive');
      }

      const roles = user.userRoles.map((ur) => ur.role.name);
      const tokens = await this.generateTokens(user, roles);

      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          roles,
          tenantId: user.tenantId,
          companyId: user.companyId,
        },
        ...tokens,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: BigInt(userId) },
    });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User not found');
    }

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return { success: true, message: 'Password updated successfully' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || user.deletedAt || !user.isActive) {
      return {
        success: true,
        message: 'If an account with that email exists, password reset instructions have been issued.',
      };
    }

    const resetToken = this.jwtService.sign(
      { sub: user.id.toString(), purpose: 'password_reset' },
      { secret: getJwtSecret(), expiresIn: '15m' },
    );

    return {
      success: true,
      message: 'If an account with that email exists, password reset instructions have been issued.',
      ...(process.env.NODE_ENV !== 'production' ? { resetToken } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    try {
      const payload = this.jwtService.verify(dto.token, {
        secret: getJwtSecret(),
      });
      if (payload?.purpose !== 'password_reset' || !payload?.sub) {
        throw new BadRequestException('Invalid reset token');
      }

      const passwordHash = await bcrypt.hash(dto.newPassword, 10);
      await this.prisma.user.update({
        where: { id: BigInt(payload.sub) },
        data: { passwordHash },
      });

      return { success: true, message: 'Password reset successfully. You can now sign in.' };
    } catch {
      throw new BadRequestException('Invalid or expired password reset token');
    }
  }

  async generateTokens(user: any, roles: string[]) {
    const payload = {
      sub: user.id.toString(),
      email: user.email,
      roles,
      tenantId: user.tenantId.toString(),
      companyId: user.companyId ? user.companyId.toString() : null,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: getJwtSecret(),
      expiresIn: '1h',
    });

    const refreshToken = this.jwtService.sign(
      { sub: user.id.toString() },
      {
        secret: getJwtRefreshSecret(),
        expiresIn: '7d',
      },
    );

    return {
      accessToken,
      refreshToken,
    };
  }
}
