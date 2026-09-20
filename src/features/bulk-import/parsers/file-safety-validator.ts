/**
 * MEDIMESH INDIA 2.0 — File Safety Validator
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Enforces strict upload boundaries:
 * 1. Allowed file extensions (.csv, .xlsx).
 * 2. MIME type whitelist.
 * 3. File size boundaries (no empty files, max limit e.g. 10MB).
 * 4. Cryptographic SHA-256 checksum generation for immutable provenance.
 * 5. Path traversal defense and filename sanitization.
 */

import { createHash } from 'node:crypto';
import type { ImportFileFormat } from '../domain/enums.ts';
import type { ImportFileMetadata } from '../domain/types.ts';

export const MAX_IMPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB limit
export const ALLOWED_EXTENSIONS = ['.csv', '.xlsx'] as const;

export const ALLOWED_MIME_TYPES = [
  'text/csv',
  'text/plain',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
] as const;

export interface FileValidationResult {
  isValid: boolean;
  format?: ImportFileFormat;
  metadata?: ImportFileMetadata;
  error?: string;
}

export class FileSafetyValidator {
  /**
   * Validates raw file buffer and original metadata.
   */
  static validate(params: {
    filename: string;
    mimeType: string;
    content: Uint8Array | Buffer;
    maxSizeBytes?: number;
  }): FileValidationResult {
    const { filename, mimeType, content, maxSizeBytes = MAX_IMPORT_FILE_SIZE_BYTES } = params;

    // 1. Filename validation and sanitization
    if (!filename || filename.trim().length === 0) {
      return { isValid: false, error: 'File validation failed: Filename cannot be empty.' };
    }

    const sanitizedFilename = this.sanitizeFilename(filename);
    const lowerFilename = sanitizedFilename.toLowerCase();

    // 2. Extension validation
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerFilename.endsWith(ext));
    if (!hasAllowedExt) {
      return {
        isValid: false,
        error: `File validation failed: Unsupported file extension in '${filename}'. Only .csv and .xlsx files are permitted.`,
      };
    }

    const format: ImportFileFormat = lowerFilename.endsWith('.xlsx') ? 'XLSX' : 'CSV';

    // 3. MIME type check
    const normalizedMime = mimeType ? mimeType.toLowerCase().trim() : '';
    const isMimeAllowed =
      normalizedMime === '' ||
      ALLOWED_MIME_TYPES.some((allowed) => normalizedMime.includes(allowed) || allowed.includes(normalizedMime));

    if (!isMimeAllowed) {
      return {
        isValid: false,
        error: `File validation failed: Unsupported MIME type '${mimeType}'.`,
      };
    }

    // 4. File size check (empty & max size bounds)
    const sizeBytes = content.byteLength;
    if (sizeBytes === 0) {
      return {
        isValid: false,
        error: 'File validation failed: File is empty (0 bytes). Import files must contain valid data.',
      };
    }

    if (sizeBytes > maxSizeBytes) {
      const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(1);
      const actualMb = (sizeBytes / (1024 * 1024)).toFixed(1);
      return {
        isValid: false,
        error: `File validation failed: File size (${actualMb} MB) exceeds maximum permitted threshold (${maxMb} MB).`,
      };
    }

    // 5. Cryptographic Checksum generation (SHA-256)
    const checksumSha256 = this.computeSha256(content);

    const metadata: ImportFileMetadata = {
      originalFilename: filename,
      sanitizedFilename,
      mimeType: normalizedMime || (format === 'CSV' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
      sizeBytes,
      checksumSha256,
      uploadedAt: new Date().toISOString(),
    };

    return {
      isValid: true,
      format,
      metadata,
    };
  }

  /**
   * Sanitizes filenames against directory traversal and control characters.
   */
  static sanitizeFilename(filename: string): string {
    // Strip paths and normalize
    const base = filename.replace(/^.*[\\/]/, '');
    // Strip control characters, quotes, and dangerous shell metacharacters
    const sanitized = base.replace(/[^a-zA-Z0-9._-]/g, '_').trim();
    return sanitized || 'unnamed_import_file';
  }

  /**
   * Computes SHA-256 hash of byte buffer.
   */
  static computeSha256(buffer: Uint8Array | Buffer): string {
    const hash = createHash('sha256');
    hash.update(buffer);
    return hash.digest('hex');
  }
}
