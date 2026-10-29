"use client";

import Modal from "@/components/ui/Modal";

export default function ConfirmModal({ open, onClose, onConfirm, title, text, confirmLabel = "Delete", tone = "danger" }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button
            className={`btn btn-sm ${tone === "danger" ? "btn-danger" : "btn-dark"}`}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="muted">{text}</p>
    </Modal>
  );
}
