const DEV_ACCESS_FALLBACK = 'eventhub360-dev-access-secret-only';
const DEV_REFRESH_FALLBACK = 'eventhub360-dev-refresh-secret-only';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 16)) {
    throw new Error('JWT_SECRET must be set (min 16 chars) in production');
  }
  return secret || DEV_ACCESS_FALLBACK;
}

export function getJwtRefreshSecret(): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 16)) {
    throw new Error('JWT_REFRESH_SECRET must be set (min 16 chars) in production');
  }
  return secret || DEV_REFRESH_FALLBACK;
}

export function getCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS;
  const list =
    raw && raw.trim().length > 0
      ? raw.split(',').map((s) => s.trim()).filter(Boolean)
      : ['http://localhost:3000', 'http://127.0.0.1:3000'];

  const renderUrl = process.env.RENDER_EXTERNAL_URL?.trim();
  if (renderUrl && !list.includes(renderUrl)) {
    list.push(renderUrl);
  }
  return list;
}
