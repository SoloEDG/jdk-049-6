import { Waves, FlaskConical, RotateCcw, Check, TriangleAlert } from "lucide-react";
import type { MembranePlan, StoneId } from "@/shared/types";
import type { MembraneState } from "../lib/useMembrane";
import {
  boundaries,
  phaseLabels,
  rules,
  slotLabels,
  stoneLabels,
} from "../model/rules";

const boundaryOrder = ["open", "fold", "slant"] as const;

export function MembraneControls({ state }: { state: MembraneState }) {
  const { plan } = state;
  return (
    <section className="control-section membrane-controls">
      <div className="section-heading">
        <h2>
          <Waves size={17} /> 浮膜边界
        </h2>
        <span>{boundaries[plan.boundary].label}</span>
      </div>
      <div className="segmented" role="group" aria-label="边界形状">
        {boundaryOrder.map((id) => (
          <button
            key={id}
            onClick={() => state.setBoundary(id)}
            aria-pressed={plan.boundary === id}
          >
            {boundaries[id].label}
          </button>
        ))}
      </div>
      <p className="fine-print">
        当前 {boundaries[plan.boundary].label}：反射{" "}
        {(boundaries[plan.boundary].reflect * 100).toFixed(0)}% · 静水位{" "}
        {boundaries[plan.boundary].base.toFixed(2)}；开阔边几乎不折返，折返边
        反射最强，斜切边让回波斜着扫过中板。
      </p>

      <div className="section-heading spaced">
        <h2>
          <FlaskConical size={17} /> 两处振源
        </h2>
      </div>
      {[0, 1].map((index) => (
        <div className="source-row" key={index}>
          <button
            className="chip"
            onClick={() => state.setSlot(index as 0 | 1)}
            aria-label={`切换第 ${index + 1} 振源站位`}
          >
            {plan.slots[index] === 0 ? slotLabels[0] : slotLabels[1]}
          </button>
          <button
            className="chip"
            onClick={() => state.setPhase(index as 0 | 1)}
            aria-pressed={plan.phases[index] === 1}
            aria-label={`切换第 ${index + 1} 振源相位`}
          >
            {phaseLabels[plan.phases[index]]}
          </button>
        </div>
      ))}
      <p className="fine-print">
        相位差与站位改变板下静压；同相时两源叠加，反相时相消。
      </p>

      <div className="section-heading spaced">
        <h2>落脚顺序</h2>
        <span>{rules.steps.map((s) => s).join(" / ")} 帧</span>
      </div>
      <div className="foot-order" role="group" aria-label="落脚顺序">
        {[0, 1, 2].map((slot) => (
          <select
            key={slot}
            value={plan.order[slot]}
            onChange={(event) => {
              const next = Number(event.currentTarget.value) as StoneId;
              // Swap with whichever step already holds that plate.
              const from = plan.order.findIndex((stone) => stone === next);
              const swapped = [...plan.order] as MembranePlan["order"];
              swapped[slot] = next;
              if (from >= 0) swapped[from] = plan.order[slot];
              state.setOrder(swapped);
            }}
            aria-label={`第 ${slot + 1} 脚`}
          >
            {[0, 1, 2].map((stone) => (
              <option key={stone} value={stone}>
                {slot + 1}·{stoneLabels[stone]}
              </option>
            ))}
          </select>
        ))}
      </div>
      <p className="fine-print">
        落脚会排水并改变近处反射，必须让三板按规定次序接通且不抢先。
      </p>
    </section>
  );
}

export function MembraneReadout({
  state,
  room,
}: {
  state: MembraneState;
  room: { sequence?: StoneId[] };
}) {
  const wanted = room.sequence ?? [0, 1, 2];
  const { draft } = state;
  const ok =
    draft.orderOk &&
    !draft.preamble &&
    draft.falseStones.length === 0 &&
    state.verified;
  return (
    <section className="control-section membrane-readout">
      <div className="section-heading">
        <h2>预演结论</h2>
        <span className={ok ? "ok" : "warn"}>
          {ok ? "满足规定" : draft.verified ? "未满足" : "未证实"}
        </span>
      </div>
      <ul className="verdict-list">
        <li>
          规定次序 <strong>{wanted.map((s) => stoneLabels[s]).join("→")}</strong>
          ／ 实际 <strong>{draft.order.map((s) => stoneLabels[s]).join("→") || "—"}</strong>
        </li>
        <li>
          抢跑 {draft.preamble ? <strong className="warn">有</strong> : "无"} · 虚假触发{" "}
          {draft.falseStones.length ? (
            <strong className="warn">{draft.falseStones.map((s) => stoneLabels[s]).join("、")}</strong>
          ) : (
            "无"
          )}
        </li>
        <li>
          步长核验{" "}
          {draft.verified ? "粗/细一致" : "不一致"} · 候选 {state.batch.tested} 组 · 符合{" "}
          {state.batch.matches.length} 组
        </li>
      </ul>
      {draft.key && (
        <p className="key-region">
          关键区 {stoneLabels[draft.key.stone]} · {Math.round(draft.key.from)}–
          {Math.round(draft.key.to)} 帧：{draft.key.why}
        </p>
      )}
      {draft.notes.length > 0 && (
        <ul className="notes">
          {draft.notes.map((note, i) => (
            <li key={i}>{note}</li>
          ))}
        </ul>
      )}
      <div className="probe-switch">
        <span>步长视图</span>
        {(["粗步长", "细步长"] as const).map((label, index) => (
          <button
            key={label}
            className="chip"
            aria-pressed={state.probe === index}
            onClick={() => state.setProbe(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="scan-actions">
        <button className="scan-button" onClick={state.commit}>
          {ok ? <Check size={16} /> : <TriangleAlert size={16} />}{" "}
          {ok ? "收录本次做法" : "收录会被拒"}
        </button>
        <button
          className="icon-button"
          onClick={state.applySuggestion}
          title="载入预演给出的做法"
          aria-label="载入预演给出的做法"
        >
          <RotateCcw size={16} />
        </button>
      </div>
      {state.rejectNote.length > 0 && (
        <p className="hint" role="status">
          {state.rejectNote.join(" ")}
        </p>
      )}
    </section>
  );
}

export type { MembranePlan };
