import { useEffect, useState } from "react";

/** Labels are painted once, so wait for the typeface before drawing them. */
export function useSceneFont() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const done = () => live && setReady(true);
    Promise.race([
      document.fonts?.load("700 76px Archivo") ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]).then(done, done);
    return () => {
      live = false;
    };
  }, []);
  return ready;
}
