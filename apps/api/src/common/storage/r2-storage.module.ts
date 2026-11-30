import { Global, Module, type Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { R2_CLIENT } from './r2-storage.constants.js';
import { R2StorageService } from './r2-storage.service.js';

export { R2_CLIENT };

export function resolveR2Endpoint(accountIdOrUrl: string): string {
  if (
    accountIdOrUrl.startsWith('http://') ||
    accountIdOrUrl.startsWith('https://')
  ) {
    return accountIdOrUrl;
  }
  return `https://${accountIdOrUrl}.r2.cloudflarestorage.com`;
}

export const r2ClientProvider: Provider = {
  provide: R2_CLIENT,
  useFactory: (configService: ConfigService): S3Client => {
    const accountId = configService.getOrThrow<string>('R2_ACCOUNT_ID');
    const accessKeyId =
      configService.get<string>('S3_ACCESS_KEY') ??
      configService.getOrThrow<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey =
      configService.get<string>('S3_SECRET_KEY') ??
      configService.getOrThrow<string>('R2_SECRET_ACCESS_KEY');

    return new S3Client({
      region: 'auto',
      endpoint: resolveR2Endpoint(accountId),
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  },
  inject: [ConfigService],
};

@Global()
@Module({
  providers: [r2ClientProvider, R2StorageService],
  exports: [R2StorageService],
})
export class R2StorageModule {}
