import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync } from "fs";
import path from "path";
import { nanoid } from "nanoid";
import type { ReceiptParseResult } from "@/lib/receipt-types";
import type { ReceiptJob } from "@/lib/receipt-types";

export type { ReceiptJob } from "@/lib/receipt-types";

function jobsDir() {
  const dir = path.join(process.cwd(), "data", "receipt-jobs");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function jobPath(id: string) {
  return path.join(jobsDir(), `${id}.json`);
}

export function saveReceiptJob(input: {
  householdId: string;
  result: ReceiptParseResult;
  previewDataUrl?: string | null;
}): ReceiptJob {
  const job: ReceiptJob = {
    id: nanoid(),
    householdId: input.householdId,
    result: input.result,
    previewDataUrl: input.previewDataUrl ?? null,
    createdAt: Date.now(),
  };
  writeFileSync(jobPath(job.id), JSON.stringify(job), "utf8");
  return job;
}

export function loadReceiptJob(id: string, householdId: string): ReceiptJob | null {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
  const p = jobPath(id);
  if (!existsSync(p)) return null;
  try {
    const job = JSON.parse(readFileSync(p, "utf8")) as ReceiptJob;
    if (job.householdId !== householdId) return null;
    // 30分で失効
    if (Date.now() - job.createdAt > 30 * 60 * 1000) {
      try {
        unlinkSync(p);
      } catch {
        /* ignore */
      }
      return null;
    }
    return job;
  } catch {
    return null;
  }
}

export function deleteReceiptJob(id: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return;
  const p = jobPath(id);
  if (existsSync(p)) {
    try {
      unlinkSync(p);
    } catch {
      /* ignore */
    }
  }
}
