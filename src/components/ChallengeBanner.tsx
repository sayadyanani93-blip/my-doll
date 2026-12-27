import React, { useState } from 'react';
import { Award, Check, ChevronRight, Star, X } from 'lucide-react';
import { FASHION_CHALLENGES, OutfitState } from '../data/dollCatalog';
import { playEquip, playWin } from '../utils/sound';

interface ChallengeBannerProps {
  o: OutfitState;
  onCelebrate: (message: string) => void;
}

export function ChallengeBanner({ o, onCelebrate }: ChallengeBannerProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ score: number; hint: string } | null>(null);

  if (activeIndex === null) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Award className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-[var(--ink)] truncate">
            Ուզո՞ւմ ես փորձել նորաձևության փոքրիկ առաջադրանք
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveIndex(0);
            setFeedback(null);
            playEquip();
          }}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)] text-xs font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap shrink-0"
        >
          Սկսել
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const challenge = FASHION_CHALLENGES[activeIndex];
  const currentCheck = challenge.check(o);

  const handleVerify = () => {
    const res = challenge.check(o);
    setFeedback(res);
    if (res.score === 3) {
      playWin();
      onCelebrate(`Գերազանց է։ «${challenge.title}» առաջադրանքը կատարված է։`);
    } else {
      playEquip();
    }
  };

  const handleNext = () => {
    setActiveIndex((prev) => ((prev ?? 0) + 1) % FASHION_CHALLENGES.length);
    setFeedback(null);
    playEquip();
  };

  return (
    <div className="px-4 py-3 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Award className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="text-sm font-extrabold text-[var(--ink)]">{challenge.title}</span>
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              · {activeIndex + 1}/{FASHION_CHALLENGES.length}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] mt-1 leading-relaxed">{challenge.goal}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveIndex(null);
            setFeedback(null);
          }}
          aria-label="Փակել առաջադրանքը"
          className="w-7 h-7 inline-flex items-center justify-center rounded-full bg-[var(--lilac)] text-[var(--ink)] hover:opacity-85 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap pt-0.5">
        <div className="flex items-center gap-1" aria-label={`Արդյունքը՝ ${currentCheck.score} աստղ 3-ից`}>
          {[0, 1, 2].map((i) => (
            <Star
              key={i}
              className={`w-4 h-4 transition-colors ${
                i < currentCheck.score
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-[var(--ink-muted)]/35'
              }`}
            />
          ))}
          {feedback && (
            <span className="text-xs font-semibold text-[var(--accent-strong)] ml-2" role="status">
              {feedback.hint}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleVerify}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            Ստուգել
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--lilac)] text-[var(--ink)] text-xs font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap"
          >
            Հաջորդը
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
