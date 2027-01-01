import { useEffect, useMemo } from "react";
import { invalidate, useThree } from "@react-three/fiber";
import { addStudioLight, textTexture } from "../../lib/three.js";

/** Daylight from the upper left, soft reflections, and a floor for shadows. */
export function Studio({ isDark, reach = 34 }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const remove = addStudioLight(gl, scene, isDark ? 0.25 : 0.4);
    invalidate();
    return remove;
  }, [gl, scene, isDark]);
  return (
    <>
      <ambientLight intensity={isDark ? 0.7 : 0.8} />
      <directionalLight
        position={[-6, 14, 9]}
        intensity={isDark ? 1.9 : 2}
        castShadow
        shadow-mapSize={[2048, 1024]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <planeGeometry args={[160, 80]} />
        <shadowMaterial opacity={isDark ? 0.5 : 0.17} />
      </mesh>
    </>
  );
}

/** Flat text in the scene. */
export function Label({ text, color, width, size, weight, ...rest }) {
  const texture = useMemo(
    () => textTexture(text, color, { size, weight }),
    [text, color, size, weight],
  );
  useEffect(() => {
    invalidate();
    return () => texture.dispose();
  }, [texture]);
  return (
    <mesh {...rest}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
