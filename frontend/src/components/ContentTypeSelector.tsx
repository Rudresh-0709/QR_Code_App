import React from 'react';
import { ContentType } from '../types/qrLogo';
import {
  Link2,
  User,
  Wifi,
  MessageCircle,
  Mail,
  Phone,
  MessageSquare,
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
    iconColor?: string;
  }> = [
    { id: 'url', label: 'Website', icon: <Link2 size={16} /> },
    { id: 'vcard', label: 'Contact', icon: <User size={16} /> },
    { id: 'wifi', label: 'Wi-Fi', icon: <Wifi size={16} /> },
    { id: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle size={16} className="text-emerald-600" /> },
    { id: 'email', label: 'Email', icon: <Mail size={16} /> },
    { id: 'phone', label: 'Phone', icon: <Phone size={16} /> },
    { id: 'sms', label: 'SMS', icon: <MessageSquare size={16} /> },
    { id: 'text', label: 'Text', icon: <FileText size={16} /> },
  ];

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {contentTypes.map((t) => {
          const isActive = currentType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              disabled={disabled}
              onClick={() => onTypeChange(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold tracking-tight transition-all duration-150 ${
                isActive
                  ? 'bg-[#deb026] text-[#18181b] border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b]'
                  : 'bg-white text-slate-800 hover:text-[#18181b] hover:bg-[#faf8f2] border-2 border-slate-200 hover:border-[#18181b]'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              title={t.label}
            >
              <span className="shrink-0">{t.icon}</span>
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
