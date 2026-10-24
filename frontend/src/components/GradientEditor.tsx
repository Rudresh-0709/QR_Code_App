import React, { useState, useRef, useCallback } from 'react';
import { GradientStop, GradientType } from '../types/qrLogo';
import { ColorWheelPicker } from './ColorWheelPicker';
import { Trash2, RotateCw } from 'lucide-react';

interface GradientEditorProps {
  stops: GradientStop[];
  gradientType: GradientType;
  gradientAngle: number;
  onStopsChange: (stops: GradientStop[]) => void;
  onTypeChange: (type: GradientType) => void;
  onAngleChange: (angle: number) => void;
}

const GRADIENT_TYPES: { id: GradientType; label: string; icon: string }[] = [
  { id: 'linear', label: 'Linear', icon: '↗' },
  { id: 'radial', label: 'Radial', icon: '◎' },
  { id: 'diagonal', label: 'Diagonal', icon: '↘' },
  { id: 'horizontal', label: 'Horizontal', icon: '→' },
  { id: 'vertical', label: 'Vertical', icon: '↓' },
];

const PRESET_GRADIENTS: { name: string; stops: GradientStop[]; angle: number }[] = [
  {
    name: 'Lotus Pink & Green',
    stops: [
      { offset: 0.0, color: '#A71550' },
      { offset: 1.0, color: '#145A3A' },
    ],
    angle: 90,
  },
  {
    name: 'Electric Indigo & Cyan',
    stops: [
      { offset: 0.0, color: '#1E1B4B' },
      { offset: 0.5, color: '#4F46E5' },
      { offset: 1.0, color: '#0E7490' },
    ],
    angle: 90,
  },
  {
    name: 'Sunset Glow',
    stops: [
      { offset: 0.0, color: '#581C87' },
      { offset: 0.55, color: '#9F1239' },
      { offset: 1.0, color: '#D97706' },
    ],
    angle: 45,
  },
  {
    name: 'Emerald Forest',
    stops: [
      { offset: 0.0, color: '#064E3B' },
      { offset: 0.5, color: '#047857' },
      { offset: 1.0, color: '#78350F' },
    ],
    angle: 90,
  },
];

export const GradientEditor: React.FC<GradientEditorProps> = ({
  stops,
  gradientType,
  gradientAngle,
  onStopsChange,
  onTypeChange,
  onAngleChange,
}) => {
  const [selectedStopIndex, setSelectedStopIndex] = useState(0);
  const [isDraggingPin, setIsDraggingPin] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // Ensure stops are valid and sorted
  const sortedStops = [...stops].sort((a, b) => a.offset - b.offset);

  // Generate CSS gradient string for the preview bar
  const cssStops = sortedStops
    .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
    .join(', ');
  const barGradientCss = `linear-gradient(to right, ${cssStops})`;

  const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!barRef.current || stops.length >= 5) return;
    const rect = barRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newOffset = Math.max(0.02, Math.min(0.98, parseFloat((clickX / rect.width).toFixed(2))));

    // Pick an interpolated color or active color
    const activeColor = stops[selectedStopIndex]?.color || '#3B82F6';
    const newStops = [...stops, { offset: newOffset, color: activeColor }].sort(
      (a, b) => a.offset - b.offset
    );
    const newIdx = newStops.findIndex((s) => s.offset === newOffset);
    onStopsChange(newStops);
    setSelectedStopIndex(newIdx >= 0 ? newIdx : 0);
  };

  const handlePinPointerDown = (index: number, e: React.PointerEvent) => {
    e.stopPropagation();
    setSelectedStopIndex(index);
    setIsDraggingPin(index);
  };

  const handleGlobalPointerMove = useCallback(
    (e: PointerEvent) => {
      if (isDraggingPin === null || !barRef.current) return;
      const rect = barRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const newOffset = parseFloat((x / rect.width).toFixed(2));

      const updated = stops.map((s, idx) => {
        if (idx === isDraggingPin) {
          return { ...s, offset: newOffset };
        }
        return s;
      });
      onStopsChange(updated);
    },
    [isDraggingPin, stops, onStopsChange]
  );

  const handleGlobalPointerUp = useCallback(() => {
    setIsDraggingPin(null);
  }, []);

  React.useEffect(() => {
    if (isDraggingPin !== null) {
      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handleGlobalPointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
    };
  }, [isDraggingPin, handleGlobalPointerMove, handleGlobalPointerUp]);

  const removeStop = (index: number) => {
    if (stops.length <= 2) return;
    const next = stops.filter((_, idx) => idx !== index);
    onStopsChange(next);
    setSelectedStopIndex(Math.max(0, index - 1));
  };

  const handleActiveColorChange = (newColor: string) => {
    const updated = stops.map((s, idx) => {
      if (idx === selectedStopIndex) {
        return { ...s, color: newColor };
      }
      return s;
    });
    onStopsChange(updated);
  };

  const activeStop = stops[selectedStopIndex] || stops[0];

  return (
    <div className="gradient-editor-panel">
      {/* Gradient Layout Type Selection */}
      <div className="gradient-type-tabs mb-3">
        {GRADIENT_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btn-gradient-type ${gradientType === t.id ? 'active' : ''}`}
            onClick={() => onTypeChange(t.id)}
          >
            <span className="type-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Linear Angle Slider (when Linear is active) */}
      {gradientType === 'linear' && (
        <div className="angle-control-box mb-3">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-secondary flex items-center gap-1.5 font-medium">
              <RotateCw size={12} />
              Gradient Angle
            </span>
            <span className="font-mono text-xs font-semibold text-primary">
              {Math.round(gradientAngle)}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={gradientAngle}
            onChange={(e) => onAngleChange(parseInt(e.target.value) || 0)}
            className="w-full accent-primary"
          />
          <div className="quick-angles-row mt-1.5 flex gap-1">
            {[0, 45, 90, 180, 270].map((deg) => (
              <button
                key={deg}
                type="button"
                className={`btn-quick-angle ${gradientAngle === deg ? 'active' : ''}`}
                onClick={() => onAngleChange(deg)}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Gradient Bar with Draggable Stop Pins */}
      <div className="gradient-bar-section mb-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-secondary font-medium">
            Stops ({stops.length}/5) — Click bar to add
          </span>
          {stops.length > 2 && (
            <button
              type="button"
              className="text-xs text-rose-500 hover:text-rose-600 flex items-center gap-1"
              onClick={() => removeStop(selectedStopIndex)}
              title="Remove selected color stop"
            >
              <Trash2 size={12} />
              Remove Stop
            </button>
          )}
        </div>

        <div
          ref={barRef}
          className="gradient-track-bar"
          style={{ background: barGradientCss }}
          onClick={handleBarClick}
        >
          {/* Draggable Stop Pins */}
          {stops.map((stop, idx) => {
            const isSelected = idx === selectedStopIndex;
            return (
              <div
                key={idx}
                className={`gradient-pin ${isSelected ? 'selected' : ''}`}
                style={{
                  left: `${Math.round(stop.offset * 100)}%`,
                }}
                onPointerDown={(e) => handlePinPointerDown(idx, e)}
                title={`Stop ${idx + 1}: ${Math.round(stop.offset * 100)}% (${stop.color})`}
              >
                <div
                  className="pin-head"
                  style={{ backgroundColor: stop.color }}
                />
                <div className="pin-triangle" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Presets Quick Pick */}
      <div className="gradient-presets-row mb-4">
        <span className="text-xs text-secondary mr-1">Presets:</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_GRADIENTS.map((p) => (
            <button
              key={p.name}
              type="button"
              className="preset-grad-pill"
              onClick={() => {
                onStopsChange(p.stops);
                onAngleChange(p.angle);
                setSelectedStopIndex(0);
              }}
              title={p.name}
            >
              <span
                className="grad-dot"
                style={{
                  background: `linear-gradient(135deg, ${p.stops.map((s) => s.color).join(', ')})`,
                }}
              />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Color Wheel Connected to Currently Active Stop */}
      <div className="active-stop-picker-box">
        <div className="active-stop-header flex items-center justify-between mb-2 pb-1.5 border-b border-border/50">
          <span className="text-xs font-semibold text-primary">
            Edit Stop {selectedStopIndex + 1} Color ({Math.round(activeStop.offset * 100)}%)
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-secondary">Offset:</span>
            <input
              type="number"
              min={0}
              max={100}
              value={Math.round(activeStop.offset * 100)}
              onChange={(e) => {
                const val = Math.max(0, Math.min(100, parseInt(e.target.value) || 0));
                const updated = stops.map((s, idx) =>
                  idx === selectedStopIndex ? { ...s, offset: val / 100 } : s
                );
                onStopsChange(updated);
              }}
              className="w-12 text-xs font-mono text-center border rounded py-0.5 px-1 bg-surface-base"
            />
            <span className="text-xs text-secondary">%</span>
          </div>
        </div>

        <ColorWheelPicker
          color={activeStop.color}
          onChange={handleActiveColorChange}
        />
      </div>
    </div>
  );
};
