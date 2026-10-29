"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";

const Ctx = createContext(() => {});

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const n = useRef(0);

  const toast = useCallback((message, tone = "ok") => {
    const id = ++n.current;
    setItems((l) => [...l, { id, message, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3400);
  }, []);

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <span className="toast-ic">
              <Icon name={t.tone === "error" ? "close" : t.tone === "info" ? "info" : "check"} size={16} stroke={2.4} />
            </span>
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
