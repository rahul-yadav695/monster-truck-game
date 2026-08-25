import * as THREE from 'three';
import type { SurfaceKind } from '@/types';
import {
  boostTexture,
  dirtTexture,
  finishTexture,
  metalTexture,
  plankTexture,
  treadTexture,
  woodTexture,
} from './textures';

/**
 * Shared geometry + material registry.
 *
 * Every track slab in the game reuses ONE unit box geometry and one of a
 * handful of materials, so a 200-piece level still costs a couple of dozen
 * GPU resources instead of hundreds.
 */

export const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
export const UNIT_SPHERE = new THREE.SphereGeometry(1, 16, 12);
export const UNIT_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 16);
export const UNIT_CONE = new THREE.ConeGeometry(1, 1, 12);
export const UNIT_TORUS = new THREE.TorusGeometry(1, 0.36, 8, 18);
export const COIN_GEOMETRY = new THREE.CylinderGeometry(0.42, 0.42, 0.13, 18);
export const COIN_RIM_GEOMETRY = new THREE.CylinderGeometry(0.46, 0.46, 0.09, 18);

const SURFACE_BASE: Record<SurfaceKind, { color: string; roughness: number; metalness: number }> = {
  wood: { color: '#ffffff', roughness: 0.85, metalness: 0.02 },
  plank: { color: '#ffffff', roughness: 0.8, metalness: 0.02 },
  metal: { color: '#ffffff', roughness: 0.55, metalness: 0.35 },
  dirt: { color: '#ffffff', roughness: 0.98, metalness: 0 },
  danger: { color: '#ff5555', roughness: 0.6, metalness: 0.1 },
};

function textureFor(kind: SurfaceKind): THREE.Texture {
  switch (kind) {
    case 'wood':
      return woodTexture();
    case 'plank':
      return plankTexture();
    case 'metal':
      return metalTexture();
    case 'dirt':
      return dirtTexture();
    default:
      return metalTexture();
  }
}

const surfaceCache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * A surface material whose texture tiling matches the slab's real-world size,
 * quantised so nearby sizes share one material instance.
 */
export function getSurfaceMaterial(
  kind: SurfaceKind,
  width: number,
  length: number,
): THREE.MeshStandardMaterial {
  const repeatU = Math.max(1, Math.round(width / 4));
  const repeatV = Math.max(1, Math.round(length / 4));
  const key = `${kind}:${repeatU}:${repeatV}`;
  const cached = surfaceCache.get(key);
  if (cached) return cached;

  const base = SURFACE_BASE[kind];
  const map = textureFor(kind).clone();
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatU, repeatV);

  const material = new THREE.MeshStandardMaterial({
    map,
    color: base.color,
    roughness: base.roughness,
    metalness: base.metalness,
  });
  surfaceCache.set(key, material);
  return material;
}

const simpleCache = new Map<string, THREE.MeshStandardMaterial>();

/** A plain coloured material, cached by its parameters. */
export function getSolidMaterial(
  color: string,
  opts: { roughness?: number; metalness?: number; emissive?: string; emissiveIntensity?: number } = {},
): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.roughness ?? 0.7}|${opts.metalness ?? 0.1}|${opts.emissive ?? ''}|${
    opts.emissiveIntensity ?? 0
  }`;
  const cached = simpleCache.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.7,
    metalness: opts.metalness ?? 0.1,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: opts.emissiveIntensity ?? 1,
  });
  simpleCache.set(key, material);
  return material;
}

let _finishMaterial: THREE.MeshStandardMaterial | null = null;
export function getFinishMaterial(): THREE.MeshStandardMaterial {
  if (_finishMaterial) return _finishMaterial;
  const map = finishTexture().clone();
  map.repeat.set(6, 1);
  map.needsUpdate = true;
  _finishMaterial = new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0.05 });
  return _finishMaterial;
}

let _boostMaterial: THREE.MeshStandardMaterial | null = null;
export function getBoostMaterial(): THREE.MeshStandardMaterial {
  if (_boostMaterial) return _boostMaterial;
  const map = boostTexture().clone();
  map.repeat.set(2, 3);
  map.needsUpdate = true;
  _boostMaterial = new THREE.MeshStandardMaterial({
    map,
    roughness: 0.5,
    metalness: 0.1,
    emissive: new THREE.Color('#ffb03a'),
    emissiveIntensity: 0.35,
  });
  return _boostMaterial;
}

let _tyreMaterial: THREE.MeshStandardMaterial | null = null;
export function getTyreMaterial(): THREE.MeshStandardMaterial {
  if (_tyreMaterial) return _tyreMaterial;
  const map = treadTexture().clone();
  map.repeat.set(6, 2);
  map.needsUpdate = true;
  _tyreMaterial = new THREE.MeshStandardMaterial({ map, color: '#2a2a2e', roughness: 0.92 });
  return _tyreMaterial;
}

/** Colours shared by the environment. */
export const PALETTE = {
  skyTop: '#2f7ddb',
  skyBottom: '#9fe0ff',
  fog: '#a9dcff',
  ocean: '#1d7fbd',
  oceanDeep: '#0d4d7a',
  island: '#4fbf5e',
  islandRock: '#a5825a',
  rail: '#ff8a1e',
  railPost: '#4a3421',
  pillar: '#7a5433',
  checkpoint: '#22e6a0',
  checkpointPassed: '#ffd23f',
} as const;

export function disposeSharedResources(): void {
  UNIT_BOX.dispose();
  UNIT_SPHERE.dispose();
  UNIT_CYLINDER.dispose();
  UNIT_CONE.dispose();
  UNIT_TORUS.dispose();
  COIN_GEOMETRY.dispose();
  COIN_RIM_GEOMETRY.dispose();
  for (const m of surfaceCache.values()) m.dispose();
  for (const m of simpleCache.values()) m.dispose();
  surfaceCache.clear();
  simpleCache.clear();
}
