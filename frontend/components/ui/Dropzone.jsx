"use client";

import { useRef, useState } from "react";
import Icon from "@/components/ui/Icon";

// Click or drag-and-drop an image. `onFile` receives the File.
export default function Dropzone({
  onFile,
  preview,
  title = "Drop a photo here",
  hint = "JPG or PNG, up to 10 MB",
  compact = false,
  busy = false,
  onClear,
}) {
  const input = useRef(null);
  const [over, setOver] = useState(false);

  const pick = (file) => {
    if (!file) return;
    if (!/^image\//.test(file.type)) return;
    onFile(file);
  };

  return (
    <div
      className={`dz ${over ? "dz-over" : ""} ${preview ? "dz-has" : ""} ${compact ? "dz-compact" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files && e.dataTransfer.files[0]);
      }}
    >
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files && e.target.files[0])} />
      {preview ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Uploaded preview" />
          <div className="dz-actions">
            <button type="button" className="btn btn-light btn-sm" onClick={() => input.current.click()}>
              Replace
            </button>
            {onClear ? (
              <button type="button" className="btn btn-outline-light btn-sm" onClick={onClear}>
                Remove
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <button type="button" className="dz-btn" onClick={() => input.current.click()} disabled={busy}>
          <span className="dz-ic">
            <Icon name={busy ? "refresh" : "upload"} size={compact ? 20 : 26} />
          </span>
          <b>{busy ? "Reading your photo" : title}</b>
          <small>{hint}</small>
          {!compact ? <span className="dz-or">or click to browse</span> : null}
        </button>
      )}
    </div>
  );
}
