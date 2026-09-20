/**
 * MEDIMESH INDIA 2.0 — Local In-Memory Async Import Queue & Worker
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Deterministic, non-blocking asynchronous queue and worker:
 * - Employs microtask/Promise scheduling to process jobs out-of-band.
 * - Adheres strictly to IImportJobQueue and IImportWorker contracts.
 * - Ready to be swapped with Redis / BullMQ in production without domain changes.
 */

import type {
  ImportJob,
  IImportJobQueue,
  IImportWorker,
  IImportProcessor,
} from './queue-interfaces.ts';

export class LocalAsyncImportQueue implements IImportJobQueue {
  private jobs: Map<string, ImportJob> = new Map();
  private queue: string[] = [];
  private jobCounter = 0;

  async enqueue(jobData: Omit<ImportJob, 'id' | 'status' | 'createdAt'>): Promise<ImportJob> {
    const id = `job-${++this.jobCounter}`;
    const job: ImportJob = {
      ...jobData,
      id,
      status: 'QUEUED',
      createdAt: new Date().toISOString(),
    };

    this.jobs.set(id, job);
    this.queue.push(id);
    return { ...job };
  }

  async dequeue(): Promise<ImportJob | null> {
    const nextId = this.queue.shift();
    if (!nextId) return null;
    const job = this.jobs.get(nextId);
    if (!job) return null;

    job.status = 'PROCESSING';
    job.startedAt = new Date().toISOString();
    return { ...job };
  }

  async getJob(jobId: string): Promise<ImportJob | null> {
    const job = this.jobs.get(jobId);
    return job ? { ...job } : null;
  }

  async getJobByBatchId(batchId: string): Promise<ImportJob | null> {
    for (const job of this.jobs.values()) {
      if (job.batchId === batchId) {
        return { ...job };
      }
    }
    return null;
  }

  async listJobs(): Promise<ImportJob[]> {
    return Array.from(this.jobs.values()).map((j) => ({ ...j }));
  }

  updateJobStatus(jobId: string, status: 'COMPLETED' | 'FAILED', error?: string): void {
    const job = this.jobs.get(jobId);
    if (job) {
      job.status = status;
      job.completedAt = new Date().toISOString();
      if (error) job.error = error;
    }
  }

  reset(): void {
    this.jobs.clear();
    this.queue = [];
    this.jobCounter = 0;
  }
}

export class LocalImportWorker implements IImportWorker {
  private queue: LocalAsyncImportQueue;
  private processor: IImportProcessor | null = null;
  private running = false;
  private loopTimer: NodeJS.Timeout | null = null;

  constructor(queue: LocalAsyncImportQueue) {
    this.queue = queue;
  }

  setProcessor(processor: IImportProcessor): void {
    this.processor = processor;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.scheduleNext();
  }

  stop(): void {
    this.running = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  private scheduleNext(): void {
    if (!this.running) return;
    this.loopTimer = setTimeout(async () => {
      if (!this.running) return;
      try {
        await this.processNext();
      } finally {
        if (this.running) {
          this.scheduleNext();
        }
      }
    }, 25);
  }

  /**
   * Drains all queued jobs asynchronously.
   */
  async drain(): Promise<number> {
    let processed = 0;
    while (await this.processNext()) {
      processed++;
    }
    return processed;
  }

  /**
   * Processes the next available job in the queue.
   */
  async processNext(): Promise<boolean> {
    if (!this.processor) {
      return false;
    }

    const job = await this.queue.dequeue();
    if (!job) {
      return false;
    }

    try {
      if (job.type === 'PARSE_AND_VALIDATE') {
        const payload = job.payload as { fileContent: Uint8Array | string; selectedSheet?: string };
        await this.processor.processBatch(job.batchId, payload.fileContent, payload.selectedSheet);
      } else if (job.type === 'PUBLISH_BATCH') {
        const payload = job.payload as { reviewerId: string };
        await this.processor.publishBatch(job.batchId, payload.reviewerId);
      }

      this.queue.updateJobStatus(job.id, 'COMPLETED');
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this.queue.updateJobStatus(job.id, 'FAILED', errorMessage);
      return false;
    }
  }
}

export const defaultImportJobQueue = new LocalAsyncImportQueue();
export const defaultImportWorker = new LocalImportWorker(defaultImportJobQueue);
