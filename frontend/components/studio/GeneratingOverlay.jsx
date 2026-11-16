import Icon from "@/components/ui/Icon";
import { LogoMark } from "@/components/brand/Logo";

// Full-screen progress while concepts are being drafted. Carries the DesoFlow mark.
export default function GeneratingOverlay({ steps, index, title = "Designing your outfit" }) {
  const pct = Math.min(100, Math.round(((index + 1) / steps.length) * 100));
  return (
    <div className="gen" role="status" aria-live="polite">
      <div className="gen-card">
        <div className="bl-mark">
          <LogoMark size={64} animated />
        </div>
        <h2>{title}</h2>
        <ul className="gen-steps">
          {steps.map((s, i) => (
            <li key={s} className={i < index ? "done" : i === index ? "on" : ""}>
              <span>{i < index ? <Icon name="check" size={12} stroke={3.2} /> : null}</span>
              {s}
            </li>
          ))}
        </ul>
        <div className="gen-bar">
          <i style={{ width: pct + "%" }} />
        </div>
      </div>
    </div>
  );
}
