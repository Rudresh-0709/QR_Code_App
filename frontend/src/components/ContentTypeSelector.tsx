import React from 'react';
import { ContentType } from '../types/qrLogo';
import {
  Globe,
  Contact,
  Wifi,
  MessageSquare,
  Mail,
  Phone,
  MessageCircle,
  FileText,
} from 'lucide-react';

interface ContentTypeSelectorProps {
  currentType: ContentType;
  onTypeChange: (type: ContentType) => void;
  disabled?: boolean;
}

export const ContentTypeSelector: React.FC<ContentTypeSelectorProps> = ({
  currentType,
  onTypeChange,
  disabled,
}) => {
  const contentTypes: Array<{
    id: ContentType;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'url', label: 'Website', icon: <Globe size={15} /> },
    { id: 'vcard', label: 'Contact', icon: <Contact size={15} /> },
    { id: 'wifi', label: 'Wi-Fi', icon: <Wifi size={15} /> },
    { id: 'whatsapp', label: 'WhatsApp', icon: <MessageSquare size={15} /> },
    { id: 'email', label: 'Email', icon: <Mail size={15} /> },
    { id: 'phone', label: 'Phone', icon: <Phone size={15} /> },
    { id: 'sms', label: 'SMS', icon: <MessageCircle size={15} /> },
    { id: 'text', label: 'Text', icon: <FileText size={15} /> },
  ];

  return (
    <div className="mb-4">
      <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
        Content Type
      </label>
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 bg-slate-900/60 p-1 rounded-xl border border-slate-800">
        {contentTypes.map((t) => {
          const isActive = currentType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              disabled={disabled}
              onClick={() => onTypeChange(t.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-all text-center ${
                isActive
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 font-normal'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              title={t.label}
            >
              <span className="mb-1">{t.icon}</span>
              <span className="text-[11px] truncate w-full">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
