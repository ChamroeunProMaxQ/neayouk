import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { R2StorageService } from './r2-storage.service.js';

describe('R2StorageService', () => {
  let mockS3Client: { send: ReturnType<typeof vi.fn> };

  const createService = (
    env: Record<string, string | undefined>,
    s3: S3Client,
  ) => {
    const configService = {
      get: (key: string) => env[key],
      getOrThrow: (key: string) => {
        if (!env[key]) throw new Error(`Missing ${key}`);
        return env[key];
      },
    } as unknown as ConfigService;

    return new R2StorageService(s3, configService);
  };

  beforeEach(() => {
    mockS3Client = {
      send: vi.fn().mockResolvedValue({}),
    };
  });

  it('uploads buffer to R2 and returns public URL', async () => {
    const service = createService(
      {
        R2_BUCKET_NAME: 'neayouk-bucket',
        STORAGE_PUBLIC_URL: 'https://cdn.neayouk.edu.kh/',
      },
      mockS3Client as unknown as S3Client,
    );

    const buffer = Buffer.from('hello-png');
    const result = await service.uploadBuffer(
      buffer,
      '/logos/branch-1.png',
      'image/png',
    );

    expect(mockS3Client.send).toHaveBeenCalledTimes(1);
    const command = mockS3Client.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'neayouk-bucket',
      Key: 'logos/branch-1.png',
      Body: buffer,
      ContentType: 'image/png',
    });
    expect(result).toEqual({
      key: 'logos/branch-1.png',
      url: 'https://cdn.neayouk.edu.kh/logos/branch-1.png',
    });
  });

  it('returns raw key when STORAGE_PUBLIC_URL is not set', async () => {
    const service = createService(
      { R2_BUCKET_NAME: 'neayouk-bucket' },
      mockS3Client as unknown as S3Client,
    );

    const result = await service.uploadBuffer(
      Buffer.from('hello-png'),
      'logos/branch-1.png',
      'image/png',
    );

    expect(result).toEqual({
      key: 'logos/branch-1.png',
      url: 'logos/branch-1.png',
    });
  });

  it('deletes object from R2 when given a full STORAGE_PUBLIC_URL', async () => {
    const service = createService(
      {
        R2_BUCKET_NAME: 'neayouk-bucket',
        STORAGE_PUBLIC_URL: 'https://cdn.neayouk.edu.kh',
      },
      mockS3Client as unknown as S3Client,
    );

    const deleted = await service.deleteFile(
      'https://cdn.neayouk.edu.kh/logos/branch-1.png',
    );

    expect(deleted).toBe(true);
    const command = mockS3Client.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'neayouk-bucket',
      Key: 'logos/branch-1.png',
    });
  });

  it('returns false when R2 delete throws an error', async () => {
    mockS3Client.send.mockRejectedValueOnce(new Error('network error'));
    const service = createService(
      { R2_BUCKET_NAME: 'neayouk-bucket' },
      mockS3Client as unknown as S3Client,
    );

    const deleted = await service.deleteFile('logos/branch-1.png');
    expect(deleted).toBe(false);
  });
});
