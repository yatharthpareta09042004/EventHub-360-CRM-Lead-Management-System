import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from './prisma.service';

export const DEFAULT_PIPELINE_STAGES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Won',
  'Lost',
];

export const DEFAULT_TENANT_ROLES = [
  { name: 'Super Admin', description: 'Full platform access' },
  { name: 'Admin', description: 'Company Owner/Admin' },
  { name: 'Sales Manager', description: 'CRM & Quotations' },
  { name: 'Event Manager', description: 'Event Operations & Vendors' },
  { name: 'Finance Manager', description: 'Invoicing, Payments & P&L' },
  { name: 'Staff', description: 'Tasks & Housekeeping execution' },
  { name: 'Vendor', description: 'External Vendor Partner' },
  { name: 'Guest Client', description: 'Client Portal Access' },
];

@Injectable()
export class BootstrapService implements OnModuleInit {
  private readonly logger = new Logger(BootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const shouldSeed =
      process.env.SEED_DEFAULT_ADMIN === 'true' ||
      (process.env.NODE_ENV !== 'production' && process.env.SEED_DEFAULT_ADMIN !== 'false');

    if (!shouldSeed) {
      return;
    }

    try {
      await this.ensureDefaultAdminAccount();
    } catch (error) {
      this.logger.warn(`Bootstrap admin check skipped/failed: ${(error as Error).message}`);
    }
  }

  private async ensureDefaultAdminAccount() {
    const adminEmail = process.env.DEFAULT_ADMIN_EMAIL || 'admin@eventhub360.com';
    const existingAdmin = await this.prisma.user.findUnique({
      where: { email: adminEmail },
    });
    if (existingAdmin) {
      return;
    }

    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || '123456';
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    await this.prisma.$transaction(async (tx) => {
      let tenant = await tx.tenant.findUnique({
        where: { subdomain: 'eventhub' },
      });
      if (!tenant) {
        tenant = await tx.tenant.create({
          data: {
            name: 'EventHub Enterprise',
            subdomain: 'eventhub',
            plan: 'Enterprise',
          },
        });
      }

      let company = await tx.company.findFirst({
        where: { tenantId: tenant.id },
      });
      if (!company) {
        company = await tx.company.create({
          data: {
            tenantId: tenant.id,
            name: 'EventHub Enterprise',
            baseCurrency: 'INR',
          },
        });
      }

      let branch = await tx.branch.findFirst({
        where: { companyId: company.id },
      });
      if (!branch) {
        branch = await tx.branch.create({
          data: {
            companyId: company.id,
            name: 'Main HQ',
          },
        });
      }

      let superAdminRole = await tx.role.findFirst({
        where: { tenantId: tenant.id, name: 'Super Admin' },
      });
      for (const r of DEFAULT_TENANT_ROLES) {
        const existingRole = await tx.role.findFirst({
          where: { tenantId: tenant.id, name: r.name },
        });
        if (!existingRole) {
          const created = await tx.role.create({
            data: {
              tenantId: tenant.id,
              name: r.name,
              description: r.description,
            },
          });
          if (r.name === 'Super Admin') {
            superAdminRole = created;
          }
        } else if (r.name === 'Super Admin') {
          superAdminRole = existingRole;
        }
      }

      for (let i = 0; i < DEFAULT_PIPELINE_STAGES.length; i++) {
        const stageName = DEFAULT_PIPELINE_STAGES[i];
        const existingStage = await tx.pipelineStage.findFirst({
          where: { companyId: company.id, name: stageName },
        });
        if (!existingStage) {
          await tx.pipelineStage.create({
            data: {
              companyId: company.id,
              name: stageName,
              sortOrder: i + 1,
            },
          });
        }
      }

      const existingProperty = await tx.property.findFirst({
        where: { companyId: company.id },
      });
      if (!existingProperty) {
        await tx.property.create({
          data: {
            companyId: company.id,
            name: 'Main Property',
          },
        });
      }

      const adminUser = await tx.user.create({
        data: {
          tenantId: tenant.id,
          companyId: company.id,
          branchId: branch.id,
          email: adminEmail,
          passwordHash,
          firstName: 'Super',
          lastName: 'Admin',
        },
      });

      if (superAdminRole) {
        await tx.userRole.create({
          data: {
            userId: adminUser.id,
            roleId: superAdminRole.id,
          },
        });
      }
    });

    this.logger.log('Initialized default admin account (admin@eventhub360.com)');
  }
}
