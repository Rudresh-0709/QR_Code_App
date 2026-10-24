import React from 'react';

interface Props {
  label: string;
  value: string | number;
  unit?: string;
  variant?: 'default' | 'success' | 'indigo' | 'amber';
  tooltip?: string;
}

export const MetricsBadge: React.FC<Props> = ({ label, value, unit, variant = 'default', tooltip }) => {
  return (
    <div className={`metric-card ${variant}`} title={tooltip}>
      <span className="metric-label">{label}</span>
      <div className="metric-value-row">
        <span className="metric-value">{value}</span>
        {unit && <span className="metric-unit">{unit}</span>}
      </div>
    </div>
  );
};
