import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Branch } from './branch.entity.js';

describe('Branch.resolveLogoUrl', () => {
  const originalStoragePublicUrl = process.env.STORAGE_PUBLIC_URL;

  beforeEach(() => {
    delete process.env.STORAGE_PUBLIC_URL;
  });

  afterEach(() => {
    if (originalStoragePublicUrl !== undefined) {
      process.env.STORAGE_PUBLIC_URL = originalStoragePublicUrl;
    } else {
      delete process.env.STORAGE_PUBLIC_URL;
    }
  });

  it('leaves null logoUrl unchanged', () => {
    process.env.STORAGE_PUBLIC_URL =
      'https://pub-19b9045f1fc94706b9dff7a379e32caf.r2.dev';
    const branch = new Branch();
    branch.logoUrl = null;

    branch.resolveLogoUrl();

    expect(branch.logoUrl).toBeNull();
  });

  it('leaves full http(s) logoUrl unchanged', () => {
    process.env.STORAGE_PUBLIC_URL =
      'https://pub-19b9045f1fc94706b9dff7a379e32caf.r2.dev';
    const branch = new Branch();
    branch.logoUrl = 'https://cdn.example.com/logos/branch-1.png';

    branch.resolveLogoUrl();

    expect(branch.logoUrl).toBe('https://cdn.example.com/logos/branch-1.png');
  });

  it('prefixes relative logoUrl with STORAGE_PUBLIC_URL and normalizes slashes', () => {
    process.env.STORAGE_PUBLIC_URL =
      'https://pub-19b9045f1fc94706b9dff7a379e32caf.r2.dev/';
    const branch = new Branch();
    branch.logoUrl = '/logos/branch-1.png';

    branch.resolveLogoUrl();

    expect(branch.logoUrl).toBe(
      'https://pub-19b9045f1fc94706b9dff7a379e32caf.r2.dev/logos/branch-1.png',
    );
  });

  it('leaves relative logoUrl unchanged when STORAGE_PUBLIC_URL is not set', () => {
    const branch = new Branch();
    branch.logoUrl = '/uploads/logos/branch-1.png';

    branch.resolveLogoUrl();

    expect(branch.logoUrl).toBe('/uploads/logos/branch-1.png');
  });
});
