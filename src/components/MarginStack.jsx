import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, invalidate, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OPERATIONS } from "../lib/pricing.js";
import { fmtMoney, fmtPct } from "../lib/format.js";

/* ---------------------------------------------------------------------- */
/* Margin stack                                                            */
/* The live quote as a 3D skyline: each TLD is a group of four blocks       */
/* (registration, renewal, transfer, restore). Every cost slab is drawn at the same height, so whatever     */
/* rises above that level is margin. A price below cost leaves a see-      */
/* through red gap up to the cost level.                                   */
/* Loaded on demand - three.js is not part of the main bundle.             */
/* ---------------------------------------------------------------------- */

const MAX_TLDS = 24;
const COST_H = 0.8; // height of every cost slab
const MARKUP_SCALE = 1.6; // cap height per 100% markup over cost
const MAX_CAP = 1.8;
const FLAT = 0.05; // tile for an operation with no price yet
const SIZE = 0.86;
const STEP = 0.94; // block to block inside a TLD
const GROUP_X = OPERATIONS.length * STEP + 0.85; // TLD to TLD
const REST_TURN = 0.38; // each group stands at a slight angle, showing its depth
const GROUP_Z = 5.6; // row to row, when the TLDs wrap

// How many TLDs per row draws the blocks largest in the space there is: one
// long row in a wide panel, several short rows on a phone.
function bestColumns(count, size) {
  let best = { columns: count, zoom: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const wide = (columns - 1) * GROUP_X + 4.2;
    const high = ((rows - 1) * GROUP_Z + 2.9) * 0.45 + 2;
    const zoom = Math.min(size.width / wide, size.height / high);
    if (zoom >= best.zoom) best = { columns, zoom };
  }
  return best.columns;
}

const CAP = { loss: "#d9402f", low: "#eda320", good: "#1e9bd7", excellent: "#149b67" };

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Heights of the cost slab and the cap above it for one priced cell. */
function blockShape(row) {
  if (!row || row.status === "empty") return { base: FLAT, cap: 0, status: "empty" };
  const cost = parseFloat(row.cost) || 0;
  const price = parseFloat(row.price) || 0;
  if (cost <= 0) return { base: FLAT, cap: MAX_CAP, status: row.status };
  if (price < cost) {
    const base = COST_H * Math.max(0, price / cost);
    return { base, cap: Math.max(0.08, COST_H - base), status: "loss" };
  }
  return {
    base: COST_H,
    cap: Math.min(MAX_CAP, (price / cost - 1) * MARKUP_SCALE),
    status: row.status,
  };
}

function setHeight(mesh, bottom, height) {
  const h = Math.max(0.0001, height);
  mesh.scale.y = h;
  mesh.position.y = bottom + h / 2;
  mesh.visible = height > 0.002;
}

function Block({ cell, x, z, colors, active, onHover, onPick }) {
  const baseRef = useRef(null);
  const capRef = useRef(null);
  const now = useRef({ base: 0, cap: 0 });
  const { base, cap, status } = cell.shape;
  const loss = status === "loss";

  useEffect(() => {
    invalidate();
  }, [base, cap, status]);

  useFrame((_, delta) => {
    const k = reducedMotion() ? 1 : 1 - Math.exp(-Math.min(delta, 1 / 30) * 9);
    const n = now.current;
    n.base += (base - n.base) * k;
    n.cap += (cap - n.cap) * k;
    const settled = Math.abs(base - n.base) + Math.abs(cap - n.cap) < 0.002;
    if (settled) now.current = { base, cap };
    else invalidate();
    setHeight(baseRef.current, 0, now.current.base);
    setHeight(capRef.current, now.current.base, now.current.cap);
  });

  const pointer = {
    onPointerOver: (e) => {
      e.stopPropagation();
      onHover(cell);
    },
    onPointerOut: () => onHover(null),
    onClick: (e) => {
      e.stopPropagation();
      // A drag to turn the model shouldn't count as a click.
      if (e.delta < 5) onPick?.(cell);
    },
  };

  return (
    <group position={[x, 0, z]} {...pointer}>
      <mesh ref={baseRef} castShadow receiveShadow>
        <boxGeometry args={[SIZE, 1, SIZE]} />
        <meshStandardMaterial
          color={status === "empty" ? colors.empty : colors.cost}
          emissive={colors.glow}
          emissiveIntensity={active ? 0.25 : 0}
          roughness={0.75}
        />
      </mesh>
      <mesh ref={capRef} castShadow={!loss}>
        <boxGeometry args={[SIZE, 1, SIZE]} />
        <meshStandardMaterial
          key={loss ? "gap" : "cap"}
          color={CAP[status] || colors.empty}
          emissive={CAP[status] || "#000000"}
          emissiveIntensity={active ? 0.45 : 0.12}
          roughness={0.45}
          transparent={loss}
          opacity={loss ? 0.45 : 1}
        />
      </mesh>
    </group>
  );
}

/* Flat text on the floor, drawn to a canvas so no 3D font file is needed. */
function makeLabel(text, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.font = "600 76px Archivo, system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = text.length > 12 ? `${text.slice(0, 11)}…` : text;
  ctx.fillText(label, 256, 66, 490);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function FloorLabel({ text, color, position, width }) {
  const texture = useMemo(() => makeLabel(text, color), [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* Zooms and centres the fixed-angle camera so the whole model fits. */
function fitCamera(camera, size, box) {
  const center = box.getCenter(new THREE.Vector3());
  camera.position.copy(center).add(new THREE.Vector3(0, 10, 20));
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  const view = new THREE.Box3();
  for (let i = 0; i < 8; i++) {
    view.expandByPoint(
      new THREE.Vector3(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      ).applyMatrix4(camera.matrixWorldInverse),
    );
  }
  const extent = view.getSize(new THREE.Vector3());
  const middle = view.getCenter(new THREE.Vector3());
  camera.translateX(middle.x);
  camera.translateY(middle.y);
  camera.zoom = Math.min(64, size.width / extent.x, size.height / extent.y) * 0.95;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

function Scene({ tlds, colors, hovered, onHover, onPick, turnRef }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const modelRef = useRef(null);
  const columns = bestColumns(tlds.length, size);
  const width = (columns - 1) * GROUP_X;
  const depth = (Math.ceil(tlds.length / columns) - 1) * GROUP_Z;
  const tallest = Math.max(
    COST_H,
    ...tlds.flatMap((t) => t.cells.map((c) => c.shape.base + c.shape.cap)),
  );

  useEffect(() => {
    const box = new THREE.Box3(
      new THREE.Vector3(-width / 2 - 2.1, 0, -depth / 2 - 1),
      new THREE.Vector3(width / 2 + 2.1, tallest, depth / 2 + 1.9),
    );
    fitCamera(camera, size, box);
    invalidate();
  }, [camera, size, width, depth, tallest]);

  useFrame(() => {
    // Dragging turns every group on its own spot, so nothing leaves the frame.
    for (const group of modelRef.current.children) {
      const gap = REST_TURN + turnRef.current - group.rotation.y;
      if (Math.abs(gap) < 0.001) continue;
      group.rotation.y += reducedMotion() ? gap : gap * 0.2;
      invalidate();
    }
  });

  return (
    <>
      <ambientLight intensity={colors.ambient} />
      <directionalLight
        position={[-5, 12, 7]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[2048, 1024]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[160, 80]} />
        <shadowMaterial opacity={colors.shadow} />
      </mesh>
      <group ref={modelRef}>
        {tlds.map((t, i) => (
          <group
            key={t.id}
            position={[
              (i % columns) * GROUP_X - width / 2,
              0,
              Math.floor(i / columns) * GROUP_Z - depth / 2,
            ]}
          >
            <FloorLabel text={t.tld} color={colors.label} width={3.4} position={[0, 0.01, 1]} />
            {t.cells.map((cell, j) => (
              <Block
                key={cell.op}
                cell={cell}
                x={(j - (OPERATIONS.length - 1) / 2) * STEP}
                z={0}
                colors={colors}
                active={hovered?.key === cell.key}
                onHover={onHover}
                onPick={onPick}
              />
            ))}
          </group>
        ))}
      </group>
    </>
  );
}

export default function MarginStack({ T, groups, currency, onPick, className = "" }) {
  const [hovered, setHovered] = useState(null);
  const [fontReady, setFontReady] = useState(false);
  const turnRef = useRef(0);
  const dragRef = useRef(null);

  // Labels are painted once, so wait for the typeface before painting them.
  useEffect(() => {
    let live = true;
    const done = () => live && setFontReady(true);
    Promise.race([
      document.fonts?.load("600 76px Archivo") ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]).then(done, done);
    return () => {
      live = false;
    };
  }, []);

  const named = useMemo(() => groups.filter((g) => g.tld.trim()), [groups]);
  const tlds = useMemo(
    () =>
      named.slice(0, MAX_TLDS).map((g) => ({
        id: g.id,
        tld: g.tld.trim(),
        cells: OPERATIONS.map((op) => {
          const row = g.byOp[op];
          return { key: `${g.id}:${op}`, tld: g.tld.trim(), op, row, shape: blockShape(row) };
        }),
      })),
    [named],
  );

  const colors = T.isDark
    ? { cost: "#5d7294", empty: "#26344b", label: "#a9b8cd", glow: "#9db4d8", ambient: 1.1, shadow: 0.45 }
    : { cost: "#8497b3", empty: "#d3dbe6", label: "#445269", glow: "#ffffff", ambient: 1.7, shadow: 0.16 };

  // Look the cell up again so the readout follows edits while hovering.
  const current =
    hovered && tlds.flatMap((t) => t.cells).find((c) => c.key === hovered.key);
  const priced = current && current.shape.status !== "empty";

  const startDrag = (e) => {
    dragRef.current = { x: e.clientX, from: turnRef.current };
  };
  const moveDrag = (e) => {
    if (!dragRef.current) return;
    const next = dragRef.current.from + (e.clientX - dragRef.current.x) * 0.006;
    turnRef.current = Math.max(-1.1, Math.min(0.5, next));
    invalidate();
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  if (tlds.length === 0 || !fontReady) return <div className={className} />;

  return (
    <div
      className={`relative select-none ${className}`}
      style={{ touchAction: "pan-y", cursor: current && onPick ? "pointer" : "grab" }}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      role="img"
      aria-label={`3D view of cost and margin for ${named.length} TLDs. The same figures are in the pricing table.`}
    >
      <Canvas
        orthographic
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <Scene
          tlds={tlds}
          colors={colors}
          hovered={hovered}
          onHover={setHovered}
          onPick={onPick}
          turnRef={turnRef}
        />
      </Canvas>
      {current && (
        <div
          className={`pointer-events-none absolute right-3 top-3 ${T.menu} px-3 py-2 text-xs font-mono-num`}
        >
          <div className="font-semibold">
            {current.tld} {current.op.toLowerCase()}
          </div>
          <div className={T.muted}>
            {priced
              ? `Price ${fmtMoney(current.row.price, currency.symbol)}, cost ${fmtMoney(current.row.cost, currency.symbol)}`
              : "No price set"}
          </div>
          {priced && (
            <div className="font-semibold" style={{ color: CAP[current.shape.status] }}>
              {fmtMoney(current.row.margin, currency.symbol)} margin ({fmtPct(current.row.marginPct)})
            </div>
          )}
        </div>
      )}
      {named.length > MAX_TLDS && (
        <div className={`absolute left-3 bottom-2 text-[11px] ${T.muted}`}>
          Showing the first {MAX_TLDS} of {named.length} TLDs
        </div>
      )}
    </div>
  );
}
