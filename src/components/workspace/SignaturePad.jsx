// src/components/workspace/SignaturePad.jsx — tanda tangan digital di <canvas>
// Dipakai Mode Meja Registrasi (kiosk). Hasil dikirim sebagai dataURL PNG.
import { useEffect, useRef } from 'react';

export default function SignaturePad({ value, onChange, disabled = false, height = 180 }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const width = (canvas.parentElement && canvas.parentElement.clientWidth) || 480;
    canvas.width = Math.max(width, 320) * ratio;
    canvas.height = height * ratio;
    canvas.style.width = '100%';
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return; // lingkungan tanpa canvas (mis. jsdom)
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
  }, [height]);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const start = (e) => {
    if (disabled) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    drawing.current = true;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (canvasRef.current.setPointerCapture && e.pointerId !== undefined) {
      try {
        canvasRef.current.setPointerCapture(e.pointerId);
      } catch (err) {
        /* abaikan */
      }
    }
  };

  const move = (e) => {
    if (!drawing.current || disabled) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (onChange) onChange(canvasRef.current.toDataURL('image/png'));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (onChange) onChange('');
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white dark:border-slate-600">
        <canvas
          ref={canvasRef}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
          aria-label="Area tanda tangan"
          style={{ touchAction: 'none', display: 'block' }}
        />
        {!value && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-xs font-semibold text-slate-300">
            ✍️ Tanda tangan di sini…
          </span>
        )}
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
        <span>Gunakan mouse atau jari</span>
        <button type="button" onClick={clear} disabled={disabled} className="font-bold text-rose-500 hover:underline">
          Hapus tanda tangan
        </button>
      </div>
    </div>
  );
}
