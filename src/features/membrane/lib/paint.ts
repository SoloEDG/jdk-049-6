import type { MembranePlan, Room } from "@/shared/types";
import { fieldFor, readPlate, surfaceAt } from "./field";
import { boundaries, edgeFor, footSpot, rules, slotLabels, stoneLabels, stonesFor } from "../model/rules";

/**
 * The observation deck for the shallow-film room. Every drawing reads from the
 * same `field` the planner uses, so the stripes, the plate loads and the bypass
 * always agree with the forecast.
 */
export type View = "stripes" | "load" | "bypass";

const W = 960;
const H = 600;

export interface Frame {
  t: number;
  plan: MembranePlan;
  view: View;
}

/** Composite the stripes, the plate loads and the bypass in one frame. */
export function paintFrame(canvas: HTMLCanvasElement, room: Room, frame: Frame) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const footings = frame.plan.order.map((stone, i) => ({
    stone,
    at: rules.steps[i],
  }));
  const field = fieldFor(room, frame.plan, footings);
  const readings = ([0, 1, 2] as const).map((stone) =>
    readPlate(field, stone, frame.t),
  );
  const basin = room.basin ?? { x: 200, y: 150 };
  const stones = stonesFor(room);

  // Backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0e1714");
  bg.addColorStop(0.55, "#14201a");
  bg.addColorStop(1, "#0b1310");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // The shallow water itself, as a fine interference field.
  const cell = 5;
  for (let y = 0; y < H; y += cell) {
    for (let x = 0; x < W; x += cell) {
      const point = { x, y };
      const inBasin =
        Math.abs(x - room.target.x) < basin.x &&
        Math.abs(y - room.target.y) < basin.y;
      if (!inBasin) continue;
      const s = surfaceAt(field, point, frame.t);
      const value = s.ripple + s.bulge;
      // The visible stripes are the interference fringes, kept readable.
      const shade = 0.5 + 0.5 * Math.sin(value * 9.5 + frame.t * 0.06);
      const depth = Math.max(
        0,
        1 -
          Math.hypot(x - room.target.x, y - room.target.y) /
            Math.hypot(basin.x, basin.y) /
            1.4,
      );
      const r = 14 + 52 * shade * depth;
      const g = 38 + 104 * shade * depth;
      const b = 34 + 58 * shade * depth;
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(x, y, cell + 1, cell + 1);
    }
  }

  // Boundary edge shape.
  const edge = edgeFor(room, frame.plan.boundary);
  ctx.save();
  ctx.translate(edge.origin.x, edge.origin.y);
  ctx.rotate(edge.tilt);
  ctx.strokeStyle = frame.plan.boundary === "fold" ? "#d9ee98" : "#7aa0a8";
  ctx.lineWidth = frame.plan.boundary === "open" ? 1 : 3;
  if (frame.plan.boundary === "fold") {
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 12, -basin.y * 1.5);
      ctx.quadraticCurveTo(i * 12 + 24, 0, i * 12, basin.y * 1.5);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -basin.y * 1.8);
    ctx.lineTo(0, basin.y * 1.8);
    ctx.stroke();
  }
  ctx.restore();

  // Two sources with their slot phase markers.
  for (let i = 0; i < 2; i++) {
    const slot = frame.plan.slots[i];
    const p = field.sources[slot];
    ctx.fillStyle = frame.plan.phases[i] ? "#f0b978" : "#9fd9d2";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(233,240,210,0.6)";
    ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9 + k * 13, 0, Math.PI * 2);
      ctx.globalAlpha = 0.3 / k;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#e9f0d2";
    ctx.font = "10px monospace";
    ctx.fillText(`${slotLabels[slot]}·${frame.plan.phases[i] ? "反" : "同"}`, p.x + 12, p.y - 10);
  }

  // Landing spots for the three steps.
  for (const [step, stone] of frame.plan.order.entries()) {
    const spot = footSpot(room, stone);
    const landed = frame.t >= rules.steps[step];
    ctx.strokeStyle = landed ? "rgba(217,238,152,0.75)" : "rgba(180,198,164,0.35)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = landed ? "#d9ee98" : "#8fa184";
    ctx.font = "10px monospace";
    ctx.fillText(`${step + 1}·${stoneLabels[stone]}`, spot.x + 15, spot.y + 4);
  }

  // The three plates, each with load bars and green state.
  for (const [index, spec] of stones.entries()) {
    const reading = readings[index];
    const lit = reading.shown >= rules.green;
    const pressed = reading.sustained >= rules.sustain;
    ctx.save();
    ctx.translate(spec.point.x, spec.point.y);
    ctx.fillStyle = "rgba(10,18,14,0.75)";
    ctx.fillRect(-62, -48, 124, 96);
    ctx.strokeStyle = lit ? "#d9ee98" : "#55634c";
    ctx.lineWidth = lit ? 2 : 1;
    ctx.strokeRect(-62, -48, 124, 96);
    // load bar: sustained (solid) vs crest (hatched)
    const barW = Math.max(
      0,
      Math.min(1, reading.sustained / (rules.sustain * 2.4)) * 112,
    );
    const crestW = Math.max(
      0,
      Math.min(1, reading.crest / (rules.sustain * 2.4)) * 112,
    );
    ctx.fillStyle = pressed ? "#d9ee98" : "#7f9271";
    ctx.fillRect(-56, 20, barW, 8);
    ctx.fillStyle = "rgba(240,185,120,0.7)";
    for (let k = -56; k < -56 + crestW; k += 6) ctx.fillRect(k, 20, 3, 8);
    ctx.fillStyle = "#cfdcc0";
    ctx.font = "10px monospace";
    ctx.fillText(stoneLabels[index], -56, -30);
    ctx.fillStyle = lit ? "#e9ffb0" : "#8fa184";
    ctx.font = "bold 12px monospace";
    // The stripe lights on the shown load; the archive needs the sustained one.
    ctx.fillText(lit ? (pressed ? "接通" : "绿·无载") : "—", 26, -30);
    ctx.fillStyle = "#b8c8aa";
    ctx.font = "10px monospace";
    ctx.fillText(
      `持续 ${reading.sustained.toFixed(1)} / 表观 ${reading.shown.toFixed(1)}`,
      -56,
      -10,
    );
    ctx.fillText(`水位 ${reading.level.toFixed(2)}`, -56, 44);
    ctx.restore();
  }

  // Which layer the visitor asked to see most.
  if (frame.view === "bypass") drawBypass(ctx, frame, room);
  if (frame.view === "load") drawCrestLayer(ctx, frame, room);
}

function drawBypass(ctx: CanvasRenderingContext2D, frame: Frame, room: Room) {
  const edge = edgeFor(room, frame.plan.boundary);
  // Mark folded arrivals as thin outward arcs.
  ctx.strokeStyle = "rgba(240,185,120,0.5)";
  ctx.lineWidth = 1.5;
  for (const [step, stone] of frame.plan.order.entries()) {
    const spot = footSpot(room, stone);
    const since = frame.t - rules.steps[step];
    for (let k = 0; k < 24; k++) {
      const radius = 40 + ((since * rules.speed * 2) % 380) + k * 0;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, radius, -1.4, 1.4);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#f0b978";
  ctx.font = "11px monospace";
  ctx.fillText(
    `旁路：${boundaries[frame.plan.boundary].label} · 反射 ${(
      boundaries[frame.plan.boundary].reflect * 100
    ).toFixed(0)}%`,
    edge.origin.x - 120,
    edge.origin.y - 20,
  );
}

function drawCrestLayer(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  room: Room,
) {
  const footings = frame.plan.order.map((stone, i) => ({
    stone,
    at: rules.steps[i],
  }));
  const field = fieldFor(room, frame.plan, footings);
  const readings = ([0, 1, 2] as const).map((stone) =>
    readPlate(field, stone, frame.t),
  );
  ctx.fillStyle = "rgba(240,185,120,0.9)";
  ctx.font = "11px monospace";
  ctx.fillText("橙线为膜面被抬起的部分，不计入持续载荷", 20, 24);
  for (const [index, spec] of stonesFor(room).entries()) {
    const reading = readings[index];
    ctx.strokeStyle = "rgba(240,185,120,0.8)";
    ctx.beginPath();
    ctx.arc(
      spec.point.x,
      spec.point.y,
      40 + reading.crest * 10,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
}

export const canvasSize = { width: W, height: H };

