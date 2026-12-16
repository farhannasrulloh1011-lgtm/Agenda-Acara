// src/components/workspace/MediaThumb.jsx — tampilkan Blob gambar dari
// IndexedDB sebagai <img>, dengan object URL yang selalu dibersihkan.
import { useEffect, useState } from 'react';

export default function MediaThumb({ blob, alt = '', className = '', onClick }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return undefined;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  if (!url) return null;
  return <img src={url} alt={alt} className={className} onClick={onClick} />;
}
