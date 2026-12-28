import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { memoryStorage } from 'multer';

export const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/gif': '.gif', 'image/avif': '.avif',
};

export const generateUploadFilename = (mimetype: string) =>
  `${randomUUID()}${imageExtensions[mimetype] || ''}`;

export const imageUploadStorage = memoryStorage();

export const imageUploadFilter = (_request: unknown, file: Express.Multer.File, callback: (error: Error | null, acceptFile: boolean) => void) =>
  imageExtensions[file.mimetype] ? callback(null, true) : callback(new BadRequestException('Chỉ hỗ trợ JPEG, PNG, WebP, GIF và AVIF'), false);
