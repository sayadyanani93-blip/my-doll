import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Gift,
  Heart,
  Moon,
  Redo2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  Box,
} from 'lucide-react';
import {
  ALL_PNG_NAMES,
  BGS,
  CATS,
  CategoryKey,
  EYES,
  HAIRS,
  HEAD_ACC_INDICES,
  ITEMS,
  LIPS,
  NAILS,
  OutfitState,
  SHADOWS,
  SKINS,
  SOCKS,
  START_OUTFIT,
  STYLES,
  SavedLook,
  WearableCategory,
  layerId,
} from './data/dollCatalog';
import { DollDefs, DollSvg } from './components/DollSvg';
import { DollStage3D, DollStage3DHandle, GlbLoadStatus } from './components/DollStage3D';
import { PhotoPickerModal } from './components/PhotoPickerModal';
import { ChallengeBanner } from './components/ChallengeBanner';
import { ParentPanels, SavedGallery } from './components/ParentTools';
import { ALL_GLB_ASSET_KEYS } from './three/gltfDollLoader';
import {
  playBoxToggle,
  playEquip,
  playSave,
  playSparkle,
  playUndo,
  setSoundEnabled,
} from './utils/sound';
import {
  canUseLocalStorage,
  clearGlbAssets,
  clearPngLayers,
  downloadSvgAsPng,
  getImageDimensions,
  loadAllGlbAssets,
  loadAllPngLayers,
  putGlbAsset,
  putPngLayer,
  readSavedLooks,
  writeSavedLooks,
} from './utils/storage';

interface SparkleBurst {
  id: number;
  particles: { x: number; y: number; dx: number; dy: number; color: string; size: number }[];
}

const SPARKLE_COLORS = ['#ff85c0', '#ffcf5c', '#a98be0', '#7fcfc0', '#ffffff'];

const LOOK_GROUPS: { label: string; values: readonly string[]; isColor: boolean }[] = [
  { label: 'Մաշկ', values: SKINS.map((c) => c[0]), isColor: true },
  { label: 'Մազեր', values: HAIRS.map((c) => c[0]), isColor: true },
  { label: 'Աչքեր', values: EYES, isColor: true },
  { label: 'Սանրվածք', values: STYLES, isColor: false },
  { label: 'Շրթներկ', values: LIPS, isColor: true },
  { label: 'Ֆոն', values: BGS.map((b) => b[0]), isColor: false },
  { label: 'Ստվերաներկ', values: SHADOWS, isColor: true },
  { label: 'Եղունգներ', values: NAILS, isColor: true },
  { label: 'Գուլպաներ', values: SOCKS, isColor: true },
];

const BULB_POSITIONS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i * Math.PI) / 11;
  return {
    left: `${50 + 44 * Math.cos(angle)}%`,
    top: `${50 + 47.5 * Math.sin(angle)}%`,
    even: i % 2 === 0,
  };
});

export default function App() {
  const [history, setHistory] = useState<{ list: OutfitState[]; i: number }>({
    list: [START_OUTFIT],
    i: 0,
  });
  const [activeCat, setActiveCat] = useState<CategoryKey>('dress');
  const [saved, setSaved] = useState<SavedLook[]>(() => readSavedLooks());
  const [canStore, setCanStore] = useState<boolean>(() => canUseLocalStorage());
  const [statusMsg, setStatusMsg] = useState<{ text: string; key: number } | null>(null);
  const [boxMode, setBoxMode] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const savedTheme = localStorage.getItem('iamadoll-theme');
      if (savedTheme === 'dark') return true;
      if (savedTheme === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const [pngLayers, setPngLayers] = useState<Record<string, string>>({});
  const [pngNote, setPngNote] = useState('');
  const [glbAssets, setGlbAssets] = useState<Record<string, string>>({});
  const [glbStatus, setGlbStatus] = useState<GlbLoadStatus | null>(null);
  const [glbNote, setGlbNote] = useState('');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [burst, setBurst] = useState<SparkleBurst | null>(null);
  const [dollPopKey, setDollPopKey] = useState(0);

  const stageSvgRef = useRef<SVGSVGElement | null>(null);
  const stage3DRef = useRef<DollStage3DHandle | null>(null);
  const wardrobeScrollRef = useRef<HTMLDivElement | null>(null);
  const burstCounterRef = useRef(0);
  const statusCounterRef = useRef(0);

  const o = history.list[history.i];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('iamadoll-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    setSoundEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    loadAllPngLayers()
      .then((map) => setPngLayers(map))
      .catch(() => {});
    loadAllGlbAssets()
      .then((map) => setGlbAssets(map))
      .catch(() => {});
  }, []);

  const flashStatus = useCallback((text: string) => {
    statusCounterRef.current += 1;
    setStatusMsg({ text, key: statusCounterRef.current });
  }, []);

  const triggerSparkle = useCallback((count = 10) => {
    burstCounterRef.current += 1;
    const id = burstCounterRef.current;
    const particles = Array.from({ length: count }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.4;
      const dist = 65 + Math.random() * 85;
      return {
        x: 35 + Math.random() * 30,
        y: 25 + Math.random() * 50,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist),
        color: SPARKLE_COLORS[idx % SPARKLE_COLORS.length],
        size: 14 + Math.round(Math.random() * 12),
      };
    });
    setBurst({ id, particles });
    setTimeout(() => {
      setBurst((curr) => (curr?.id === id ? null : curr));
    }, 760);
  }, []);

  const applyOutfit = useCallback((next: OutfitState, silent = false) => {
    setHistory((prev) => ({
      list: [...prev.list.slice(0, prev.i + 1), next],
      i: prev.i + 1,
    }));
    setDollPopKey((k) => k + 1);
    if (!silent) {
      playEquip();
    }
  }, []);

  const handlePickItem = (cat: WearableCategory, idx: number) => {
    if (cat === 'acc') {
      const hasIt = o.acc.includes(idx);
      const nextAcc = hasIt
        ? o.acc.filter((x) => x !== idx)
        : [
            ...o.acc.filter(
              (x) => !(HEAD_ACC_INDICES.has(idx) && HEAD_ACC_INDICES.has(x))
            ),
            idx,
          ];
      applyOutfit({ ...o, acc: nextAcc });
      if (!hasIt) triggerSparkle(6);
      return;
    }

    if (cat === 'top' || cat === 'bottom') {
      if (o.dress != null || o[cat] !== idx) {
        applyOutfit({ ...o, dress: null, [cat]: idx });
        triggerSparkle(5);
      }
      return;
    }

    const turningOff = o[cat] === idx;
    applyOutfit({ ...o, [cat]: turningOff ? null : idx });
    if (!turningOff) triggerSparkle(6);
  };

  const isSelected = (cat: WearableCategory, idx: number): boolean => {
    if (cat === 'acc') return o.acc.includes(idx);
    if (cat === 'top' || cat === 'bottom') return o.dress == null && o[cat] === idx;
    return o[cat] === idx;
  };

  const handleSurprise = () => {
    const rand = (k: WearableCategory) => Math.floor(Math.random() * ITEMS[k].length);
    const useDress = Math.random() < 0.55;
    const accPick = rand('acc');
    const secondAcc = rand('acc');
    const accList =
      secondAcc !== accPick && !(HEAD_ACC_INDICES.has(accPick) && HEAD_ACC_INDICES.has(secondAcc))
        ? [accPick, secondAcc]
        : [accPick];

    applyOutfit(
      {
        ...o,
        dress: useDress ? rand('dress') : null,
        top: rand('top'),
        bottom: rand('bottom'),
        shoe: rand('shoe'),
        bag: Math.random() < 0.7 ? rand('bag') : null,
        coat: Math.random() < 0.25 ? rand('coat') : null,
        acc: accList,
      },
      true
    );
    playSparkle();
    triggerSparkle(14);
    flashStatus('Նոր անակնկալ կերպար');
  };

  const persistLooks = (list: SavedLook[]) => {
    setSaved(list);
    if (!writeSavedLooks(list)) {
      setCanStore(false);
    }
  };

  const handleSave = () => {
    const nextId = saved.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    persistLooks([...saved, { id: nextId, o }]);
    playSave();
    triggerSparkle(16);
    flashStatus('Կերպարը պահպանվեց');
  };

  const handleDownload = () => {
    if (viewMode === '3d') {
      const dataUrl = stage3DRef.current?.capturePng();
      if (!dataUrl) {
        flashStatus('Չհաջողվեց ներբեռնել նկարը');
        return;
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'i-am-a-doll-3d.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      playSparkle();
      flashStatus('3D նկարը ներբեռնվեց');
      return;
    }

    if (!stageSvgRef.current) return;
    downloadSvgAsPng(stageSvgRef.current, 'i-am-a-doll.png')
      .then(() => {
        playSparkle();
        flashStatus('Նկարը ներբեռնվեց');
      })
      .catch(() => {
        flashStatus('Չհաջողվեց ներբեռնել նկարը');
      });
  };

  const handleToggleBox = () => {
    setBoxMode((prev) => {
      const next = !prev;
      playBoxToggle(next);
      triggerSparkle(next ? 14 : 8);
      return next;
    });
  };

  const handleUndo = () => {
    if (history.i === 0) return;
    setHistory((prev) => ({ ...prev, i: prev.i - 1 }));
    setDollPopKey((k) => k + 1);
    playUndo();
  };

  const handleRedo = () => {
    if (history.i >= history.list.length - 1) return;
    setHistory((prev) => ({ ...prev, i: prev.i + 1 }));
    setDollPopKey((k) => k + 1);
    playEquip();
  };

  const handleAddPng = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const bad: string[] = [];
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    let kept = true;

    for (const f of files) {
      const name = f.name.toLowerCase().replace(/\.png$/, '');
      if (!ALL_PNG_NAMES.includes(name) || (await getImageDimensions(f)) !== '1200x2000') {
        bad.push(f.name);
        continue;
      }
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.readAsDataURL(f);
      });
      if (!url) continue;
      setPngLayers((prev) => ({ ...prev, [name]: url }));
      try {
        await putPngLayer(name, url);
      } catch {
        kept = false;
      }
    }

    setPngNote(
      (bad.length
        ? `Չընդունվեց (անունը կամ չափը սխալ է)՝ ${bad.join(', ')}`
        : 'Ֆայլերն ավելացվեցին') + (kept ? '' : '։ Դրանք չեն պահպանվի էջը փակելուց հետո')
    );
  };

  const handleClearPng = () => {
    setPngLayers({});
    setPngNote('');
    clearPngLayers().catch(() => {});
  };

  const handleAddGlb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const bad: string[] = [];
    const added: string[] = [];
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    let kept = true;

    for (const f of files) {
      const name = f.name.toLowerCase().replace(/\.glb$/, '');
      if (!ALL_GLB_ASSET_KEYS.includes(name)) {
        bad.push(f.name);
        continue;
      }
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.readAsDataURL(f);
      });
      if (!url) continue;
      setGlbAssets((prev) => ({ ...prev, [name]: url }));
      added.push(name);
      try {
        await putGlbAsset(name, url);
      } catch {
        kept = false;
      }
    }

    const parts: string[] = [];
    if (added.length) parts.push(`Ավելացվեցին՝ ${added.join(', ')}`);
    if (bad.length) parts.push(`Անունը չի համապատասխանում՝ ${bad.join(', ')}`);
    if (!kept) parts.push('Չհաջողվեց պահել դիտարկիչում');
    setGlbNote(parts.join('։ '));
    if (added.length) {
      setViewMode('3d');
      flashStatus('3D GLB մոդելները բեռնվեցին');
    }
  };

  const handleClearGlb = () => {
    setGlbAssets({});
    setGlbStatus(null);
    setGlbNote('');
    clearGlbAssets().catch(() => {});
  };

  const scrollToCategory = (key: CategoryKey) => {
    setActiveCat(key);
    const el = document.getElementById(`cat-${key}`);
    const container = wardrobeScrollRef.current;
    if (el && container) {
      container.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' });
    }
  };

  const currentLook = o.look || START_OUTFIT.look;

  return (
    <div className="min-h-screen px-3 sm:px-5 lg:px-7 py-3 sm:py-4">
      <DollDefs />

      <div className="max-w-[1280px] mx-auto">
        {/* Clean boutique header */}
        <header className="relative text-center pb-3 sm:pb-4">
          <div className="flex items-center justify-end gap-2 sm:absolute sm:right-0 sm:top-2 mb-1 sm:mb-0">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              aria-label={soundOn ? 'Անջատել ձայնը' : 'Միացնել ձայնը'}
              title={soundOn ? 'Անջատել ձայնը' : 'Միացնել ձայնը'}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Բաց թեմա' : 'Մուգ թեմա'}
              title={darkMode ? 'Բաց թեմա' : 'Մուգ թեմա'}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <h1
            className="font-display text-[clamp(30px,5.2vw,52px)] leading-tight text-[var(--accent)] tracking-wide"
            style={{ textShadow: '0 2px 0 rgba(255,255,255,0.85)' }}
          >
            I AM A DOLL
          </h1>
          <p className="text-sm sm:text-base font-semibold text-[var(--ink-muted)] mt-0.5">
            Քո տիկնիկը։ Քո ոճը։ Քո աշխարհը։
          </p>
        </header>

        {/* Main 2-column dress-up studio */}
        <main className="grid grid-cols-1 lg:grid-cols-[minmax(360px,1fr)_minmax(0,1.25fr)] gap-5 lg:gap-7 items-start">
          {/* Doll Stage (top on mobile, right on desktop) */}
          <section className="order-1 lg:order-2 lg:sticky lg:top-4 space-y-3">
            <ChallengeBanner
              o={o}
              onCelebrate={(msg) => {
                triggerSparkle(18);
                flashStatus(msg);
              }}
            />

            {/* Stage view: 3D realistic studio (default) or classic 2D mirror */}
            <div className="relative pt-1 pb-2 flex flex-col items-center">
              {viewMode === '3d' ? (
                <div className="relative w-full h-[60vh] min-h-[420px] max-h-[650px]">
                  <DollStage3D
                    ref={stage3DRef}
                    o={o}
                    boxMode={boxMode}
                    glbAssets={glbAssets}
                    onGlbStatus={setGlbStatus}
                  />
                </div>
              ) : boxMode ? (
                <div className="relative w-full max-w-[440px] mx-auto px-6 pt-11 pb-12 rounded-2xl box-package">
                  <span className="font-display text-xl text-white absolute top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap drop-shadow-sm">
                    I AM A DOLL
                  </span>
                  <div className="relative rounded-xl border-[6px] border-white bg-gradient-to-b from-white via-[#fff3f9] to-[#ffd4ea] overflow-hidden h-[56vh] min-h-[380px] max-h-[620px]">
                    <div key={dollPopKey} className="w-full h-full doll-pop">
                      <DollSvg o={o} png={pngLayers} svgRef={stageSvgRef} />
                    </div>
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center justify-center w-12 h-9 rounded-full bg-[#e0559b] text-white shadow-md"
                  >
                    <Gift className="w-5 h-5" />
                  </div>
                </div>
              ) : (
                <div className="relative w-full max-w-[500px] mx-auto">
                  <div className="relative p-4 sm:p-5">
                    {/* Vanity marquee bulbs */}
                    {BULB_POSITIONS.map((b, idx) => (
                      <span
                        key={idx}
                        aria-hidden="true"
                        className={`absolute w-2.5 h-2.5 sm:w-3 sm:h-3 -ml-1.5 -mt-1.5 rounded-full bulb-glow pointer-events-none z-10 ${
                          b.even ? 'bulb-even' : 'bulb-odd'
                        }`}
                        style={{ left: b.left, top: b.top }}
                      />
                    ))}

                    <div className="relative mirror-frame rounded-[50%] border-[8px] sm:border-[10px] border-[#f472b6] overflow-hidden h-[54vh] min-h-[380px] max-h-[640px] flex items-center justify-center">
                      <div key={dollPopKey} className="w-full h-full doll-pop">
                        <DollSvg o={o} png={pngLayers} svgRef={stageSvgRef} />
                      </div>
                    </div>
                  </div>

                  {/* Rose podium base */}
                  <div
                    aria-hidden="true"
                    className="h-6 mx-[14%] -mt-6 rounded-[50%] bg-gradient-to-b from-[#ffd9ec] to-[#f286bd] shadow-[0_8px_0_#d45294]"
                  />
                </div>
              )}

              {/* Sparkle burst effect */}
              {burst && (
                <div
                  key={burst.id}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden z-20"
                >
                  {burst.particles.map((p, idx) => (
                    <span
                      key={idx}
                      className="sparkle-particle absolute"
                      style={
                        {
                          left: `${p.x}%`,
                          top: `${p.y}%`,
                          color: p.color,
                          fontSize: `${p.size}px`,
                          '--dx': `${p.dx}px`,
                          '--dy': `${p.dy}px`,
                        } as React.CSSProperties
                      }
                    >
                      ★
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Stage action toolbar */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--lilac)] border border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  aria-pressed={viewMode === '3d'}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    viewMode === '3d'
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'text-[var(--ink)] hover:opacity-80'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  3D
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('2d')}
                  aria-pressed={viewMode === '2d'}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    viewMode === '2d'
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'text-[var(--ink)] hover:opacity-80'
                  }`}
                >
                  2D
                </button>
              </div>
              <button
                type="button"
                disabled={history.i === 0}
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs sm:text-sm font-semibold hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap transition-opacity"
              >
                <Undo2 className="w-4 h-4" />
                Հետարկել
              </button>
              <button
                type="button"
                disabled={history.i >= history.list.length - 1}
                onClick={handleRedo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs sm:text-sm font-semibold hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap transition-opacity"
              >
                <Redo2 className="w-4 h-4" />
                Կրկնել
              </button>
              <button
                type="button"
                onClick={() => {
                  applyOutfit({ ...START_OUTFIT, look: o.look }, true);
                  playUndo();
                  flashStatus('Սկսեցիր նորից');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Սկսել նորից
              </button>
              <button
                type="button"
                onClick={handleSurprise}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4" />
                Անակնկալ
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shadow-sm transition-colors"
              >
                <Heart className="w-4 h-4 fill-current" />
                Պահպանել իմ կերպարը
              </button>
              <button
                type="button"
                onClick={() => setPhotoOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)] text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                Իմ նկարը
              </button>
              <button
                type="button"
                onClick={handleToggleBox}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                {boxMode ? <Sparkles className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
                {boxMode ? 'Վերադառնալ հայելուն' : 'Դնել տուփի մեջ'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                title="Ներբեռնել PNG նկար"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Ներբեռնել
              </button>
            </div>

            <div className="h-6 flex items-center justify-center" role="status" aria-live="polite">
              {statusMsg && (
                <span
                  key={statusMsg.key}
                  className="toast-msg text-xs sm:text-sm font-bold text-[var(--accent-strong)]"
                >
                  {statusMsg.text}
                </span>
              )}
            </div>
          </section>

          {/* Wardrobe Panel (bottom on mobile, left on desktop) */}
          <section
            aria-label="Հանդերձարան"
            className="order-2 lg:order-1 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-sm flex flex-col lg:h-[calc(100vh-118px)] lg:min-h-[580px] lg:max-h-[820px] overflow-hidden"
          >
            {/* Category filter tabs */}
            <div className="p-3 border-b border-[var(--border)] bg-[var(--surface-soft)]">
              <div className="flex flex-wrap gap-1.5 justify-center">
                {CATS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => scrollToCategory(key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                      activeCat === key
                        ? 'bg-[var(--accent)] text-white shadow-sm'
                        : 'bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable wardrobe items */}
            <div
              ref={wardrobeScrollRef}
              className="wardrobe-scroll flex-1 overflow-y-auto p-3.5 space-y-5 relative max-h-[60vh] lg:max-h-none"
            >
              {CATS.map(([key, label]) => (
                <div key={key} id={`cat-${key}`}>
                  <h3 className="text-sm font-extrabold text-[var(--accent-strong)] pb-2 mb-2.5 border-b border-[var(--border)] flex items-center justify-between">
                    <span>{label}</span>
                    {key !== 'me' && (
                      <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                        {ITEMS[key].length}
                      </span>
                    )}
                  </h3>

                  {key === 'me' ? (
                    <div className="rounded-2xl bg-[var(--surface-soft)] p-3.5 space-y-4">
                      {LOOK_GROUPS.map((group, j) => (
                        <div key={group.label} className="text-center">
                          <div className="text-xs font-bold text-[var(--ink)] mb-2">
                            {group.label}
                          </div>
                          <div className="flex flex-wrap justify-center gap-2">
                            {group.values.map((val, i) => {
                              const selected = (currentLook[j] || 0) === i;
                              const isNone = val === 'none';
                              return (
                                <button
                                  key={`${group.label}-${i}`}
                                  type="button"
                                  aria-label={`${group.label} ${i + 1}`}
                                  aria-pressed={selected}
                                  onClick={() => {
                                    const nextLook = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) =>
                                      k === j ? i : currentLook[k] || 0
                                    );
                                    applyOutfit({ ...o, look: nextLook });
                                  }}
                                  className={`cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                                    group.isColor
                                      ? `w-8 h-8 rounded-full inline-flex items-center justify-center text-xs font-bold border border-black/15 ${
                                          selected
                                            ? 'ring-3 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface-soft)] scale-105'
                                            : 'hover:scale-105'
                                        }`
                                      : `px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                                          selected
                                            ? 'bg-[var(--accent)] text-white shadow-sm'
                                            : 'bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--accent-soft)]'
                                        }`
                                  }`}
                                  style={
                                    group.isColor && !isNone ? { backgroundColor: val } : undefined
                                  }
                                >
                                  {isNone ? '✕' : group.isColor ? '' : val}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}

                      <div className="text-center pt-2 border-t border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() => setPhotoOpen(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Camera className="w-4 h-4" />
                          Իմ նկարը
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2.5">
                      {ITEMS[key].map((item, idx) => {
                        const active = isSelected(key, idx);
                        const pngKey = layerId(key, idx);
                        const hasPng = Boolean(pngLayers.body && pngKey && pngLayers[pngKey]);
                        return (
                          <button
                            key={`${key}-${idx}`}
                            type="button"
                            aria-pressed={active}
                            onClick={() => handlePickItem(key, idx)}
                            className={`rounded-2xl p-2 flex flex-col items-center justify-between text-center gap-1 cursor-pointer transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                              active
                                ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)] shadow-sm'
                                : 'bg-[var(--surface-soft)] hover:bg-[var(--accent-soft)]/60 border border-transparent hover:border-[var(--border)]'
                            }`}
                          >
                            <div className="w-full h-[78px] flex items-center justify-center">
                              {hasPng && pngKey ? (
                                <svg viewBox="0 0 1200 2000" className="w-full h-full">
                                  <image href={pngLayers[pngKey]} width="1200" height="2000" />
                                </svg>
                              ) : (
                                <svg viewBox={item.v} className="w-full h-full" aria-hidden="true">
                                  {item.el}
                                </svg>
                              )}
                            </div>
                            <span className="text-[11px] leading-tight font-semibold text-[var(--ink)]">
                              {item.n}
                            </span>
                            {pngLayers.body && pngKey && !pngLayers[pngKey] && (
                              <span className="text-[10px] text-[var(--accent-strong)]">
                                PNG չկա
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </main>

        {/* Saved Outfits Gallery */}
        <SavedGallery
          saved={saved}
          png={pngLayers}
          onWear={(outfit) => {
            applyOutfit(outfit);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            triggerSparkle(10);
          }}
          onDelete={(id) => {
            persistLooks(saved.filter((s) => s.id !== id));
            playUndo();
          }}
        />

        {/* Collapsible Parent GLB/Blender + PNG Layers + Backup JSON */}
        <ParentPanels
          saved={saved}
          canStore={canStore}
          png={pngLayers}
          pngNote={pngNote}
          onAddPng={handleAddPng}
          onClearPng={handleClearPng}
          glbAssets={glbAssets}
          glbStatus={glbStatus}
          glbNote={glbNote}
          onAddGlb={handleAddGlb}
          onClearGlb={handleClearGlb}
          onRestoreBackup={(list) => persistLooks(list)}
          onStatus={flashStatus}
        />
      </div>

      <PhotoPickerModal
        open={photoOpen}
        onClose={() => setPhotoOpen(false)}
        o={o}
        png={pngLayers}
        onApply={(next) => {
          applyOutfit(next, true);
        }}
      />
    </div>
  );
}
