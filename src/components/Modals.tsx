import React from 'react';
import { X } from 'lucide-react';
import { InquiryForm } from './InquiryForm';

interface InquiryModalProps {
  open: boolean;
  presetPackage?: string;
  onClose: () => void;
}

export const InquiryModal: React.FC<InquiryModalProps> = ({ open, presetPackage, onClose }) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start a project inquiry"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-device border border-[#D6E4F3] relative my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inquiry form"
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-sky-50 hover:text-[#1E88E5] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <InquiryForm presetPackage={presetPackage} onDone={onClose} doneLabel="Close" />
      </div>
    </div>
  );
};
