import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  // Valida apenas os parâmetros que declaram `schema` (@Body({ schema }), etc.).
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // CORS_ORIGIN aceita várias origens separadas por vírgula.
  // Com credentials: true o navegador exige origens explícitas (nunca '*').
  const origensPermitidas = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origem) => origem.trim())
    .filter((origem) => origem && origem !== '*');
  app.enableCors({
    origin: origensPermitidas,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400,
  });
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
