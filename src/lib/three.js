import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/* Helpers shared by the 3D views. Loaded with them, not with the main app. */

export const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Eases `from` towards `to`; jumps straight there for reduced motion. */
export function ease(from, to, delta, speed = 9) {
  if (reducedMotion()) return to;
  return from + (to - from) * (1 - Math.exp(-Math.min(delta, 1 / 30) * speed));
}

/**
 * An upright block with rounded vertical edges, standing on the floor and one
 * unit tall - so it can be stretched in height without distorting the edges.
 */
export function roundedPrism(width, depth, radius) {
  const x = width / 2;
  const y = depth / 2;
  const s = new THREE.Shape();
  s.moveTo(-x + radius, -y);
  s.lineTo(x - radius, -y);
  s.quadraticCurveTo(x, -y, x, -y + radius);
  s.lineTo(x, y - radius);
  s.quadraticCurveTo(x, y, x - radius, y);
  s.lineTo(-x + radius, y);
  s.quadraticCurveTo(-x, y, -x, y - radius);
  s.lineTo(-x, -y + radius);
  s.quadraticCurveTo(-x, -y, -x + radius, -y);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 5 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Text painted to a canvas, so no 3D font file is needed. */
export function textTexture(text, color, { size = 76, weight = 700, width = 512 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.font = `${weight} ${size}px Archivo, system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = text.length > 12 ? `${text.slice(0, 11)}…` : text;
  ctx.fillText(label, width / 2, 66, width - 20);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Soft studio reflections. Returns a function that removes them again. */
export function addStudioLight(gl, scene, intensity) {
  const pmrem = new THREE.PMREMGenerator(gl);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = intensity;
  pmrem.dispose();
  return () => {
    scene.environment = null;
    env.dispose();
  };
}

/** Points the camera from `direction` and zooms so the whole box fits. */
export function fitCamera(camera, size, box, direction, maxZoom) {
  const center = box.getCenter(new THREE.Vector3());
  camera.position.copy(center).add(new THREE.Vector3(...direction));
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
  camera.zoom = Math.min(maxZoom, size.width / extent.x, size.height / extent.y) * 0.95;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
