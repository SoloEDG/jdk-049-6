import type { BoundaryId, Point, Room } from "@/shared/types";

export interface BoundarySpec {
  label: string;
  /** Share of the travelling wave folded back off the basin edge. */
  reflect: number;
  /** Water depth carried over from before the run. */
  base: number;
}

export const boundaries: Record<BoundaryId, BoundarySpec> = {
  open: { label: "开阔边", reflect: 0.06, base: 3.4 },
  fold: { label: "折返边", reflect: 0.86, base: 3.0 },
  slant: { label: "斜切边", reflect: 0.3, base: 3.75 },
};

export interface StoneSpec {
  point: Point;
  window: number;
  kick: number;
  drain: number;
  settle: number;
}

export const phaseLabels = ["同相", "反相"] as const;
export const stoneLabels = ["近板", "中板", "远板"] as const;
export const slotLabels = ["上图源", "下图源"] as const;

/** Coefficients shared by the planner and the live canvas. */
export const rules = {
  speed: 1.9,
  /** Level over a footprint becomes load at this rate. */
  area: 1.0,
  /** Pressure the standing sources hold before any foot lands. */
  ambient: 0.85,
  /** Landing kick of the near plate; others scale down by index. */
  kickScale: 8.23,
  /** Wavelength of the standing pattern, in world units. */
  standingWave: 236,
  /** Load a plate needs before its contact counts as real. */
  sustain: 6.42,
  /** Load at which the live pattern starts drawing green. */
  green: 5.51,
  /** A real trigger earlier than this cannot open the sequence. */
  lead: 300,
  steps: [84, 248, 412] as const,
  end: 1420,
  coarse: 3.2,
  fine: 0.36,
  /** Frames for the foot's own patch to peak, then fall back. */
  rise: 62,
  /** Frames for displaced water to leave the footprint, and to seep back. */
  drainRise: 54,
  fillBack: 620,
  /** Displaced water that spills onto neighbouring footprints. */
  spillShare: 0.55,
  spillReach: 224,
  spillLag: 70,
  spillRamp: 90,
  spillLife: 1400,
  /** Share of a foot's lift carried to its neighbours and how far. */
  carry: 0.63,
  liftReach: 243,
  /** Folded crest: gain, life, reach, ripple period. */
  crestGain: 0.71,
  crestLife: 320,
  crestReach: 220,
  ripple: 104,
  /** Base delay before the folded crest arrives, plus a nearness chase. */
  crestDelay: 153,
  crestChase: 103,
  /** Frames a load must hold before it counts as sustained. */
  dwell: 88,
  /** Plans the preflight may sample. */
  budget: 144,
  /** Coarse and fine steps used to test whether a verdict flips. */
  probes: [3.2, 0.36] as const,
};

const offsets: Point[] = [
  { x: -188, y: 24 },
  { x: 6, y: 1 },
  { x: 194, y: -18 },
];
const r2 = (n: number) => Math.round(n * 100) / 100;

export function stonesFor(room: Room): StoneSpec[] {
  const b = room.basin ?? { x: 200, y: 150 };
  const scale = b.y / 184;
  return offsets.map((o, i) => ({
    point: { x: r2(room.target.x + o.x), y: r2(room.target.y + o.y) },
    window: r2(0.52 + 0.09 * i),
    kick: r2(scale * (rules.kickScale - 0.6 * i)),
    drain: r2(scale * (0.55 + 0.06 * i)),
    settle: r2(150 + 34 * i),
  }));
}

export function sourcesFor(room: Room, boundary: BoundaryId): [Point, Point] {
  const b = room.basin ?? { x: 200, y: 150 };
  const s = boundaries[boundary];
  const side = b.x + 42;
  return [
    { x: r2(room.target.x - side), y: r2(room.target.y - b.y * 0.54) },
    {
      x: r2(room.target.x - side + 22 + 18 * s.reflect),
      y: r2(room.target.y + b.y * 0.58),
    },
  ];
}

/** Where the foot presses beside each plate. */
export function footSpot(room: Room, stone: number): Point {
  const b = room.basin ?? { x: 200, y: 150 };
  const spec = stonesFor(room)[Math.min(2, Math.max(0, stone))];
  return {
    x: r2(spec.point.x + b.x * 0.18),
    y: r2(spec.point.y - b.y * 0.22),
  };
}

export function edgeFor(room: Room, boundary: BoundaryId) {
  const b = room.basin ?? { x: 200, y: 150 };
  const tilt = boundary === "slant" ? -0.42 : 0.05;
  const reach = boundary === "open" ? 1.3 : boundary === "fold" ? 1.0 : 1.08;
  const normal = { x: Math.cos(tilt), y: Math.sin(tilt) };
  return {
    origin: {
      x: r2(room.target.x + normal.x * b.x * reach),
      y: r2(room.target.y + normal.y * b.x * reach),
    },
    normal,
    tilt,
  };
}
