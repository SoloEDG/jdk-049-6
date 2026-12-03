import type { MembranePlan, Room, StoneId } from "@/shared/types";
import type { KeyRegion, Outcome, Reading, Trigger } from "../model/types";
import { rules, stoneLabels } from "../model/rules";
import { falseHoldsOf, fieldFor, realTriggersOf, traceOf } from "./field";

export function footingsFor(plan: MembranePlan) {
  return plan.order.map((stone, i) => ({ stone, at: rules.steps[i] }));
}

function sequenceOf(room: Room): StoneId[] {
  return room.sequence ?? [0, 1, 2];
}

export function readingAt(room: Room, plan: MembranePlan, step: number): Reading {
  const field = fieldFor(room, plan, footingsFor(plan));
  const samples = traceOf(field, step, rules.end);
  const triggers = realTriggersOf(samples);
  const falseHolds = falseHoldsOf(samples);
  const order = triggers.map((t) => t.stone);
  const preamble = triggers.some((t) => t.at < rules.steps[0]);
  const wanted = sequenceOf(room);
  const orderOk =
    order.length >= 3 &&
    order[0] === wanted[0] &&
    order[1] === wanted[1] &&
    order[2] === wanted[2];
  // A decoy is a green patch a plate held while its sustained load stayed
  // under the threshold. The eye accepts that stripe; the plate does not.
  const decoys = [...new Set(falseHolds.map((hold) => hold.stone))];
  return { step, triggers, falseHolds, order, preamble, orderOk, decoys };
}

/** Coarse and fine probes must agree before a dossier is verified. */
export function outcomeFor(room: Room, plan: MembranePlan): Outcome {
  const coarse = readingAt(room, plan, rules.probes[0]);
  const fine = readingAt(room, plan, rules.probes[1]);
  const verified =
    coarse.orderOk === fine.orderOk &&
    coarse.order.join() === fine.order.join() &&
    coarse.preamble === fine.preamble &&
    coarse.decoys.join() === fine.decoys.join() &&
    coarse.triggers.length === fine.triggers.length;

  const wanted = sequenceOf(room);
  const order = fine.order;
  const orderOk = fine.orderOk;
  const preamble = fine.preamble;
  const decoys = fine.decoys;

  const notes: string[] = [];
  if (!verified)
    notes.push(
      `粗步长（首触发 ${Math.round(coarse.triggers[0]?.at ?? 0)} 帧）与细步长（首触发 ${Math.round(
        fine.triggers[0]?.at ?? 0,
      )} 帧）判定不一致，结论标为未证实`,
    );
  if (preamble) {
    const early = fine.triggers.find((t) => t.at < rules.steps[0]);
    if (early) notes.push(`${stoneLabels[early.stone]}在第一步落地前接通，属抢先触发`);
  }
  for (const stone of decoys) {
    const hold = fine.falseHolds.find((h) => h.stone === stone)!;
    notes.push(
      `${stoneLabels[stone]}在 ${Math.round(hold.from)}–${Math.round(
        hold.to,
      )} 帧亮绿色图样，但持续载荷比阈值低 ${hold.gap.toFixed(1)}，只是旁路反射`,
    );
  }
  if (order.length < 3 && !preamble && decoys.length === 0)
    notes.push("运行结束仍有板面未接通");
  if (order.length >= 3 && !orderOk)
    notes.push(`接通次序 ${order.map((s) => stoneLabels[s]).join("→")} 与规定不符`);

  const triggers: Trigger[] = fine.triggers.map((t) => ({
    stone: t.stone,
    at: t.at,
    strength: t.strength,
  }));
  const key = findKey(fine, orderOk, wanted);
  if (key) notes.push(key.why);

  return {
    verified,
    order,
    orderOk,
    preamble,
    complete: order.length >= 3,
    falseStones: decoys,
    triggers,
    notes,
    key,
    probes: [coarse, fine],
  };
}

function findKey(
  fine: Reading,
  orderOk: boolean,
  wanted: StoneId[],
): KeyRegion | null {
  if (!fine.triggers.length && !fine.falseHolds.length) return null;
  const hold = fine.falseHolds[0];
  if (hold)
    return {
      stone: hold.stone,
      from: Math.max(0, hold.from - 90),
      to: hold.to + 90,
      why: `关键区：${stoneLabels[hold.stone]}在 ${Math.round(hold.from)}–${Math.round(
        hold.to,
      )} 帧的绿色只由旁路反射维持，其间持续载荷差 ${hold.gap.toFixed(
        1,
      )}；步长细化时最先翻转的就是这段`,
    };
  if (!orderOk) {
    const index = fine.triggers.findIndex((t, i) => t.stone !== wanted[i]);
    const culprit = fine.triggers[index >= 0 ? index : 0];
    if (culprit)
      return {
        stone: culprit.stone,
        from: Math.max(0, culprit.at - 110),
        to: culprit.at + 110,
        why: `${stoneLabels[culprit.stone]}在 ${Math.round(
          culprit.at,
        )} 帧接通，不在规定次序内；关键区在其前后 110 帧`,
      };
  }
  let margin = Infinity;
  let where = 0;
  let stone: StoneId = 1;
  for (const trigger of fine.triggers) {
    const gap = Math.abs(trigger.strength - rules.sustain);
    if (gap < margin) {
      margin = gap;
      where = trigger.at;
      stone = trigger.stone;
    }
  }
  return {
    stone,
    from: Math.max(0, where - 90),
    to: where + 90,
    why: `最接近阈值的持续载荷在 ${Math.round(
      where,
    )} 帧（${stoneLabels[stone]}），前后 90 帧是步长细化最敏感的地带`,
  };
}

const perms: StoneId[][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

export const planList: MembranePlan[] = (() => {
  const out: MembranePlan[] = [];
  for (const boundary of ["open", "fold", "slant"] as const)
    for (const phases of [
      [0, 0],
      [0, 1],
      [1, 1],
    ] as const)
      for (const slots of [
        [0, 1],
        [1, 0],
      ] as const)
        for (const order of perms)
          out.push({
            boundary,
            slots: [slots[0], slots[1]],
            phases: [phases[0], phases[1]],
            order: [order[0], order[1], order[2]],
          });
  return out;
})();

export interface Batch {
  matches: { plan: MembranePlan; outcome: Outcome }[];
  tested: number;
}

export function searchPlans(room: Room): Batch {
  const matches: Batch["matches"] = [];
  let tested = 0;
  for (const plan of planList) {
    if (tested >= rules.budget) break;
    tested += 1;
    const outcome = outcomeFor(room, plan);
    if (clears(outcome)) matches.push({ plan, outcome });
  }
  return { matches, tested };
}

export function clears(outcome: Outcome) {
  return (
    outcome.verified &&
    outcome.orderOk &&
    !outcome.preamble &&
    outcome.falseStones.length === 0 &&
    outcome.order.length >= 3
  );
}
