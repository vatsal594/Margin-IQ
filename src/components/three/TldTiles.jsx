import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, invalidate, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ease, fitCamera } from "../../lib/three.js";
import { useSceneFont } from "../../lib/useSceneFont.js";
import { Label, Studio } from "./parts.jsx";

/* ---------------------------------------------------------------------- */
/* TLD tiles                                                               */
/* What a new proposal opens with: a tray of 3D tiles, one per popular     */
/* TLD. Click one to add it to the quote; tiles already in the quote are   */
/* pressed down. The tray leans gently towards the pointer.                */
/* ---------------------------------------------------------------------- */

const TILE_W = 2.5;
const TILE_D = 1.25;
const TILE_H = 0.5;
const GAP_X = 0.32;
const GAP_Z = 0.5;
const tile = new RoundedBoxGeometry(TILE_W, TILE_H, TILE_D, 5, 0.14);

function Tile({ tld, added, position, colors, onAdd, onHover }) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);
  const target = added ? -0.3 : over ? 0.34 : 0;

  useEffect(() => {
    invalidate();
  }, [target]);

  useFrame((_, delta) => {
    const y = ease(ref.current.position.y, target, delta, 14);
    ref.current.position.y = Math.abs(target - y) < 0.002 ? target : y;
    if (ref.current.position.y !== target) invalidate();
  });

  return (
    <group position={position}>
      <group
        ref={ref}
        onPointerOver={(e) => {
          e.stopPropagation();
          setOver(true);
          onHover(!added);
        }}
        onPointerOut={() => {
          setOver(false);
          onHover(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!added) onAdd(tld);
        }}
      >
        <mesh geometry={tile} position-y={TILE_H / 2} castShadow receiveShadow>
          <meshStandardMaterial
            color={added ? colors.added : over ? colors.over : colors.tile}
            roughness={0.72}
          />
        </mesh>
        <Label
          text={tld}
          color={added ? colors.addedText : over ? colors.overText : colors.text}
          width={2.3}
          size={98}
          position={[0, TILE_H + 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </group>
    </group>
  );
}

function Tray({ tlds, inQuote, colors, isDark, leanRef, onAdd, onHover }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const ref = useRef(null);
  const columns = size.width / size.height > 2.6 ? 5 : size.width / size.height > 1.3 ? 4 : 3;
  const rows = Math.ceil(tlds.length / columns);
  const width = columns * TILE_W + (columns - 1) * GAP_X;
  const depth = rows * TILE_D + (rows - 1) * GAP_Z;

  useEffect(() => {
    const box = new THREE.Box3(
      new THREE.Vector3(-width / 2 - 0.35, 0, -depth / 2 - 0.3),
      new THREE.Vector3(width / 2 + 0.35, TILE_H + 0.3, depth / 2 + 0.3),
    );
    fitCamera(camera, size, box, [1, 14, 13], 80);
    invalidate();
  }, [camera, size, width, depth]);

  useFrame((_, delta) => {
    const { x, z } = leanRef.current;
    const r = ref.current.rotation;
    if (Math.abs(x - r.x) + Math.abs(z - r.z) < 0.0008) return;
    r.x = ease(r.x, x, delta, 6);
    r.z = ease(r.z, z, delta, 6);
    invalidate();
  });

  return (
    <>
      <Studio isDark={isDark} reach={12} />
      <group ref={ref}>
        {tlds.map((tld, i) => (
          <Tile
            key={tld}
            tld={tld}
            added={inQuote.has(tld)}
            position={[
              (i % columns) * (TILE_W + GAP_X) - (width - TILE_W) / 2,
              0,
              Math.floor(i / columns) * (TILE_D + GAP_Z) - (depth - TILE_D) / 2,
            ]}
            colors={colors}
            onAdd={onAdd}
            onHover={onHover}
          />
        ))}
      </group>
    </>
  );
}

export default function TldTiles({ T, tlds, groups, onAdd, className = "" }) {
  const [pointing, setPointing] = useState(false);
  const fontReady = useSceneFont();
  const leanRef = useRef({ x: 0, z: 0 });
  const inQuote = useMemo(
    () => new Set(groups.map((g) => g.tld.trim().toLowerCase())),
    [groups],
  );

  const colors = T.isDark
    ? { tile: "#31435f", text: "#ffffff", over: "#3f66ee", overText: "#ffffff", added: "#1b273c", addedText: "#7f90aa" }
    : { tile: "#ffffff", text: "#162033", over: "#1a3ccf", overText: "#ffffff", added: "#b3bcc9", addedText: "#4a586e" };

  const lean = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    leanRef.current = {
      x: ((e.clientY - box.top) / box.height - 0.5) * 0.16,
      z: -((e.clientX - box.left) / box.width - 0.5) * 0.12,
    };
    invalidate();
  };
  const level = () => {
    leanRef.current = { x: 0, z: 0 };
    invalidate();
  };

  return (
    <div className={`relative select-none ${className}`}>
      {/* The same choices for keyboards and screen readers. */}
      <div className="sr-only">
        {tlds.map((tld) => (
          <button key={tld} disabled={inQuote.has(tld)} onClick={() => onAdd(tld)}>
            Add {tld}
          </button>
        ))}
      </div>
      {fontReady && (
        <div
          className="absolute inset-0"
          style={{ cursor: pointing ? "pointer" : "default", touchAction: "pan-y" }}
          onPointerMove={lean}
          onPointerLeave={level}
          aria-hidden="true"
        >
          <Canvas
            orthographic flat
            shadows="percentage"
            frameloop="demand"
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: true }}
          >
            <Tray
              tlds={tlds}
              inQuote={inQuote}
              colors={colors}
              isDark={T.isDark}
              leanRef={leanRef}
              onAdd={onAdd}
              onHover={setPointing}
            />
          </Canvas>
        </div>
      )}
    </div>
  );
}
