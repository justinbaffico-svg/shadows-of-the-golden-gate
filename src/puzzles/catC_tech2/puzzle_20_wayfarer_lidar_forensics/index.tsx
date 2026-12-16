import { useState } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Dial,
  MetalButton,
  Rig,
  feedback,
  useMechanism,
  useOutcome,
  useTechInput,
  clamp,
} from "../shared.js";
import { initialLidar, lidarFrame, tagLidar, LIDAR_EVIDENCE } from "./model.js";
import { PointCloud } from "./PointCloud.js";
export default function LidarViewer(p: PuzzleComponentProps) {
  const [s, set] = useMechanism(p, initialLidar);
  const [orbit, turn] = useState(25);
  const [zoom, setZoom] = useState(11);
  const [control, focus] = useState("frame");
  const [message, msg] = useState(
    "RGB camera underexposed. Try the depth channel and reject weak fog returns.",
  );
  const amateur = p.sleuthMode === "amateur";
  const frame = (n: number) =>
    set((v) => ({ ...v, frame: lidarFrame(clamp(n, 0, 60), p.sleuthMode) }));
  const threshold = (n: number) =>
    set((v) => ({ ...v, threshold: clamp(n, 0, 100) }));
  useTechInput(
    (d) => {
      if (control === "zoom") setZoom(clamp(zoom + d, 5, 18));
      else if (control === "threshold") threshold(s.threshold + d * 5);
      else if (control === "orbit") turn(orbit + d * 10);
      else frame(s.frame + d * (amateur ? 10 : 1));
      feedback(p);
    },
    (pad, dt) => {
      const x = pad.axes[2] ?? 0;
      if (Math.abs(x) > 0.18) turn((v) => v + x * dt * 80);
    },
  );
  useOutcome(p, s.tagged.length === 3);
  return (
    <Rig
      title={p.resolveText(
        "{{seriesEasterEggs.autonomousTaxiBrand}} / incident scan",
      )}
      note="Archived turning maneuver · 00:04:18–24 · Alamo Square. Follow the figure, inspect the curb, then examine the parked SUV."
      status={message}
      left={[0, 3]}
    >
      <PointCloud
        frame={s.frame}
        threshold={s.threshold}
        lidar={s.lidar}
        orbit={orbit}
        zoom={zoom}
        onOrbit={turn}
        onZoom={setZoom}
      />
      <div className="tech-row">
        <MetalButton
          aria-pressed={s.lidar}
          onClick={() => {
            set((v) => ({ ...v, lidar: !v.lidar }));
            feedback(p);
          }}
        >
          {s.lidar ? "LiDAR depth • ON" : "RGB dashcam • ON"}
        </MetalButton>
        <span className="tech-badge">
          00:04:{(18 + s.frame / 10).toFixed(1)}
        </span>
      </div>
      <div className="tech-row">
        <div onFocusCapture={() => focus("frame")}>
          <Dial
            label="Acquisition frame"
            value={s.frame}
            min={0}
            max={60}
            step={amateur ? 10 : 1}
            onChange={frame}
          />
        </div>
        <div onFocusCapture={() => focus("threshold")}>
          <Dial
            label="Intensity threshold"
            value={s.threshold}
            min={0}
            max={100}
            step={5}
            display={`${s.threshold}%`}
            onChange={threshold}
          />
        </div>
        <div onFocusCapture={() => focus("orbit")}>
          <Dial
            label="360° orbit"
            value={((orbit % 360) + 360) % 360}
            min={0}
            max={360}
            step={10}
            onChange={turn}
          />
        </div>
        <div onFocusCapture={() => focus("zoom")}>
          <Dial
            label="Inspection distance"
            value={zoom}
            min={5}
            max={18}
            onChange={setZoom}
          />
        </div>
      </div>
      {amateur ? (
        <div className="tech-ledger">
          Recorder bookmarks: 00:04:19, 00:04:21, 00:04:23. Fog rejection notch:
          50%. Above 75%, dim structural returns disappear.
        </div>
      ) : (
        <div className="tech-ledger">
          Sensor legend: water droplets return below 0.40 intensity; masonry
          near 0.70; brass and retroreflective tags near 0.90. Acquisition
          frequency: 10 Hz. Review all three phases of the departure.
        </div>
      )}
      <div className="tech-grid">
        {LIDAR_EVIDENCE.map((e, i) => (
          <MetalButton
            key={e.label}
            aria-pressed={s.tagged.includes(i)}
            onClick={() => {
              const next = tagLidar(s, i);
              set(next);
              feedback(p);
              msg(
                next !== s
                  ? e.description
                  : "This frame/filter does not resolve that evidence. Adjust the scan before tagging.",
              );
            }}
          >
            {s.tagged.includes(i) ? "✓ " : ""}
            {e.label}
          </MetalButton>
        ))}
      </div>
    </Rig>
  );
}
export * from "./model.js";
