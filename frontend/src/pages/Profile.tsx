import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Coins,
  FileText,
  Flag,
  LogIn,
  LogOut,
  Pencil,
  Settings as SettingsIcon,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Truck as TruckIcon,
  Wrench,
  X,
} from 'lucide-react';
import { AVATARS, getAvatar } from '@/data/avatars';
import { TOTAL_LEVELS } from '@/data/levels';
import { MAX_STARS, rankFor } from '@/data/ranks';
import { TRUCKS, getTruck } from '@/data/trucks';
import { MAX_NAME_LENGTH } from '@/services/gameDataService';
import { usePlayerStore } from '@/stores/playerStore';
import { useAuthStore } from '@/stores/authStore';
import { Avatar } from '@/components/ui/Avatar';
import { BottomNav } from '@/components/ui/BottomNav';
import { Button } from '@/components/ui/Button';
import { CoinBadge, PageHeader } from '@/components/ui/Bits';
import { Modal } from '@/components/ui/Modal';
import { ScenicBackground } from '@/components/ui/ScenicBackground';
import { SettingsPanel } from '@/components/ui/SettingsPanel';
import { audioService } from '@/services/audioService';
import { authService } from '@/services/authService';
import { formatCoins } from '@/utils/format';

/** One number the player actually earned. Nothing on this page is decorative. */
function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
      <span className="text-amber-300">{icon}</span>
      <p className="mt-1.5 font-display text-base leading-none tabular-nums text-white sm:text-lg">
        {value}
      </p>
      <p className="mt-1 truncate font-display text-[0.55rem] uppercase tracking-wider text-white/45">
        {label}
      </p>
    </div>
  );
}

/** A tappable row in the "more" list. */
function Row({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/5 ${
        danger ? 'text-rose-300/80' : 'text-white/65'
      }`}
    >
      <span className="shrink-0 opacity-70">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[13px]">{label}</span>
      <ChevronRight size={16} className="shrink-0 opacity-40" />
    </button>
  );
}

export function Profile() {
  const navigate = useNavigate();

  const profile = usePlayerStore((s) => s.profile);
  const coins = usePlayerStore((s) => s.coins);
  const totalStars = usePlayerStore((s) => s.totalStars);
  const ownedTrucks = usePlayerStore((s) => s.ownedTrucks);
  const selectedTruck = usePlayerStore((s) => s.selectedTruck);
  const getCompletedCount = usePlayerStore((s) => s.getCompletedCount);
  const setPlayerName = usePlayerStore((s) => s.setPlayerName);
  const setAvatar = usePlayerStore((s) => s.setAvatar);
  const resetProgress = usePlayerStore((s) => s.resetProgress);

  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const renameSession = useAuthStore((s) => s.renameSession);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const avatar = getAvatar(profile.avatarId);
  const rank = rankFor(totalStars);
  const truck = getTruck(selectedTruck);
  const completed = getCompletedCount();

  const commitName = () => {
    setPlayerName(nameDraft);
    setEditingName(false);
    audioService.playSfx('click');
    // Keep the account in step when there is one, so the name the player sees
    // here is the name the server knows them by.
    if (session) {
      void authService.updateDisplayName(nameDraft).then((ok) => {
        if (ok) renameSession(nameDraft);
      });
    }
  };

  const pickAvatar = (id: string) => {
    const ok = setAvatar(id);
    audioService.playSfx(ok ? 'unlock' : 'denied');
    if (ok) setAvatarOpen(false);
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <ScenicBackground dim={0.85} focus="bottom" />
      <div className="safe-area relative z-10 flex h-full flex-col">
        <PageHeader
          title="Profile"
          right={
            <>
              <CoinBadge amount={coins} size="sm" />
              <button
                type="button"
                aria-label="Settings"
                onClick={() => {
                  audioService.playSfx('click');
                  setSettingsOpen(true);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-black/35 text-white/85 active:translate-y-[2px]"
              >
                <SettingsIcon size={18} />
              </button>
            </>
          }
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3 sm:px-6">
          <div className="mx-auto flex max-w-xl flex-col gap-3.5">
            {/* ---------------------------- identity ---------------------------- */}
            <div className="panel p-4">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  aria-label="Change badge"
                  onClick={() => {
                    audioService.playSfx('click');
                    setAvatarOpen(true);
                  }}
                  className="relative shrink-0 rounded-3xl active:translate-y-[2px]"
                >
                  <Avatar avatar={avatar} size="lg" />
                  <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border border-white/20 bg-night-800 text-white/80">
                    <Pencil size={11} />
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  {editingName ? (
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        value={nameDraft}
                        maxLength={MAX_NAME_LENGTH}
                        onChange={(e) => setNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitName();
                          if (e.key === 'Escape') {
                            setNameDraft(profile.name);
                            setEditingName(false);
                          }
                        }}
                        className="w-full min-w-0 rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 font-display text-base uppercase tracking-wide text-white outline-none focus:border-amber-300/70"
                      />
                      <button
                        type="button"
                        aria-label="Save name"
                        onClick={commitName}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-toxic-500/25 text-toxic-400 ring-1 ring-toxic-400/40"
                      >
                        <Check size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel"
                        onClick={() => {
                          setNameDraft(profile.name);
                          setEditingName(false);
                        }}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/70"
                      >
                        <X size={17} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(profile.name);
                        setEditingName(true);
                        audioService.playSfx('click');
                      }}
                      className="flex max-w-full items-center gap-2 text-left"
                    >
                      <span className="truncate font-display text-lg uppercase tracking-wide text-outline sm:text-2xl">
                        {profile.name}
                      </span>
                      <Pencil size={14} className="shrink-0 text-white/40" />
                    </button>
                  )}

                  <p className="mt-1 truncate text-[11px] text-white/45">
                    {rank.title} · driving the {truck.name}
                  </p>

                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-2 w-full max-w-[15rem] overflow-hidden rounded-full bg-black/60 ring-1 ring-inset ring-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-300 to-flame-500 transition-[width] duration-500"
                        style={{ width: `${rank.percent}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[10px] tabular-nums text-white/45">
                      {rank.isMax ? 'MAX' : `${totalStars}/${rank.nextAt}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ----------------------------- stats ------------------------------ */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Stat
                icon={<Flag size={15} />}
                label="Tracks cleared"
                value={`${completed}/${TOTAL_LEVELS}`}
              />
              <Stat icon={<Star size={15} />} label="Stars" value={`${totalStars}/${MAX_STARS}`} />
              <Stat
                icon={<TruckIcon size={15} />}
                label="Trucks"
                value={`${ownedTrucks.length}/${TRUCKS.length}`}
              />
              <Stat icon={<Coins size={15} />} label="Coins" value={formatCoins(coins)} />
            </div>

            {/* ---------------------------- shortcuts --------------------------- */}
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="gold"
                size="lg"
                icon={<ShoppingBag size={18} />}
                onClick={() => navigate('/shop')}
              >
                Shop
              </Button>
              <Button
                variant="ghost"
                size="lg"
                icon={<Wrench size={18} />}
                onClick={() => navigate('/garage')}
              >
                Garage
              </Button>
            </div>

            {/* ------------------------------ account --------------------------- */}
            <div className="flex items-center gap-3 rounded-2xl border border-sky2-400/25 bg-sky2-500/10 px-3.5 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-sky2-400 to-sky2-600 text-white">
                {session ? <LogOut size={18} strokeWidth={2.4} /> : <LogIn size={18} strokeWidth={2.4} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[0.68rem] uppercase tracking-wider text-sky2-100">
                  {session ? 'Signed in' : 'Playing offline'}
                </span>
                <span className="block truncate text-[11px] text-white/45">
                  {session ? session.email : 'Progress is saved on this device only'}
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={() => {
                  audioService.playSfx(session ? 'back' : 'click');
                  if (session) {
                    void signOut();
                  } else {
                    navigate('/auth');
                  }
                }}
              >
                {session ? 'Sign out' : 'Sign in'}
              </Button>
            </div>

            {/* -------------------------------- more ---------------------------- */}
            <div className="rounded-2xl border border-white/8 bg-black/25 p-1.5">
              <Row
                icon={<SettingsIcon size={16} />}
                label="Settings"
                onClick={() => {
                  audioService.playSfx('click');
                  setSettingsOpen(true);
                }}
              />
              <Row
                icon={<FileText size={16} />}
                label="Terms & Conditions"
                onClick={() => {
                  audioService.playSfx('click');
                  navigate('/terms');
                }}
              />
              <Row
                icon={<ShieldCheck size={16} />}
                label="Privacy Policy"
                onClick={() => {
                  audioService.playSfx('click');
                  navigate('/privacy');
                }}
              />
              <Row
                danger
                icon={<Trash2 size={16} />}
                label="Reset progress"
                onClick={() => {
                  audioService.playSfx('click');
                  setConfirmReset(true);
                }}
              />
              {session ? (
                <Row
                  danger
                  icon={<Trash2 size={16} />}
                  label="Delete my account"
                  onClick={() => {
                    audioService.playSfx('click');
                    navigate('/delete-account');
                  }}
                />
              ) : null}
            </div>

            <p className="pb-1 text-center text-[10px] text-white/25">
              Turbo Trucks · {TOTAL_LEVELS} tracks
            </p>
          </div>
        </div>

        <BottomNav active="profile" />
      </div>

      {/* ---------------------------- avatar picker --------------------------- */}
      <Modal open={avatarOpen} title="Pick a badge" subtitle={`${totalStars} stars earned`}>
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
          {AVATARS.map((a) => {
            const unlocked = totalStars >= a.requiredStars;
            const active = a.id === profile.avatarId;
            return (
              <button
                key={a.id}
                type="button"
                aria-label={a.label}
                onClick={() => pickAvatar(a.id)}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition-colors ${
                  active
                    ? 'border-amber-300/70 bg-amber-400/10'
                    : 'border-white/10 bg-black/25 hover:border-white/25'
                }`}
              >
                <Avatar avatar={a} size="sm" dimmed={!unlocked} />
                <span className="w-full truncate text-center text-[10px] text-white/70">
                  {a.label}
                </span>
                <span className="flex items-center gap-0.5 text-[9px] tabular-nums text-white/35">
                  {unlocked ? (
                    active ? (
                      <>
                        <Check size={9} /> on
                      </>
                    ) : (
                      'ready'
                    )
                  ) : (
                    <>
                      <Star size={9} /> {a.requiredStars}
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <Button
          variant="ghost"
          size="md"
          fullWidth
          className="mt-4"
          onClick={() => setAvatarOpen(false)}
        >
          Done
        </Button>
      </Modal>

      {/* ---------------------------- reset confirm --------------------------- */}
      <Modal open={confirmReset} title="Reset progress?" heavy>
        <p className="text-sm leading-relaxed text-white/65">
          This deletes your coins, trucks, upgrades and every track record. Your name and settings
          stay. It cannot be undone.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button variant="ghost" size="md" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="md"
            onClick={() => {
              resetProgress();
              audioService.playSfx('denied');
              setConfirmReset(false);
            }}
          >
            Reset
          </Button>
        </div>
      </Modal>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
