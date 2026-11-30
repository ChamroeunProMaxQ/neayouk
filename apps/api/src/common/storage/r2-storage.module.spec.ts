import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import {
  R2_CLIENT,
  R2StorageModule,
  r2ClientProvider,
  resolveR2Endpoint,
} from './r2-storage.module.js';
import { R2StorageService } from './r2-storage.service.js';

describe('R2StorageModule', () => {
  it('should compile and resolve R2StorageService and S3Client', async () => {
    const env: Record<string, string> = {
      R2_ACCOUNT_ID: 'test-account-123',
      S3_ACCESS_KEY: 'test-access-key',
      S3_SECRET_KEY: 'test-secret-key',
      R2_BUCKET_NAME: 'test-bucket',
    };

    const module = await Test.createTestingModule({
      providers: [
        r2ClientProvider,
        R2StorageService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => env[key],
            getOrThrow: (key: string) => {
              if (!env[key]) throw new Error(`Missing ${key}`);
              return env[key];
            },
          },
        },
      ],
    }).compile();

    const service = module.get(R2StorageService);
    const client = module.get(R2_CLIENT);

    expect(service).toBeInstanceOf(R2StorageService);
    expect(client).toBeInstanceOf(S3Client);
  });

  it('should export R2StorageService from R2StorageModule', () => {
    const exportsMeta = Reflect.getMetadata('exports', R2StorageModule);
    expect(exportsMeta).toContain(R2StorageService);
  });

  it('resolveR2Endpoint should support both account ID and full URL', () => {
    expect(resolveR2Endpoint('my-account')).toBe(
      'https://my-account.r2.cloudflarestorage.com',
    );
    expect(
      resolveR2Endpoint('https://custom.r2.cloudflarestorage.com'),
    ).toBe('https://custom.r2.cloudflarestorage.com');
  });

  it('r2ClientProvider should fallback to R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY', () => {
    const env: Record<string, string> = {
      R2_ACCOUNT_ID: 'my-account',
      R2_ACCESS_KEY_ID: 'r2-key',
      R2_SECRET_ACCESS_KEY: 'r2-secret',
    };
    const factory = (
      r2ClientProvider as { useFactory: (c: ConfigService) => S3Client }
    ).useFactory;
    const client = factory({
      get: (k: string) => env[k],
      getOrThrow: (k: string) => {
        if (!env[k]) throw new Error(`Missing ${k}`);
        return env[k];
      },
    } as unknown as ConfigService);

    expect(client).toBeInstanceOf(S3Client);
  });
});
