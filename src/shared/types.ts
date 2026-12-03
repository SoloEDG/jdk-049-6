export type Point = { x: number; y: number };
export type Pose = Point & { angle: number };
export type LayerMode = "combined" | "plate" | "filter";
export type SymbolName = "diamond" | "arrow" | "gate";

/** Shape of the reflecting edge of the shallow basin. */
export type BoundaryId = "open" | "fold" | "slant";
/** 0 近板, 1 中板, 2 远板. */
export type StoneId = 0 | 1 | 2;
/** The two source stations on the deck. */
export type SlotId = 0 | 1;

export interface MembranePlan {
  boundary: BoundaryId;
  /** Which source station each emitter occupies. */
  slots: [SlotId, SlotId];
  /** 0 keeps the emitter at its station phase, 1 inverts it. */
  phases: [0 | 1, 0 | 1];
  /** Footfall order: one plate per step. */
  order: [StoneId, StoneId, StoneId];
}

export interface Room {
  id: string;
  name: string;
  material: string;
  code: string;
  glyph: SymbolName;
  token: string;
  period: number;
  angle: number;
  target: Point;
  initial: Pose;
  requiredRail: number;
  /** Half-extents of the shallow basin; absent on rooms without a membrane. */
  basin?: Point;
  /** Prescribed order in which the plates must take sustained load. */
  sequence?: [StoneId, StoneId, StoneId];
}

export interface RoomRun {
  pose: Pose;
  rail: number;
  hints: number;
}

export interface Finding {
  roomId: string;
  token: string;
  rail: number;
  pose: Pose;
}

export interface GameSave {
  active: string;
  rooms: Record<string, RoomRun>;
  findings: Finding[];
}

export interface Viewport {
  width: number;
  height: number;
  scale: number;
  x: number;
  y: number;
}
