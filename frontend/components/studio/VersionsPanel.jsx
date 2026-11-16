"use client";

import Icon from "@/components/ui/Icon";
import { timeAgo } from "@/lib/util";

// Version history: every change is saved, so you can compare and go back.
export default function VersionsPanel({ project, compareId, setCompareId, onRestore }) {
  const cur = JSON.stringify(project.design);
  const list = [...project.versions].reverse();

  if (!list.length) return <p className="muted vp-empty">Changes you make will appear here.</p>;

  return (
    <ol className="vp">
      {list.map((v, i) => {
        const isCur = JSON.stringify(v.design) === cur && i === 0;
        const cmp = compareId === v.id;
        return (
          <li key={v.id} className={`vp-item ${isCur ? "cur" : ""} ${cmp ? "cmp" : ""}`} style={{ "--i": i }}>
            <span className="vp-th vp-n">v{project.versions.length - i}</span>
            <span className="vp-tx">
              <b>{v.label}</b>
              <small>
                Version {project.versions.length - i}, {timeAgo(v.at)}
              </small>
              <span className="vp-act">
                {isCur ? (
                  <em>Current</em>
                ) : (
                  <>
                    <button onClick={() => setCompareId(cmp ? null : v.id)} aria-pressed={cmp}>
                      <Icon name="compare" size={14} /> {cmp ? "Stop" : "Compare"}
                    </button>
                    <button onClick={() => onRestore(v)}>
                      <Icon name="refresh" size={14} /> Restore
                    </button>
                  </>
                )}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
