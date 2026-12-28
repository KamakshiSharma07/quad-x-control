import { describe, expect, it } from 'vitest';
import { DEFAULT_ROBOT_CONFIG, cloneRobotConfig } from '../kinematics/robotGeometry';
import { compute2DOFFKDeg } from '../kinematics/forwardKinematics';
import { solve2DOFIK } from '../kinematics/inverseKinematics';
import { mathAngleToServoAngle, servoAngleToMathAngle } from '../hardware/servoMapper';
import { validateServoCommand } from '../safety/commandValidator';
import { checkServoLimits } from '../safety/jointLimits';
import { createDefaultGaitConfigs, scheduleAllLegs } from '../gait/gaitScheduler';
import { MotionController } from '../motion/motionController';
import { parseInboundMessage } from '../hardware/communicationProtocol';
import { LEG_IDS, SERVO_IDS } from '../../types/robotics';

describe('QUAD-X 8-DOF Robotics Engine', () => {
  it('enforces strictly 4 legs and 8 servos (no 12-DOF third joint)', () => {
    expect(LEG_IDS).toEqual(['FL', 'FR', 'RL', 'RR']);
    expect(SERVO_IDS).toHaveLength(8);
    expect(SERVO_IDS.every((id) => id.endsWith('_HIP') || id.endsWith('_KNEE'))).toBe(true);
  });

  it('2-DOF IK and FK are exact mathematical inverses (both backward & forward knees)', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);

    // Test backward knee (default)
    const target = { x: 18, z: -135 };
    const ikBack = solve2DOFIK(cfg.legs.FL, target, cfg.servos.FL_HIP, cfg.servos.FL_KNEE);
    expect(ikBack.reachable).toBe(true);
    expect(ikBack.valid).toBe(true);
    expect(ikBack.angles!.q2Deg).toBeGreaterThan(0);

    const fkBack = compute2DOFFKDeg(cfg.legs.FL, ikBack.angles!.q1Deg, ikBack.angles!.q2Deg);
    expect(fkBack.foot.x).toBeCloseTo(target.x, 4);
    expect(fkBack.foot.z).toBeCloseTo(target.z, 4);

    // Test forward knee bend configuration
    cfg.legs.FL.kneeBendDirection = 'forward';
    const ikFwd = solve2DOFIK(cfg.legs.FL, target, cfg.servos.FL_HIP, cfg.servos.FL_KNEE);
    expect(ikFwd.reachable).toBe(true);
    expect(ikFwd.angles!.q2Deg).toBeLessThan(0);

    const fkFwd = compute2DOFFKDeg(cfg.legs.FL, ikFwd.angles!.q1Deg, ikFwd.angles!.q2Deg);
    expect(fkFwd.foot.x).toBeCloseTo(target.x, 4);
    expect(fkFwd.foot.z).toBeCloseTo(target.z, 4);
  });

  it('rejects unreachable IK targets outside max reach or inside dead-zone', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    const tooFar = solve2DOFIK(cfg.legs.FR, { x: 0, z: -260 }, cfg.servos.FR_HIP, cfg.servos.FR_KNEE);
    expect(tooFar.reachable).toBe(false);
    expect(tooFar.valid).toBe(false);
    expect(tooFar.error).toContain('Unreachable');

    const tooClose = solve2DOFIK(cfg.legs.FR, { x: 0, z: -1 }, cfg.servos.FR_HIP, cfg.servos.FR_KNEE);
    expect(tooClose.reachable).toBe(false);
    expect(tooClose.valid).toBe(false);
  });

  it('maps math <-> servo angles bidirectionally with mirrored direction and zero offsets', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    cfg.servos.FR_HIP.zeroOffsetDeg = 4.5;
    const mathIn = -118.25;
    const servoOut = mathAngleToServoAngle(mathIn, cfg.servos.FR_HIP);
    const roundTrip = servoAngleToMathAngle(servoOut, cfg.servos.FR_HIP);
    expect(roundTrip).toBeCloseTo(mathIn, 6);
    expect(cfg.servos.FL_HIP.direction).toBe(1);
    expect(cfg.servos.FR_HIP.direction).toBe(-1);
  });

  it('enforces mechanical joint limits and command validation', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    expect(checkServoLimits(179, cfg.servos.FL_HIP).withinLimits).toBe(false);
    expect(checkServoLimits(90, cfg.servos.FL_HIP).withinLimits).toBe(true);

    const validAngles = {
      FL_HIP: 90,
      FL_KNEE: 90,
      FR_HIP: 90,
      FR_KNEE: 90,
      RL_HIP: 90,
      RL_KNEE: 90,
      RR_HIP: 90,
      RR_KNEE: 90,
    };

    expect(validateServoCommand(validAngles, cfg, false).valid).toBe(true);
    // Blocked when E-Stop active
    expect(validateServoCommand(validAngles, cfg, true).valid).toBe(false);
    // Blocked when any servo exceeds limits
    expect(
      validateServoCommand({ ...validAngles, RR_KNEE: 178 }, cfg, false).valid
    ).toBe(false);
    // Blocked when NaN
    expect(
      validateServoCommand({ ...validAngles, FL_HIP: NaN }, cfg, false).valid
    ).toBe(false);
  });

  it('crawl gait lifts strictly 1 leg at a time (3 grounded in support)', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    const crawl = createDefaultGaitConfigs().CRAWL;
    for (let i = 0; i < 40; i++) {
      const phase = i / 40;
      const states = scheduleAllLegs(phase, crawl, 'FORWARD', cfg, {
        heightDeltaMm: 0,
        shiftXMm: 0,
        pitchDeg: 0,
      });
      const swinging = LEG_IDS.filter((id) => states[id].isSwing);
      expect(swinging.length).toBeLessThanOrEqual(1);
    }
  });

  it('trot gait synchronizes diagonal pairs (FL+RR and FR+RL)', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    const trot = createDefaultGaitConfigs().TROT;
    const states = scheduleAllLegs(0.1, trot, 'FORWARD', cfg, {
      heightDeltaMm: 0,
      shiftXMm: 0,
      pitchDeg: 0,
    });
    expect(states.FL.isSwing).toBe(true);
    expect(states.RR.isSwing).toBe(true);
    expect(states.FR.isSwing).toBe(false);
    expect(states.RL.isSwing).toBe(false);
    expect(states.FL.footTarget.z).toBeCloseTo(states.RR.footTarget.z, 5);
  });

  it('pace gait synchronizes lateral pairs (FL+RL and FR+RR)', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    const pace = createDefaultGaitConfigs().PACE;
    const states = scheduleAllLegs(0.1, pace, 'FORWARD', cfg, {
      heightDeltaMm: 0,
      shiftXMm: 0,
      pitchDeg: 0,
    });
    expect(states.FL.isSwing).toBe(true);
    expect(states.RL.isSwing).toBe(true);
    expect(states.FR.isSwing).toBe(false);
    expect(states.RR.isSwing).toBe(false);
  });

  it('central motion controller handles Stand, Sit, Lie Down, Stand Up, individual servos, and E-Stop', () => {
    const cfg = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    const ctrl = new MotionController(cfg);

    // Stand -> Sit smoothly moves rear legs higher (more folded) than front legs
    expect(ctrl.triggerAction('SIT').accepted).toBe(true);
    let snap = ctrl.step(0.05);
    for (let i = 0; i < 30; i++) snap = ctrl.step(0.05);
    expect(snap.estimatedBodyPitchDeg).toBeGreaterThan(5);

    // Stand Up returns to level
    expect(ctrl.triggerAction('STAND_UP').accepted).toBe(true);
    for (let i = 0; i < 40; i++) snap = ctrl.step(0.05);
    expect(Math.abs(snap.estimatedBodyPitchDeg)).toBeLessThan(1.5);

    // Individual servo control respects mechanical limits
    expect(ctrl.setSingleServoTarget('FL_KNEE', 105).accepted).toBe(true);
    expect(ctrl.setSingleServoTarget('FL_KNEE', 179).accepted).toBe(false);

    // Lie down executes cleanly
    expect(ctrl.triggerAction('LIE_DOWN').accepted).toBe(true);
    for (let i = 0; i < 30; i++) snap = ctrl.step(0.05);
    expect(snap.activeAction).toBe('LIE_DOWN');

    // E-Stop halts motion and blocks new commands
    ctrl.setEmergencyStop(true);
    expect(ctrl.triggerAction('TROT').accepted).toBe(false);
    expect(ctrl.setMovementCommand('FORWARD').accepted).toBe(false);
    expect(ctrl.setSingleServoTarget('FR_HIP', 90).accepted).toBe(false);
  });

  it('parses valid ESP32 WebSocket messages and rejects malformed packets', () => {
    expect(parseInboundMessage('not-json')).toBeNull();
    expect(parseInboundMessage('{"foo":"bar"}')).toBeNull();
    const ok = parseInboundMessage('{"type":"TELEMETRY","batteryVoltage":7.9}');
    expect(ok).not.toBeNull();
    expect(ok?.type).toBe('TELEMETRY');
  });
});
