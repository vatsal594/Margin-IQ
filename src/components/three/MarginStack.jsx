import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, invalidate, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OPERATIONS } from "../../lib/pricing.js";
import { fmtMoney, fmtPct } from "../../lib/format.js";
import { ease, fitCamera, roundedPrism } from "../../lib/three.js";
import { useSceneFont } from "../../lib/useSceneFont.js";
import { Label, Studio } from "./parts.jsx";

/* ---------------------------------------------------------------------- */
/* Margin stack                                                            */
/* The live quote as a 3D skyline: each TLD is a plate with four blocks    */
/* (registration, renewal, transfer, restore). Every cost slab is drawn at */
/* the same height, so whatever rises above that level is margin. A price  */
/* below cost leaves a see-through red gap up to the cost level.           */
/* ---------------------------------------------------------------------- */

const MAX_TLDS = 24;
const PLATE_H = 0.12;
const COST_H = 0.8; // height of every cost slab
const MARKUP_SCALE = 1.6; // cap height per 100% markup over cost
const MAX_CAP = 1.8;
const FLAT = 0.05; // tile for an operation with no price yet
const SIZE = 0.84;
const STEP = 0.96; // block to block inside a TLD
const GROUP_X = OPERATIONS.length * STEP + 1.15; // TLD to TLD
const GROUP_Z = 5.6; // row to row, when the TLDs wrap
const GROUP_Z_VALUES = 7; // the same, with a percentage above every block
const REST_TURN = 0.38; // each plate stands at a slight angle, showing its depth

const CAP = { loss: "#e0442f", low: "#f0a51f", good: "#1c97d4", excellent: "#109b63" };

// Written on the blocks: short forms, so they're as large as the face allows.
const ACTION = { Registration: "Register", Renewal: "Renew", Transfer: "Transfer", Restore: "Restore" };

const block = roundedPrism(SIZE, SIZE, 0.13);
const plate = roundedPrism(OPERATIONS.length * STEP + 0.3, 2.05, 0.28);

// How many TLDs per row draws the blocks largest in the space there is: one
// long row in a wide panel, several short rows on a phone.
function bestColumns(count, size, groupZ) {
  let best = { columns: count, zoom: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const wide = (columns - 1) * GROUP_X + 4.4;
    const high = ((rows - 1) * groupZ + 2.9) * 0.45 + 2;
    const zoom = Math.min(size.width / wide, size.height / high);
    if (zoom >= best.zoom) best = { columns, zoom };
  }
  return best.columns;
}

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
  mesh.position.y = bottom;
  mesh.scale.y = Math.max(0.0001, height);
  mesh.visible = height > 0.002;
}

// Turns a label to the camera whatever angle its plate is at.
const parentTurn = new THREE.Quaternion();
function faceCamera(label, camera) {
  label.parent.getWorldQuaternion(parentTurn);
  label.quaternion.copy(parentTurn.invert()).multiply(camera.quaternion);
}

function Block({ cell, x, colors, active, showValue, onHover, onPick }) {
  const baseRef = useRef(null);
  const capRef = useRef(null);
  const valueRef = useRef(null);
  const now = useRef({ base: 0, cap: 0 });
  const { base, cap, status } = cell.shape;
  const loss = status === "loss";

  useEffect(() => {
    invalidate();
  }, [base, cap, status, active]);

  useFrame(({ camera }, delta) => {
    let n = { base: ease(now.current.base, base, delta), cap: ease(now.current.cap, cap, delta) };
    if (Math.abs(base - n.base) + Math.abs(cap - n.cap) < 0.002) n = { base, cap };
    else invalidate();
    now.current = n;
    setHeight(baseRef.current, 0, n.base);
    setHeight(capRef.current, n.base, n.cap);
    if (valueRef.current) {
      valueRef.current.position.y = n.base + n.cap + 0.62;
      faceCamera(valueRef.current, camera);
    }
  });

  return (
    <group
      position={[x, PLATE_H, -0.28]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(cell);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        // A drag to turn the model shouldn't count as a click.
        if (e.delta < 5) onPick?.(cell);
      }}
    >
      <mesh ref={baseRef} geometry={block} castShadow receiveShadow>
        <meshStandardMaterial
          color={status === "empty" ? colors.empty : colors.cost}
          emissive={colors.glow}
          emissiveIntensity={active ? 0.3 : 0}
          roughness={0.62}
        />
      </mesh>
      <mesh ref={capRef} geometry={block} castShadow={!loss} receiveShadow>
        <meshPhysicalMaterial
          key={loss ? "gap" : "cap"}
          color={CAP[status] || colors.empty}
          emissive={CAP[status] || "#000000"}
          emissiveIntensity={active ? 0.5 : loss ? 0.25 : 0.06}
          roughness={0.42}
          clearcoat={loss ? 0 : 0.3}
          clearcoatRoughness={0.25}
          transparent={loss}
          opacity={loss ? 0.42 : 1}
        />
      </mesh>
      {showValue && (
        <Label
          text={ACTION[cell.op]}
          color={colors.label}
          width={0.77}
          size={104}
          // On the front of a priced block, or flat on the tile of an unpriced one.
          position={status === "empty" ? [0, FLAT + 0.01, 0] : [0, COST_H * 0.45, SIZE / 2 + 0.008]}
          rotation={[status === "empty" ? -Math.PI / 2 : 0, 0, 0]}
          renderOrder={1}
        />
      )}
      {showValue && status !== "empty" && (
        <group ref={valueRef}>
          <Label
            text={fmtPct(cell.row.marginPct)}
            color={colors.value}
            width={1.5}
            size={74}
            renderOrder={2}
          />
        </group>
      )}
    </group>
  );
}

function Scene({ tlds, colors, isDark, activeKey, showValues, onHover, onPick, turnRef }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const modelRef = useRef(null);
  const groupZ = showValues ? GROUP_Z_VALUES : GROUP_Z;
  const columns = bestColumns(tlds.length, size, groupZ);
  const width = (columns - 1) * GROUP_X;
  const depth = (Math.ceil(tlds.length / columns) - 1) * groupZ;
  const tallest =
    PLATE_H +
    (showValues ? 0.9 : 0) +
    Math.max(COST_H, ...tlds.flatMap((t) => t.cells.map((c) => c.shape.base + c.shape.cap)));

  useEffect(() => {
    const box = new THREE.Box3(
      new THREE.Vector3(-width / 2 - 2.3, 0, -depth / 2 - 1.3),
      new THREE.Vector3(width / 2 + 2.3, tallest, depth / 2 + 1.5),
    );
    fitCamera(camera, size, box, [0, 10, 20], showValues ? 130 : 64);
    invalidate();
  }, [camera, size, width, depth, tallest, showValues]);

  useFrame((_, delta) => {
    // Dragging turns every plate on its own spot, so nothing leaves the frame.
    for (const group of modelRef.current.children) {
      const target = REST_TURN + turnRef.current;
      if (Math.abs(target - group.rotation.y) < 0.001) continue;
      group.rotation.y = ease(group.rotation.y, target, delta, 12);
      invalidate();
    }
  });

  return (
    <>
      <Studio isDark={isDark} />
      <group ref={modelRef}>
        {tlds.map((t, i) => (
          <group
            key={t.id}
            position={[
              (i % columns) * GROUP_X - width / 2,
              0,
              Math.floor(i / columns) * groupZ - depth / 2,
            ]}
          >
            <mesh geometry={plate} scale-y={PLATE_H} castShadow receiveShadow>
              <meshStandardMaterial color={colors.plate} roughness={0.8} />
            </mesh>
            <Label
              text={t.tld}
              color={colors.label}
              width={2.6}
              size={92}
              position={[0, PLATE_H + 0.006, 0.6]}
              rotation={[-Math.PI / 2, 0, 0]}
            />
            {t.cells.map((cell, j) => (
              <Block
                key={cell.op}
                cell={cell}
                x={(j - (OPERATIONS.length - 1) / 2) * STEP}
                colors={colors}
                active={cell.key === activeKey}
                showValue={showValues}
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

export default function MarginStack({ T, groups, currency, onPick, showValues = false, className = "" }) {
  const [hovered, setHovered] = useState(null);
  const [editing, setEditing] = useState(null); // aria-label of the focused price box
  const fontReady = useSceneFont();
  const turnRef = useRef(0);
  const dragRef = useRef(null);

  // Editing a price in the grid lights up its block here.
  useEffect(() => {
    const onFocus = (e) =>
      setEditing(e.target.matches?.("input[data-price]") ? e.target.getAttribute("aria-label") : null);
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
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
    ? { cost: "#5a7196", empty: "#2c3b55", plate: "#22304a", label: "#dbe5f3", value: "#ffffff", glow: "#9db4d8" }
    : { cost: "#8ea0bb", empty: "#cdd6e3", plate: "#ffffff", label: "#162033", value: "#162033", glow: "#ffffff" };

  // Look the cell up again so the readout follows edits while hovering.
  const cells = tlds.flatMap((t) => t.cells);
  const current = hovered && cells.find((c) => c.key === hovered.key);
  const edited = editing && cells.find((c) => `${c.tld} ${c.op} selling price` === editing);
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
        orthographic flat
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <Scene
          tlds={tlds}
          colors={colors}
          isDark={T.isDark}
          activeKey={current?.key ?? edited?.key}
          showValues={showValues}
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
