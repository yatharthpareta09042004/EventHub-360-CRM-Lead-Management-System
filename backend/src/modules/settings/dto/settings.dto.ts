import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/i, { message: 'Subdomain may only contain letters, numbers, and hyphens' })
  subdomain?: string;

  @IsOptional()
  @IsIn(['Starter', 'Professional', 'Enterprise', 'White-Label'])
  plan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  gstin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  pan?: string;

  @IsOptional()
  @IsIn(['INR', 'USD', 'EUR'])
  baseCurrency?: string;
}
