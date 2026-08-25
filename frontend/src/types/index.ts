/* ------------------------------------------------------------------ *
 * Shared domain types.
 * ------------------------------------------------------------------ */

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

/* ----------------------------- Trucks ----------------------------- */

export type TruckStatKey = 'speed' | 'acceleration' | 'handling' | 'braking' | 'suspension';

export type TruckStats = Record<TruckStatKey, number>;

export interface TruckPaint {
  body: string;
  accent: string;
  roof: string;
  rim: string;
  glass: string;
}

/** Showroom tier. Cosmetic — it only colours the card, never the physics. */
export type TruckRarity = 'starter' | 'rare' | 'epic' | 'legendary';

export interface TruckConfig {
  id: string;
  name: string;
  tagline: string;
  price: number;
  rarity: TruckRarity;
  /** Base stats, each 1..10 before upgrades. */
  stats: TruckStats;
  paint: TruckPaint;
  /** Body/geometry proportions so every truck looks distinct. */
  shape: {
    bodyLength: number;
    bodyWidth: number;
    bodyHeight: number;
    cabinScale: number;
    wheelRadius: number;
    wheelWidth: number;
    trackWidth: number;
    wheelBase: number;
    rideHeight: number;
  };
  /** Optional GLTF path — when present the loader will use it instead of primitives. */
  modelUrl?: string;
}

/* ----------------------------- Levels ----------------------------- */

export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';

export type SurfaceKind = 'wood' | 'metal' | 'dirt' | 'plank' | 'danger';

export interface BasePiece {
  id: string;
}

export type TrackPiece =
  | (BasePiece & {
      type: 'platform';
      position: Vec3;
      quaternion: Quat;
      size: Vec3;
      surface: SurfaceKind;
      rails?: boolean;
      pillars?: boolean;
    })
  | (BasePiece & {
      type: 'ramp';
      position: Vec3;
      quaternion: Quat;
      size: Vec3;
      surface: SurfaceKind;
      rails?: boolean;
      pillars?: boolean;
    })
  | (BasePiece & {
      type: 'wall';
      position: Vec3;
      quaternion: Quat;
      size: Vec3;
      color?: string;
    })
  | (BasePiece & {
      type: 'checkpoint';
      position: Vec3;
      quaternion: Quat;
      index: number;
      width: number;
      /** Where the truck is placed when respawning at this checkpoint. */
      respawn: Vec3;
      respawnYaw: number;
    })
  | (BasePiece & {
      type: 'finish';
      position: Vec3;
      quaternion: Quat;
      width: number;
    })
  | (BasePiece & { type: 'coin'; position: Vec3 })
  | (BasePiece & {
      type: 'obstacle';
      kind: 'crate' | 'barrel' | 'cone' | 'tire';
      position: Vec3;
      quaternion: Quat;
      scale: number;
      dynamic?: boolean;
    })
  | (BasePiece & {
      type: 'movingObstacle';
      position: Vec3;
      quaternion: Quat;
      size: Vec3;
      axis: 'x' | 'y' | 'z';
      distance: number;
      speed: number;
      phase: number;
    })
  | (BasePiece & {
      type: 'rotatingObstacle';
      position: Vec3;
      quaternion: Quat;
      armLength: number;
      thickness: number;
      speed: number;
      phase: number;
    })
  | (BasePiece & { type: 'booster'; position: Vec3; quaternion: Quat; size: Vec3; power: number })
  | (BasePiece & { type: 'decor'; kind: 'island' | 'palm' | 'rock' | 'arch'; position: Vec3; scale: number });

export interface LevelConfig {
  id: number;
  name: string;
  difficulty: Difficulty;
  reward: number;
  /** Par times in seconds: [3 stars, 2 stars, 1 star] */
  starTimes: [number, number, number];
  description: string;
  spawn: { position: Vec3; yaw: number };
  /** Y value below which the truck is considered fallen. */
  deathY: number;
  track: TrackPiece[];
  /** Total number of checkpoints (excluding finish). */
  checkpointCount: number;
  coinCount: number;
}

/**
 * Everything the track-select screen needs about a level — and nothing that
 * costs geometry to work out. With 200 tracks in the game, the list screen
 * must never touch `LevelConfig`, which is only built for the level being
 * driven.
 */
export type LevelSummary = Pick<
  LevelConfig,
  'id' | 'name' | 'difficulty' | 'reward' | 'starTimes' | 'description'
>;

/* --------------------------- Player data -------------------------- */

export interface LevelRecord {
  completed: boolean;
  bestTimeMs: number | null;
  stars: number;
  coinsCollected: number;
}

export type UpgradeMap = Record<TruckStatKey, number>;

/** Who the player is on this device: a name and a badge, nothing more. */
export interface PlayerProfile {
  name: string;
  avatarId: string;
}

export interface PlayerData {
  version: number;
  profile: PlayerProfile;
  coins: number;
  selectedTruck: string;
  ownedTrucks: string[];
  /** truckId -> upgrade levels */
  upgrades: Record<string, UpgradeMap>;
  levels: Record<number, LevelRecord>;
  totalStars: number;
  lastPlayedLevel: number;
}

/* ---------------------------- Settings ---------------------------- */

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ControlMode = 'auto' | 'touch' | 'keyboard';
export type CameraMode = 'chase' | 'far' | 'hood' | 'cinematic';

export interface SettingsData {
  version: number;
  music: boolean;
  sound: boolean;
  musicVolume: number;
  soundVolume: number;
  graphics: GraphicsQuality;
  controlMode: ControlMode;
  showFps: boolean;
  invertSteering: boolean;
  hapticFeedback: boolean;
}

/* --------------------------- Game status -------------------------- */

export type GameStatus =
  | 'idle'
  | 'loading'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'crashed'
  | 'finished';
