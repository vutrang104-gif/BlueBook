import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import express from 'express';
import { join } from 'path';
import { configureSwagger } from './swagger';

async function bootstrap() {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (process.env.NODE_ENV === 'production' && (!sessionSecret || sessionSecret.length < 32)) {
    throw new Error('SESSION_SECRET must contain at least 32 characters in production');
  }
  if (!sessionSecret) console.warn('SESSION_SECRET is not set; using the development-only fallback');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use('/api/uploads', express.static(join(process.cwd(), 'uploads'), { immutable: true, maxAge: '30d', index: false }));
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  configureSwagger(app);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000));
  console.log(`API running at http://localhost:${process.env.PORT || 3000}/api`);
}
bootstrap();
