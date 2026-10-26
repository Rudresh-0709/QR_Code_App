import React from 'react';

export const DoodleBackground: React.FC = () => {
  return (
    <div
      className="doodle-bg-layer"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        minHeight: '100%',
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden',
        backgroundImage: "url('/doodle_wallpaper_tile.png')",
        backgroundRepeat: 'repeat',
        backgroundPosition: 'center top',
        backgroundSize: '512px 512px',
        opacity: 0.95,
      }}
    />
  );
};
