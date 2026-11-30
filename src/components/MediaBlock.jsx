import React, { useState } from 'react';
import { Volume2, Film, Image as ImageIcon, X } from 'lucide-react';

export default function MediaBlock({ media, compact = false }) {
  const [zoomed, setZoomed] = useState(false);

  if (!media || !media.url) return null;

  return (
    <>
      <div
        className="craft-card-sm"
        style={{
          padding: compact ? '8px' : '12px',
          background: 'var(--bg-subtle)',
          marginTop: '12px',
          overflow: 'hidden',
        }}
      >
        {media.type === 'image' && (
          <img
            src={media.url}
            alt={media.name || 'Quiz media'}
            onClick={() => setZoomed(true)}
            title="Click to view full image"
            style={{
              width: '100%',
              maxHeight: compact ? '160px' : '320px',
              objectFit: 'contain',
              borderRadius: '10px',
              display: 'block',
              cursor: 'zoom-in',
            }}
          />
        )}

      {media.type === 'audio' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '6px 4px' }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              background: '#ffb800',
              border: '2px solid #1e1b18',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Volume2 size={20} />
          </div>
          <audio controls src={media.url} style={{ width: '100%' }} />
        </div>
      )}

      {media.type === 'video' && (
        <video
          controls
          src={media.url}
          style={{
            width: '100%',
            maxHeight: compact ? '180px' : '340px',
            borderRadius: '10px',
            display: 'block',
            background: '#1e1b18',
          }}
        />
      )}

      {media.name && !compact && (
        <div
          style={{
            marginTop: '6px',
            fontSize: '0.75rem',
            color: 'var(--ink-muted)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          {media.type === 'image' && <ImageIcon size={13} />}
          {media.type === 'audio' && <Volume2 size={13} />}
          {media.type === 'video' && <Film size={13} />}
          <span>{media.name}</span>
        </div>
      )}
      </div>

      {zoomed && media.type === 'image' && (
        <div
          onClick={() => setZoomed(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <button
            className="craft-btn"
            onClick={() => setZoomed(false)}
            style={{
              position: 'fixed',
              top: '18px',
              right: '18px',
              background: '#fff',
              color: '#1e1b18',
              padding: '8px 14px',
            }}
          >
            <X size={18} /> Back
          </button>
          <img
            src={media.url}
            alt={media.name || 'Full size'}
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '95vw',
              maxHeight: '85vh',
              objectFit: 'contain',
              borderRadius: '12px',
            }}
          />
        </div>
      )}
    </>
  );
}
