import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const GOOGLE_API = "https://generativelanguage.googleapis.com/v1beta/";
const LINES_PER_JOB = 16;
const CONCURRENT_JOBS = 12;

export interface BatchLine {
  readonly lineId: string;
  readonly hash: string;
  readonly model: string;
  readonly text: string;
  readonly style: string;
  readonly voice: string;
}

interface BatchJob {
  readonly displayName: string;
  readonly entries: readonly Pick<BatchLine, "lineId" | "hash">[];
  name?: string;
}

export interface BatchAudio {
  readonly candidates?: Array<{
    finishReason?: string;
    content?: {parts?: Array<{inlineData?: {mimeType?: string; data?: string}}>};
  }>;
  readonly usageMetadata?: {promptTokenCount?: number; candidatesTokenCount?: number;
    candidatesTokensDetails?: Array<{modality: string; tokenCount: number}>};
}

interface BatchRow {
  readonly metadata?: {key?: string};
  readonly response?: BatchAudio;
  readonly error?: {message?: string};
}

interface BatchOperation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: {message?: string};
  readonly metadata?: {displayName?: string; state?: string};
  readonly response?: {inlinedResponses?: {inlinedResponses?: BatchRow[]}};
}

class BatchHttpError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function saveJobs(path: string, jobs: readonly BatchJob[]): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify(jobs, null, 2));
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runGeminiTtsBatch(
  pending: readonly BatchLine[],
  jobsPath: string,
  headers: Record<string, string>,
  encodeConcurrency: number,
  accept: (line: BatchLine, audio: BatchAudio) => Promise<void>,
  countRequest: () => void,
  log: (message: string) => void,
): Promise<void> {
  const jobs: BatchJob[] = existsSync(jobsPath) ? JSON.parse(readFileSync(jobsPath, "utf8")) : [];
  const pendingById = new Map(pending.map(line => [line.lineId, line]));
  const key = headers["x-goog-api-key"];
  const reportError = (message: string) => key ? message.replaceAll(key, "[redacted]") : message;

  async function request(path: string, body?: unknown) {
    for (let attempt = 0; ; attempt += 1) {
      countRequest();
      const response = await fetch(GOOGLE_API + path, {
        method: body === undefined ? "GET" : "POST",
        headers, redirect: "error", signal: AbortSignal.timeout(90_000),
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await response.json();
      if (response.ok) return data;
      // A 5xx on submission can be ambiguous. Preserve its checkpoint for lookup.
      const retryAfterMs = Number(response.headers.get("retry-after")) * 1000;
      if (attempt < 4 && retryAfterMs <= 300_000
        && (response.status === 429 || (body === undefined && response.status >= 500))) {
        await sleep(Math.max(retryAfterMs, 1000 * 2 ** attempt));
        continue;
      }
      throw new BatchHttpError(response.status,
        reportError(`Gemini batch HTTP ${response.status}: ${data.error?.message ?? "No details."}`));
    }
  }

  async function recoverJob(displayName: string): Promise<string | undefined> {
    let pageToken = "";
    do {
      const query = new URLSearchParams({pageSize: "100"});
      if (pageToken) query.set("pageToken", pageToken);
      const page = await request(`batches?${query}`) as {
        operations?: BatchOperation[]; batches?: BatchOperation[]; nextPageToken?: string;
      };
      const recovered = (page.operations ?? page.batches)?.find(item => item.metadata?.displayName === displayName);
      if (recovered?.name) return recovered.name;
      pageToken = page.nextPageToken ?? "";
    } while (pageToken);
  }

  const uncovered = new Map(pendingById);
  const active: BatchJob[] = [];
  for (const job of [...jobs]) {
    if (!job.entries.some(entry => pendingById.get(entry.lineId)?.hash === entry.hash)) continue;
    if (!job.name) {
      job.name = await recoverJob(job.displayName);
      if (!job.name) {
        await sleep(3000);
        job.name = await recoverJob(job.displayName);
      }
      if (!job.name) {
        jobs.splice(jobs.indexOf(job), 1);
        saveJobs(jobsPath, jobs);
        continue;
      }
      saveJobs(jobsPath, jobs);
    }
    active.push(job);
    for (const entry of job.entries) {
      if (uncovered.get(entry.lineId)?.hash === entry.hash) uncovered.delete(entry.lineId);
    }
  }

  const byModel = new Map<string, BatchLine[]>();
  for (const line of uncovered.values()) {
    const group = byModel.get(line.model) ?? [];
    group.push(line);
    byModel.set(line.model, group);
  }
  const chunks: Array<{model: string; lines: BatchLine[]}> = [];
  for (const [model, lines] of byModel) {
    for (let start = 0; start < lines.length; start += LINES_PER_JOB) {
      chunks.push({model, lines: lines.slice(start, start + LINES_PER_JOB)});
    }
  }

  async function submit({model, lines}: {model: string; lines: BatchLine[]}): Promise<BatchJob> {
    const entries = lines.map(({lineId, hash}) => ({lineId, hash}));
    const suffix = createHash("sha256").update(JSON.stringify(entries)).digest("hex").slice(0, 10);
    const job: BatchJob = {displayName: `sogg-tts-${suffix}`, entries};
    jobs.push(job);
    // Write the intent first. A failure after sending the POST can be recovered by name.
    saveJobs(jobsPath, jobs);
    const submitted = await request(`models/${encodeURIComponent(model)}:batchGenerateContent`, {batch: {
      displayName: job.displayName,
      inputConfig: {requests: {requests: lines.map(line => ({
        metadata: {key: line.lineId},
        request: {
          contents: [{role: "user", parts: [{text: line.text, speechMetadata: {style: line.style}}]}],
          generationConfig: {responseModalities: ["AUDIO"], speechConfig: {voiceConfig: {voice: line.voice}}},
        },
      }))}},
    }}).catch(error => {
      if (error instanceof BatchHttpError && error.status >= 400 && error.status < 500) {
        jobs.pop();
        saveJobs(jobsPath, jobs);
      }
      throw error;
    }) as BatchOperation;
    if (!submitted.name) throw new Error(`Gemini did not return a resource name for ${job.displayName}.`);
    job.name = submitted.name;
    saveJobs(jobsPath, jobs);
    return job;
  }

  log(`  Gemini batch queue  : ${active.length} submitted jobs, ${chunks.length} to submit, ${pending.length} takes`);
  const failures: string[] = [];
  const queue = new Set(active);
  let nextChunk = 0;
  while (queue.size > 0 || nextChunk < chunks.length) {
    while (queue.size < CONCURRENT_JOBS && nextChunk < chunks.length) {
      queue.add(await submit(chunks[nextChunk]!));
      nextChunk += 1;
    }
    for (const job of queue) {
      if (!/^batches\/[a-z0-9-]+$/i.test(job.name ?? "")) throw new Error("Invalid Gemini batch resource name.");
      const operation = await request(job.name!) as BatchOperation;
      const state = operation.metadata?.state;
      if (!operation.done && !["BATCH_STATE_SUCCEEDED", "BATCH_STATE_FAILED",
        "BATCH_STATE_CANCELLED", "BATCH_STATE_EXPIRED"].includes(state ?? "")) continue;
      queue.delete(job);
      const rows = operation.response?.inlinedResponses?.inlinedResponses;
      if (!Array.isArray(rows) || rows.length !== job.entries.length) {
        failures.push(reportError(`${job.displayName}: ${operation.error?.message ?? state ?? "incomplete result"}`));
        continue;
      }
      const saveRow = async (entry: BatchJob["entries"][number], index: number) => {
        const line = pendingById.get(entry.lineId);
        if (!line || line.hash !== entry.hash) return;
        const row = rows[index];
        try {
          if (row?.metadata?.key && row.metadata.key !== entry.lineId) throw new Error("Result key mismatch.");
          if (!row?.response) throw new Error(row?.error?.message ?? "No audio response.");
          await accept(line, row.response);
          pendingById.delete(line.lineId);
        } catch (error) {
          failures.push(reportError(`${entry.lineId}: ${describeError(error)}`));
        }
      };
      for (let i = 0; i < job.entries.length; i += encodeConcurrency) {
        await Promise.all(job.entries.slice(i, i + encodeConcurrency).map((entry, j) => saveRow(entry, i + j)));
      }
    }
    if (queue.size > 0) await sleep(20_000);
  }
  // Completed jobs can be submitted afresh for just their missing entries on recovery.
  saveJobs(jobsPath, []);
  if (failures.length > 0) throw new Error(failures.join("\n"));
}
