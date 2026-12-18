import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import * as cookieParser from 'cookie-parser';
import * as express from 'express';
import * as fs from 'fs';
import * as path from 'path';
import helmet from 'helmet';
import { BigIntInterceptor } from './common/bigint.interceptor';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { getCorsOrigins } from './common/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1');

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );
  app.use(cookieParser());

  app.enableCors({
    origin: getCorsOrigins(),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new BigIntInterceptor());

  // Optionally serve the compiled React frontend from the same web service (e.g. on Render)
  const frontendDist = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
  const indexHtml = path.join(frontendDist, 'index.html');
  if (process.env.SERVE_FRONTEND === 'true' && fs.existsSync(indexHtml)) {
    app.use(express.static(frontendDist));
    app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api') ||
        req.path.startsWith('/socket.io')
      ) {
        return next();
      }
      return res.sendFile(indexHtml);
    });
  }

  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`EventHub 360 backend service running on http://localhost:${port}/api/v1`);
}
bootstrap();
