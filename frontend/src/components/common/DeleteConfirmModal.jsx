import React, { useEffect } from 'react';
import { Trash2 } from 'lucide-react';

/**
 * Reusable delete confirmation modal matching LedgerManagement's delete UI.
 */
const DeleteConfirmModal = ({
  isOpen,
  title = 'Delete Record?',
  itemName = '',
  message = 'This action cannot be undone.',
  confirmLabel = 'Confirm Delete',
  loading = false,
  onCancel,
  onConfirm
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={() => !loading && onCancel?.()}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-sm w-full p-5 text-xs text-center space-y-3 border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <Trash2 className="w-10 h-10 text-rose-600 mx-auto" />
        <div className="font-bold text-sm text-gray-900">{title}</div>
        <p className="text-gray-600 leading-relaxed">
          {itemName ? (
            <>
              Are you sure you want to delete{' '}
              <span className="font-bold text-[#0D47A1]">{itemName}</span>?{' '}
            </>
          ) : null}
          {message}
        </p>
        <div className="flex justify-center space-x-2 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-1.5 border border-gray-300 rounded font-semibold text-gray-700 hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold shadow-sm transition cursor-pointer disabled:opacity-60 flex items-center space-x-1.5"
          >
            {loading && (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            <span>{loading ? 'Deleting...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmModal;
