import { Eye, Play, Pause, FlaskConical, Waves } from "lucide-react";
import type { Room } from "@/shared/types";
import type { View } from "../lib/useMembrane";
import { useMembrane } from "../lib/useMembrane";
import { MembraneArchive } from "./MembraneArchive";
import { MembraneControls, MembraneReadout } from "./MembraneControls";
import { MembraneStage, MembraneTimeline } from "./MembraneStage";
import { rules, stoneLabels } from "../model/rules";
import { useEffect, useRef, useState } from "react";

const views: { id: View; label: string; icon: typeof Eye }[] = [
  { id: "stripes", label: "条纹", icon: Eye },
  { id: "load", label: "板下受力", icon: FlaskConical },
  { id: "bypass", label: "旁路反射", icon: Waves },
];

export function MembraneRoom({
  room,
  onDone,
}: {
  room: Room;
  onDone: () => void;
}) {
  const state = useMembrane(room);
  const [time, setTime] = useState(0);
  const [running, setRunning] = useState(true);
  const [official, setOfficial] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(48, now - last.current);
      last.current = now;
      setTime((prev) => {
        const next = prev + dt * 0.55;
        return next > rules.end ? 0 : next;
      });
      raf = requestAnimationFrame(loop);
    };
    last.current = performance.now();
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  useEffect(() => {
    if (!official) return;
    if (time >= rules.end) {
      // The official run reuses the same waveform and load model as the
      // rehearsal. Only a run the archive accepts unlocks the room.
      if (state.commit()) onDone();
      setOfficial(false);
      setRunning(false);
      setTime(0);
    }
  }, [official, time, state, onDone]);

  const runOfficial = () => {
    setTime(0);
    setRunning(false);
    setOfficial(true);
  };
  useEffect(() => {
    if (!official) return;
    const tick = window.setInterval(
      () => setTime((prev) => Math.min(rules.end, prev + 40)),
      60,
    );
    return () => window.clearInterval(tick);
  }, [official]);

  return (
    <div className="membrane-room">
      <MembraneStage room={room} state={state} time={time} />
      <div className="membrane-toolbar">
        <div className="segmented view-switch" role="group" aria-label="叠视图层">
          {views.map((v) => {
            const Icon = v.icon;
            return (
              <button
                key={v.id}
                onClick={() => state.setView(v.id)}
                aria-pressed={state.view === v.id}
              >
                <Icon size={14} /> {v.label}
              </button>
            );
          })}
        </div>
        <button
          className="chip"
          onClick={() => setRunning((r) => !r)}
          aria-label={running ? "暂停预演" : "继续预演"}
        >
          {running ? <Pause size={14} /> : <Play size={14} />}
          {running ? "暂停" : "播放"}
        </button>
        <button
          className="chip"
          onClick={runOfficial}
          aria-label="正式执行本次做法"
          disabled={official}
        >
          <Play size={14} /> {official ? "执行中" : "正式执行"}
        </button>
      </div>
      <MembraneTimeline state={state} time={time} setTime={setTime} />
      <div className="membrane-panels">
        <MembraneControls state={state} />
        <MembraneReadout state={state} room={room} />
      </div>
      <MembraneArchive
        records={state.recorded}
        fresh={state.recorded.filter((r) => r.accepted).length}
      />
      <p className="fine-print">
        正式执行与预演使用同一波面与受力模型：屏幕上的绿色图样若没有真实持续载荷，
        档案不会收录；收录时只记实际落脚与触发次序
        （{stoneLabels[0]}/{stoneLabels[1]}/{stoneLabels[2]}）。
      </p>
    </div>
  );
}
