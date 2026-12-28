import {
  BodyPoseOffsets,
  EightServoAngles,
  GaitParameters,
  GaitType,
  IKResult,
  LEG_IDS,
  LegId,
  LegPhaseState,
  MovementCommand,
  RobotActionType,
  RobotConfig,
  RobotStateSnapshot,
  SERVO_IDS,
  ServoId,
  Vec2,
} from '../../types/robotics';
import { clamp, radToDeg, wrapPhase } from '../../utils/math';
import {
  computeStanceFootPosition,
  createDefaultGaitConfigs,
  scheduleAllLegs,
} from '../gait/gaitScheduler';
import { allServosToMathAngles, servoAngleToMathAngle } from '../hardware/servoMapper';
import { compute2DOFFKDeg } from '../kinematics/forwardKinematics';
import { solve2DOFIK } from '../kinematics/inverseKinematics';
import { getLegServoIds } from '../kinematics/robotGeometry';
import { applySpeedLimit, checkServoLimits } from '../safety/jointLimits';
import { getActionPoseTargets, solvePoseToServos } from './actionController';
import {
  ServoTransition,
  createIdleTransition,
  startServoTransition,
  stepServoTransition,
} from './trajectoryPlanner';

/**
 * Central Motion Controller for QUAD-X (8-DOF).
 *
 * Pipeline per simulation tick:
 *   1. Receive user movement command / discrete action
 *   2. Select gait & advance global phase
 *   3. Compute 4 leg phases & sagittal-plane foot targets (x, z)
 *   4. Run genuine 2-DOF IK separately for all 4 legs
 *   5. Validate all 8 joint angles against mechanical limits
 *   6. Apply smooth interpolation & speed-rate limiting
 *   7. Output snapshot for 3D simulation & optional ESP32 WebSocket TX
 */
export class MotionController {
  private config: RobotConfig;
  private gaitConfigs: Record<GaitType, GaitParameters>;
  private activeGait: GaitType = 'TROT';
  private activeAction: RobotActionType = 'STAND';
  private movementCommand: MovementCommand = 'IDLE';
  private isWalking = false;
  private manualOverride = false;
  private gaitCyclePhase = 0;
  private bodyOffsets: BodyPoseOffsets = { heightDeltaMm: 0, shiftXMm: 0, pitchDeg: 0 };
  private currentServoAngles: EightServoAngles;
  private targetServoAngles: EightServoAngles;
  private footTargets: Record<LegId, Vec2>;
  private ikResults: Record<LegId, IKResult>;
  private legPhases: Record<LegId, LegPhaseState>;
  private transition: ServoTransition;
  private emergencyStopped = false;
  private lastError: string | null = null;
  private standUpQueue: { target: EightServoAngles; durationMs: number } | null = null;

  constructor(initialConfig: RobotConfig) {
    this.config = initialConfig;
    this.gaitConfigs = createDefaultGaitConfigs();

    const standPose = getActionPoseTargets('STAND', initialConfig);
    this.footTargets = standPose.footTargets;
    this.ikResults = this.solveAllIK(this.footTargets);

    const initialServos = this.extractServosOrFallback(this.ikResults);
    this.currentServoAngles = { ...initialServos };
    this.targetServoAngles = { ...initialServos };
    this.transition = createIdleTransition(initialServos);
    this.legPhases = scheduleAllLegs(
      0,
      this.gaitConfigs[this.activeGait],
      'IDLE',
      this.config,
      this.bodyOffsets
    );
  }

  private solveAllIK(targets: Record<LegId, Vec2>): Record<LegId, IKResult> {
    const out = {} as Record<LegId, IKResult>;
    for (const legId of LEG_IDS) {
      const { hipId, kneeId } = getLegServoIds(legId);
      out[legId] = solve2DOFIK(
        this.config.legs[legId],
        targets[legId],
        this.config.servos[hipId],
        this.config.servos[kneeId]
      );
    }
    return out;
  }

  private extractServosOrFallback(ik: Record<LegId, IKResult>): EightServoAngles {
    const out = {} as EightServoAngles;
    for (const legId of LEG_IDS) {
      const { hipId, kneeId } = getLegServoIds(legId);
      const res = ik[legId];
      out[hipId] = res.servoAngles
        ? checkServoLimits(res.servoAngles.hipServoDeg, this.config.servos[hipId]).clampedValue
        : 90;
      out[kneeId] = res.servoAngles
        ? checkServoLimits(res.servoAngles.kneeServoDeg, this.config.servos[kneeId]).clampedValue
        : 90;
    }
    return out;
  }

  public updateConfig(nextConfig: RobotConfig): void {
    this.config = nextConfig;
    // Re-evaluate IK results so diagnostics reflect new link lengths, limits, or offsets
    if (!this.manualOverride && !this.isWalking) {
      this.ikResults = this.solveAllIK(this.footTargets);
    }
  }

  public getGaitConfigs(): Record<GaitType, GaitParameters> {
    return this.gaitConfigs;
  }

  public updateGaitConfig(type: GaitType, patch: Partial<GaitParameters>): void {
    this.gaitConfigs[type] = {
      ...this.gaitConfigs[type],
      ...patch,
      phaseOffsets: patch.phaseOffsets
        ? { ...this.gaitConfigs[type].phaseOffsets, ...patch.phaseOffsets }
        : { ...this.gaitConfigs[type].phaseOffsets },
    };
  }

  public setActiveGait(type: GaitType): void {
    this.activeGait = type;
  }

  public setEmergencyStop(active: boolean): void {
    this.emergencyStopped = active;
    if (active) {
      this.isWalking = false;
      this.movementCommand = 'STOP';
      this.transition = createIdleTransition(this.currentServoAngles);
      this.targetServoAngles = { ...this.currentServoAngles };
      this.standUpQueue = null;
      this.lastError = 'Emergency Stop active — all motion halted.';
    } else if (this.lastError?.startsWith('Emergency Stop')) {
      this.lastError = null;
    }
  }

  public setMovementCommand(cmd: MovementCommand): { accepted: boolean; error?: string } {
    if (this.emergencyStopped) {
      return { accepted: false, error: 'Emergency Stop is active. Reset E-Stop first.' };
    }

    if (cmd === 'IDLE' || cmd === 'STOP') {
      this.movementCommand = 'IDLE';
      this.isWalking = false;
      this.activeAction = 'STOP';
      // Smoothly return to current body-offset neutral stance
      const neutralFeet = this.computeNeutralFeet();
      const solved = solvePoseToServos(neutralFeet, this.config);
      if (solved.valid && solved.servos) {
        this.footTargets = neutralFeet;
        this.targetServoAngles = solved.servos;
        this.transition = startServoTransition(this.currentServoAngles, solved.servos, 320);
        this.ikResults = this.solveAllIK(neutralFeet);
      }
      return { accepted: true };
    }

    this.manualOverride = false;
    this.movementCommand = cmd;
    this.isWalking = true;
    this.transition = createIdleTransition(this.currentServoAngles);
    this.standUpQueue = null;
    this.lastError = null;

    if (cmd === 'TURN_LEFT') this.activeAction = 'TURN_LEFT';
    else if (cmd === 'TURN_RIGHT') this.activeAction = 'TURN_RIGHT';
    else if (this.activeGait === 'TROT') this.activeAction = 'TROT';
    else this.activeAction = 'WALK';

    return { accepted: true };
  }

  public triggerAction(action: RobotActionType): { accepted: boolean; error?: string } {
    if (this.emergencyStopped) {
      return { accepted: false, error: 'Emergency Stop is active. Reset E-Stop first.' };
    }

    if (action === 'WALK') {
      if (this.activeGait === 'TROT') this.activeGait = 'CRAWL';
      return this.setMovementCommand('FORWARD');
    }
    if (action === 'TROT') {
      this.activeGait = 'TROT';
      return this.setMovementCommand('FORWARD');
    }
    if (action === 'TURN_LEFT') return this.setMovementCommand('TURN_LEFT');
    if (action === 'TURN_RIGHT') return this.setMovementCommand('TURN_RIGHT');
    if (action === 'STOP') return this.setMovementCommand('STOP');

    // Discrete posture actions (STAND, SIT, LIE_DOWN, STAND_UP, RESET)
    this.isWalking = false;
    this.movementCommand = 'IDLE';
    this.manualOverride = false;
    this.standUpQueue = null;

    if (action === 'RESET') {
      this.bodyOffsets = { heightDeltaMm: 0, shiftXMm: 0, pitchDeg: 0 };
      this.gaitCyclePhase = 0;
    }

    const pose = getActionPoseTargets(action, this.config);
    const solved = solvePoseToServos(pose.footTargets, this.config);
    if (!solved.valid || !solved.servos) {
      const msg = solved.errors.join(' | ');
      this.lastError = msg;
      return { accepted: false, error: msg };
    }

    // Two-stage smooth STAND_UP: tuck feet evenly first if coming from lying/sitting
    if (action === 'STAND_UP') {
      const tuckZ = -Math.max(76, this.config.body.minStandHeight + 12);
      const tuckFeet: Record<LegId, Vec2> = {
        FL: { x: 0, z: tuckZ },
        FR: { x: 0, z: tuckZ },
        RL: { x: 0, z: tuckZ },
        RR: { x: 0, z: tuckZ },
      };
      const tuckSolved = solvePoseToServos(tuckFeet, this.config);
      if (tuckSolved.valid && tuckSolved.servos) {
        this.transition = startServoTransition(this.currentServoAngles, tuckSolved.servos, 380);
        this.standUpQueue = { target: solved.servos, durationMs: pose.durationMs };
      } else {
        this.transition = startServoTransition(this.currentServoAngles, solved.servos, pose.durationMs);
      }
    } else {
      this.transition = startServoTransition(this.currentServoAngles, solved.servos, pose.durationMs);
    }

    this.activeAction = action;
    this.bodyOffsets = { ...pose.bodyOffsets };
    this.footTargets = pose.footTargets;
    this.ikResults = this.solveAllIK(pose.footTargets);
    this.targetServoAngles = solved.servos;
    this.lastError = null;
    return { accepted: true };
  }

  public setBodyOffsets(patch: Partial<BodyPoseOffsets>): { accepted: boolean; error?: string } {
    if (this.emergencyStopped) {
      return { accepted: false, error: 'Emergency Stop is active.' };
    }

    const next: BodyPoseOffsets = {
      heightDeltaMm: clamp(
        patch.heightDeltaMm ?? this.bodyOffsets.heightDeltaMm,
        this.config.body.minStandHeight - this.config.body.defaultStandHeight,
        this.config.body.maxStandHeight - this.config.body.defaultStandHeight
      ),
      shiftXMm: clamp(patch.shiftXMm ?? this.bodyOffsets.shiftXMm, -45, 45),
      pitchDeg: clamp(patch.pitchDeg ?? this.bodyOffsets.pitchDeg, -16, 16),
    };

    const nextFeet: Record<LegId, Vec2> = {
      FL: computeStanceFootPosition('FL', this.config, next),
      FR: computeStanceFootPosition('FR', this.config, next),
      RL: computeStanceFootPosition('RL', this.config, next),
      RR: computeStanceFootPosition('RR', this.config, next),
    };

    const solved = solvePoseToServos(nextFeet, this.config);
    if (!solved.valid || !solved.servos) {
      const msg = solved.errors.join(' | ');
      this.lastError = msg;
      return { accepted: false, error: msg };
    }

    this.bodyOffsets = next;
    this.manualOverride = false;
    this.footTargets = nextFeet;
    this.ikResults = this.solveAllIK(nextFeet);
    this.targetServoAngles = solved.servos;
    if (!this.isWalking) {
      this.transition = startServoTransition(this.currentServoAngles, solved.servos, 240);
    }
    this.lastError = null;
    return { accepted: true };
  }

  /** Directly commands a single servo (used in Knee & Hip Control and Calibration tabs). */
  public setSingleServoTarget(
    servoId: ServoId,
    servoAngleDeg: number
  ): { accepted: boolean; error?: string } {
    if (this.emergencyStopped) {
      return { accepted: false, error: 'Emergency Stop is active.' };
    }
    const cfg = this.config.servos[servoId];
    const check = checkServoLimits(servoAngleDeg, cfg);
    if (!check.withinLimits) {
      const err = `${servoId}: ${servoAngleDeg.toFixed(1)}° rejected — outside mechanical limits [${cfg.minServoDeg}°, ${cfg.maxServoDeg}°].`;
      this.lastError = err;
      return { accepted: false, error: err };
    }

    this.isWalking = false;
    this.movementCommand = 'IDLE';
    this.manualOverride = true;
    this.standUpQueue = null;
    this.transition = createIdleTransition(this.currentServoAngles);
    this.targetServoAngles = {
      ...this.targetServoAngles,
      [servoId]: check.clampedValue,
    };

    // Update FK foot position readout for that leg immediately
    const legId = cfg.legId;
    const { hipId, kneeId } = getLegServoIds(legId);
    const q1 = servoAngleToMathAngle(this.targetServoAngles[hipId], this.config.servos[hipId]);
    const q2 = servoAngleToMathAngle(this.targetServoAngles[kneeId], this.config.servos[kneeId]);
    const fk = compute2DOFFKDeg(this.config.legs[legId], q1, q2);
    this.footTargets = { ...this.footTargets, [legId]: fk.foot };
    this.ikResults = this.solveAllIK(this.footTargets);
    this.lastError = null;
    return { accepted: true };
  }

  /** Applies an IK target directly for a single leg (used in Inverse Kinematics tab). */
  public applyLegIKTarget(legId: LegId, target: Vec2): { accepted: boolean; result: IKResult } {
    const { hipId, kneeId } = getLegServoIds(legId);
    const result = solve2DOFIK(
      this.config.legs[legId],
      target,
      this.config.servos[hipId],
      this.config.servos[kneeId]
    );
    if (this.emergencyStopped) {
      this.lastError = 'Emergency Stop is active.';
      return { accepted: false, result };
    }
    if (!result.valid || !result.servoAngles) {
      this.lastError = result.error ?? `${legId}: IK target invalid.`;
      this.ikResults = { ...this.ikResults, [legId]: result };
      return { accepted: false, result };
    }

    this.isWalking = false;
    this.movementCommand = 'IDLE';
    this.manualOverride = true;
    this.standUpQueue = null;
    this.footTargets = { ...this.footTargets, [legId]: target };
    this.ikResults = { ...this.ikResults, [legId]: result };
    const nextTargets: EightServoAngles = {
      ...this.targetServoAngles,
      [hipId]: result.servoAngles.hipServoDeg,
      [kneeId]: result.servoAngles.kneeServoDeg,
    };
    this.targetServoAngles = nextTargets;
    this.transition = startServoTransition(this.currentServoAngles, nextTargets, 260);
    this.lastError = null;
    return { accepted: true, result };
  }

  /** Applies live servo feedback angles coming back from ESP32 hardware. */
  public ingestHardwareFeedback(feedback: Partial<EightServoAngles>): void {
    for (const id of SERVO_IDS) {
      const val = feedback[id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        this.currentServoAngles[id] = val;
      }
    }
  }

  private computeNeutralFeet(): Record<LegId, Vec2> {
    return {
      FL: computeStanceFootPosition('FL', this.config, this.bodyOffsets),
      FR: computeStanceFootPosition('FR', this.config, this.bodyOffsets),
      RL: computeStanceFootPosition('RL', this.config, this.bodyOffsets),
      RR: computeStanceFootPosition('RR', this.config, this.bodyOffsets),
    };
  }

  /** Advances the motion controller by dtSec seconds and returns a fresh state snapshot. */
  public step(dtSec: number): RobotStateSnapshot {
    const safeDt = clamp(dtSec, 0.001, 0.1);
    const dtMs = safeDt * 1000;
    const maxSpeed = this.config.safety.maxServoSpeedDegPerSec;

    if (!this.emergencyStopped) {
      if (this.isWalking && this.movementCommand !== 'IDLE' && this.movementCommand !== 'STOP') {
        const gait = this.gaitConfigs[this.activeGait];
        const freq = clamp(gait.frequencyHz * gait.speedMultiplier, 0.1, 3.2);
        this.gaitCyclePhase = wrapPhase(this.gaitCyclePhase + freq * safeDt);

        const phases = scheduleAllLegs(
          this.gaitCyclePhase,
          gait,
          this.movementCommand,
          this.config,
          this.bodyOffsets
        );
        this.legPhases = phases;

        const nextFeet: Record<LegId, Vec2> = {
          FL: phases.FL.footTarget,
          FR: phases.FR.footTarget,
          RL: phases.RL.footTarget,
          RR: phases.RR.footTarget,
        };
        const ikMap = this.solveAllIK(nextFeet);
        this.ikResults = ikMap;

        const invalidErrors: string[] = [];
        const nextServos = { ...this.targetServoAngles };
        for (const legId of LEG_IDS) {
          const res = ikMap[legId];
          if (!res.valid || !res.servoAngles) {
            invalidErrors.push(res.error ?? `${legId}: IK failure during gait`);
          } else {
            const { hipId, kneeId } = getLegServoIds(legId);
            nextServos[hipId] = res.servoAngles.hipServoDeg;
            nextServos[kneeId] = res.servoAngles.kneeServoDeg;
          }
        }

        if (invalidErrors.length > 0) {
          this.lastError = `Gait halted — ${invalidErrors[0]}`;
          this.isWalking = false;
          this.movementCommand = 'STOP';
        } else {
          this.footTargets = nextFeet;
          this.targetServoAngles = nextServos;
          this.lastError = null;
          for (const id of SERVO_IDS) {
            this.currentServoAngles[id] = applySpeedLimit(
              this.currentServoAngles[id],
              this.targetServoAngles[id],
              maxSpeed,
              safeDt
            );
          }
        }
      } else if (this.transition.active) {
        const stepped = stepServoTransition(this.transition, dtMs);
        this.transition = stepped.transition;
        for (const id of SERVO_IDS) {
          this.currentServoAngles[id] = applySpeedLimit(
            this.currentServoAngles[id],
            stepped.angles[id],
            maxSpeed,
            safeDt
          );
        }
        if (stepped.completed && this.standUpQueue) {
          const queued = this.standUpQueue;
          this.standUpQueue = null;
          this.transition = startServoTransition(
            this.currentServoAngles,
            queued.target,
            queued.durationMs
          );
        }
      } else {
        // Track manual slider / static targets smoothly with speed limiting
        for (const id of SERVO_IDS) {
          this.currentServoAngles[id] = applySpeedLimit(
            this.currentServoAngles[id],
            this.targetServoAngles[id],
            maxSpeed,
            safeDt
          );
        }
      }
    }

    const currentMathAngles = allServosToMathAngles(this.currentServoAngles, this.config);
    const targetMathAngles = allServosToMathAngles(this.targetServoAngles, this.config);

    // Estimate chassis pitch angle from actual FK foot vertical difference (front vs rear)
    const flFk = compute2DOFFKDeg(
      this.config.legs.FL,
      currentMathAngles.FL.q1Deg,
      currentMathAngles.FL.q2Deg
    );
    const frFk = compute2DOFFKDeg(
      this.config.legs.FR,
      currentMathAngles.FR.q1Deg,
      currentMathAngles.FR.q2Deg
    );
    const rlFk = compute2DOFFKDeg(
      this.config.legs.RL,
      currentMathAngles.RL.q1Deg,
      currentMathAngles.RL.q2Deg
    );
    const rrFk = compute2DOFFKDeg(
      this.config.legs.RR,
      currentMathAngles.RR.q1Deg,
      currentMathAngles.RR.q2Deg
    );
    const frontAvgZ = (flFk.foot.z + frFk.foot.z) / 2;
    const rearAvgZ = (rlFk.foot.z + rrFk.foot.z) / 2;
    const wheelbase = Math.max(40, this.config.legs.FL.hipMount.x - this.config.legs.RL.hipMount.x);
    // Front foot further below hip (more negative) => nose higher (+pitchDeg)
    const estimatedBodyPitchDeg = radToDeg(Math.atan2(rearAvgZ - frontAvgZ, wheelbase));

    return {
      currentServoAngles: { ...this.currentServoAngles },
      targetServoAngles: { ...this.targetServoAngles },
      currentMathAngles,
      targetMathAngles,
      footTargets: {
        FL: { ...this.footTargets.FL },
        FR: { ...this.footTargets.FR },
        RL: { ...this.footTargets.RL },
        RR: { ...this.footTargets.RR },
      },
      ikResults: {
        FL: this.ikResults.FL,
        FR: this.ikResults.FR,
        RL: this.ikResults.RL,
        RR: this.ikResults.RR,
      },
      legPhases: {
        FL: { ...this.legPhases.FL },
        FR: { ...this.legPhases.FR },
        RL: { ...this.legPhases.RL },
        RR: { ...this.legPhases.RR },
      },
      gaitCyclePhase: this.gaitCyclePhase,
      movementCommand: this.movementCommand,
      activeAction: this.activeAction,
      activeGait: this.activeGait,
      isWalking: this.isWalking,
      isTransitioning: this.transition.active,
      estimatedBodyPitchDeg,
      bodyOffsets: { ...this.bodyOffsets },
      manualOverride: this.manualOverride,
      lastError: this.lastError,
      timestamp: Date.now(),
    };
  }
}
