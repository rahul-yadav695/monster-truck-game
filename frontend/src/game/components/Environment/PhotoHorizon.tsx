import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader } from '@react-three/fiber';
import { SCENERY_IMAGE } from '@/assets/images';
import { runtime } from '@/game/runtime';

/**
 * Wraps the scenery photograph around the world as a distant horizon.
 *
 * Geometry: an open-ended cylinder seen from the inside. The photo repeats a
 * few times around the circle rather than being stretched once around it —
 * wrapping a single copy over 360 degrees magnifies every feature about four
 * times, which turns the palms and cliffs into looming walls. At three copies
 * each one spans roughly the camera's own field of view, so the scenery reads
 * at the same natural scale it does on the menu screens.
 *
 * Placement: the whole cylinder rides along with the truck on all three axes,
 * like a skybox, so the painted horizon always sits at eye level no matter how
 * high the track climbs.
 *
 * Blending: an alpha ramp hides the wooden jetty along the bottom of the photo
 * (the real 3D ocean and track take over there) and fades the top out into the
 * procedural sky gradient if the camera looks steeply upwards.
 */

const RADIUS = 700;
/** How many copies of the photo go around the horizon. */
const REPEATS = 3;
/** Arc length of one copy / image aspect ratio — keeps the photo undistorted. */
const HEIGHT = Math.round((2 * Math.PI * RADIUS) / REPEATS / (1821 / 864));
/** Where the sea meets the sky in the source image, as a UV v coordinate. */
const HORIZON_V = 0.39;
/** Roughly the chase camera's height above the truck. */
const EYE_HEIGHT = 4.6;
/** Lifts the cylinder so HORIZON_V lands on the viewer's eye line. */
const CENTRE_OFFSET = EYE_HEIGHT + HEIGHT * (0.5 - HORIZON_V);

/** Vertical alpha ramp. Canvas row 0 maps to v = 1 because textures flip Y. */
function buildAlphaRamp(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const stop = (v: number) => 1 - v; // v -> canvas offset
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, '#000000');
    g.addColorStop(stop(0.86), '#000000');
    g.addColorStop(stop(0.66), '#ffffff');
    g.addColorStop(stop(0.44), '#ffffff');
    g.addColorStop(stop(0.34), '#000000');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export const PhotoHorizon = memo(function PhotoHorizon() {
  const groupRef = useRef<THREE.Group>(null);
  const photo = useLoader(THREE.TextureLoader, SCENERY_IMAGE);

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(RADIUS, RADIUS, HEIGHT, 64, 1, true),
    [],
  );

  const material = useMemo(() => {
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.wrapS = THREE.RepeatWrapping;
    photo.wrapT = THREE.ClampToEdgeWrapping;
    photo.repeat.set(REPEATS, 1);
    photo.anisotropy = 4;
    photo.needsUpdate = true;
    return new THREE.MeshBasicMaterial({
      map: photo,
      alphaMap: buildAlphaRamp(),
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      // Sits far beyond the fog's far plane, so it must opt out of fog or it
      // would render as a flat band of fog colour. Tone mapping stays ON so it
      // shares the same tonal range as the 3D scenery in front of it.
      fog: false,
    });
  }, [photo]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    group.position.set(
      runtime.truckPosition.x,
      runtime.truckPosition.y + CENTRE_OFFSET,
      runtime.truckPosition.z,
    );
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={geometry} material={material} renderOrder={-1} frustumCulled={false} />
    </group>
  );
});

/** Warm the texture up early so entering a level does not pop. */
useLoader.preload(THREE.TextureLoader, SCENERY_IMAGE);
