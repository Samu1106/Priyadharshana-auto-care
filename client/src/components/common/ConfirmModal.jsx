import React from 'react'

const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel, confirmText = 'Confirm', cancelText = 'Cancel', confirmColor = '#dc2626' }) => {
  if (!isOpen) return null

  return (
    <div className="confirm-modal-overlay">
      <div className="confirm-modal-content">
        <h3 className="confirm-modal-title">{title}</h3>
        <p className="confirm-modal-message">{message}</p>
        <div className="confirm-modal-actions">
          <button className="confirm-modal-btn-cancel" onClick={onCancel}>{cancelText}</button>
          <button className="confirm-modal-btn-confirm" style={{ background: confirmColor }} onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
      <style>{`
        .confirm-modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(15, 23, 42, 0.6);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          backdrop-filter: blur(4px);
        }
        .confirm-modal-content {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          width: 90%;
          max-width: 400px;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          animation: modalPop 0.2s ease-out forwards;
        }
        @keyframes modalPop {
          0% { transform: scale(0.95); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        .confirm-modal-title {
          margin: 0 0 0.5rem 0;
          font-size: 1.15rem;
          font-weight: 700;
          color: #0f172a;
        }
        .confirm-modal-message {
          margin: 0 0 1.5rem 0;
          font-size: 0.9rem;
          color: #475569;
          line-height: 1.5;
        }
        .confirm-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
        }
        .confirm-modal-btn-cancel {
          padding: 0.5rem 1rem;
          background: white;
          border: 1px solid #cbd5e1;
          color: #475569;
          border-radius: 6px;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
        }
        .confirm-modal-btn-cancel:hover {
          background: #f1f5f9;
        }
        .confirm-modal-btn-confirm {
          padding: 0.5rem 1.25rem;
          color: white;
          border: none;
          border-radius: 6px;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: filter 0.2s;
          font-family: inherit;
        }
        .confirm-modal-btn-confirm:hover {
          filter: brightness(0.9);
        }
      `}</style>
    </div>
  )
}

export default ConfirmModal
