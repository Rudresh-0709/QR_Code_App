import React from 'react';
import { StyleTemplate } from '../utils/templates';

interface Props {
  template: StyleTemplate;
  size?: number | string;
  className?: string;
}

// 13x13 realistic matrix data pattern (1 = filled module, 0 = empty)
const MATRIX_PATTERN: number[][] = [
  // 0  1  2  3  4  5  6  7  8  9 10 11 12
  [0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0], // 0 (finders in corners)
  [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], // 1
  [0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0], // 2
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 3
  [0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0], // 4
  [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1], // 5
  [0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0], // 6
  [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1], // 7
  [0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], // 8
  [0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1], // 9
  [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0], // 10
  [0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1], // 11
  [0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1], // 12
];

export const TemplateQRPreview: React.FC<Props> = ({
  template,
  size = 88,
  className = '',
}) => {
  const gradId = `tmpl-grad-${template.id}`;
  const fill = template.isGradient ? `url(#${gradId})` : template.foregroundColor;

  const renderEyeFrame = (ox: number, oy: number) => {
    const stroke = template.eyeFrameColor;
    const strokeWidth = 3.5;

    switch (template.eyeFrameStyle) {
      case 'circle':
      case 'thick_circular':
        return <circle cx={ox + 12} cy={oy + 12} r="10" fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
      case 'rounded':
      case 'smooth_organic':
        return <rect x={ox + 1} y={oy + 1} width="22" height="22" rx="5" fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
      case 'soft_square':
      case 'dotted_square':
        return <rect x={ox + 1} y={oy + 1} width="22" height="22" rx="3" fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
      case 'rounded_octagon':
      case 'decorative_geometric':
        return (
          <polygon
            points={`${ox + 7},${oy + 1} ${ox + 17},${oy + 1} ${ox + 23},${oy + 7} ${ox + 23},${oy + 17} ${ox + 17},${oy + 23} ${ox + 7},${oy + 23} ${ox + 1},${oy + 17} ${ox + 1},${oy + 7}`}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'square':
      default:
        return <rect x={ox + 1} y={oy + 1} width="22" height="22" fill="none" stroke={stroke} strokeWidth={strokeWidth} />;
    }
  };

  const renderEyeBall = (cx: number, cy: number) => {
    const ballFill = template.eyeBallColor;

    switch (template.eyeBallStyle) {
      case 'circle':
        return <circle cx={cx} cy={cy} r="4.8" fill={ballFill} />;
      case 'rounded':
        return <rect x={cx - 4.5} y={cy - 4.5} width="9" height="9" rx="2.5" fill={ballFill} />;
      case 'diamond':
        return <rect x={cx - 4} y={cy - 4} width="8" height="8" transform={`rotate(45 ${cx} ${cy})`} fill={ballFill} />;
      case 'square':
      default:
        return <rect x={cx - 4.5} y={cy - 4.5} width="9" height="9" fill={ballFill} />;
    }
  };

  const renderModule = (cx: number, cy: number, key: string) => {
    switch (template.bodyStyle) {
      case 'dots':
        return <circle key={key} cx={cx} cy={cy} r="2.1" fill={fill} />;
      case 'soft_dots':
        return <circle key={key} cx={cx} cy={cy} r="1.8" fill={fill} />;
      case 'organic':
        return <circle key={key} cx={cx} cy={cy} r="2.3" fill={fill} />;
      case 'diamond':
        return <rect key={key} x={cx - 2} y={cy - 2} width="4" height="4" transform={`rotate(45 ${cx} ${cy})`} fill={fill} />;
      case 'classy':
      case 'classy_rounded':
        return <rect key={key} x={cx - 2.2} y={cy - 2.2} width="4.4" height="4.4" rx="2" fill={fill} />;
      case 'connected':
        return <rect key={key} x={cx - 2.6} y={cy - 2.6} width="5.2" height="5.2" rx="1.2" fill={fill} />;
      case 'rounded':
        return <rect key={key} x={cx - 2.1} y={cy - 2.1} width="4.2" height="4.2" rx="1.3" fill={fill} />;
      case 'square':
      default:
        return <rect key={key} x={cx - 2.1} y={cy - 2.1} width="4.2" height="4.2" fill={fill} />;
    }
  };

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`rounded-2xl shrink-0 shadow-2xs border border-[#E4E2D9]/80 ${className}`}
      style={{ backgroundColor: template.backgroundColor }}
    >
      {template.isGradient && (
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={template.gradientStart || template.foregroundColor} />
            <stop offset="100%" stopColor={template.gradientEnd || template.foregroundColor} />
          </linearGradient>
        </defs>
      )}

      {/* Background fill */}
      <rect width="100" height="100" rx="12" fill={template.backgroundColor} />

      {/* Finder 1: Top-Left */}
      {renderEyeFrame(8, 8)}
      {renderEyeBall(20, 20)}

      {/* Finder 2: Top-Right */}
      {renderEyeFrame(68, 8)}
      {renderEyeBall(80, 20)}

      {/* Finder 3: Bottom-Left */}
      {renderEyeFrame(8, 68)}
      {renderEyeBall(20, 80)}

      {/* Body Modules Matrix */}
      {MATRIX_PATTERN.map((row, rIdx) => {
        const cy = 11 + rIdx * 6.5;
        return row.map((val, cIdx) => {
          if (val === 0) return null;
          // Skip if inside corner finder zones
          if (rIdx < 5 && cIdx < 5) return null;
          if (rIdx < 5 && cIdx > 7) return null;
          if (rIdx > 7 && cIdx < 5) return null;

          const cx = 11 + cIdx * 6.5;
          return renderModule(cx, cy, `mod-${rIdx}-${cIdx}`);
        });
      })}
    </svg>
  );
};
