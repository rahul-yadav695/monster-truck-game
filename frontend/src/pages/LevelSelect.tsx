import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Coins, Crosshair, Lock, Play, Timer } from 'lucide-react';
import {
  CHAPTERS,
  DIFFICULTY_META,
  chapterIndexOf,
  summariesForChapter,
  TOTAL_LEVELS,
} from '@/data/levels';
import { MAX_STARS } from '@/data/ranks';
import { usePlayerStore } from '@/stores/playerStore';
import { CoinBadge, PageHeader, StarRow } from '@/components/ui/Bits';
import { BottomNav } from '@/components/ui/BottomNav';
import { formatTimeShort } from '@/utils/format';
import { audioService } from '@/services/audioService';
import { ScenicBackground } from '@/components/ui/ScenicBackground';

export function LevelSelect() {
  const navigate = useNavigate();
  const coins = usePlayerStore((s) => s.coins);
  const isLevelUnlocked = usePlayerStore((s) => s.isLevelUnlocked);
  const getLevelRecord = usePlayerStore((s) => s.getLevelRecord);
  const getNextLevelId = usePlayerStore((s) => s.getNextLevelId);
  const totalStars = usePlayerStore((s) => s.totalStars);
  const levels = usePlayerStore((s) => s.levels);

  const nextLevelId = getNextLevelId();
  // Open on the chapter the player is actually driving, not always the first.
  const [chapterIndex, setChapterIndex] = useState(() => chapterIndexOf(nextLevelId));
  const listRef = useRef<HTMLDivElement>(null);

  const chapter = CHAPTERS[chapterIndex];
  const summaries = useMemo(() => summariesForChapter(chapterIndex), [chapterIndex]);
  const completedCount = Object.values(levels).filter((r) => r.completed).length;

  const clearedInChapter = summaries.filter((l) => levels[l.id]?.completed).length;
  const chapterLocked = !isLevelUnlocked(chapter.firstId);

  const jumpToCurrent = () => {
    audioService.playSfx('click');
    setChapterIndex(chapterIndexOf(nextLevelId));
    listRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <ScenicBackground dim={0.78} focus="bottom" />
      <div className="safe-area relative z-10 flex h-full flex-col">
        <PageHeader
          title="Tracks"
          subtitle={`${completedCount}/${TOTAL_LEVELS} cleared · ${totalStars}/${MAX_STARS} stars`}
          left={
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                audioService.playSfx('back');
                navigate('/menu');
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-black/35 text-white/85 active:translate-y-[2px]"
            >
              <ArrowLeft size={20} />
            </button>
          }
          right={
            <>
              <button
                type="button"
                aria-label="Jump to current track"
                onClick={jumpToCurrent}
                className="flex h-10 items-center gap-1.5 rounded-2xl border border-amber-300/35 bg-amber-400/10 px-3 font-display text-[0.6rem] uppercase tracking-wider text-amber-200 active:translate-y-[2px]"
              >
                <Crosshair size={15} />
                <span className="hidden sm:inline">Current</span>
              </button>
              <CoinBadge amount={coins} size="sm" className="hidden sm:inline-flex" />
            </>
          }
        />

        {/* ----------------------------- chapters ---------------------------- */}
        <nav
          aria-label="Chapters"
          className="shrink-0 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
        >
          <ul className="mx-auto flex w-max gap-2">
            {CHAPTERS.map((c) => {
              const locked = !isLevelUnlocked(c.firstId);
              const active = c.index === chapterIndex;
              const cleared = Object.entries(levels).filter(
                ([id, rec]) => rec.completed && Number(id) >= c.firstId && Number(id) <= c.lastId,
              ).length;

              return (
                <li key={c.index}>
                  <button
                    type="button"
                    onClick={() => {
                      audioService.playSfx('click');
                      setChapterIndex(c.index);
                      listRef.current?.scrollTo({ top: 0 });
                    }}
                    className={`flex flex-col items-start rounded-2xl border px-3 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-amber-300/70 bg-amber-400/15 text-amber-100'
                        : 'border-white/10 bg-black/35 text-white/60 hover:border-white/25'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-[0.6rem] uppercase tracking-wider">
                      {locked ? <Lock size={10} className="opacity-70" /> : null}
                      {c.name}
                    </span>
                    <span className="whitespace-nowrap text-[0.58rem] tabular-nums text-white/40">
                      {c.firstId}-{c.lastId} · {cleared}/{c.lastId - c.firstId + 1}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* ------------------------------ tracks ----------------------------- */}
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-2 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate text-xs text-white/50">
                {chapterLocked
                  ? `Locked — clear track ${chapter.firstId - 1} to open this chapter`
                  : chapter.subtitle}
              </p>
              <p className="shrink-0 font-display text-[0.6rem] uppercase tracking-wider text-white/35">
                {clearedInChapter}/{summaries.length} cleared
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {summaries.map((level) => {
                const unlocked = isLevelUnlocked(level.id);
                const record = getLevelRecord(level.id);
                const meta = DIFFICULTY_META[level.difficulty];
                const isNext = level.id === nextLevelId;

                return (
                  <button
                    key={level.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) {
                        audioService.playSfx('denied');
                        return;
                      }
                      audioService.playSfx('click');
                      navigate(`/play/${level.id}`);
                    }}
                    className={`group relative overflow-hidden rounded-2xl border p-3 text-left backdrop-blur-md transition-all duration-200 ${
                      unlocked
                        ? isNext
                          ? 'border-amber-300/70 bg-night-800/85 ring-1 ring-amber-300/30 hover:-translate-y-0.5'
                          : 'border-white/12 bg-night-800/75 hover:-translate-y-0.5 hover:border-white/25'
                        : 'cursor-not-allowed border-white/5 bg-black/50'
                    }`}
                  >
                    {/* difficulty stripe */}
                    <span
                      className="absolute inset-x-0 top-0 h-1"
                      style={{ background: unlocked ? meta.color : '#3a4260' }}
                    />

                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-display text-xs tabular-nums ${
                          unlocked ? 'bg-white/10 text-white' : 'bg-white/5 text-white/35'
                        }`}
                      >
                        {level.id}
                      </span>

                      {unlocked ? (
                        record.completed ? (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-toxic-500/20 text-toxic-400 ring-1 ring-toxic-400/40">
                            <Check size={14} strokeWidth={3} />
                          </span>
                        ) : (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-flame-500/20 text-flame-400 ring-1 ring-flame-400/40">
                            <Play size={12} className="translate-x-[1px]" fill="currentColor" />
                          </span>
                        )
                      ) : (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/30">
                          <Lock size={13} />
                        </span>
                      )}
                    </div>

                    <h3
                      className={`mt-2 truncate font-display text-[0.78rem] uppercase tracking-wide ${
                        unlocked ? 'text-white' : 'text-white/35'
                      }`}
                    >
                      {level.name}
                    </h3>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <StarRow count={unlocked ? record.stars : 0} size={13} className="!gap-1" />
                      <span
                        className="rounded-full px-1.5 py-0.5 font-display text-[0.5rem] uppercase tracking-wider"
                        style={{
                          background: unlocked ? `${meta.color}22` : '#ffffff08',
                          color: unlocked ? meta.color : '#ffffff40',
                        }}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-2.5 border-t border-white/8 pt-2 text-[0.62rem]">
                      <span
                        className={`flex items-center gap-1 tabular-nums ${
                          unlocked ? 'text-white/50' : 'text-white/25'
                        }`}
                      >
                        <Timer size={11} />
                        {record.bestTimeMs ? formatTimeShort(record.bestTimeMs) : '--:--'}
                      </span>
                      <span
                        className={`flex items-center gap-1 tabular-nums ${
                          unlocked ? 'text-amber-200/70' : 'text-white/25'
                        }`}
                      >
                        <Coins size={11} />+{level.reward}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <BottomNav active="levels" />
      </div>
    </div>
  );
}
