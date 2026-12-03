import { useEffect, useRef } from "react";
import type { Room } from "@/shared/types";
import type { MembraneState } from "../lib/useMembrane";
import { canvasSize, paintFrame } from "../lib/paint";
import { rules, stoneLabels } from "../model/rules";

export function MembraneStage({
  room,
  state,
  time,
}: {
  room: Room;
  state: MembraneState;
  time: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current)
      paintFrame(canvas.current, room, {
        t: time,
        plan: state.plan,
        view: state.view,
      });
  }, [room, state.plan, state.view, time]);

  const flat = state.draft.probes[state.probe === 0 ? 0 : 1];
  return (
    <section className="membrane" aria-label="浅水浮膜观察台">
      <canvas
        ref={canvas}
        width={canvasSize.width}
        height={canvasSize.height}
        className="membrane-canvas"
        aria-label="浅水浮膜上的条纹、板下受力与旁路反射"
      />
      <div className="membrane-legend">
        <span>
          <i className="dot green" /> 绿色图样
        </span>
        <span>
          <i className="dot crest" /> 膜面抬升（非持续）
        </span>
        <span>
          <i className="dot bypass" /> 旁路反射
        </span>
      </div>
      <div className="membrane-foot">
        <span>
          t = {Math.round(time)} · 第{" "}
          {state.plan.order.filter((_, i) => time >= rules.steps[i]).length} 脚
        </span>
        <span>
          {stoneLabels[state.plan.order[0]]}→{stoneLabels[state.plan.order[1]]}→
          {stoneLabels[state.plan.order[2]]}
        </span>
        <span>
          {state.probe === 0 ? "粗步长" : "细步长"} · 触发 {flat.triggers.length} 处
          {flat.decoys.length > 0 ? ` · 绿而无载 ${flat.decoys.length}` : ""}
        </span>
      </div>
    </section>
  );
}

export function MembraneTimeline({
  state,
  time,
  setTime,
}: {
  state: MembraneState;
  time: number;
  setTime: (t: number) => void;
}) {
  const marks = state.draft.triggers.map((t) => t.at);
  const decoys = state.draft.probes[1].falseHolds;
  return (
    <div className="membrane-timeline">
      <input
        type="range"
        min={0}
        max={rules.end}
        step={rules.fine}
        value={time}
        onChange={(event) => setTime(Number(event.currentTarget.value))}
        aria-label="预演时间轴"
      />
      <div className="timeline-marks" aria-hidden="true">
        {rules.steps.map((step, i) => (
          <span key={i} style={{ left: `${(step / rules.end) * 100}%` }}>
            {i + 1}
          </span>
        ))}
        {marks.map((mark, i) => (
          <span
            key={`t${i}`}
            className="trigger"
            style={{ left: `${(mark / rules.end) * 100}%` }}
          />
        ))}
        {decoys.map((hold, i) => (
          <span
            key={`d${i}`}
            className="decoy"
            style={{
              left: `${(hold.from / rules.end) * 100}%`,
              width: `${((hold.to - hold.from) / rules.end) * 100}%`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
