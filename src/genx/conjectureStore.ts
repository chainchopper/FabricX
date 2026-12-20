/**
 * conjectureStore — this device's verified conjecture-shard
 * records (Dec 17, 2026 slice).
 *
 * A record exists ONLY for a shard whose verification passed
 * on this device: a reproduction score that matched its
 * deterministic re-run, or a novelty citation that resolved.
 * Records persist on-device (the genxStore prefs pattern) and
 * are the source of each card's earned funnel milestones and
 * of the Juice already settled for them. Nothing here travels
 * to the room yet — room-allocator verification is a later
 * slice, and the UI labels these records as this device's.
 *
 * Powered by Nirvana
 */

import { getJSON, setJSON } from "../../app/utils/storage";
import {
  SHARD_MILESTONE,
  type ConjectureShardKind,
  type ConjectureStage,
} from "./conjectures";

export const CONJECTURE_RECORDS_KEY = "fabric_conjecture_records_v1";

export interface ConjectureRecord {
  /** Stable id: card + kind + verification fingerprint. The
   *  same verified work re-run produces the same id, so
   *  settlement (genxStore) can never pay it twice. */
  id: string;
  cardId: string;
  kind: ConjectureShardKind;
  at: number;
  /** Human-readable verification detail (score, citation…). */
  detail: string;
  /** Juice settled for this record. */
  juice: number;
}

let records: ConjectureRecord[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // A misbehaving consumer must not break the store.
    }
  });
}

export function getConjectureRecords(): ConjectureRecord[] {
  return records;
}

export function subscribeConjectureRecords(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function ensureConjectureRecordsLoaded(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await getJSON<unknown>(CONJECTURE_RECORDS_KEY, null);
    if (Array.isArray(raw)) {
      records = raw.filter(
        (r): r is ConjectureRecord =>
          !!r &&
          typeof r === "object" &&
          typeof (r as ConjectureRecord).id === "string" &&
          typeof (r as ConjectureRecord).cardId === "string" &&
          ((r as ConjectureRecord).kind === "reproduction" ||
            (r as ConjectureRecord).kind === "novelty") &&
          typeof (r as ConjectureRecord).juice === "number"
      );
      emit();
    }
  } catch {
    // A device that cannot read its records starts fresh;
    // settlement ids in genxStore still guard double-pay.
  }
}

/**
 * Add a verified record. Returns the record, or null when a
 * record with this id already exists (the same verified work
 * — already recorded, already settled, never paid twice).
 */
export function addConjectureRecord(
  record: ConjectureRecord
): ConjectureRecord | null {
  if (records.some((r) => r.id === record.id)) return null;
  records = [...records, record];
  void setJSON(CONJECTURE_RECORDS_KEY, records).catch(() => {
    // Persistence is a courtesy; the in-memory record stands.
  });
  emit();
  return record;
}

/** Funnel milestones a card has earned on this device. */
export function earnedMilestones(
  cardId: string,
  all: ConjectureRecord[] = records
): Set<ConjectureStage> {
  const earned = new Set<ConjectureStage>();
  for (const r of all) {
    if (r.cardId === cardId) earned.add(SHARD_MILESTONE[r.kind]);
  }
  return earned;
}
