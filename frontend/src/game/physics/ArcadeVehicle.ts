import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { InputChannel } from '@/game/controls/input';
import type { VehicleTuning } from './vehicleTuning';

export interface WheelState {
  /** Distance from the suspension anchor to the wheel centre. */
  travel: number;
  grounded: boolean;
  spin: number;
  steer: number;
  /** 0..1 how hard this wheel is being compressed — used for dust/particles. */
  load: number;
}

export interface VehicleTelemetry {
  speed: number; // m/s along the truck's forward axis
  speedKph: number;
  rpm: number; // 0..1
  grounded: boolean;
  wheelsOnGround: number;
  nitro: number;
  upDot: number; // 1 = upright, -1 = upside down
  landingImpact: number; // >0 on the frame the truck touches down
  justLeftGround: boolean;
}

const WHEEL_ORDER = ['FL', 'FR', 'RL', 'RR'] as const;

/**
 * Sign that converts a steering input into a yaw rate.
 *
 * The truck's forward axis is local +Z and the chase camera sits behind it
 * looking along that same +Z. In a right-handed, Y-up frame a viewer looking
 * down +Z sees +X on their LEFT, while a positive yaw rate rotates the nose
 * towards +X. So a positive (right) steering input has to produce a NEGATIVE
 * yaw rate, or the truck turns the opposite way to the button pressed.
 */
const YAW_PER_STEER = -1;

/**
 * A raycast-suspension arcade vehicle.
 *
 * Four springs hold the chassis up; longitudinal and lateral forces are applied
 * to the body directly. Steering is done by driving the yaw rate towards a
 * target instead of physically turning wheels, which is what makes an arcade
 * truck feel responsive rather than like a simulator.
 */
export class ArcadeVehicle {
  readonly wheels: WheelState[] = WHEEL_ORDER.map(() => ({
    travel: 0,
    grounded: false,
    spin: 0,
    steer: 0,
    load: 0,
  }));

  readonly telemetry: VehicleTelemetry = {
    speed: 0,
    speedKph: 0,
    rpm: 0,
    grounded: true,
    wheelsOnGround: 4,
    nitro: 1,
    upDot: 1,
    landingImpact: 0,
    justLeftGround: false,
  };

  /** Local-space suspension anchor points, FL FR RL RR. */
  private anchors: THREE.Vector3[];

  private steerSmoothed = 0;
  private wasGrounded = true;
  private airborneTime = 0;
  private upsideDownTime = 0;
  private pendingBoost = 0;
  private boostCooldown = 0;

  /* scratch — the update loop allocates nothing */
  private _q = new THREE.Quaternion();
  private _p = new THREE.Vector3();
  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _up = new THREE.Vector3();
  private _linvel = new THREE.Vector3();
  private _angvel = new THREE.Vector3();
  private _anchorWorld = new THREE.Vector3();
  private _tmp = new THREE.Vector3();
  private _tmp2 = new THREE.Vector3();
  private _com = new THREE.Vector3();
  private _rayOrigin = { x: 0, y: 0, z: 0 };
  private _rayDir = { x: 0, y: -1, z: 0 };
  private _ray: RAPIER.Ray;
  private _impulse = { x: 0, y: 0, z: 0 };
  private _point = { x: 0, y: 0, z: 0 };

  constructor(
    private readonly rapier: typeof RAPIER,
    private readonly world: RAPIER.World,
    private body: RAPIER.RigidBody,
    public tuning: VehicleTuning,
  ) {
    const { trackWidth, wheelBase, bodyHalfExtents } = tuning;
    const anchorY = -bodyHalfExtents[1] * 0.4;
    this.anchors = [
      new THREE.Vector3(-trackWidth / 2, anchorY, wheelBase / 2),
      new THREE.Vector3(trackWidth / 2, anchorY, wheelBase / 2),
      new THREE.Vector3(-trackWidth / 2, anchorY, -wheelBase / 2),
      new THREE.Vector3(trackWidth / 2, anchorY, -wheelBase / 2),
    ];
    this._ray = new rapier.Ray(this._rayOrigin, this._rayDir);
    for (const wheel of this.wheels) wheel.travel = tuning.suspensionRest;
  }

  setBody(body: RAPIER.RigidBody) {
    this.body = body;
  }

  get rigidBody(): RAPIER.RigidBody {
    return this.body;
  }

  /** Instant forward kick, used by booster pads. */
  requestBoost(power: number) {
    if (this.boostCooldown > 0) return false;
    this.pendingBoost = power;
    this.boostCooldown = 0.6;
    return true;
  }

  /** How long the truck has been resting on its roof, in seconds. */
  get flippedTime(): number {
    return this.upsideDownTime;
  }

  get airtime(): number {
    return this.airborneTime;
  }

  resetState() {
    this.steerSmoothed = 0;
    this.airborneTime = 0;
    this.upsideDownTime = 0;
    this.pendingBoost = 0;
    this.boostCooldown = 0;
    this.wasGrounded = true;
    this.telemetry.nitro = 1;
    for (const wheel of this.wheels) {
      wheel.travel = this.tuning.suspensionRest;
      wheel.grounded = false;
      wheel.spin = 0;
      wheel.steer = 0;
      wheel.load = 0;
    }
  }

  private applyImpulseAt(vec: THREE.Vector3, point: THREE.Vector3) {
    this._impulse.x = vec.x;
    this._impulse.y = vec.y;
    this._impulse.z = vec.z;
    this._point.x = point.x;
    this._point.y = point.y;
    this._point.z = point.z;
    this.body.applyImpulseAtPoint(this._impulse, this._point, true);
  }

  private applyImpulse(vec: THREE.Vector3) {
    this._impulse.x = vec.x;
    this._impulse.y = vec.y;
    this._impulse.z = vec.z;
    this.body.applyImpulse(this._impulse, true);
  }

  private applyTorqueImpulse(vec: THREE.Vector3) {
    this._impulse.x = vec.x;
    this._impulse.y = vec.y;
    this._impulse.z = vec.z;
    this.body.applyTorqueImpulse(this._impulse, true);
  }

  update(dt: number, input: InputChannel, enabled: boolean) {
    const body = this.body;
    if (!body) return;
    const t = this.tuning;
    const step = Math.min(dt, 1 / 30);

    const rot = body.rotation();
    const pos = body.translation();
    const lv = body.linvel();
    const av = body.angvel();
    const com = body.worldCom();

    this._q.set(rot.x, rot.y, rot.z, rot.w);
    this._p.set(pos.x, pos.y, pos.z);
    this._linvel.set(lv.x, lv.y, lv.z);
    this._angvel.set(av.x, av.y, av.z);
    this._com.set(com.x, com.y, com.z);

    this._fwd.set(0, 0, 1).applyQuaternion(this._q);
    this._right.set(1, 0, 0).applyQuaternion(this._q);
    this._up.set(0, 1, 0).applyQuaternion(this._q);

    const upDot = this._up.y;
    const maxRay = t.suspensionRest + t.wheelRadius;

    /* --------------------------- suspension --------------------------- */
    let groundedCount = 0;
    this._rayDir.x = -this._up.x;
    this._rayDir.y = -this._up.y;
    this._rayDir.z = -this._up.z;

    for (let i = 0; i < 4; i += 1) {
      const wheel = this.wheels[i];
      this._anchorWorld.copy(this.anchors[i]).applyQuaternion(this._q).add(this._p);
      this._rayOrigin.x = this._anchorWorld.x;
      this._rayOrigin.y = this._anchorWorld.y;
      this._rayOrigin.z = this._anchorWorld.z;

      const hit = this.world.castRay(
        this._ray,
        maxRay,
        true,
        this.rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        body,
      );

      if (hit && hit.timeOfImpact <= maxRay) {
        const toi = hit.timeOfImpact;
        const compression = maxRay - toi;
        wheel.grounded = true;
        wheel.travel = Math.max(0, Math.min(t.suspensionRest, toi - t.wheelRadius));
        wheel.load = compression / maxRay;
        groundedCount += 1;

        // Velocity of the chassis at the contact point, projected on the spring axis.
        this._tmp.copy(this._anchorWorld).sub(this._com);
        this._tmp2.copy(this._angvel).cross(this._tmp).add(this._linvel);
        const springVel = this._tmp2.dot(this._up);

        const force = Math.max(
          0,
          t.suspensionStiffness * compression - t.suspensionDamping * springVel,
        );
        this._tmp.copy(this._up).multiplyScalar(force * step);
        this.applyImpulseAt(this._tmp, this._anchorWorld);
      } else {
        wheel.grounded = false;
        wheel.load = 0;
        // Droop back down smoothly so the wheels do not snap in mid-air.
        wheel.travel += (t.suspensionRest - wheel.travel) * Math.min(1, step * 8);
      }
    }

    const grounded = groundedCount > 0;
    const groundRatio = groundedCount / 4;
    const vFwd = this._linvel.dot(this._fwd);
    const vRight = this._linvel.dot(this._right);
    const speed = this._linvel.length();

    /* ---------------------------- steering ---------------------------- */
    const steerTarget = enabled ? input.steer : 0;
    const steerResponse = Math.min(1, step * (grounded ? 9 : 6));
    this.steerSmoothed += (steerTarget - this.steerSmoothed) * steerResponse;

    if (grounded && enabled) {
      // Need some road speed before the truck will rotate — as in a real car.
      const speedFactor = Math.min(1, Math.abs(vFwd) / 6);
      const dirSign = vFwd >= -0.3 ? 1 : -1;
      const handbrakeBonus = input.handbrake ? 1.35 : 1;
      const targetYaw =
        YAW_PER_STEER * this.steerSmoothed * t.steerRate * speedFactor * dirSign * handbrakeBonus;
      const yawInertia =
        (t.mass * (t.bodyHalfExtents[0] * 2 * (t.bodyHalfExtents[0] * 2) + t.wheelBase * t.wheelBase)) /
        12;
      const delta = targetYaw - this._angvel.y;
      this._tmp.set(0, delta * yawInertia * 0.32 * groundRatio, 0);
      this.applyTorqueImpulse(this._tmp);
    }

    /* ------------------------- drive / braking ------------------------ */
    if (grounded && enabled) {
      const throttle = input.throttle;
      const brake = input.brake;

      // Nitro
      let boostFactor = 1;
      if (input.boost && this.telemetry.nitro > 0.02 && throttle > 0.05) {
        this.telemetry.nitro = Math.max(0, this.telemetry.nitro - t.boostDrainPerSecond * step);
        boostFactor = 1.75;
      } else {
        this.telemetry.nitro = Math.min(1, this.telemetry.nitro + t.boostRefillPerSecond * step);
      }

      if (throttle > 0.02) {
        const limit = t.maxSpeed * (boostFactor > 1 ? 1.22 : 1);
        // Hold near-full torque until close to the limit instead of decaying
        // linearly — a linear falloff needs ~55m of run-up to get near top
        // speed, which is longer than most straights in the game.
        const headroom = Math.max(0, 1 - Math.pow(Math.max(0, vFwd) / limit, 2.5));
        const accel = t.engineAccel * throttle * boostFactor * headroom;
        this._tmp.copy(this._fwd).multiplyScalar(accel * t.mass * step * groundRatio);
        this.applyImpulse(this._tmp);
      }

      if (brake > 0.02) {
        if (vFwd > 0.8) {
          // Braking: never reverse the velocity in a single step.
          const decel = Math.min(vFwd / step, t.brakeDecel * brake);
          this._tmp.copy(this._fwd).multiplyScalar(-decel * t.mass * step * groundRatio);
          this.applyImpulse(this._tmp);
        } else {
          const headroom = Math.max(0, 1 - Math.max(0, -vFwd) / t.maxReverseSpeed);
          const accel = t.reverseAccel * brake * headroom;
          this._tmp.copy(this._fwd).multiplyScalar(-accel * t.mass * step * groundRatio);
          this.applyImpulse(this._tmp);
        }
      }

      if (throttle <= 0.02 && brake <= 0.02) {
        // Engine braking / rolling resistance.
        const decel = Math.min(Math.abs(vFwd) / step, 3.2) * Math.sign(vFwd);
        this._tmp.copy(this._fwd).multiplyScalar(-decel * t.mass * step * groundRatio * 0.8);
        this.applyImpulse(this._tmp);
      }

      // Booster pads push the truck past its own top speed. Bleed the excess
      // back off so speed cannot compound across a chain of pads — otherwise a
      // level with several boosters becomes uncontrollable.
      const overspeed = Math.abs(vFwd) - t.maxSpeed;
      if (overspeed > 0.2) {
        const decel = Math.min(overspeed / step, overspeed * 0.8);
        this._tmp.copy(this._fwd).multiplyScalar(-Math.sign(vFwd) * decel * t.mass * step);
        this.applyImpulse(this._tmp);
      }

      if (input.handbrake) {
        const decel = Math.min(Math.abs(vFwd) / step, t.brakeDecel * 0.75) * Math.sign(vFwd);
        this._tmp.copy(this._fwd).multiplyScalar(-decel * t.mass * step * groundRatio);
        this.applyImpulse(this._tmp);
      }

      /* -------------------------- lateral grip ------------------------- */
      const gripRate = input.handbrake ? t.handbrakeGripRate : t.gripRate;
      const latFactor = 1 - Math.exp(-gripRate * step);
      this._tmp.copy(this._right).multiplyScalar(-vRight * latFactor * t.mass * groundRatio);
      this.applyImpulse(this._tmp);

      /* --------------------------- downforce --------------------------- */
      const df = t.downforce * t.mass * Math.min(1, speed / t.maxSpeed) * groundRatio;
      this._tmp.copy(this._up).multiplyScalar(-df * step * 9);
      this.applyImpulse(this._tmp);
    } else if (!grounded) {
      this.telemetry.nitro = Math.min(1, this.telemetry.nitro + t.boostRefillPerSecond * 0.6 * step);
    }

    /* ------------------------- pending boost pad ---------------------- */
    if (this.boostCooldown > 0) this.boostCooldown -= step;
    if (this.pendingBoost > 0) {
      const power = this.pendingBoost;
      this.pendingBoost = 0;
      this._tmp.copy(this._fwd).multiplyScalar(t.mass * 5.5 * power);
      this._tmp.y += t.mass * 0.5 * power;
      this.applyImpulse(this._tmp);
      this.telemetry.nitro = Math.min(1, this.telemetry.nitro + 0.25);
    }

    /* ------------------------- air stabilisation ---------------------- */
    if (!grounded) {
      // The chassis' angular velocity is servo-driven towards "level, plus a
      // little of what the player is asking for", so the truck lands on its
      // wheels by default.
      //
      // This replaced a plain torque-per-input model, which had a nasty flaw:
      // holding the throttle — the obvious thing to do on a jump — kept
      // pitching the nose down for the whole flight, so every big jump ended
      // in a cartwheel. Servoing the rate bounds the rotation instead.
      const inertia = t.mass * 0.9;

      // Axis that rotates the chassis back to level; length is sin(tilt), so
      // the correction naturally eases off as the truck comes level.
      this._tmp.copy(this._up).cross(this._tmp2.set(0, 1, 0));
      this._tmp.multiplyScalar(t.airLevelRate);

      if (enabled) {
        this._tmp.addScaledVector(
          this._right,
          (input.throttle - input.brake) * t.airPitchRate,
        );
        this._tmp.y += YAW_PER_STEER * this.steerSmoothed * t.airYawRate;
      }

      // Drive the current angular velocity towards that target.
      this._tmp.sub(this._angvel).multiplyScalar(inertia * Math.min(1, step * 14));
      this.applyTorqueImpulse(this._tmp);
    }

    /* ----------------------------- anti-roll -------------------------- */
    if (grounded && upDot < 0.995) {
      // torque = up x worldUp rotates the chassis back towards level
      this._tmp.copy(this._up).cross(this._tmp2.set(0, 1, 0));
      this._tmp.multiplyScalar(t.antiRoll * t.mass * 0.06 * step * groundRatio);
      this.applyTorqueImpulse(this._tmp);
    }

    /* ------------------------ wheel visual state ---------------------- */
    const wheelAngularVel = vFwd / Math.max(0.1, t.wheelRadius);
    const spinDelta =
      (grounded ? wheelAngularVel : wheelAngularVel * 0.6 + (enabled ? input.throttle * 6 : 0)) *
      step;
    const steerAngle = YAW_PER_STEER * this.steerSmoothed * t.maxSteerAngle;
    for (let i = 0; i < 4; i += 1) {
      const wheel = this.wheels[i];
      wheel.spin += spinDelta;
      wheel.steer = i < 2 ? steerAngle : 0;
    }

    /* ---------------------------- telemetry --------------------------- */
    const tel = this.telemetry;
    tel.landingImpact = 0;
    tel.justLeftGround = false;

    if (grounded) {
      if (!this.wasGrounded) {
        tel.landingImpact = Math.min(1, Math.abs(this._linvel.y) / 22 + this.airborneTime * 0.25);
      }
      this.airborneTime = 0;
    } else {
      if (this.wasGrounded && speed > 3) tel.justLeftGround = true;
      this.airborneTime += step;
    }
    this.wasGrounded = grounded;

    if (upDot < 0.1 && speed < 2.5) this.upsideDownTime += step;
    else this.upsideDownTime = 0;

    tel.speed = vFwd;
    tel.speedKph = Math.abs(vFwd) * 3.6;
    tel.rpm = Math.min(
      1,
      Math.abs(vFwd) / t.maxSpeed + (enabled ? input.throttle * 0.25 : 0) * (grounded ? 1 : 1.4),
    );
    tel.grounded = grounded;
    tel.wheelsOnGround = groundedCount;
    tel.upDot = upDot;
  }

  /** Teleport the truck to a checkpoint, upright and stationary. */
  respawnAt(position: THREE.Vector3, yaw: number) {
    const body = this.body;
    if (!body) return;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
    body.setTranslation({ x: position.x, y: position.y, z: position.z }, true);
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.resetState();
  }
}
