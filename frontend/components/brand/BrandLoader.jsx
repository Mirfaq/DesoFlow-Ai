import { LogoMark } from "@/components/brand/Logo";

// Shown whenever something is loading: app boot, route changes, generation.
// `fullscreen` covers the viewport; otherwise it fills its container.
export default function BrandLoader({ label, fullscreen = true, size = 76 }) {
  return (
    <div className={`bl ${fullscreen ? "bl-full" : "bl-block"}`} role="status" aria-live="polite" aria-busy="true">
      <div className="bl-mark">
        <LogoMark size={size} animated />
      </div>
      <span className="bl-bar" aria-hidden="true">
        <i />
      </span>
      {label ? <p className="bl-label">{label}</p> : <span className="sr-only">Loading</span>}
    </div>
  );
}
