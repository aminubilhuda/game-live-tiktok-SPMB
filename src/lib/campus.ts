import * as THREE from "three";

// Batch repeated architecture by shape, including its per-instance paint.
function batch(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
) {
  const items: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
  const transform = new THREE.Object3D();
  function add(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotation = 0,
    tilt = 0,
  ) {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(0, rotation, tilt, "YXZ");
    transform.updateMatrix();
    items.push({
      matrix: transform.matrix.clone(),
      color: new THREE.Color(color),
    });
  }
  function finish() {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.receiveShadow = true;
    parent.add(mesh);
    items.length = 0;
    return mesh;
  }
  return { add, finish };
}

export function createCampus(scene: THREE.Scene) {
  // A view-centred dome keeps the horizon continuous during skyward stunt shots.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(93, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: scene.background },
        horizon: { value: scene.fog!.color },
      },
      vertexShader: `
        varying float elevation;
        void main() {
          elevation = normalize(position).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying float elevation;
        uniform vec3 zenith;
        uniform vec3 horizon;
        void main() {
          vec3 air = mix(horizon, zenith, smoothstep(0., 0.45, elevation));
          gl_FragColor = vec4(air * (1. - 0.32 * max(elevation, 0.)), 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);
  const streets = new THREE.Group();
  scene.add(streets);
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffbc61,
    emissiveIntensity: 0,
    roughness: 0.28,
  });
  const cube = new THREE.BoxGeometry();
  const blocks = batch(streets, cube, paint);
  const panes = batch(streets, cube, glass);
  const leaves = batch(streets, new THREE.DodecahedronGeometry(0.5), paint);
  const roofs = batch(
    streets,
    new THREE.CylinderGeometry(0.28, 0.72, 1, 4, 1, false, Math.PI / 4),
    paint,
  );
  const box = blocks.add;
  const cream = 0xfff4da,
    jade = 0x156765,
    ink = 0x223c50,
    clay = 0xc3583b;
  function building(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    color: number,
    trim: number,
  ) {
    const h = floors * 2.55;
    box(color, x, h / 2, z, w, h, d);
    box(trim, x, 0.36, z, w + 0.08, 0.72, d + 0.08);
    box(cream, x, h, z, w + 0.64, 0.24, d + 0.64);
    roofs.add(clay, x, h + 0.72, z, w + 0.72, 1.3, d + 0.72);
    box(0x8e392a, x, h + 1.4, z, w * 0.43, 0.14, d * 0.43);
    // Local frontage wraps both corners, so the camera sees real recesses from the side.
    for (const side of [0, 1, -1]) {
      const length = side ? d : w;
      const angle = (side * Math.PI) / 2;
      const cols = Math.max(2, Math.floor(length / 1.65));
      function detail(
        c: number,
        u: number,
        y: number,
        v: number,
        width: number,
        height: number,
        depth: number,
        window = false,
      ) {
        const px = side ? x + side * (w / 2 + v) : x + u;
        const pz = side ? z - side * u : z + d / 2 + v;
        (window ? panes.add : box)(c, px, y, pz, width, height, depth, angle);
      }
      for (let level = 0; level < floors; level++) {
        const base = level * 2.55;
        detail(cream, 0, base + 2.38, 0.12, length + 0.24, 0.18, 0.34);
        detail(trim, 0, base + 2.22, 0.17, length, 0.09, 0.42);
        for (let col = 0; col < cols; col++) {
          const span = length / cols;
          const u = (col + 0.5) * span - length / 2;
          const door = level === 0 && col === Math.floor(cols / 2);
          const y = base + (door ? 1 : 1.36),
            height = door ? 2 : 1.18;
          detail(ink, u, y, 0.05, span * 0.75, height + 0.14, 0.13);
          detail(
            (col + level) % 3 === 0 ? 0x4092aa : 0x27607a,
            u,
            y,
            0.13,
            span * 0.68,
            height,
            0.05,
            true,
          );
          detail(cream, u, y, 0.17, 0.05, height, 0.05);
          detail(cream, u, base + 1.68, 0.17, span * 0.69, 0.05, 0.05);
          if (!door)
            detail(cream, u, base + 0.7, 0.15, span * 0.82, 0.12, 0.34);
          if (level === 0) {
            detail(cream, u - span / 2, 1.12, 0.29, 0.18, 2.24, 0.24);
            for (let i = 0; i < 5; i++)
              detail(
                i % 2 ? cream : trim,
                u + ((i - 2) * span) / 5,
                2.12,
                0.44,
                span / 5,
                0.19,
                0.81,
              );
          }
        }
      }
    }
  }
  building(0.4, -12.6, 13.5, 4.5, 3, 0xffda95, jade);
  building(7.8, -2.7, 5, 6.4, 3, 0xffac80, 0x974535);
  building(-12, -7, 6, 6, 4, 0x94d9c2, jade);
  for (let i = 0; i < 6; i++) {
    building(
      -11.6,
      0.3 + i * 5,
      5,
      4.85,
      2 + (i % 2),
      [0xffbd6c, 0x8ad1db, 0xf99278][i % 3],
      i % 2 ? jade : clay,
    );
    building(11 + i * 5, -13, 4.95, 5, 2 + (i % 3), 0xffe2af, jade);
  }
  // Distant skyline and layered green foothills.
  for (let i = 0; i < 26; i++) {
    const x = i * 2.8 - 34,
      h = 6 + Math.sin(i * 7.9) * 4 + (i % 5);
    box(i % 2 ? 0x89b3c2 : 0x6f93ae, x, h / 2, -22 - (i % 4), 2.65, h, 4);
    box(ink, x, h + 0.35, -22 - (i % 4), 1.2, 0.7, 1.6);
    for (let j = 1; j < h; j += 1.25)
      panes.add(0xa2dcee, x, j, -19.94 - (i % 4), 2, 0.46, 0.1);
    leaves.add(i % 2 ? 0x699e91 : 0x7295a4, x, 0, -35, 20, h + 18, 16);
  }

  // Palms rise above the perimeter wall at the far end of the street.
  for (const x of [-8.9, -3.45, 4.3, 9.2]) {
    const h = 4.6 + Math.sin(x);
    box(0x9b6b44, x, h / 2, -14.8, 0.23, h, 0.23);
    for (let k = 0; k < 9; k++) {
      const angle = (k * 2 * Math.PI) / 9;
      const y = h + (k % 2) * 0.35;
      leaves.add(
        k % 2 ? 0x309562 : 0x69b752,
        x + 0.83 * Math.cos(angle),
        y,
        -14.8 - 0.83 * Math.sin(angle),
        2.22,
        0.39,
        0.76,
        angle,
        k % 2 ? 0.37 : -0.24,
      );
    }
  }
  box(cream, -9.1, 0.48, -13.5, 0.28, 0.96, 6.8);
  for (let i = 0; i < 10; i++) {
    leaves.add(
      i % 2 ? 0x297d54 : 0x579e52,
      -9.1,
      1.18,
      -10.7 - i * 0.65,
      1.3,
      1.2,
      1.4,
    );
  }
  // Pavement edge, zebra crossing and roadside planting.
  box(0xb5bfba, -4.86, 0.04, 1, 0.18, 0.22, 24);
  for (let j = 0; j < 7; j++)
    box(cream, -5.18 - j * 0.49, 0.001, -5, 0.26, 0.02, 1.65);
  for (const x of [-3.9, 3.68]) {
    for (const z of [-8.6, -5.9, -3.2, -0.5, 2.2, 4.9]) {
      if (x < 0 && z > -3) continue;
      box(0xc47b54, x, 0.23, z, 0.86, 0.42, 2.48);
      box(cream, x, 0.44, z, 0.94, 0.11, 2.54);
      for (let i = 0; i < 7; i++) {
        const zz = z - 1.08 + i * 0.36;
        leaves.add(
          i % 2 ? 0x40964d : 0x75b84c,
          x,
          0.61,
          zz,
          0.9,
          0.5 + 0.17 * Math.sin(i * 5),
          0.72,
        );
        leaves.add(
          i % 3 ? 0xff7476 : 0xffce45,
          x - 0.16,
          0.88,
          zz,
          0.2,
          0.16,
          0.2,
        );
      }
    }
  }
  const trim = batch(streets, cube, paint);
  // Registration counter: brass trim, fluted sides and stationery.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      trim.add(
        0x2f8780,
        0.12 + side * (0.93 + j * 0.09),
        0.53,
        0.49,
        0.05,
        0.8,
        0.04,
      );
    for (let j = 0; j < 9; j++)
      trim.add(0x2f8780, 0.12 + side * 1.28, 0.53, -0.4 + j * 0.1, 0.04, 0.8, 0.055);
  }
  trim.add(0xfbbd64, 0.12, 0.96, 0, 2.62, 0.048, 1.03);
  trim.add(ink, 0.12, 0.105, 0, 2.61, 0.15, 1.02);
  for (let j = 0; j < 3; j++)
    trim.add(
      [jade, cream, clay][j],
      1.17,
      1.155 + j * 0.06,
      0.18,
      0.34,
      0.055,
      0.45,
      0.08 * j,
    );
  const counterTrim = trim.finish();
  for (let i = 0; i < 3; i++) {
    const z = 1.16 + i * 1.36;
    for (const side of [-1, 1])
      box(
        0xf9f2d2,
        -0.78 + side * 0.135,
        0.086,
        z,
        0.34,
        0.008,
        0.085,
        -side * 0.57,
      );
  }
  const bus = new THREE.Group();
  streets.add(bus);
  const vehicle = batch(bus, cube, paint);
  vehicle.add(0x10a898, 0, 0.71, 0, 1.44, 0.94, 3.45);
  vehicle.add(ink, 0, 1.32, -0.15, 1.42, 0.65, 3.04);
  vehicle.add(cream, 0, 1.7, -0.15, 1.5, 0.14, 3.15);
  for (const side of [-1, 1]) {
    vehicle.add(cream, side * 0.73, 0.92, 0, 0.04, 0.11, 3.44);
    vehicle.add(0xffd660, side * 0.52, 0.67, 1.74, 0.31, 0.23, 0.06);
    for (let j = 0; j < 4; j++)
      vehicle.add(
        cream,
        side * 0.715,
        1.33,
        -1.59 + j * 0.96,
        0.042,
        0.65,
        0.06,
      );
  }
  const wheels = batch(
    bus,
    new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12),
    paint,
  );
  for (const x of [-0.69, 0.69])
    for (const z of [-1.1, 1.1])
      wheels.add(0x192231, x, 0.31, z, 1, 1, 1, 0, Math.PI / 2);
  const meshes = [blocks, panes, leaves, roofs, vehicle, wheels].map((b) =>
    b.finish(),
  );
  // One ground pass for all moving contact shadows. The falloff fades with altitude.
  meshes.push(counterTrim);
  const shade = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 offset;
        void main() {
          offset = uv - 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 offset;
        void main() {
          float weight = 1. - smoothstep(0.04, 0.5, length(offset));
          gl_FragColor = vec4(0.09, 0.12, 0.18, weight * 0.42);
        }`,
    }),
    16,
  );
  shade.frustumCulled = false;
  scene.add(shade);
  const matrix = new THREE.Matrix4();
  const contacts = {
    begin() {
      shade.count = 0;
    },
    add(pos: THREE.Vector3, lift: number) {
      const size = 1 - Math.min(1, Math.max(0, pos.y + lift) / 1.6);
      if (!size || shade.count >= shade.instanceMatrix.count) return;
      const onPath = pos.x > -1.98 && pos.x < 0.42 && pos.z > -0.8;
      matrix.makeScale(size * 1.16, 1, size * 0.83);
      matrix.setPosition(pos.x, onPath ? 0.084 : 0.034, pos.z);
      shade.setMatrixAt(shade.count++, matrix);
    },
    finish() {
      shade.instanceMatrix.needsUpdate = true;
    },
  };
  return {
    contacts,
    counterTrim,
    shade,
    sky,
    update(elapsed: number, glow: number, blend: number) {
      glass.emissiveIntensity = THREE.MathUtils.lerp(
        glass.emissiveIntensity,
        glow * 1.6,
        blend,
      );
      bus.position.set(-7.1, 0, ((elapsed * 3.45) % 47) - 21);
      bus.visible = bus.position.z > -19 && bus.position.z < 16;
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.dispose();
        mesh.geometry.dispose();
      }
      paint.dispose();
      glass.dispose();
      shade.dispose();
      shade.geometry.dispose();
      shade.material.dispose();
      scene.remove(shade);
      sky.geometry.dispose();
      sky.material.dispose();
      scene.remove(streets, sky);
    },
  };
}
