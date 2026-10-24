import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Pipette, Check } from 'lucide-react';

interface ColorWheelPickerProps {
  color: string;
  onChange: (hex: string) => void;
  label?: string;
}

// Color conversion helpers
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let clean = hex.replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num) || clean.length !== 6) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (max !== min) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, v: v * 100 };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  h = (h % 360 + 360) % 360;
  s /= 100;
  v /= 100;
  const i = Math.floor(h / 60);
  const f = h / 60 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  let r = 0, g = 0, b = 0;
  switch (i) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

const SWATCH_PALETTE = [
  '#000000', '#A71550', '#145A3A', '#1E1B4B',
  '#0E7490', '#9F1239', '#581C87', '#78350F',
  '#D97706', '#2563EB', '#059669', '#E11D48',
];

export const ColorWheelPicker: React.FC<ColorWheelPickerProps> = ({ color, onChange, label }) => {
  const [hsv, setHsv] = useState<{ h: number; s: number; v: number }>(() => {
    const rgb = hexToRgb(color);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const [hexInput, setHexInput] = useState(color);
  const [isDraggingRing, setIsDraggingRing] = useState(false);
  const [isDraggingBox, setIsDraggingBox] = useState(false);

  const ringRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Sync internal state when external color prop changes
  useEffect(() => {
    const rgb = hexToRgb(color);
    const newHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    setHsv(newHsv);
    setHexInput(color.toUpperCase());
  }, [color]);

  const updateColorFromHsv = useCallback((newHsv: { h: number; s: number; v: number }) => {
    setHsv(newHsv);
    const rgb = hsvToRgb(newHsv.h, newHsv.s, newHsv.v);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setHexInput(hex);
    onChange(hex);
  }, [onChange]);

  // Handle hue ring pointer interaction
  const handleRingPointer = useCallback((e: React.PointerEvent | MouseEvent) => {
    if (!ringRef.current) return;
    const rect = ringRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angleDeg < 0) angleDeg += 360;
    // Map angle to hue (0 at top = -90deg)
    const hue = Math.round((angleDeg + 90) % 360);
    updateColorFromHsv({ ...hsv, h: hue });
  }, [hsv, updateColorFromHsv]);

  // Handle saturation/value box pointer interaction
  const handleBoxPointer = useCallback((e: React.PointerEvent | MouseEvent) => {
    if (!boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const s = Math.round((x / rect.width) * 100);
    const v = Math.round((1 - y / rect.height) * 100);
    updateColorFromHsv({ ...hsv, s, v });
  }, [hsv, updateColorFromHsv]);

  // Global mousemove/mouseup listeners for smooth dragging
  useEffect(() => {
    const handleGlobalMove = (e: MouseEvent) => {
      if (isDraggingRing) {
        handleRingPointer(e);
      } else if (isDraggingBox) {
        handleBoxPointer(e);
      }
    };
    const handleGlobalUp = () => {
      setIsDraggingRing(false);
      setIsDraggingBox(false);
    };

    if (isDraggingRing || isDraggingBox) {
      window.addEventListener('mousemove', handleGlobalMove);
      window.addEventListener('mouseup', handleGlobalUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleGlobalMove);
      window.removeEventListener('mouseup', handleGlobalUp);
    };
  }, [isDraggingRing, isDraggingBox, handleRingPointer, handleBoxPointer]);

  // Eyedropper API support
  const handleEyedropper = async () => {
    if ('EyeDropper' in window) {
      try {
        const eyeDropper = new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper();
        const res = await eyeDropper.open();
        if (res?.sRGBHex) {
          onChange(res.sRGBHex.toUpperCase());
        }
      } catch {
        // User canceled or denied eyedropper
      }
    } else {
      alert('Native eye-dropper is available in Chromium browsers (Chrome, Edge). You can also paste HEX codes directly.');
    }
  };

  const rgb = hsvToRgb(hsv.h, hsv.s, hsv.v);

  // Calculate ring handle position
  const ringRadius = 78;
  const ringAngleRad = ((hsv.h - 90) * Math.PI) / 180;
  const puckX = 90 + ringRadius * Math.cos(ringAngleRad);
  const puckY = 90 + ringRadius * Math.sin(ringAngleRad);

  return (
    <div className="color-wheel-picker">
      {label && <label className="input-label mb-1.5">{label}</label>}

      <div className="wheel-and-box-container">
        {/* Outer Circular Hue Donut Wheel */}
        <div
          ref={ringRef}
          className="hue-ring"
          onPointerDown={(e) => {
            setIsDraggingRing(true);
            handleRingPointer(e);
          }}
        >
          {/* Hue Puck Handle */}
          <div
            className="hue-puck"
            style={{
              left: `${puckX}px`,
              top: `${puckY}px`,
              backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
            }}
          />

          {/* Inner Saturation & Value Box */}
          <div
            ref={boxRef}
            className="sv-box"
            style={{
              backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setIsDraggingBox(true);
              handleBoxPointer(e);
            }}
          >
            <div className="sv-gradient-white" />
            <div className="sv-gradient-black" />
            {/* SV Puck Handle */}
            <div
              className="sv-puck"
              style={{
                left: `${hsv.s}%`,
                top: `${100 - hsv.v}%`,
                backgroundColor: color,
              }}
            />
          </div>
        </div>
      </div>

      {/* Hex and RGB Inputs Bar */}
      <div className="color-inputs-row mt-3">
        <div className="color-preview-badge" style={{ backgroundColor: color }} />

        <div className="hex-input-group">
          <span className="hex-prefix">#</span>
          <input
            type="text"
            className="hex-input"
            value={hexInput.replace(/^#/, '')}
            maxLength={6}
            onChange={(e) => {
              const val = e.target.value.replace(/[^0-9A-Fa-f]/g, '');
              setHexInput(`#${val}`);
              if (val.length === 6) {
                onChange(`#${val}`.toUpperCase());
              }
            }}
            onBlur={() => {
              setHexInput(color.toUpperCase());
            }}
          />
        </div>

        <button
          type="button"
          className="btn-eyedropper"
          title="Sample color from screen or uploaded logo (Eyedropper)"
          onClick={handleEyedropper}
        >
          <Pipette size={14} />
        </button>
      </div>

      {/* RGB Mini Readout */}
      <div className="rgb-readout-grid mt-2">
        <div className="rgb-channel">
          <span className="channel-label">R</span>
          <input
            type="number"
            min={0}
            max={255}
            value={rgb.r}
            onChange={(e) => {
              const r = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
              onChange(rgbToHex(r, rgb.g, rgb.b));
            }}
          />
        </div>
        <div className="rgb-channel">
          <span className="channel-label">G</span>
          <input
            type="number"
            min={0}
            max={255}
            value={rgb.g}
            onChange={(e) => {
              const g = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
              onChange(rgbToHex(rgb.r, g, rgb.b));
            }}
          />
        </div>
        <div className="rgb-channel">
          <span className="channel-label">B</span>
          <input
            type="number"
            min={0}
            max={255}
            value={rgb.b}
            onChange={(e) => {
              const b = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
              onChange(rgbToHex(rgb.r, rgb.g, b));
            }}
          />
        </div>
      </div>

      {/* Quick Swatches Palette */}
      <div className="swatches-row mt-2.5">
        {SWATCH_PALETTE.map((swatch) => (
          <button
            key={swatch}
            type="button"
            className={`swatch-btn ${color.toUpperCase() === swatch.toUpperCase() ? 'active' : ''}`}
            style={{ backgroundColor: swatch }}
            onClick={() => onChange(swatch)}
            title={swatch}
          >
            {color.toUpperCase() === swatch.toUpperCase() && <Check size={11} className="swatch-check" />}
          </button>
        ))}
      </div>
    </div>
  );
};
