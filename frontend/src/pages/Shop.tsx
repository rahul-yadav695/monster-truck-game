import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Lock,
  Minus,
  ShoppingCart,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import type { TruckConfig } from '@/types';
import { RARITY_META, TRUCKS, getTruck } from '@/data/trucks';
import { EMPTY_UPGRADES, UPGRADES } from '@/data/upgrades';
import { usePlayerStore } from '@/stores/playerStore';
import { buildTuning, tuningSummary } from '@/game/physics/vehicleTuning';
import { TruckPreview } from '@/components/garage/TruckPreview';
import { Button } from '@/components/ui/Button';
import { CoinBadge, PageHeader, StatBar } from '@/components/ui/Bits';
import { BottomNav } from '@/components/ui/BottomNav';
import { ScenicBackground } from '@/components/ui/ScenicBackground';
import { audioService } from '@/services/audioService';
import { formatCoins } from '@/utils/format';

/** Highest base stat of a truck — the card's headline selling point. */
function bestStat(truck: TruckConfig): { label: string; value: number } {
  let best = UPGRADES[0];
  for (const def of UPGRADES) if (truck.stats[def.key] > truck.stats[best.key]) best = def;
  return { label: best.label, value: truck.stats[best.key] };
}

/** Small +/- pill comparing the viewed truck against the equipped one. */
function StatDelta({ delta }: { delta: number }) {
  if (delta === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-white/30">
        <Minus size={10} /> same
      </span>
    );
  }
  const up = delta > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[10px] tabular-nums ${
        up ? 'text-toxic-400' : 'text-rose-400'
      }`}
    >
      {up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
      {up ? '+' : ''}
      {delta}
    </span>
  );
}

export function Shop() {
  const navigate = useNavigate();

  const coins = usePlayerStore((s) => s.coins);
  const ownedTrucks = usePlayerStore((s) => s.ownedTrucks);
  const selectedTruck = usePlayerStore((s) => s.selectedTruck);
  const selectTruck = usePlayerStore((s) => s.selectTruck);
  const buyTruck = usePlayerStore((s) => s.buyTruck);

  // The cheapest truck the player does not own yet is the most interesting
  // opening view; falling back to whatever is equipped once they own them all.
  const [viewingId, setViewingId] = useState(
    () => TRUCKS.find((t) => !ownedTrucks.includes(t.id))?.id ?? selectedTruck,
  );

  const truck = getTruck(viewingId);
  const equippedTruck = getTruck(selectedTruck);
  const owned = ownedTrucks.includes(viewingId);
  const equipped = selectedTruck === viewingId;
  const rarity = RARITY_META[truck.rarity];
  const affordable = coins >= truck.price;

  // Showroom numbers are always the stock truck — upgrades belong to the garage.
  const summary = useMemo(() => tuningSummary(buildTuning(truck, { ...EMPTY_UPGRADES })), [truck]);

  const handleBuy = () => {
    const ok = buyTruck(viewingId);
    audioService.playSfx(ok ? 'unlock' : 'denied');
  };

  const handleEquip = () => {
    selectTruck(viewingId);
    audioService.playSfx('click');
  };

  const lockedCount = TRUCKS.length - ownedTrucks.length;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <ScenicBackground dim={0.8} focus="bottom" />
      <div className="safe-area relative z-10 flex h-full flex-col">
        <PageHeader
          title="Shop"
          subtitle={
            lockedCount > 0
              ? `${lockedCount} truck${lockedCount === 1 ? '' : 's'} still locked`
              : 'Every truck unlocked — legend.'
          }
          left={
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                // The shop is reached from Profile now, so back returns there.
                audioService.playSfx('back');
                navigate('/profile');
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-black/35 text-white/85 active:translate-y-[2px]"
            >
              <ArrowLeft size={20} />
            </button>
          }
          right={<CoinBadge amount={coins} size="md" />}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3 sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[1.05fr_1fr]">
            {/* ------------------------ showroom ------------------------ */}
            <div className="flex flex-col gap-4">
              <div className="panel relative overflow-hidden">
                <div className="h-[min(38vh,300px)] w-full">
                  <TruckPreview truck={truck} spinSpeed={0.45} interactive />
                </div>

                <span
                  className="pointer-events-none absolute inset-x-0 top-0 h-1"
                  style={{ background: rarity.color }}
                />

                <div className="pointer-events-none absolute left-4 top-4 max-w-[70%]">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-display text-[10px] uppercase tracking-wider"
                    style={{ background: `${rarity.color}22`, color: rarity.color }}
                  >
                    <Sparkles size={10} /> {rarity.label}
                  </span>
                  <h2 className="mt-1.5 font-display text-xl uppercase tracking-wide text-outline">
                    {truck.name}
                  </h2>
                  <p className="mt-1 text-[11px] leading-snug text-white/55">{truck.tagline}</p>
                </div>

                <div className="pointer-events-none absolute bottom-3 left-4 flex gap-2 text-[10px]">
                  <span className="rounded-full bg-black/50 px-2 py-0.5 tabular-nums text-white/70">
                    {summary.topSpeedKph} km/h
                  </span>
                  <span className="rounded-full bg-black/50 px-2 py-0.5 tabular-nums text-white/70">
                    0-max {summary.zeroToTopSeconds}s
                  </span>
                </div>
                <p className="pointer-events-none absolute bottom-3 right-4 text-[10px] uppercase tracking-widest text-white/25">
                  Drag to rotate
                </p>
              </div>

              {/* price + action */}
              <div className="panel flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-[11px] uppercase tracking-wider text-white/45">
                      {owned ? 'In your collection' : 'Price'}
                    </p>
                    <p className="font-display text-2xl tabular-nums text-amber-300">
                      {owned ? (equipped ? 'Equipped' : 'Owned') : formatCoins(truck.price)}
                    </p>
                  </div>
                  {!owned ? (
                    <div className="text-right">
                      <p className="font-display text-[11px] uppercase tracking-wider text-white/45">
                        Your coins
                      </p>
                      <p
                        className={`font-display text-lg tabular-nums ${
                          affordable ? 'text-toxic-400' : 'text-rose-400'
                        }`}
                      >
                        {formatCoins(coins)}
                      </p>
                    </div>
                  ) : null}
                </div>

                {owned ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      variant={equipped ? 'ghost' : 'success'}
                      size="lg"
                      disabled={equipped}
                      icon={<Check size={18} />}
                      onClick={handleEquip}
                    >
                      {equipped ? 'Equipped' : 'Equip'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="lg"
                      icon={<Wrench size={18} />}
                      onClick={() => navigate('/garage')}
                    >
                      Upgrade
                    </Button>
                  </div>
                ) : (
                  <>
                    <Button
                      variant="gold"
                      size="lg"
                      fullWidth
                      disabled={!affordable}
                      icon={<ShoppingCart size={18} />}
                      onClick={handleBuy}
                    >
                      {affordable
                        ? `Buy for ${formatCoins(truck.price)}`
                        : `Need ${formatCoins(truck.price - coins)} more`}
                    </Button>
                    {!affordable ? (
                      <div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50 ring-1 ring-inset ring-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-300 to-flame-500"
                            style={{ width: `${Math.min(100, (coins / truck.price) * 100)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-center text-[11px] text-white/45">
                          Race tracks to earn coins — you are{' '}
                          {Math.floor((coins / truck.price) * 100)}% of the way there.
                        </p>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </div>

            {/* -------------------- catalogue + stats -------------------- */}
            <div className="flex flex-col gap-4">
              <div className="panel p-4">
                <h3 className="mb-1 font-display text-lg uppercase tracking-wide">Showroom</h3>
                <p className="mb-3.5 text-xs text-white/45">
                  Tap a truck to inspect it. Prices are one-off — a truck is yours forever.
                </p>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {TRUCKS.map((t) => {
                    const isOwned = ownedTrucks.includes(t.id);
                    const isViewing = viewingId === t.id;
                    const isEquipped = selectedTruck === t.id;
                    const meta = RARITY_META[t.rarity];
                    const canAfford = coins >= t.price;
                    const top = bestStat(t);

                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          audioService.playSfx('click');
                          setViewingId(t.id);
                        }}
                        className={`relative overflow-hidden rounded-2xl border p-2.5 text-left transition-all duration-150 ${
                          isViewing
                            ? 'border-flame-400 bg-flame-500/15'
                            : 'border-white/10 bg-black/30 hover:border-white/25 hover:bg-black/45'
                        }`}
                      >
                        <span
                          className="absolute inset-x-0 top-0 h-0.5"
                          style={{ background: meta.color }}
                        />

                        {/* paint swatch stands in for cover art */}
                        <span
                          className="mb-2 mt-1 block h-9 w-full rounded-xl ring-1 ring-inset ring-white/15"
                          style={{
                            background: `linear-gradient(135deg, ${t.paint.body}, ${t.paint.accent})`,
                          }}
                        />

                        <span className="block truncate font-display text-[11px] uppercase tracking-wide text-white/90">
                          {t.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] text-white/40">
                          {top.label} {top.value}/10
                        </span>

                        <span className="mt-1.5 flex items-center justify-between gap-1">
                          <span
                            className="rounded-full px-1.5 py-0.5 text-[9px] uppercase tracking-wider"
                            style={{ background: `${meta.color}1f`, color: meta.color }}
                          >
                            {meta.label}
                          </span>

                          {isOwned ? (
                            <span
                              className={`flex items-center gap-1 text-[10px] ${
                                isEquipped ? 'text-toxic-400' : 'text-white/45'
                              }`}
                            >
                              <Check size={11} /> {isEquipped ? 'Equipped' : 'Owned'}
                            </span>
                          ) : (
                            <span
                              className={`flex items-center gap-1 text-[10px] tabular-nums ${
                                canAfford ? 'text-amber-300' : 'text-white/40'
                              }`}
                            >
                              <Lock size={10} /> {formatCoins(t.price)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* stat comparison */}
              <div className="panel p-4">
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg uppercase tracking-wide">Base stats</h3>
                  {!equipped ? (
                    <span className="truncate text-[11px] text-white/40">
                      vs {equippedTruck.name}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-3">
                  {UPGRADES.map((def) => {
                    const value = truck.stats[def.key];
                    const delta = value - equippedTruck.stats[def.key];
                    return (
                      <StatBar
                        key={def.key}
                        label={def.label}
                        value={value}
                        max={10}
                        color={def.color}
                        right={
                          <span className="flex items-center gap-2">
                            {!equipped ? <StatDelta delta={delta} /> : null}
                            <span className="font-display text-[11px] tabular-nums text-white/75">
                              {value}
                              <span className="text-white/35">/10</span>
                            </span>
                          </span>
                        }
                      />
                    );
                  })}
                </div>

                <p className="mt-3.5 text-[11px] leading-relaxed text-white/40">
                  Every truck can still be upgraded in the garage — base stats only decide where it
                  starts.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* The shop lives under Profile, so that tab stays lit while in here. */}
        <BottomNav active="profile" />
      </div>
    </div>
  );
}
