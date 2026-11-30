import React, { useEffect, useState } from 'react';

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onColorChange: (color: string) => void;
}

// Keep incomplete typing out of render settings and native color inputs.
export const HexColorInput: React.FC<Props> = ({ value, onColorChange, ...props }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = (text: string, allowShort = false) => {
    const hex = text.trim().replace(/^#/, '');
    const full = /^[0-9a-f]{6}$/i.test(hex);
    const short = allowShort && /^[0-9a-f]{3}$/i.test(hex);
    if (!full && !short) return false;
    const normalized = '#' + (short ? hex.split('').map(c => c + c).join('') : hex).toUpperCase();
    if (normalized.toLowerCase() !== value.toLowerCase()) onColorChange(normalized);
    setDraft(normalized);
    return true;
  };
  return <input {...props} type="text" value={draft} spellCheck={false}
    onChange={e => { setDraft(e.target.value); commit(e.target.value); }}
    onBlur={() => { if (!commit(draft, true)) setDraft(value); }}
    onKeyDown={e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!commit(draft, true)) setDraft(value); }
      if (e.key === 'Escape') setDraft(value);
    }} />;
};
