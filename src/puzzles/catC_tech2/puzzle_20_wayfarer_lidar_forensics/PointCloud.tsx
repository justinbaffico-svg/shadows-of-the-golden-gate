import { useEffect, useRef, useState } from "react";
import { useWheelSteps } from "../../wheel.js";
import * as THREE from "three";
import { visibleScanPoints } from "./model.js";
const MAX_SCAN_POINTS = 12000;
export function PointCloud({
  frame,
  threshold,
  lidar,
  orbit,
  zoom,
  onOrbit,
  onZoom,
}: {
  frame: number;
  threshold: number;
  lidar: boolean;
  orbit: number;
  zoom: number;
  onOrbit: (n: number) => void;
  onZoom: (n: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runtime = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    cloud: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  } | null>(null);
  const [fallback, setFallback] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  const latest = useRef({ orbit, zoom });
  latest.current = { orbit, zoom };
  useEffect(() => {
    if (!canvas.current) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas.current,
        antialias: false,
        alpha: false,
      });
    } catch {
      setFallback(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#01151d");
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array(MAX_SCAN_POINTS * 3),
        3,
      ).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(
        new Float32Array(MAX_SCAN_POINTS * 3),
        3,
      ).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setDrawRange(0, 0);
    const material = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false;
    scene.add(cloud);
    runtime.current = { renderer, scene, camera, cloud };
    const resize = () => {
      if (!canvas.current) return;
      const r = canvas.current.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(r.height, 1);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.current);
    resize();
    return () => {
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      runtime.current = null;
    };
  }, []);
  useEffect(() => {
    const r = runtime.current;
    if (!r) return;
    const scan = visibleScanPoints(frame, threshold);
    const positions = r.cloud.geometry.getAttribute(
        "position",
      ) as THREE.BufferAttribute,
      colors = r.cloud.geometry.getAttribute("color") as THREE.BufferAttribute;
    scan.slice(0, MAX_SCAN_POINTS).forEach((p, i) => {
      positions.setXYZ(i, p.x, p.y, p.z);
      const rgb =
        p.kind === "fog"
          ? [0.1, 0.3, 0.38]
          : p.kind === "case" || p.kind === "cufflink" || p.kind === "permit"
            ? [0.85, 1, 0.8]
            : [0.1, 0.86, 1];
      colors.setXYZ(i, rgb[0]!, rgb[1]!, rgb[2]!);
    });
    positions.needsUpdate = true;
    colors.needsUpdate = true;
    r.cloud.geometry.setDrawRange(0, Math.min(scan.length, MAX_SCAN_POINTS));
    r.renderer.render(r.scene, r.camera);
  }, [frame, threshold, lidar, fallback]);
  useEffect(() => {
    const r = runtime.current;
    if (!r) return;
    r.camera.position.set(
      Math.sin((orbit * Math.PI) / 180) * zoom,
      4.5,
      Math.cos((orbit * Math.PI) / 180) * zoom,
    );
    r.camera.lookAt(0, 1, 0);
    r.renderer.render(r.scene, r.camera);
  }, [orbit, zoom, frame, threshold, lidar, fallback]);
  useWheelSteps(canvas, (down) => onZoom(Math.max(5, Math.min(18, zoom + down))));
  return (
    <div className="tech-screen">
      <canvas
        ref={canvas}
        className="tech-canvas"
        style={{ visibility: lidar ? "visible" : "hidden" }}
        role="img"
        aria-label="Interactive 360-degree 905nm point-cloud. Drag to orbit; pinch to zoom."
        onPointerDown={(e) => {
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const old = pointers.current.get(e.pointerId);
          if (!old) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
            if (pinch.current)
              onZoom(
                Math.max(
                  5,
                  Math.min(
                    18,
                    latest.current.zoom - (distance - pinch.current) * 0.035,
                  ),
                ),
              );
            pinch.current = distance;
          } else onOrbit(latest.current.orbit + (e.clientX - old.x) * 0.5);
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = 0;
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = 0;
        }}
      />
      {!lidar && (
        <svg
          viewBox="0 0 600 320"
          preserveAspectRatio="none"
          role="img"
          aria-label="Underexposed RGB dashcam image, buildings and intruder obscured by fog"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "calc(100% - 24px)",
          }}
        >
          <defs>
            <filter id="dashcam-blur">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <linearGradient id="dashcam-fog" x2="0" y2="1">
              <stop stopColor="#0f151c" />
              <stop offset="1" stopColor="#292d32" />
            </linearGradient>
          </defs>
          <rect width="600" height="320" fill="#05080e" />
          <g filter="url(#dashcam-blur)" opacity=".5">
            <path
              d="M40 240V70L120 20L200 70V240M220 240V65L300 12L380 65V240"
              fill="#28303b"
            />
            <rect
              x="420"
              y="180"
              width="140"
              height="70"
              rx="12"
              fill="#252831"
            />
            <ellipse cx={250 + frame} cy="215" rx="13" ry="36" fill="#060b10" />
            <path
              d="M0 220Q180 160 300 210T600 190V320H0"
              fill="url(#dashcam-fog)"
            />
          </g>
          <text x="20" y="30">
            RGB / EXPOSURE −6 EV / FOG
          </text>
          <text x="20" y="300">
            OPTICAL RETURN BELOW IDENTIFICATION THRESHOLD
          </text>
        </svg>
      )}
      {lidar && frame >= 40 && threshold >= 45 && threshold <= 75 && (
        <div
          className="tech-badge"
          style={{
            position: "absolute",
            right: 12,
            bottom: 40,
            maxWidth: "70%",
            fontSize: 12,
          }}
        >
          RETROREFLECTIVE PLATE / FEDERAL · PRESIDIO
          <br />
          Roof scan: raised circular 905 nm sensor
        </div>
      )}
      {fallback && lidar && (
        <p role="alert">
          The 3D scan needs WebGL. Enable hardware acceleration or reopen this
          instrument in a WebGL browser.
        </p>
      )}
      <div className="tech-row">
        <span>905 nm · {lidar ? "DEPTH GEOMETRY" : "RGB / UNDEREXPOSED"}</span>
        <span>
          {lidar
            ? `${visibleScanPoints(frame, threshold).length} returns`
            : "signal obscured"}
        </span>
      </div>
    </div>
  );
}
