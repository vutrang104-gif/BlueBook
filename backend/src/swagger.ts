import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureSwagger(app: INestApplication) {
  const enabled = process.env.SWAGGER_ENABLED?.trim();
  if (enabled ? enabled !== 'true' : process.env.NODE_ENV === 'production') return;

  const config = new DocumentBuilder()
    .setTitle('BlueBook API')
    .setDescription('REST API BlueBook. Đăng nhập qua /api/auth/login để trình duyệt nhận cookie phiên trước khi thử các API yêu cầu xác thực. API quản trị yêu cầu tài khoản admin.')
    .setVersion('0.1.0')
    .addCookieAuth('bluebook_session', { type: 'apiKey', in: 'cookie', name: 'bluebook_session' }, 'bluebook_session')
    .addApiKey({ type: 'apiKey', in: 'header', name: 'x-shipping-webhook-secret' }, 'shipping_webhook')
    .build();

  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config), {
    customSiteTitle: 'BlueBook API Documentation',
    swaggerOptions: { persistAuthorization: false },
  });
}
