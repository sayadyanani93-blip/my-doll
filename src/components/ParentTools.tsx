import React, { useState } from 'react';
import { Box, Check, Copy, Download, FileText, ImagePlus, Trash2, Upload } from 'lucide-react';
import { ALL_PNG_NAMES, OutfitState, SavedLook, isValidSavedList } from '../data/dollCatalog';
import { ALL_GLB_ASSET_KEYS } from '../three/gltfDollLoader';
import { downloadDollBaseGlb } from '../three/dollGlbExporter';
import { GlbLoadStatus } from './DollStage3D';
import { DollSvg } from './DollSvg';
import { downloadSvgAsPng } from '../utils/storage';

interface SavedGalleryProps {
  saved: SavedLook[];
  png: Record<string, string>;
  onWear: (o: OutfitState) => void;
  onDelete: (id: number) => void;
}

export function SavedGallery({ saved, png, onWear, onDelete }: SavedGalleryProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const svgRefs = React.useRef<Record<number, SVGSVGElement | null>>({});

  return (
    <section className="mt-8 pt-6 border-t border-[var(--border)]">
      <div className="flex items-baseline justify-center gap-2 mb-4">
        <h2 className="text-xl font-extrabold text-[var(--ink)]">Իմ կերպարները</h2>
        <span className="text-sm font-semibold text-[var(--ink-muted)] tabular-nums">
          · {saved.length}
        </span>
      </div>

      {saved.length === 0 ? (
        <p className="text-center text-sm text-[var(--ink-muted)] py-6">
          Հագցրու տիկնիկին և սեղմիր «Պահպանել իմ կերպարը»։
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
          {saved.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-2.5 flex flex-col items-center text-center shadow-sm"
            >
              <div className="w-full h-[200px] rounded-xl bg-[var(--surface-soft)] overflow-hidden mb-2">
                <DollSvg
                  o={s.o}
                  png={png}
                  label={s.name || `Կերպար ${s.id}`}
                  svgRef={(el) => {
                    svgRefs.current[s.id] = el;
                  }}
                />
              </div>
              <div className="text-sm font-bold text-[var(--ink)] truncate w-full mb-2">
                {s.name || `Կերպար ${s.id}`}
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 w-full">
                <button
                  type="button"
                  onClick={() => onWear(s.o)}
                  className="px-3 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Հագցնել
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = svgRefs.current[s.id];
                    if (el) downloadSvgAsPng(el, `doll-look-${s.id}.png`).catch(() => {});
                  }}
                  aria-label={`Ներբեռնել Կերպար ${s.id}`}
                  title="Ներբեռնել PNG"
                  className="p-1.5 rounded-full bg-[var(--lilac)] text-[var(--ink)] hover:opacity-85 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDeleteId === s.id) {
                      onDelete(s.id);
                      setConfirmDeleteId(null);
                    } else {
                      setConfirmDeleteId(s.id);
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    confirmDeleteId === s.id
                      ? 'bg-rose-600 text-white'
                      : 'bg-[var(--lilac)] text-[var(--ink)] hover:opacity-85'
                  }`}
                >
                  {confirmDeleteId === s.id ? 'Հաստատել' : 'Ջնջել'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

interface ParentPanelsProps {
  saved: SavedLook[];
  canStore: boolean;
  png: Record<string, string>;
  pngNote: string;
  onAddPng: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearPng: () => void;
  glbAssets: Record<string, string>;
  glbStatus: GlbLoadStatus | null;
  glbNote: string;
  onAddGlb: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearGlb: () => void;
  onRestoreBackup: (looks: SavedLook[]) => void;
  onStatus: (msg: string) => void;
}

export function ParentPanels({
  saved,
  canStore,
  png,
  pngNote,
  onAddPng,
  onClearPng,
  glbAssets,
  glbStatus,
  glbNote,
  onAddGlb,
  onClearGlb,
  onRestoreBackup,
  onStatus,
}: ParentPanelsProps) {
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);

  const missing = ALL_PNG_NAMES.filter((n) => !png[n]);
  const loadedGlbCount = ALL_GLB_ASSET_KEYS.filter((k) => Boolean(glbAssets[k])).length;
  const backupJson = JSON.stringify(saved);

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(backupJson)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        })
        .catch(() => {});
    }
  };

  const handleRestore = () => {
    try {
      const parsed: unknown = JSON.parse(code);
      if (!isValidSavedList(parsed)) {
        throw new Error('invalid');
      }
      onRestoreBackup(parsed);
      setCode('');
      onStatus('Կերպարները վերականգնվեցին');
    } catch {
      onStatus('Կոդը սխալ է։ Տեղադրիր ամբողջ կոդը։');
    }
  };

  return (
    <div className="mt-8 space-y-3 pb-10">
      <details className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4">
        <summary className="cursor-pointer font-bold text-sm text-[var(--ink)] select-none flex items-center gap-2">
          <Box className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>
            3D GLB մոդելներ և Blender տեխնիկական ուղեցույց ({loadedGlbCount}/
            {ALL_GLB_ASSET_KEYS.length})
          </span>
        </summary>
        <div className="mt-3 space-y-3 text-sm text-[var(--ink-muted)]">
          <p className="leading-relaxed">
            Այժմ բեմում ցուցադրվում է կոդով ստեղծված 3D նախադիտումը։ Իրական Blender-ում ստեղծված
            rigged <strong>.glb</strong> տիկնիկն ու հագուստները միացնելու համար վերբեռնիր{' '}
            <strong>doll_base.glb</strong> և մոդուլային հագուստի ֆայլերը (օր.՝{' '}
            <code>hair-1.glb</code>, <code>dress-1.glb</code>, <code>shoe-1.glb</code>)։
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer hover:bg-[var(--accent-strong)] whitespace-nowrap">
              <Upload className="w-4 h-4" />
              Վերբեռնել GLB ֆայլեր
              <input type="file" accept=".glb,model/gltf-binary" multiple hidden onChange={onAddGlb} />
            </label>
            <button
              type="button"
              onClick={() => {
                void downloadDollBaseGlb()
                  .then((bytes) => onStatus(`doll_base.glb արտահանվեց (${Math.round(bytes / 1024)} ԿԲ)`))
                  .catch(() => onStatus('GLB արտահանումը ձախողվեց։'));
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#d9a23c] text-[#28162f] text-xs font-bold cursor-pointer hover:opacity-90 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Արտահանել doll_base.glb (32 ոսկոր)
            </button>
            <a
              href="/assets/BLENDER_SPEC.md"
              download="I_AM_A_DOLL_BLENDER_SPEC.md"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)] text-xs font-semibold hover:opacity-85 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Blender ուղեցույց (.md)
            </a>
            <button
              type="button"
              onClick={onClearGlb}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Հեռացնել GLB-ները
            </button>
          </div>

          {glbNote && (
            <p className="text-xs font-semibold text-[var(--accent-strong)]" role="status">
              {glbNote}
            </p>
          )}

          {glbStatus?.error && (
            <p className="text-xs font-semibold text-rose-600">{glbStatus.error}</p>
          )}

          {glbStatus?.active && (
            <div className="rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] p-3 text-xs space-y-1">
              <div className="font-bold text-[var(--ink)]">
                Ակտիվ GLB ռեժիմ · Ոսկորներ՝ {glbStatus.boneCount} · Հագած GLB իրեր՝{' '}
                {glbStatus.equippedCount}
              </div>
              {glbStatus.missingBones.length > 0 ? (
                <div className="text-[var(--accent-strong)]">
                  Պակասող խորհուրդ տրվող ոսկորներ՝ {glbStatus.missingBones.join(', ')}
                </div>
              ) : (
                <div className="text-emerald-700 dark:text-emerald-400">
                  Բոլոր հիմնական ոսկորները համընկնում են Blender ուղեցույցի հետ։
                </div>
              )}
            </div>
          )}

          <p className="text-xs leading-relaxed">
            Հիմնական նյութերի անունները կենդանի գունափոխության համար՝{' '}
            <code>MAT_Skin</code>, <code>MAT_Hair</code>, <code>MAT_Iris</code>,{' '}
            <code>MAT_Lips</code>, <code>MAT_Eyebrows</code>, <code>MAT_Eyeshadow</code>,{' '}
            <code>MAT_Nails</code>, <code>MAT_Socks</code>։
          </p>
        </div>
      </details>

      <details className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4">
        <summary className="cursor-pointer font-bold text-sm text-[var(--ink)] select-none">
          Մեծերի համար՝ իրատեսական PNG պատկերներ ({ALL_PNG_NAMES.length - missing.length}/
          {ALL_PNG_NAMES.length})
        </summary>
        <div className="mt-3 space-y-3 text-sm text-[var(--ink-muted)]">
          <p className="leading-relaxed">
            Այժմ երևացողները գեղեցիկ գծանկարներ են։ Ընտրիր թափանցիկ ֆոնով, 1200×2000 չափի PNG ֆայլեր
            (body.png-ն՝ տիկնիկն է)։ Երբ body.png-ն ավելացվի, խաղը կանցնի PNG շերտերին։
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer hover:bg-[var(--accent-strong)] whitespace-nowrap">
              <ImagePlus className="w-4 h-4" />
              Ավելացնել PNG ֆայլեր
              <input type="file" accept="image/png" multiple hidden onChange={onAddPng} />
            </label>
            <button
              type="button"
              onClick={onClearPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Հեռացնել PNG-ները
            </button>
          </div>
          {pngNote && (
            <p className="text-xs font-semibold text-[var(--accent-strong)]" role="status">
              {pngNote}
            </p>
          )}
          <p className="text-xs leading-relaxed">
            Պակասող ֆայլերը՝{' '}
            {missing.length ? missing.map((n) => `${n}.png`).join(', ') : 'չկան'}
          </p>
        </div>
      </details>

      <details
        className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4"
        open={!canStore}
      >
        <summary className="cursor-pointer font-bold text-sm text-[var(--ink)] select-none">
          Պահուստային կոդ
        </summary>
        <div className="mt-3 space-y-3 text-sm text-[var(--ink-muted)]">
          <p className="leading-relaxed">
            {canStore
              ? 'Կերպարները պահվում են այս դիտարկիչում։ Այլ սարք տեղափոխելու համար պատճենիր կոդը։'
              : 'Այս դիտարկիչը չի թույլատրում պահպանել։ Փակելուց առաջ պատճենիր կոդը, հետո տեղադրիր այստեղ։'}
          </p>
          <div className="space-y-2">
            <textarea
              readOnly
              value={backupJson}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Իմ կոդը"
              className="w-full min-h-[68px] rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--ink)] p-2.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Պատճենված է' : 'Պատճենել կոդը'}
            </button>
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border)]">
            <textarea
              placeholder="Տեղադրիր կոդը այստեղ"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full min-h-[68px] rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--ink)] p-2.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleRestore}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer hover:bg-[var(--accent-strong)] whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Վերականգնել
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
