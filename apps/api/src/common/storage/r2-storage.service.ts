import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { R2_CLIENT } from './r2-storage.constants.js';

export interface UploadedFileResult {
  key: string;
  url: string;
}

@Injectable()
export class R2StorageService {
  private readonly logger = new Logger(R2StorageService.name);
  private readonly bucketName: string;
  private readonly publicUrl: string | undefined;

  constructor(
    @Inject(R2_CLIENT)
    private readonly s3Client: S3Client,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
  ) {
    this.bucketName = this.configService.getOrThrow<string>('R2_BUCKET_NAME');
    this.publicUrl =
      this.configService.get<string>('STORAGE_PUBLIC_URL') ??
      this.configService.get<string>('R2_PUBLIC_URL');
  }

  async uploadBuffer(
    buffer: Buffer,
    key: string,
    contentType?: string,
  ): Promise<UploadedFileResult> {
    const normalizedKey = key.replace(/^\/+/, '');

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: normalizedKey,
        Body: buffer,
        ContentType: contentType,
      }),
    );

    return {
      key: normalizedKey,
      url: this.getPublicUrl(normalizedKey),
    };
  }

  async deleteFile(keyOrUrl: string): Promise<boolean> {
    const key = this.extractKey(keyOrUrl);
    if (!key) return false;

    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        }),
      );
      return true;
    } catch (err: unknown) {
      this.logger.error(
        `Error deleting file "${key}" from Cloudflare R2:`,
        err instanceof Error ? err.message : err,
      );
      return false;
    }
  }

  getPublicUrl(key: string): string {
    const normalizedKey = key.replace(/^\/+/, '');
    if (this.publicUrl) {
      return `${this.publicUrl.replace(/\/+$/, '')}/${normalizedKey}`;
    }
    return normalizedKey;
  }

  private extractKey(keyOrUrl: string): string {
    if (!keyOrUrl) return '';
    if (this.publicUrl) {
      const base = this.publicUrl.replace(/\/+$/, '');
      if (keyOrUrl.startsWith(`${base}/`)) {
        return keyOrUrl.slice(base.length + 1);
      }
    }
    return keyOrUrl.replace(/^\/+/, '');
  }
}
