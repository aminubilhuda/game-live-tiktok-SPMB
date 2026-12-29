import { IMPACT } from "./parade-sounds";
import * as THREE from "three";
import {
  createAmbulanceMesh,
  createGiantCannonMesh,
  createGuruBkMesh,
  createHeroOfficerMesh,
  createIronCageMesh,
  createKintonCloudMesh,
  createLightningStormRig,
  createOjolScooterMesh,
  createUfoMesh,
  type ChibiStudentParts,
} from "./three-helpers";
import type { RejectionStyle } from "./types";

const smooth = THREE.MathUtils.smoothstep;
const floor = 0.1;
const depth = 4.5;

// Each rejected student owns their props. The clock starts after their name has appeared.
export function paradeExit(
  scene: THREE.Group,
  toon: THREE.DataTexture,
  actor: ChibiStudentParts,
  x: number,
  style: RejectionStyle,
) {
  const props = new THREE.Group();
  props.visible = false;
  scene.add(props);
  const dir = x > 0 ? -1 : 1;
  const root = actor.root;
  const target = new THREE.Vector3();
  let dispose = () => {};
  let animate: (t: number) => void;

  function sprint(t: number) {
    const step = Math.sin(t * 22);
    actor.leftLeg.rotation.x = step * 1.08;
    actor.rightLeg.rotation.x = -step * 1.08;
    actor.leftArm.rotation.set(-step * 1.22, 0, 0.36);
    actor.rightArm.rotation.set(step * 1.22, 0, -0.36);
    root.rotation.x = 0.25;
    root.position.y += Math.abs(step) * 0.18;
  }

  switch (style) {
    case "gurubk": {
      const bk = createGuruBkMesh(toon);
      props.add(bk.group);
      dispose = bk.dispose;
      bk.group.visible = true;
      bk.group.scale.setScalar(1.1);
      const path = (t: number) =>
        x + dir * (t < 0 ? t * 1.1 : 2.9 * t + 0.24 * Math.sin(6 * t));
      animate = (t) => {
        const run = Math.max(0, t - 0.23);
        const follow = run - 0.46;
        const step = Math.sin(t * 19);
        bk.group.position.set(
          path(follow),
          floor + Math.abs(step) * 0.14,
          depth + 1.95 * follow - 2.6 * (1 - smooth(t, 0, 0.44)),
        );
        bk.group.rotation.y = dir * smooth(t, 0, 0.46) * 1.04;
        bk.bodyGroup.rotation.x = 0.18;
        bk.leftLeg.rotation.x = step;
        bk.rightLeg.rotation.x = -step;
        bk.leftArm.rotation.x = -0.6 - step * 0.8;
        bk.rightArm.rotation.x = -1.2 + step * 0.44;
        bk.broomPivot.rotation.z = 0.65 * Math.sin(12 * t);
        bk.angerVein.scale.setScalar(1 + 0.28 * Math.sin(t * 14));
        root.position.set(path(run), floor, depth + 1.95 * run);
        root.rotation.y = dir * smooth(t, 0, 0.3) * 1.02;
        actor.head.rotation.y = -dir * (0.35 + 0.55 * Math.sin(t * 7));
        sprint(t);
      };
      break;
    }
    case "lightning": {
      const storm = createLightningStormRig(toon);
      props.add(storm.group);
      storm.group.visible = true;
      storm.group.position.set(x, floor, depth - 0.17);
      let charred = false;
      animate = (t) => {
        const zap = t >= 0.65 && t < 1.12;
        storm.cloudGroup.scale.setScalar(
          smooth(t, 0, 0.29) * (1 - smooth(t, 1, 1.4)),
        );
        storm.cloudFlashMat.opacity = zap ? 0.78 : 0.12;
        storm.boltGroup.visible = zap;
        storm.boltGroup.rotation.y = 0.21 * Math.sin(t * 34);
        storm.beamAuraMat.opacity = 0.26;
        storm.shockRing.scale.setScalar(0.25 + smooth(t, 0.65, 1.14));
        storm.shockRingMat.opacity = zap ? 0.7 : 0;
        storm.scorchMat.opacity = t > 0.65 ? 0.6 * (1 - smooth(t, 1.5, 2)) : 0;
        actor.head.rotation.x = -0.36 * (1 - smooth(t, 0.34, 0.55));
        if (zap) {
          actor.setElectrocuted(true, t < 0.85);
          root.position.y += 0.23 + 0.08 * Math.sin(t * 44);
          root.rotation.z = Math.sin(t * 38) * 0.19;
        } else if (t >= 1.12) {
          if (!charred) {
            actor.setCharred(true);
            charred = true;
          }
          const run = smooth(t, 1.22, 2);
          root.position.x += dir * run * 4.8;
          root.position.z += run * 3;
          root.rotation.set(0, dir * run * 1.35, 0);
          sprint(t);
        }
      };
      break;
    }
    case "cannon": {
      const gun = createGiantCannonMesh(toon);
      gun.group.visible = true;
      gun.group.rotation.y = dir < 0 ? Math.PI : 0;
      gun.barrelGroup.rotation.z = 1.04;
      const flare = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.55),
        new THREE.MeshBasicMaterial({ color: 0xffdd55 }),
      );
      props.add(gun.group, flare);
      animate = (t) => {
        const load = smooth(t, 0.14, 0.85);
        const flight = Math.max(0, t - 1.15);
        gun.group.scale.setScalar(
          smooth(t, 0, 0.35) * (1 - smooth(t, 1.54, 1.99)),
        );
        gun.group.position.set(
          x - dir * (0.5 + 0.37 * Math.sin(Math.PI * smooth(flight, 0, 0.32))),
          floor,
          depth + 0.26,
        );
        gun.fuseSpark.visible = flight === 0;
        gun.fuseSpark.scale.setScalar(1.6 + 0.55 * Math.sin(32 * t));
        gun.muzzlePoint.getWorldPosition(target);
        flare.position.copy(target);
        flare.scale.setScalar(Math.sin(Math.PI * smooth(flight, 0, 0.26)));
        root.position.lerp(target, load);
        root.position.y +=
          Math.sin(Math.PI * load) * 1.6 -
          0.55 * load +
          flight * (10 - 4 * flight);
        root.position.x += dir * flight * 5.7;
        root.scale.setScalar(
          1.12 - 0.54 * load + 0.42 * smooth(flight, 0, 0.18),
        );
        root.rotation.z = -dir * (load * 0.5 + flight * 8);
      };
      break;
    }
    case "kick": {
      const officer = createHeroOfficerMesh(toon, "Panitia", "", 0);
      props.add(officer.root);
      officer.applyPersonality(2, "#286879");
      officer.emotionSprite.visible =
        officer.badgeSprite.visible =
        officer.stampProp.visible =
          false;
      animate = (t) => {
        const swing = smooth(t, 0.38, 0.61) - smooth(t, 0.79, 1.18);
        const strike = x * 0.54;
        officer.root.position.set(
          strike - dir * 1.03,
          floor,
          depth - 3 * (1 - smooth(t, 0, 0.43)),
        );
        officer.root.rotation.y = dir * 1.45;
        officer.root.scale.setScalar(1 - smooth(t, 1.36, 1.88));
        officer.bodyGroup.rotation.x = -0.24 * swing;
        officer.rightLeg.rotation.x =
          0.65 * Math.sin(Math.PI * smooth(t, 0, 0.43)) - 1.75 * swing;
        officer.rightArm.rotation.x = 1.12 * swing;
        const fly = Math.max(0, t - IMPACT.kick);
        root.position.x =
          THREE.MathUtils.lerp(x, strike, smooth(t, 0, 0.44)) + dir * fly * 4.5;
        root.position.y += Math.max(0, fly * (8 - 6.6 * fly));
        root.position.z += fly * 1.8;
        root.rotation.z = -dir * fly * Math.PI * 2;
      };
      break;
    }
    case "ufo": {
      const ufo = createUfoMesh(toon);
      props.add(ufo.group);
      ufo.group.visible = true;
      ufo.group.scale.setScalar(0.7);
      animate = (t) => {
        const up = smooth(t, IMPACT.ufo, 1.93);
        ufo.group.position.set(
          x,
          3.42 + 3 * (1 - smooth(t, 0, 0.38)) + up * 4.8,
          depth,
        );
        ufo.beamMat.opacity = 0.32;
        ufo.lightsRing.rotation.y = t * 8;
        root.position.y += up * 6.5;
        root.rotation.y += up * 10;
      };
      break;
    }
    case "cage": {
      const cage = createIronCageMesh(toon);
      props.add(cage);
      cage.visible = true;
      animate = (t) => {
        const sink = smooth(t, 1.27, 2) * 3.8;
        cage.position.set(
          x,
          floor + 6 * (1 - smooth(t, 0, IMPACT.cage)) - sink,
          depth,
        );
        cage.rotation.z = 0.055 * Math.sin(30 * t) * smooth(t, 0.45, 0.55);
        root.position.y -= sink;
      };
      break;
    }
    case "ambulance": {
      const van = createAmbulanceMesh(toon);
      props.add(van.group);
      dispose = van.dispose;
      van.group.visible = true;
      van.group.scale.setScalar(0.84);
      animate = (t) => {
        const drive = smooth(t, 1, 2);
        const doors = smooth(t, 0.35, 0.6) - smooth(t, 0.86, 1.08);
        van.group.position.set(
          x + 0.8 - 7 * (1 - smooth(t, 0, 0.55)) + drive * 7,
          floor,
          depth + 0.7,
        );
        van.wheels.forEach((w) => (w.rotation.z = -van.group.position.x * 3));
        van.leftDoorPivot.rotation.y = doors * 1.7;
        van.rightDoorPivot.rotation.y = -doors * 1.7;
        van.redGlowMat.opacity = 0.45 + 0.33 * Math.sin(t * 12);
        van.blueGlowMat.opacity = 0.9 - van.redGlowMat.opacity;
        const board = smooth(t, 0.47, 0.96);
        root.position.set(
          x - 0.84 * smooth(t, 0.21, 0.51) + board * 1.35,
          floor + Math.sin(board * Math.PI) * 0.62,
          depth + board * 0.7,
        );
        root.rotation.y = board * 1.54;
        root.visible = board < 0.88;
      };
      break;
    }
    case "ojol":
    case "kinton": {
      const bike = style === "ojol" ? createOjolScooterMesh(toon) : null;
      const ride = bike ?? createKintonCloudMesh(toon);
      if (bike) dispose = bike.dispose;
      props.add(ride.group);
      ride.group.visible = true;
      ride.group.scale.setScalar(0.91);
      animate = (t) => {
        const arrive = smooth(t, 0, 0.54);
        const hop = smooth(t, 0.41, 0.95);
        const go = smooth(t, 1, 2);
        ride.group.position.set(
          x + 0.35 - 6 * (1 - arrive) + go * 6,
          bike ? floor : 0.58 + go * 5,
          depth + 0.37,
        );
        if (bike) {
          bike.frontWheel.rotation.z = bike.rearWheel.rotation.z =
            -ride.group.position.x * 4;
          bike.wheeliePivot.rotation.z = 0.4 * Math.sin(go * Math.PI);
        }
        ride.passengerAnchor.getWorldPosition(target);
        root.position.lerp(target, hop);
        root.position.y += Math.sin(hop * Math.PI) * 1.27;
        root.rotation.y = hop * 1.45;
        if (bike)
          actor.leftLeg.rotation.x = actor.rightLeg.rotation.x = -hop * 1.25;
      };
      break;
    }
  }
  return {
    dispose,
    update(t: number) {
      props.visible = t >= 0 && t < 2;
      if (t < 0) return;
      root.visible = props.visible;
      if (!props.visible) return;
      root.position.set(x, floor, depth);
      animate(t);
    },
  };
}
