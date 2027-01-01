import { Component, lazy, Suspense } from "react";
import { webglAvailable } from "../lib/webgl.js";

const MarginStack = lazy(() => import("./MarginStack.jsx"));

/* If the 3D view fails (driver, memory, blocked download) the app carries */
/* on without it - every figure is also in the table and the summary.      */
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function Stage3D({ T, className = "", ...rest }) {
  const unavailable = (
    <div className={`flex items-center justify-center text-center text-xs px-6 ${T.muted} ${className}`}>
      The 3D view can&apos;t run in this browser. All the figures are in the table below.
    </div>
  );
  if (!webglAvailable()) return unavailable;
  return (
    <Boundary fallback={unavailable}>
      <Suspense
        fallback={
          <div className={`flex items-center justify-center text-xs ${T.muted} ${className}`}>
            Loading 3D view...
          </div>
        }
      >
        <MarginStack T={T} className={className} {...rest} />
      </Suspense>
    </Boundary>
  );
}
