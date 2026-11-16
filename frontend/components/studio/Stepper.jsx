import Icon from "@/components/ui/Icon";

export const STEPS = [
  { id: "fabric", label: "Fabric" },
  { id: "inspiration", label: "Brief" },
  { id: "concepts", label: "Concepts" },
  { id: "canvas", label: "Canvas" },
  { id: "preview", label: "Preview" },
];

// `current` is a step id. Steps before it show a tick. `onGo(id)` makes a step clickable;
// `locked` lists steps that cannot be opened yet.
export default function Stepper({ current, onGo, locked = [] }) {
  const idx = STEPS.findIndex((s) => s.id === current);
  return (
    <ol className="stp" aria-label="Design steps">
      {STEPS.map((s, i) => {
        const done = i < idx;
        const on = i === idx;
        const disabled = !onGo || locked.includes(s.id);
        return (
          <li key={s.id}>
            <button
              className={`stp-step ${done ? "done" : ""} ${on ? "on" : ""}`}
              onClick={() => onGo && !disabled && onGo(s.id)}
              disabled={disabled && !on}
              aria-current={on ? "step" : undefined}
            >
              <span className="stp-n">{done ? <Icon name="check" size={12} stroke={3.2} /> : i + 1}</span>
              <span className="stp-l">{s.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
