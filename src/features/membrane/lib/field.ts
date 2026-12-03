import type { MembranePlan, Point, Room, StoneId } from "@/shared/types";
import type { Footing, Sample } from "../model/types";
import { boundaries, edgeFor, rules, sourcesFor, stonesFor } from "../model/rules";

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const smooth = (n: number) => {
  const x = Math.max(0, Math.min(1, n));
  return x * x * (3 - 2 * x);
};

export interface MembraneField {
  room: Room;
  plan: MembranePlan;
  stones: ReturnType<typeof stonesFor>;
  sources: [Point, Point];
  edge: { origin: Point; normal: Point };
  reflect: number;
  base: number;
  footings: Footing[];
}

export function fieldFor(
  room: Room,
  plan: MembranePlan,
  footings: Footing[],
): MembraneField {
  return {
    room,
    plan,
    stones: stonesFor(room),
    sources: sourcesFor(room, plan.boundary),
    edge: edgeFor(room, plan.boundary),
    reflect: boundaries[plan.boundary].reflect,
    base: boundaries[plan.boundary].base,
    footings,
  };
}

/**
 * Standing pressure the two emitters already hold over a plate before anyone
 * steps. Which station each emitter sits on, and whether it is inverted,
 * decides how much the two trains add or cancel here.
 */
export function standingAt(field: MembraneField, stone: StoneId) {
  const spec = field.stones[stone];
  const k = (2 * Math.PI) / rules.standingWave;
  let re = 0;
  let im = 0;
  for (let i = 0; i < 2; i++) {
    const source = field.sources[field.plan.slots[i]];
    const phase = field.plan.phases[i] ? Math.PI : 0;
    const angle = k * dist(source, spec.point) + phase + i * 0.9;
    re += Math.cos(angle);
    im += Math.sin(angle);
  }
  return rules.ambient * Math.hypot(re, im);
}

/**
 * Water level over a footprint. A landing squeezes water out from under its
 * own patch; that water spills across the film onto the other plates late.
 */
export function levelOver(field: MembraneField, stone: StoneId, t: number) {
  const spec = field.stones[stone];
  let level = field.base;
  for (const foot of field.footings) {
    const u = t - foot.at;
    if (u <= 0) continue;
    const from = field.stones[foot.stone];
    if (foot.stone === stone) {
      level -=
        from.drain * smooth(u / rules.drainRise) * Math.exp(-u / rules.fillBack);
    } else {
      const gap = dist(from.point, spec.point);
      level +=
        from.drain *
        rules.spillShare *
        Math.exp(-gap / rules.spillReach) *
        smooth((u - rules.spillLag) / rules.spillRamp) *
        Math.exp(-(u - rules.spillLag) / rules.spillLife);
    }
  }
  return level;
}

/** The membrane face pressed up. It is what the plate actually bears. */
export function liftOver(field: MembraneField, stone: StoneId, t: number) {
  let lift = 0;
  for (const foot of field.footings) {
    const u = t - foot.at;
    if (u <= 0) continue;
    const from = field.stones[foot.stone];
    const gap = dist(from.point, field.stones[stone].point);
    const self = foot.stone === stone;
    const share = self ? 1 : rules.carry * Math.exp(-gap / rules.liftReach);
    if (share < 0.02) continue;
    lift +=
      from.kick * share * (u / rules.rise) * Math.exp(1 - u / rules.rise);
  }
  return lift;
}

/**
 * A folded crest of the wave each foot sends off the edge. It arrives late,
 * oscillates, and decays; the eye reads it as load, but it presses nothing
 * into the plate. This is the second, false "same-looking peak".
 */
export function crestAt(field: MembraneField, stone: StoneId, t: number) {
  const spec = field.stones[stone];
  let crest = 0;
  for (const foot of field.footings) {
    const from = field.stones[foot.stone];
    const gap = dist(from.point, spec.point);
    const travel = rules.crestDelay + Math.exp(-gap / 280) * rules.crestChase;
    const u = t - foot.at - travel;
    if (u <= 0) continue;
    crest +=
      field.reflect *
      from.kick *
      rules.crestGain *
      (0.5 + 0.5 * Math.cos((2 * Math.PI * u) / rules.ripple)) *
      Math.exp(-u / rules.crestLife) *
      Math.exp(-gap / rules.crestReach);
  }
  return crest;
}

/** How strongly the reflected copy reaches a plate, for the bypass readout. */
export function bypassAt(field: MembraneField, stone: StoneId, t: number) {
  const spec = field.stones[stone];
  const k = (2 * Math.PI) / rules.standingWave;
  let sum = 0;
  for (let i = 0; i < 2; i++) {
    const m = mirror(field.sources[field.plan.slots[i]], field);
    const phase = field.plan.phases[i] ? Math.PI : 0;
    sum += Math.cos(k * dist(m, spec.point) + phase);
  }
  const beat = 0.55 + 0.45 * Math.cos((2 * Math.PI * t) / rules.ripple);
  return Math.min(1, Math.abs(sum / 2) * field.reflect * 2.4 * beat);
}

function mirror(point: Point, field: MembraneField): Point {
  const { origin, normal } = field.edge;
  const d = (point.x - origin.x) * normal.x + (point.y - origin.y) * normal.y;
  return { x: point.x - 2 * d * normal.x, y: point.y - 2 * d * normal.y };
}

export interface PlateReading {
  level: number;
  lift: number;
  standing: number;
  crest: number;
  bypass: number;
  sustained: number;
  shown: number;
}

export function readPlate(
  field: MembraneField,
  stone: StoneId,
  t: number,
): PlateReading {
  const level = levelOver(field, stone, t);
  const lift = liftOver(field, stone, t);
  const standing = standingAt(field, stone);
  const crest = crestAt(field, stone, t);
  const sustained = level * rules.area + lift + standing;
  return {
    level,
    lift,
    standing,
    crest,
    bypass: bypassAt(field, stone, t),
    sustained,
    shown: sustained + crest,
  };
}

export function sampleAt(field: MembraneField, t: number): Sample {
  const load: [number, number, number] = [0, 0, 0];
  const sustained: [number, number, number] = [0, 0, 0];
  const level: [number, number, number] = [0, 0, 0];
  const lift: [number, number, number] = [0, 0, 0];
  const crest: [number, number, number] = [0, 0, 0];
  const bypass: [number, number, number] = [0, 0, 0];
  const green: [boolean, boolean, boolean] = [false, false, false];
  for (const stone of [0, 1, 2] as StoneId[]) {
    const reading = readPlate(field, stone, t);
    load[stone] = reading.shown;
    sustained[stone] = reading.sustained;
    level[stone] = reading.level;
    lift[stone] = reading.lift;
    crest[stone] = reading.crest;
    bypass[stone] = reading.bypass;
    green[stone] = reading.shown >= rules.green;
  }
  return { t, load, sustained, level, lift, crest, bypass, green };
}

export function traceOf(field: MembraneField, step: number, end: number) {
  const samples: Sample[] = [];
  for (let t = 0; t <= end; t += step) samples.push(sampleAt(field, t));
  return samples;
}

export interface RealTrigger {
  stone: StoneId;
  at: number;
  strength: number;
}

export interface FalseHold {
  stone: StoneId;
  from: number;
  to: number;
  /** How far the sustained load stayed below the threshold. */
  gap: number;
}

/**
 * A real contact is the first frame a plate both draws green and carries its
 * sustained threshold, held for the dwell window. That is the load the plate
 * can actually be pressed by, not merely the crest the eye sees.
 */
export function realTriggersOf(samples: Sample[]): RealTrigger[] {
  const triggers: RealTrigger[] = [];
  for (const stone of [0, 1, 2] as StoneId[]) {
    for (let i = 0; i < samples.length; i++) {
      if (!samples[i].green[stone]) continue;
      if (samples[i].sustained[stone] < rules.sustain) continue;
      let held = true;
      let strength = samples[i].sustained[stone];
      for (let k = i; k < samples.length; k++) {
        if (samples[k].t - samples[i].t > rules.dwell) break;
        if (!samples[k].green[stone] || samples[k].sustained[stone] < rules.sustain) {
          held = false;
          break;
        }
        strength = Math.max(strength, samples[k].sustained[stone]);
      }
      if (!held) continue;
      triggers.push({ stone, at: samples[i].t, strength });
      break;
    }
  }
  return triggers;
}

/** Green episodes that held, but whose sustained load never rose enough. */
export function falseHoldsOf(samples: Sample[]): FalseHold[] {
  const holds: FalseHold[] = [];
  for (const stone of [0, 1, 2] as StoneId[]) {
    let from: number | null = null;
    let best = 0;
    for (const sample of samples) {
      const litNoLoad = sample.green[stone] && sample.sustained[stone] < rules.sustain;
      if (litNoLoad) {
        if (from === null) from = sample.t;
        best = Math.max(best, sample.sustained[stone]);
      } else if (from !== null) {
        if (sample.t - from >= rules.dwell)
          holds.push({ stone, from, to: sample.t, gap: rules.sustain - best });
        from = null;
        best = 0;
      }
    }
    if (from !== null && samples[samples.length - 1].t - from >= rules.dwell)
      holds.push({ stone, from, to: samples[samples.length - 1].t, gap: rules.sustain - best });
  }
  return holds;
}

/** Ripple and bulge for the striped map only; carries no load. */
export function surfaceAt(
  field: MembraneField,
  point: Point,
  t: number,
) {
  let ripple = 0;
  const k = (2 * Math.PI) / rules.standingWave;
  for (let i = 0; i < 2; i++) {
    const source = field.sources[field.plan.slots[i]];
    const phase = field.plan.phases[i] ? Math.PI : 0;
    ripple += Math.cos(k * dist(source, point) + phase + i * 0.9 + t / 90);
    const m = mirror(source, field);
    ripple += 0.6 * Math.cos(k * dist(m, point) + phase + t / 90 + 0.4);
  }
  let bulge = 0;
  for (const foot of field.footings) {
    const u = t - foot.at;
    if (u <= 0) continue;
    const from = field.stones[foot.stone];
    bulge +=
      0.4 *
      (u / rules.rise) *
      Math.exp(1 - u / rules.rise) *
      Math.exp(-dist(from.point, point) / rules.liftReach);
  }
  return { ripple: ripple / 2, bulge };
}
