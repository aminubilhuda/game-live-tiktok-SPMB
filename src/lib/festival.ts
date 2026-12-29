import * as THREE from "three";
import {
  createChibiStudentMesh,
  createHeroOfficerMesh,
  createGoldHelicopterMesh,
} from "./three-helpers";
import { EXIT_START, rowSounds, type ParadeSounds } from "./parade-sounds";
import { paradeExit } from "./parade-exit";
import { resolveAvatarSrc } from "./avatar";
import type { RejectionStyle, SchoolConfig, SpmbEvent } from "./types";
import type { Wave } from "./lineup";

const actionNames: Record<RejectionStyle, string> = {
  gurubk: "DIKEJAR BK",
  lightning: "PETIR",
  kick: "TENDANG",
  cannon: "MERIAM",
  kinton: "KINTON",
  cage: "KURUNGAN",
  ambulance: "AMBULANS",
  ojol: "OJOL",
  ufo: "UFO",
};

function placard(text: string, color: string, event?: SpmbEvent) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  let live = true;
  const draw = (image?: HTMLImageElement) => {
    if (!live) return;
    ctx.clearRect(0, 0, 512, 112);
    ctx.beginPath();
    ctx.roundRect(3, 3, 506, 106, 26);
    ctx.fillStyle = "#102838";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.textBaseline = "middle";
    if (event) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(58, 56, 42, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = event.majorColor || color;
      ctx.fill();
      if (image) ctx.drawImage(image, 16, 14, 84, 84);
      else {
        ctx.fillStyle = "white";
        ctx.font = "bold 48px sans-serif";
        ctx.fillText(text[0] || "?", 40, 57);
      }
      ctx.restore();
      ctx.font = "bold 42px sans-serif";
      ctx.fillText(text, 116, 37, 374);
      ctx.fillStyle = color;
      ctx.font = "bold 31px sans-serif";
      ctx.fillText(
        (event.majorCode || "") +
          " · " +
          (event.decision === "accepted"
            ? "DITERIMA"
            : actionNames[event.rejectionStyle ?? "kick"]),
        116,
        81,
        374,
      );
    } else {
      ctx.textAlign = "center";
      ctx.font = "bold 49px sans-serif";
      ctx.fillText(text, 256, 56, 465);
    }
    texture.needsUpdate = true;
  };
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.addEventListener("dispose", () => {
    live = false;
  });
  draw();
  const src = resolveAvatarSrc(event?.avatarUrl);
  if (src) {
    const img = new Image();
    img.onload = () => draw(img);
    img.src = src;
  }
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sprite.renderOrder = 20;
  sprite.scale.set(3, 0.656, 1);
  return sprite;
}

// Reuse the live campus, lighting and shadows, hiding only solo props.
export function festival(
  wave: Wave,
  config: SchoolConfig,
  toon: THREE.DataTexture,
  world: THREE.Scene,
  campus: Set<THREE.Object3D>,
  counterTrim: THREE.Object3D,
  greetRow?: (row: number) => Promise<void> | void,
  sounds?: ParadeSounds,
) {
  const hidden = world.children.filter((o) => o.visible && !campus.has(o));
  if (counterTrim.visible) hidden.push(counterTrim);
  hidden.forEach((o) => {
    o.visible = false;
  });
  const scene = new THREE.Group();
  world.add(scene);
  const camera = new THREE.PerspectiveCamera(61, 9 / 16, 0.15, 120);
  const flashLight = new THREE.PointLight(0xfff5df, 0, 18);
  flashLight.position.set(0, 4, 7);
  scene.add(flashLight);
  const cube = new THREE.BoxGeometry();
  const paints = new Map<number, THREE.MeshStandardMaterial>();
  function box(
    parent: THREE.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    if (!paints.has(c))
      paints.set(c, new THREE.MeshStandardMaterial({ color: c }));
    const m = new THREE.Mesh(cube, paints.get(c));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  const navy = 0x153949,
    teal = 0x12736c,
    cream = 0xffefd0,
    gold = 0xffbc42;
  const rows = Math.ceil(wave.members.length / 3);
  const size = 1.12;
  const officerY = 0.06;
  const columns = [-2.05, 0, 2.05];
  const staff = columns.map((x, i) => {
    const o = config.officers[i];
    const actor = createHeroOfficerMesh(toon, o.name, o.emoji, 0);
    actor.applyPersonality(i, o.shirtColor);
    actor.root.position.set(x, officerY, -5.9);
    scene.add(actor.root);
    box(scene, teal, x, officerY + 0.46, -5.25, 1.92, 0.92, 0.64);
    box(scene, gold, x, officerY + 0.96, -5.25, 2, 0.09, 0.75);
    return actor;
  });
  const shadow = new THREE.CircleGeometry(0.49, 24);
  const shade = new THREE.MeshBasicMaterial({
    color: 0x362543,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
  });
  const bus = new THREE.Group();
  scene.add(bus);
  box(bus, gold, 0, 1, 0, 6.9, 1.78, 1.5);
  box(bus, cream, 0, 1.96, 0, 6.82, 0.18, 1.6);
  box(bus, navy, 0, 0.55, 0, 6.93, 0.13, 1.58);
  for (let i = 0; i < 7; i++)
    box(bus, 0x154365, i * 0.93 - 2.79, 1.39, 0.76, 0.79, 0.78, 0.07);
  for (const x of [-2.28, 2.28]) {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 0.22, 16),
      paints.get(navy),
    );
    tire.rotation.x = Math.PI / 2;
    tire.position.set(x, 0.22, 0.78);
    bus.add(tire);
    box(bus, cream, x, 0.22, 0.91, 0.33, 0.33, 0.03);
  }
  const busSign = placard("BUS SEKOLAH", "#ffce65");
  busSign.position.set(0, 0.55, 0.92);
  bus.add(busSign);
  const vipIndex = wave.members.findIndex((e) => e.giftTier === "whale");
  const heli = vipIndex >= 0 ? createGoldHelicopterMesh(toon) : null;
  if (heli) {
    scene.add(heli.group);
    heli.group.scale.setScalar(0.6);
    heli.group.rotation.y = -1.08;
  }
  const start = 1.25;
  let duration = start;
  const starts = Array.from({ length: rows }, (_, row) => {
    const at = duration;
    const hasExit = wave.members
      .slice(row * 3, row * 3 + 3)
      .some((e) => e.decision === "rejected");
    duration += hasExit ? 3.2 : 1.86;
    return at;
  });
  const cues =
    sounds &&
    starts.map((_, row) =>
      rowSounds(wave.members.slice(row * 3, row * 3 + 3), sounds),
    );
  duration += 0.6;
  const students = wave.members.map((event, i) => {
    const r = Math.floor(i / 3);
    const x =
      ((i % 3) - (Math.min(3, wave.members.length - r * 3) - 1) / 2) * 1.68;
    const seed = Array.from(event.id).reduce(
      (n, c) => (n * 31 + c.charCodeAt(0)) % 9973,
      0,
    );
    const actor = createChibiStudentMesh(
      event.majorColor || "#14b899",
      event.isVip,
      toon,
      seed,
      event.type === "gift",
    );
    actor.root.scale.setScalar(size);
    scene.add(actor.root);
    const contact = new THREE.Mesh(shadow, shade);
    contact.rotation.x = -Math.PI / 2;
    scene.add(contact);
    const accepted = event.decision === "accepted";
    const label = placard(
      event.nickname,
      accepted ? "#83f3c8" : "#ffac95",
      event,
    );
    scene.add(label);
    const effect =
      event.decision === "rejected"
        ? paradeExit(scene, toon, actor, x, event.rejectionStyle ?? "kick")
        : null;
    label.scale.multiplyScalar(0.536);
    return {
      event,
      r,
      x,
      actor,
      label,
      effect,
      accepted,
      contact,
      changed: false,
      dwell: 0,
    };
  });
  let age = 0;
  let announced = -1;
  let speaking = false;
  let motionTime = 0;
  const point = new THREE.Vector3();
  const smooth = THREE.MathUtils.smoothstep;
  function render(
    renderer: THREE.WebGLRenderer,
    dt: number,
    finishRow = false,
  ) {
    if (finishRow && dt > 0) {
      // Finish the current trio, including any rejection action, before the VIP entrance.
      const boundary = starts.find((at, row) => row > 0 && at > age);
      if (boundary !== undefined) duration = Math.min(duration, boundary);
    }
    motionTime += dt;
    if (dt > 0 && announced + 1 < rows) {
      const at = starts[announced + 1];
      if (at < duration && age + dt >= at) {
        announced++;
        const speech = greetRow?.(announced);
        if (speech) {
          speaking = true;
          const release = () => {
            speaking = false;
          };
          speech.then(release, release);
        }
      }
    }
    // Keep faces and labels in frame until the final name has been read.
    age = speaking ? Math.min(age + dt, starts[announced] + 1.06) : age + dt;
    const t = age;
    if (dt > 0) cues?.forEach((play, row) => play(t - starts[row]));
    const intro = smooth(t, 0, start);
    const aspect = renderer.domElement.width / renderer.domElement.height;
    camera.aspect = aspect;
    camera.zoom = Math.min(1, aspect / (9 / 16));
    const orbit = Math.sin(t * 1.44) * 1.25 + (1 - intro) * 3.6;
    camera.position.set(
      orbit,
      3.15 + 2.8 * (1 - intro) + 0.3 * Math.cos(t * 1.44),
      12.48 - 2.78 * (1 - intro),
    );
    camera.lookAt(0, 1.44, 4.2 * intro);
    camera.updateProjectionMatrix();
    bus.visible = t < 1.45 && !heli;
    bus.position.set(-10 + 20 * smooth(t, 0, 1.45), 0.1, 6.1);
    if (heli) {
      heli.group.visible = t < 1.85;
      heli.group.position.set(
        -2 + intro * 2,
        3.3 + 2 * (1 - intro) + 6 * smooth(t, 1.1, 1.85),
        3.3,
      );
      heli.mainRotor.rotation.y = t * 44;
      heli.tailRotor.rotation.x = t * 49;
    }
    staff.forEach((o, i) => {
      o.blink(motionTime + i);
      o.head.rotation.y = 0.22 * Math.sin(t * 3 + i);
      o.rightArm.rotation.z = -1.85 + 0.58 * Math.sin(t * 7 + i);
      o.leftArm.rotation.x = -1.2 + 0.54 * Math.sin(t * 5 + i);
      o.setExpression(t > 2 ? "excited" : "thinking");
      o.emotionSprite.visible = false;
    });
    flashLight.intensity = wave.photo
      ? 96 * Math.max(0, 1 - Math.abs(t - start - 0.95) * 6)
      : 0;
    students.forEach((student, i) => {
      const { actor, label, accepted, effect, x, r, contact } = student;
      const local = t - starts[r];
      const entry = smooth(local, -0.68, 0.28);
      const exit = smooth(local, 1.35, 2.45);
      const stride = Math.sin(t * 12 + i) * 0.68;
      const running = 1 - entry + exit;
      const z =
        3.9 +
        local * 0.54 -
        (1 - entry) * 2.95 +
        Math.min(0, local + 0.68) * 1.3 +
        exit * 6.8;

      const jump = accepted
        ? Math.sin(Math.PI * smooth(local, 0.55, 1.19)) * 0.32
        : 0;
      const lane =
        x + (1 - entry) * 0.23 * Math.sin(i) + exit * (x || 1) * 1.45;
      actor.root.visible = contact.visible = z > -4.65 && exit < 1;
      contact.position.set(lane, 0.095, z);
      actor.root.position.set(
        lane,
        0.1 + jump + Math.abs(stride) * running * 0.14,
        z,
      );
      actor.root.rotation.y =
        Math.atan2(orbit - x, 7.6) * entry +
        exit * Math.sign(x || 1) * 0.65 +
        0.12 * Math.sin(t * 3 + i);
      actor.blink(motionTime);
      actor.leftLeg.rotation.x = stride * running;
      actor.rightLeg.rotation.x = -stride * running;
      actor.leftArm.rotation.z =
        0.14 + entry * (1.82 + Math.sin(8 * motionTime + i) * 0.4);
      actor.rightArm.rotation.z = -0.24 - 0.78 * entry;
      actor.folderMesh.visible = local < 0.55;
      if (!student.changed && local >= 0.55) {
        student.changed = true;
        if (accepted) actor.transformToPutihAbuAbu();
        else actor.setExpression("panic");
      }
      if (effect) {
        effect.update(local - EXIT_START);
        contact.visible = actor.root.visible && actor.root.position.y < 0.45;
        contact.position.set(
          actor.root.position.x,
          0.095,
          actor.root.position.z,
        );
      }
      label.visible = local >= 0 && local < (effect ? EXIT_START : 1.42);
      label.position.set(x, 2.87, z);
    });
    renderer.render(world, camera);
    if (t >= start && dt > 0 && !renderer.getContext().isContextLost()) {
      for (const student of students) {
        const face = student.actor.head.getWorldPosition(point).project(camera);
        if (
          Math.abs(face.x) > 0.92 ||
          Math.abs(face.y) > 0.88 ||
          Math.abs(face.z) > 1
        )
          continue;
        const tag = student.label.getWorldPosition(point).project(camera);
        if (
          student.label.visible &&
          Math.abs(tag.x) < 0.7 &&
          Math.abs(tag.y) < 0.88
        )
          student.dwell += dt;
      }
    }
    return age >= duration
      ? students.filter((s) => s.dwell >= 0.65).map((s) => s.event.id)
      : null;
  }
  return {
    render,
    dispose() {
      world.remove(scene);
      hidden.forEach((o) => {
        o.visible = true;
      });
      const resources = new Set<
        THREE.BufferGeometry | THREE.Material | THREE.Texture
      >();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          if (obj instanceof THREE.Mesh) resources.add(obj.geometry);
          for (const m of Array.isArray(obj.material)
            ? obj.material
            : [obj.material]) {
            if (m.map) resources.add(m.map);
            resources.add(m);
          }
        }
      });
      resources.forEach((r) => r.dispose());
      heli?.dispose();
      students.forEach((student) => student.effect?.dispose());
    },
  };
}
