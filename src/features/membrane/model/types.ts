import type { MembranePlan, StoneId } from "@/shared/types";

export interface StoneSpec {
  point: { x: number; y: number };
  window: number;
  kick: number;
  drain: number;
  settle: number;
}

export interface Footing {
  stone: StoneId;
  at: number;
}

export interface Sample {
  t: number;
  /** What the stripe pattern reads as load, crest included. */
  load: [number, number, number];
  /** What the plate really holds. */
  sustained: [number, number, number];
  level: [number, number, number];
  lift: [number, number, number];
  crest: [number, number, number];
  bypass: [number, number, number];
  green: [boolean, boolean, boolean];
}

/** A contact the archive will keep: green AND sustained load above threshold. */
export interface Trigger {
  stone: StoneId;
  at: number;
  strength: number;
}

export interface KeyRegion {
  stone: StoneId;
  from: number;
  to: number;
  why: string;
}

export interface Reading {
  step: number;
  /** First real sustained contacts. */
  triggers: { stone: StoneId; at: number; strength: number }[];
  /** Green patches held with no real sustained load under them. */
  falseHolds: { stone: StoneId; from: number; to: number; gap: number }[];
  order: StoneId[];
  preamble: boolean;
  orderOk: boolean;
  decoys: StoneId[];
}

export interface Outcome {
  verified: boolean;
  order: StoneId[];
  orderOk: boolean;
  preamble: boolean;
  complete: boolean;
  /** Plates whose green came before their sustained load: decoys. */
  falseStones: StoneId[];
  /** The archive's trigger list: sustained contacts only. */
  triggers: Trigger[];
  notes: string[];
  key: KeyRegion | null;
  probes: [Reading, Reading];
}

export interface Batch {
  matches: { plan: MembranePlan; outcome: Outcome }[];
  tested: number;
}

export interface Dossier {
  roomId: string;
  plan: MembranePlan;
  verified: boolean;
  probes: number;
  notes: string[];
}

export interface ArchiveRecord {
  file: string;
  roomId: string;
  accepted: boolean;
  rejections: string[];
  plan: MembranePlan;
  footings: Footing[];
  triggers: Trigger[];
  verified: boolean;
  probes: number;
  at: number;
}
