/**
 * MEDIMESH INDIA 2.0 — Asynchronous Import Queue Interfaces
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Pluggable worker & queue abstractions:
 * - Decouples ingestion pipeline from external infrastructure.
 * - Allows swapping local memory queues with BullMQ, Redis, or Cloud tasks
 *   without rewriting the domain or UI layers.
 */

export type ImportJobType = 'PARSE_AND_VALIDATE' | 'PUBLISH_BATCH';
export type ImportJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface ImportJob<T = unknown> {
  id: string;
  batchId: string;
  type: ImportJobType;
  payload: T;
  status: ImportJobStatus;
  error?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
}

export interface IImportJobQueue {
  enqueue(job: Omit<ImportJob, 'id' | 'status' | 'createdAt'>): Promise<ImportJob>;
  dequeue(): Promise<ImportJob | null>;
  getJob(jobId: string): Promise<ImportJob | null>;
  getJobByBatchId(batchId: string): Promise<ImportJob | null>;
  listJobs(): Promise<ImportJob[]>;
}

export interface IImportProcessor {
  processBatch(batchId: string, fileContent: Uint8Array | string, selectedSheet?: string): Promise<void>;
  publishBatch(batchId: string, reviewerId: string): Promise<void>;
}

export interface IImportWorker {
  start(): void;
  stop(): void;
  isRunning(): boolean;
  processNext(): Promise<boolean>;
}
