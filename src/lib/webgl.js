let cached = null;

/** Whether this browser can draw 3D (three.js needs WebGL 2). Checked once. */
export function webglAvailable() {
  if (cached === null) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      cached = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      cached = false;
    }
  }
  return cached;
}
