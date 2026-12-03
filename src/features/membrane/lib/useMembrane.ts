import { useEffect, useMemo, useState } from "react";
import type { MembranePlan, Room, StoneId } from "@/shared/types";
import type { ArchiveRecord, Batch, Dossier, Outcome } from "../model/types";
import { boundaries, rules } from "../model/rules";
import { footingsFor, outcomeFor, searchPlans } from "./analysis";
import { fieldFor, readPlate } from "./field";
import { loadMembrane, saveMembrane } from "./storage";

export type View = "stripes" | "load" | "bypass";

export interface MembraneState {
  plan: MembranePlan;
  setBoundary: (boundary: MembranePlan["boundary"]) => void;
  setPhase: (index: 0 | 1) => void;
  setSlot: (index: 0 | 1) => void;
  setOrder: (order: MembranePlan["order"]) => void;
  draft: Outcome;
  batch: Batch;
  dossier: Dossier | null;
  verified: boolean;
  view: View;
  setView: (view: View) => void;
  probe: number;
  setProbe: (probe: number) => void;
  recorded: ArchiveRecord[];
  commit: () => boolean;
  rejectNote: string[];
  live: (t: number) => {
    load: [number, number, number];
    crest: [number, number, number];
    level: [number, number, number];
    green: [boolean, boolean, boolean];
    bypass: [number, number, number];
    sustained: [number, number, number];
  };
  rejected: string[];
  applySuggestion: () => void;
}

export function useMembrane(room: Room): MembraneState {
  const [save, setSave] = useState(loadMembrane);
  const [plan, setPlan] = useState<MembranePlan>(() => {
    const stored = save.dossier[room.id];
    return stored
      ? {
          boundary: stored.plan.boundary,
          slots: stored.plan.slots,
          phases: stored.plan.phases,
          order: stored.plan.order,
        }
      : { boundary: "open", slots: [0, 1], phases: [0, 0], order: [0, 1, 2] };
  });
  const [view, setView] = useState<View>("stripes");
  const [probe, setProbe] = useState(1);
  const [notice, setNotice] = useState<string[]>([]);

  useEffect(() => {
    setSave(loadMembrane());
  }, [room.id]);

  useEffect(() => {
    saveMembrane(save);
  }, [save]);

  const draft = useMemo(() => outcomeFor(room, plan), [room, plan]);
  const batch = useMemo(() => searchPlans(room), [room]);
  const dossier = save.dossier[room.id] ?? null;
  // Verified means the coarse and fine probes agree. A dossier records that
  // this plan was verified and archived once; it is not a precondition.
  const verified = draft.verified;

  const field = useMemo(
    () => fieldFor(room, plan, footingsFor(plan)),
    [room, plan],
  );

  const live = (t: number) => {
    const selfish: [number, number, number] = [0, 0, 0];
    const crest: [number, number, number] = [0, 0, 0];
    const level: [number, number, number] = [0, 0, 0];
    const green: [boolean, boolean, boolean] = [false, false, false];
    const bypass: [number, number, number] = [0, 0, 0];
    const sustained: [number, number, number] = [0, 0, 0];
    for (const stone of [0, 1, 2] as StoneId[]) {
      const reading = readPlate(field, stone, t);
      selfish[stone] = reading.shown;
      sustained[stone] = reading.sustained;
      crest[stone] = reading.crest;
      level[stone] = reading.level;
      bypass[stone] = reading.bypass;
      green[stone] = reading.shown >= rules.green;
    }
    return { load: selfish, crest, level, green, bypass, sustained };
  };

  const record = (
    acceptedFlag: boolean,
    rejections: string[],
  ): ArchiveRecord => ({
    file: `${room.code}-${save.archive.length + 1}`,
    roomId: room.id,
    accepted: acceptedFlag,
    rejections,
    plan,
    footings: footingsFor(plan),
    triggers: draft.triggers,
    verified: draft.verified,
    probes: draft.probes.length,
    at: Date.now(),
  });

  const push = (entry: ArchiveRecord, patchDossier: boolean) =>
    setSave((prev) => ({
      dossier: patchDossier
        ? {
            ...prev.dossier,
            [room.id]: {
              roomId: room.id,
              plan,
              verified: true,
              probes: draft.probes.length,
              notes: draft.notes,
            },
          }
        : prev.dossier,
      archive: [...prev.archive, entry],
    }));

  const commit = () => {
    if (!draft.orderOk || draft.preamble || draft.falseStones.length) {
      push(
        record(false, [
          draft.orderOk ? "" : "接通次序不符合规定",
          draft.preamble ? "存在抢先触发" : "",
          draft.falseStones.length
            ? `${draft.falseStones.length} 处仅绿色无持续载荷`
            : "",
        ].filter(Boolean)),
        false,
      );
      setNotice(["条件未满足，本次运行未能收录：", ...draft.notes]);
      return false;
    }
    if (!verified) {
      push(record(false, ["步长细化后判定翻转，未证实"]), false);
      setNotice([
        "该做法在细步长下会翻转，已标为未证实，暂不收录。",
        ...draft.notes,
      ]);
      return false;
    }
    push(record(true, []), true);
    setNotice(["已收录：实际落脚与触发次序已存档。"]);
    return true;
  };

  const applySuggestion = () => {
    const pick = batch.matches[0]?.plan;
    if (pick) setPlan(pick);
    setNotice(
      pick ? ["已载入预演给出的做法，可再核验后收录。"] : ["预演未找到可收录的做法。"],
    );
  };

  return {
    plan,
    setBoundary: (boundary) => {
      if (!boundaries[boundary]) return;
      setPlan((prev) => ({ ...prev, boundary }));
      setNotice([]);
    },
    setPhase: (index) => {
      setPlan((prev) => ({
        ...prev,
        phases: [
          index === 0 ? ((prev.phases[0] + 1) % 2) as 0 | 1 : prev.phases[0],
          index === 1 ? ((prev.phases[1] + 1) % 2) as 0 | 1 : prev.phases[1],
        ],
      }));
      setNotice([]);
    },
    setSlot: (index) => {
      setPlan((prev) => ({
        ...prev,
        slots: [
          index === 0 ? ((prev.slots[0] === 0 ? 1 : 0) as 0 | 1) : prev.slots[0],
          index === 1 ? ((prev.slots[1] === 0 ? 1 : 0) as 0 | 1) : prev.slots[1],
        ],
      }));
      setNotice([]);
    },
    setOrder: (order) => {
      setPlan((prev) => ({ ...prev, order }));
      setNotice([]);
    },
    draft,
    batch,
    dossier,
    verified,
    view,
    setView,
    probe,
    setProbe,
    recorded: save.archive,
    commit,
    rejectNote: notice,
    live,
    rejected: save.archive
      .filter((r) => !r.accepted)
      .map((r) => `${r.file}：${r.rejections.join("；")}`),
    applySuggestion,
  };
}
