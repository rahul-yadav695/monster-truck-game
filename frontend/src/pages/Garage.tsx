import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronUp, Lock, Play, ShoppingCart } from 'lucide-react';
import type { TruckStatKey } from '@/types';
import { TRUCKS, getTruck } from '@/data/trucks';
import {
  MAX_UPGRADE_LEVEL,
  UPGRADES,
  effectiveStats,
  upgradeCost,
} from '@/data/upgrades';
import { usePlayerStore } from '@/stores/playerStore';
import { buildTuning, tuningSummary } from '@/game/physics/vehicleTuning';
import { TruckPreview } from '@/components/garage/TruckPreview';
import { Button } from '@/components/ui/Button';
import { CoinBadge, PageHeader, StatBar } from '@/components/ui/Bits';
import { BottomNav } from '@/components/ui/BottomNav';
import { audioService } from '@/services/audioService';
import { formatCoins } from '@/utils/format';
import { ScenicBackground } from '@/components/ui/ScenicBackground';

export function Garage() {
  const navigate = useNavigate();

  const coins = usePlayerStore((s) => s.coins);
  const ownedTrucks = usePlayerStore((s) => s.ownedTrucks);
  const selectedTruck = usePlayerStore((s) => s.selectedTruck);
  const upgradesMap = usePlayerStore((s) => s.upgrades);
  const selectTruck = usePlayerStore((s) => s.selectTruck);
  const buyTruck = usePlayerStore((s) => s.buyTruck);
  const buyUpgrade = usePlayerStore((s) => s.buyUpgrade);

  // The truck currently being inspected (not necessarily the equipped one).
  const [viewingId, setViewingId] = useState(selectedTruck);
  const truck = getTruck(viewingId);
  const owned = ownedTrucks.includes(viewingId);
  const equipped = selectedTruck === viewingId;

  const upgrades = useMemo(
    () =>
      upgradesMap[viewingId] ?? {
        speed: 0,
        acceleration: 0,
        handling: 0,
        braking: 0,
        suspension: 0,
      },
    [upgradesMap, viewingId],
  );

  const stats = useMemo(() => effectiveStats(truck.stats, upgrades), [truck, upgrades]);
  const summary = useMemo(() => tuningSummary(buildTuning(truck, upgrades)), [truck, upgrades]);

  const handleUpgrade = (key: TruckStatKey) => {
    const ok = buyUpgrade(key, viewingId);
    audioService.playSfx(ok ? 'purchase' : 'denied');
  };

  const handleBuy = () => {
    const ok = buyTruck(viewingId);
    audioService.playSfx(ok ? 'unlock' : 'denied');
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <ScenicBackground dim={0.78} focus="bottom" />
      <div className="safe-area relative z-10 flex h-full flex-col">
        <PageHeader
          title="Garage"
          subtitle={truck.tagline}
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
          right={<CoinBadge amount={coins} size="md" />}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3 sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[1.15fr_1fr]">
            {/* -------------------- preview + trucks -------------------- */}
            <div className="flex flex-col gap-4">
              <div className="panel relative overflow-hidden">
                <div className="h-[min(42vh,320px)] w-full">
                  <TruckPreview truck={truck} spinSpeed={0.3} interactive />
                </div>
                <div className="pointer-events-none absolute left-4 top-4">
                  <h2 className="font-display text-xl uppercase tracking-wide text-outline">
                    {truck.name}
                  </h2>
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 tabular-nums text-white/70">
                      {summary.topSpeedKph} km/h
                    </span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 tabular-nums text-white/70">
                      0-max {summary.zeroToTopSeconds}s
                    </span>
                  </div>
                </div>
                <p className="pointer-events-none absolute bottom-3 right-4 text-[10px] uppercase tracking-widest text-white/25">
                  Drag to rotate
                </p>
              </div>

              {/* truck picker */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {TRUCKS.map((t) => {
                  const isOwned = ownedTrucks.includes(t.id);
                  const isViewing = viewingId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        audioService.playSfx('click');
                        setViewingId(t.id);
                      }}
                      className={`relative overflow-hidden rounded-2xl border p-2.5 text-left transition-all ${
                        isViewing
                          ? 'border-flame-400 bg-flame-500/15'
                          : 'border-white/10 bg-black/25 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="mb-2 block h-1.5 w-full rounded-full"
                        style={{ background: t.paint.body }}
                      />
                      <span className="block truncate font-display text-[11px] uppercase tracking-wide text-white/90">
                        {t.name}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] text-white/45">
                        {isOwned ? (
                          selectedTruck === t.id ? (
                            <>
                              <Check size={11} className="text-toxic-400" /> Equipped
                            </>
                          ) : (
                            'Owned'
                          )
                        ) : (
                          <>
                            <Lock size={10} /> {formatCoins(t.price)}
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* equip / buy */}
              {owned ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant={equipped ? 'ghost' : 'success'}
                    size="lg"
                    disabled={equipped}
                    icon={<Check size={18} />}
                    onClick={() => selectTruck(viewingId)}
                  >
                    {equipped ? 'Equipped' : 'Equip'}
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    icon={<Play size={18} />}
                    onClick={() => navigate('/levels')}
                  >
                    Drive
                  </Button>
                </div>
              ) : (
                <Button
                  variant="gold"
                  size="lg"
                  fullWidth
                  disabled={coins < truck.price}
                  icon={<ShoppingCart size={18} />}
                  onClick={handleBuy}
                >
                  {coins < truck.price
                    ? `Need ${formatCoins(truck.price - coins)} more`
                    : `Buy for ${formatCoins(truck.price)}`}
                </Button>
              )}
            </div>

            {/* ------------------------ upgrades ------------------------ */}
            <div className="panel p-4">
              <h3 className="mb-1 font-display text-lg uppercase tracking-wide">Upgrades</h3>
              <p className="mb-4 text-xs text-white/45">
                {owned
                  ? 'Every level makes a real difference to how the truck drives.'
                  : 'Buy this truck to start upgrading it.'}
              </p>

              <div className="flex flex-col gap-3.5">
                {UPGRADES.map((def) => {
                  const level = upgrades[def.key] ?? 0;
                  const maxed = level >= MAX_UPGRADE_LEVEL;
                  const cost = upgradeCost(def.key, level);
                  const affordable = coins >= cost;
                  const canBuy = owned && !maxed && affordable;

                  return (
                    <div key={def.key} className="rounded-2xl border border-white/8 bg-black/25 p-3">
                      <StatBar
                        label={def.label}
                        value={stats[def.key]}
                        color={def.color}
                        right={
                          <span className="font-display text-[11px] tabular-nums text-white/70">
                            LV {level}
                            <span className="text-white/35">/{MAX_UPGRADE_LEVEL}</span>
                          </span>
                        }
                      />

                      {/* pip row */}
                      <div className="mt-2 flex gap-1">
                        {Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => (
                          <span
                            key={i}
                            className="h-1 flex-1 rounded-full transition-colors"
                            style={{
                              background: i < level ? def.color : 'rgba(255,255,255,0.12)',
                            }}
                          />
                        ))}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-[11px] text-white/40">
                          {def.description}
                        </span>
                        <Button
                          variant={maxed ? 'ghost' : canBuy ? 'success' : 'secondary'}
                          size="sm"
                          disabled={!canBuy}
                          icon={maxed ? undefined : <ChevronUp size={14} strokeWidth={3} />}
                          onClick={() => handleUpgrade(def.key)}
                          className="shrink-0"
                        >
                          {maxed ? 'Maxed' : formatCoins(cost)}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <BottomNav active="garage" />
      </div>
    </div>
  );
}
