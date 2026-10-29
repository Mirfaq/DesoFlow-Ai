"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";

export default function Field({ label, error, type = "text", id, hint, ...rest }) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div className={`fld ${error ? "fld-err" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="fld-box">
        <input id={id} type={isPw && show ? "text" : type} aria-invalid={!!error} {...rest} />
        {isPw ? (
          <button
            type="button"
            className="fld-eye"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
          >
            <Icon name="eye" size={18} />
          </button>
        ) : null}
      </div>
      {error ? <p className="fld-msg">{error}</p> : hint ? <p className="fld-hint">{hint}</p> : null}
    </div>
  );
}
