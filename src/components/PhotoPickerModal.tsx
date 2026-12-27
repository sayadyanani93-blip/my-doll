import React, { useState } from 'react';
import { Camera, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { EYES, HAIRS, OutfitState, SKINS, START_OUTFIT } from '../data/dollCatalog';
import { DollSvg } from './DollSvg';
import { playEquip, playWin } from '../utils/sound';

const STEPS = [
  'Սեղմիր նկարի վրա՝ այտիդ',
  'Հիմա սեղմիր մազերիդ վրա',
  'Հիմա սեղմիր աչքիդ գունավոր մասի վրա',
  'Պատրաստ է։ Սանրվածքն ընտրիր «Իմ տիկնիկը» բաժնում։',
];

interface PhotoPickerModalProps {
  open: boolean;
  onClose: () => void;
  o: OutfitState;
  png: Record<string, string>;
  onApply: (next: OutfitState) => void;
}

export function PhotoPickerModal({ open, onClose, o, png, onApply }: PhotoPickerModalProps) {
  const [adult, setAdult] = useState(false);
  const [photo, setPhoto] = useState('');
  const [step, setStep] = useState(0);
  const [sampledHex, setSampledHex] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhoto(reader.result);
        setStep(0);
        setSampledHex(null);
      }
    };
    reader.readAsDataURL(f);
  };

  const handleTap = (e: React.MouseEvent<HTMLImageElement>) => {
    if (step >= 3) return;
    const img = e.currentTarget;
    const rect = img.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);

    const clampCoord = (v: number, size: number) =>
      Math.max(0, Math.min(size - 7, Math.round(v * size) - 3));

    const data = ctx.getImageData(
      clampCoord((e.clientX - rect.left) / rect.width, canvas.width),
      clampCoord((e.clientY - rect.top) / rect.height, canvas.height),
      7,
      7
    ).data;

    const avg = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      avg[0] += data[i] / 49;
      avg[1] += data[i + 1] / 49;
      avg[2] += data[i + 2] / 49;
    }

    setSampledHex(
      `#${avg.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
    );

    const paletteList = [SKINS.map((a) => a[0]), HAIRS.map((a) => a[0]), EYES][step];
    const dist = (hex: string) =>
      avg.reduce(
        (total, v, idx) =>
          total + (v - parseInt(hex.slice(1 + idx * 2, 3 + idx * 2), 16)) ** 2,
        0
      );

    const best = paletteList.reduce((b, h, i) => (dist(h) < dist(paletteList[b]) ? i : b), 0);
    const currentLook = o.look || START_OUTFIT.look;
    const nextLook = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) =>
      k === step ? best : currentLook[k] || 0
    );

    onApply({ ...o, look: nextLook });
    const nextStep = step + 1;
    setStep(nextStep);
    if (nextStep === 3) {
      playWin();
    } else {
      playEquip();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#281233]/70 backdrop-blur-xs p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Իմ նկարը"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-[var(--surface)] text-[var(--ink)] p-5 shadow-2xl border border-[var(--border)] my-auto">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Camera className="w-5 h-5 text-[var(--accent)]" />
            Իմ նկարը
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Փակել"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[var(--lilac)] text-[var(--ink)] hover:opacity-85 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[var(--ink-muted)] flex items-start gap-2 mb-4 leading-relaxed">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" />
          <span>Նկարը մնում է միայն քո սարքում։ Այն չի ուղարկվում և չի պահպանվում։</span>
        </p>

        {!adult ? (
          <div className="text-center py-2">
            <button
              type="button"
              onClick={() => setAdult(true)}
              className="px-5 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Ծնողս կողքիս է, շարունակել
            </button>
          </div>
        ) : (
          <div className="text-center">
            <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap">
              <Camera className="w-4 h-4" />
              Ընտրել նկար
              <input type="file" accept="image/*" hidden onChange={handleFile} />
            </label>
          </div>
        )}

        {photo && (
          <div className="mt-4 space-y-3 text-center">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold" role="status">
              <span>{STEPS[step]}</span>
              {sampledHex && (
                <span
                  className="inline-block w-4 h-4 rounded-full border border-white shadow-sm shrink-0"
                  style={{ backgroundColor: sampledHex }}
                  title={sampledHex}
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 max-w-[180px] mx-auto">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`h-1.5 rounded-full transition-colors ${
                    step > idx
                      ? 'bg-[var(--accent)]'
                      : step === idx
                        ? 'bg-[var(--accent)]/50'
                        : 'bg-[var(--lilac)]'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-[1fr_110px] gap-3 items-center">
              <img
                src={photo}
                alt="Իմ լուսանկարը"
                onClick={step < 3 ? handleTap : undefined}
                className={`w-full max-h-[42vh] object-contain rounded-2xl bg-[var(--surface-soft)] ${
                  step < 3 ? 'cursor-crosshair ring-2 ring-[var(--accent)]/40' : ''
                }`}
              />
              <div className="h-[190px] rounded-2xl bg-[var(--surface-soft)] p-1.5 border border-[var(--border)]">
                <DollSvg o={o} png={png} label="Նախադիտում" />
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(0);
                  setSampledHex(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Նորից ընտրել գույները
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhoto('');
                  setStep(0);
                  setSampledHex(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Հեռացնել նկարը
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
