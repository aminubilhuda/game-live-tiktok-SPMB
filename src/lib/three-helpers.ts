import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { resolveAvatarSrc } from "./avatar";

/**
 * Generates a 4-band procedural cel-shading gradient map for MeshToonMaterial.
 */
export function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([95, 165, 225, 255]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createSchoolBoardTexture(
  schoolName: string,
  boardTitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#1e3a8a");
  grad.addColorStop(1, "#0f172a");
  drawRoundedRect(ctx, 10, 10, 1004, 236, 30);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  drawRoundedRect(ctx, 26, 22, 972, 60, 18);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  const nameLen = schoolName.length;
  const titleFontSize = nameLen > 32 ? 44 : nameLen > 24 ? 54 : 62;
  ctx.font = `900 ${titleFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillText(schoolName.toUpperCase(), 512, 96, 940);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  drawRoundedRect(ctx, 110, 152, 804, 64, 32);
  ctx.fillStyle = "#facc15";
  ctx.fill();

  ctx.fillStyle = "#1c1917";
  const subFontSize = boardTitle.length > 34 ? 28 : 34;
  ctx.font = `800 ${subFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(boardTitle.toUpperCase(), 512, 185, 760);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLeaderTotemTexture(
  majorCode: string,
  majorName: string,
  color: string,
  count: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 220;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 10, 10, 400, 200, 30);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  drawRoundedRect(ctx, 26, 24, 368, 52, 26);
  ctx.fillStyle = "#facc15";
  ctx.fill();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1c1917";
  ctx.font = `900 28px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("👑 JURUSAN TERFAVORIT #1", 210, 51);

  drawRoundedRect(ctx, 48, 92, 324, 64, 20);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 42px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(`${majorCode} • ${count}`, 210, 125, 300);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = `700 22px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(majorName, 210, 182, 360);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFloorLabelTexture(
  code: string,
  color: string,
  isVip = false
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 10, 10, 300, 108, 24);
  ctx.fillStyle = isVip ? "#facc15" : "#ffffff";
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = isVip ? "#78350f" : color;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isVip ? "#1c1917" : color;
  const fontSize = code.length > 8 ? 34 : 46;
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(code, 160, 66, 275);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createVipArchSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 140;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 384, 140);
  grad.addColorStop(0, "#fef08a");
  grad.addColorStop(0.5, "#f59e0b");
  grad.addColorStop(1, "#fde047");

  drawRoundedRect(ctx, 8, 8, 368, 124, 28);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = "#78350f";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1c1917";
  ctx.font = `900 62px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("JALUR PRESTASI ★", 192, 74, 340);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createDeskFrontTexture(
  officerName: string,
  schoolShortName: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 240;
  const ctx = canvas.getContext("2d")!;

  // Clean dark slate plaque framed in warm gold (just like OFFICER DIKI / CITY ENTRY)
  drawRoundedRect(ctx, 12, 12, 616, 216, 22);
  ctx.fillStyle = "#103e48";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde047";
  ctx.font = `900 44px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(`★ ${officerName.toUpperCase()} ★`, 320, 82, 570);

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 32px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(schoolShortName.toUpperCase(), 320, 158, 570);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNametagTexture(
  nickname: string,
  majorCode: string,
  majorColor: string,
  isVip: boolean,
  avatarUrl?: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 380;
  canvas.height = 224;
  const ctx = canvas.getContext("2d")!;

  const drawComposite = (img?: HTMLImageElement | null) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const cx = 190;
    const cy = 68;
    const outerR = 54;
    const innerR = 46;

    // 1. Floating Circular User Profile Photo above head!
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.45)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = isVip ? "#facc15" : majorColor;
    ctx.fill();
    ctx.restore();

    // Inner white trim ring
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    // Clipped avatar circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      // Center-crop ("object-cover") photo into the circle
      const size = innerR * 2;
      const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      // Stylish gradient initial fallback until photo loads (or when none provided)
      const grad = ctx.createLinearGradient(cx - innerR, cy - innerR, cx + innerR, cy + innerR);
      grad.addColorStop(0, isVip ? "#f59e0b" : majorColor);
      grad.addColorStop(1, "#0f172a");
      ctx.fillStyle = grad;
      ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 48px "Plus Jakarta Sans", system-ui, sans-serif`;
      const initial = (nickname.trim().charAt(0) || "S").toUpperCase();
      ctx.fillText(initial, cx, cy + 3);
    }
    ctx.restore();

    // Tiny VIP star medallion on top-right edge of avatar ring
    if (isVip) {
      ctx.beginPath();
      ctx.arc(cx + 38, cy - 36, 17, 0, Math.PI * 2);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#1c1917";
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#1c1917";
      ctx.font = `900 20px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText("★", cx + 38, cy - 35);
    }

    // 2. Compact Nametag Pill directly under profile picture
    drawRoundedRect(ctx, 16, 134, 348, 68, 34);
    ctx.fillStyle = isVip ? "rgba(28, 25, 23, 0.9)" : "rgba(15, 23, 42, 0.86)";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = isVip ? "#facc15" : majorColor;
    ctx.stroke();

    drawRoundedRect(ctx, 28, 146, 92, 44, 22);
    ctx.fillStyle = isVip ? "#facc15" : majorColor;
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isVip ? "#1c1917" : "#ffffff";
    const badgeLabel = isVip ? "KHUSUS" : majorCode;
    ctx.font = `900 ${badgeLabel.length > 5 ? 17 : 21}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(badgeLabel, 74, 169, 82);

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 27px "Plus Jakarta Sans", system-ui, sans-serif`;
    const clipped =
      nickname.length > 12 ? `${nickname.slice(0, 11)}…` : nickname;
    ctx.fillText(clipped, 132, 169, 214);
  };

  drawComposite(null);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  // Asynchronously upgrade the circular portrait with the user's real TikTok / demo photo
  const safeSrc = resolveAvatarSrc(avatarUrl);
  if (safeSrc && typeof window !== "undefined") {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      drawComposite(img);
      tex.needsUpdate = true;
    };
    img.src = safeSrc;
  }

  return tex;
}

export function createSpeechBubbleTexture(
  text: string,
  accentColor = "#0f172a"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 460;
  canvas.height = 132;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 12, 10, 436, 88, 26);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(212, 96);
  ctx.lineTo(230, 124);
  ctx.lineTo(248, 96);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(214, 90, 32, 10);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0f172a";
  ctx.font = `800 28px "Plus Jakarta Sans", system-ui, sans-serif`;
  const clipped = text.length > 26 ? `${text.slice(0, 25)}…` : text;
  ctx.fillText(clipped, 230, 55, 400);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStampTexture(
  label: string,
  variant: "accepted" | "vip" | "rejected"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 440;
  canvas.height = 140;
  const ctx = canvas.getContext("2d")!;

  ctx.save();
  ctx.translate(220, 70);
  ctx.rotate(variant === "rejected" ? 0.08 : -0.07);

  drawRoundedRect(ctx, -206, -50, 412, 100, 22);
  ctx.fillStyle =
    variant === "vip"
      ? "#facc15"
      : variant === "rejected"
        ? "#e11d48"
        : "#10b981";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle =
    variant === "vip"
      ? "#78350f"
      : variant === "rejected"
        ? "#fef08a"
        : "#ffffff";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = variant === "vip" ? "#1c1917" : "#ffffff";
  ctx.font = `900 40px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(label, 0, 2, 380);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPowBurstTexture(word = "POW!"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;

  const cx = 192;
  const cy = 192;
  const spikes = 14;

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 174 : 108;
    const angle = (i * Math.PI) / spikes;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#ef4444";
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#0f172a";
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 136 : 82;
    const angle = (i * Math.PI) / spikes + 0.12;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#facc15";
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.12);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 76px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#0f172a";
  ctx.strokeText(word, 0, 4);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(word, 0, 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createOfficerBadgeTexture(
  name: string,
  emoji: string,
  acceptPercent: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 340;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  const accent =
    acceptPercent >= 75
      ? "#10b981"
      : acceptPercent >= 55
        ? "#f59e0b"
        : "#ef4444";

  drawRoundedRect(ctx, 8, 8, 324, 80, 40);
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 28px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(`${emoji} ${name}`, 170, 36, 295);

  ctx.fillStyle = accent;
  ctx.font = `900 21px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(`LOLOS ${acceptPercent}%`, 170, 66, 270);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createEntranceSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 8, 8, 384, 96, 24);
  ctx.fillStyle = "#059669";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#fef08a";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 36px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("GERBANG SMK →", 200, 58, 355);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCourtyardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#b8c6c5";
  ctx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const even = ((x / tile + y / tile) & 1) === 0;
      ctx.fillStyle = even ? "#f8fafc" : "#e8eff7";
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.needsUpdate = true;
  return tex;
}

export function createCrownNumberTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;

  ctx.beginPath();
  ctx.arc(80, 80, 62, 0, Math.PI * 2);
  ctx.fillStyle = "#facc15";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#78350f";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1c1917";
  ctx.font = `900 68px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("#1", 80, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.14);
  shape.bezierCurveTo(0, 0.25, -0.22, 0.25, -0.22, 0.08);
  shape.bezierCurveTo(-0.22, -0.06, -0.06, -0.18, 0, -0.26);
  shape.bezierCurveTo(0.06, -0.18, 0.22, -0.06, 0.22, 0.08);
  shape.bezierCurveTo(0.22, 0.25, 0, 0.25, 0, 0.14);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function createStarGeometry(
  outerR = 0.22,
  innerR = 0.1
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

export function createCrownMesh(toonMap: THREE.DataTexture): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    gradientMap: toonMap,
  });
  const gemRed = new THREE.MeshToonMaterial({
    color: 0xef4444,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.3,
    gradientMap: toonMap,
  });
  const gemBlue = new THREE.MeshToonMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    gradientMap: toonMap,
  });

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.38, 0.26, 12, 1, false),
    goldMat
  );
  band.position.y = 0.13;
  group.add(band);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), goldMat);
    peak.position.set(Math.cos(angle) * 0.36, 0.38, Math.sin(angle) * 0.36);
    group.add(peak);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 8),
      i % 2 === 0 ? gemRed : gemBlue
    );
    orb.position.set(Math.cos(angle) * 0.36, 0.56, Math.sin(angle) * 0.36);
    group.add(orb);
  }

  const badgeTex = createCrownNumberTexture();
  const badgeMat = new THREE.SpriteMaterial({
    map: badgeTex,
    transparent: true,
    depthTest: false,
  });
  const badge = new THREE.Sprite(badgeMat);
  badge.scale.set(0.62, 0.62, 1);
  badge.position.set(0, 0.94, 0);
  badge.renderOrder = 10;
  group.add(badge);

  return group;
}

export function createTrophyMesh(toonMap: THREE.DataTexture): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.3,
    gradientMap: toonMap,
  });
  const baseMat = new THREE.MeshToonMaterial({
    color: 0x78350f,
    gradientMap: toonMap,
  });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.12, 10),
    baseMat
  );
  base.position.y = 0.06;
  g.add(base);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 0.18, 8),
    goldMat
  );
  stem.position.y = 0.2;
  g.add(stem);

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.11, 0.3, 12),
    goldMat
  );
  cup.position.y = 0.42;
  g.add(cup);

  const handleL = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.028, 6, 12),
    goldMat
  );
  handleL.position.set(-0.22, 0.43, 0);
  g.add(handleL);

  const handleR = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.028, 6, 12),
    goldMat
  );
  handleR.position.set(0.22, 0.43, 0);
  g.add(handleR);

  return g;
}

export function createTogaCapMesh(
  toonMap: THREE.DataTexture,
  isGold = true
): THREE.Group {
  const g = new THREE.Group();
  const capMat = new THREE.MeshToonMaterial({
    color: isGold ? 0xfacc15 : 0x1e293b,
    emissive: isGold ? 0xb45309 : 0x000000,
    emissiveIntensity: isGold ? 0.32 : 0,
    gradientMap: toonMap,
  });
  const tasselMat = new THREE.MeshToonMaterial({
    color: isGold ? 0xdc2626 : 0xfacc15,
    gradientMap: toonMap,
  });

  const skull = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.14, 10),
    capMat
  );
  skull.position.y = 0.07;
  g.add(skull);

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 0.58), capMat);
  board.position.y = 0.16;
  board.rotation.y = Math.PI / 4;
  g.add(board);

  const button = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), tasselMat);
  button.position.y = 0.19;
  g.add(button);

  const tassel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.032, 0.22, 6),
    tasselMat
  );
  tassel.position.set(0.25, 0.06, 0.12);
  tassel.rotation.z = -0.25;
  g.add(tassel);

  return g;
}

export function createJailSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 8, 8, 304, 80, 18);
  ctx.fillStyle = "#e11d48";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#fef08a";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 42px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("📦 KURUNGAN!", 160, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Heavy cartoon iron prison cage that drops from the sky onto rejected students! */
export function createIronCageMesh(toonMap: THREE.DataTexture): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshToonMaterial({
    color: 0x475569,
    gradientMap: toonMap,
  });
  const darkIronMat = new THREE.MeshToonMaterial({
    color: 0x1e293b,
    gradientMap: toonMap,
  });

  const w = 1.5;
  const h = 2.35;

  // Heavy top & bottom square frames
  const topRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.18, w + 0.16), darkIronMat);
  topRoof.position.y = h;
  g.add(topRoof);

  const botBase = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.12, w + 0.14), darkIronMat);
  botBase.position.y = 0.06;
  g.add(botBase);

  // Vertical iron prison bars on all 4 sides
  const barGeo = new THREE.CylinderGeometry(0.048, 0.048, h, 8);
  const offsets = [-0.68, -0.34, 0, 0.34, 0.68];
  for (const off of offsets) {
    for (const side of [-0.68, 0.68]) {
      const b1 = new THREE.Mesh(barGeo, ironMat);
      b1.position.set(off, h / 2, side);
      b1.castShadow = true;
      g.add(b1);

      if (Math.abs(off) < 0.65) {
        const b2 = new THREE.Mesh(barGeo, ironMat);
        b2.position.set(side, h / 2, off);
        b2.castShadow = true;
        g.add(b2);
      }
    }
  }

  // Bold red PENJARA sign on top front of cage
  const signTex = createJailSignTexture();
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.44, 0.12),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, h + 0.34, 0.62);
  g.add(signMesh);

  return g;
}

export interface UfoRig {
  group: THREE.Group;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  lightsRing: THREE.Group;
}

/** Cartoon 3D Flying Saucer UFO with glowing green tractor beam! */
export function createUfoMesh(toonMap: THREE.DataTexture): UfoRig {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshToonMaterial({
    color: 0xcbd5e1,
    gradientMap: toonMap,
  });
  const rimMat = new THREE.MeshToonMaterial({
    color: 0x475569,
    gradientMap: toonMap,
  });
  const domeMat = new THREE.MeshToonMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.82,
    gradientMap: toonMap,
  });

  // Main saucer disc
  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.55, 0.38, 18),
    hullMat
  );
  saucer.castShadow = true;
  group.add(saucer);

  const under = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 0.65, 0.24, 18),
    rimMat
  );
  under.position.y = -0.28;
  group.add(under);

  // Glass dome + cute mini green alien head inside!
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    domeMat
  );
  dome.position.y = 0.16;
  group.add(dome);

  // Spinning colorful saucer rim lights
  const lightsRing = new THREE.Group();
  const lightColors = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x4ade80];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: lightColors[i % lightColors.length] })
    );
    orb.position.set(Math.cos(angle) * 1.4, -0.05, Math.sin(angle) * 1.4);
    lightsRing.add(orb);
  }
  group.add(lightsRing);

  // Glowing green alien tractor beam cone shooting down!
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(
    new THREE.ConeGeometry(1.35, 4.4, 20, 1, true),
    beamMat
  );
  beamMesh.position.y = -2.45;
  group.add(beamMesh);

  return { group, beamMesh, beamMat, lightsRing };
}

export function createToonTreeMesh(
  toonMap: THREE.DataTexture,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshToonMaterial({
    color: 0x92400e,
    gradientMap: toonMap,
  });
  const leafDark = new THREE.MeshToonMaterial({
    color: 0x16a34a,
    gradientMap: toonMap,
  });
  const leafLight = new THREE.MeshToonMaterial({
    color: 0x4ade80,
    gradientMap: toonMap,
  });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.35, 8),
    trunkMat
  );
  trunk.position.y = 0.67;
  trunk.castShadow = true;
  group.add(trunk);

  const foliage1 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.88, 0),
    leafDark
  );
  foliage1.position.set(0, 1.65, 0);
  foliage1.castShadow = true;
  group.add(foliage1);

  const foliage2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.66, 0),
    leafLight
  );
  foliage2.position.set(0.32, 2.25, 0.18);
  foliage2.castShadow = true;
  group.add(foliage2);

  const foliage3 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.55, 0),
    leafLight
  );
  foliage3.position.set(-0.28, 2.18, -0.15);
  foliage3.castShadow = true;
  group.add(foliage3);

  group.scale.setScalar(scale);
  return group;
}

const featureGeometry = new THREE.SphereGeometry(1, 14, 10);

function oval(parent: THREE.Object3D, paint: THREE.Material, x: number, y: number, z: number,
  width: number, height: number, depth: number, tilt = 0) {
  const mesh = new THREE.Mesh(featureGeometry, paint);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.z = tilt;
  parent.add(mesh);
  return mesh;
}

function stylePortrait(head: THREE.Group, skin: THREE.Material, hair: THREE.Material, variant: number) {
  const part = variant % 2 ? 1 : -1;
  for (const side of [-1, 1]) {
    oval(head, skin, 0.368 * side, -0.026, 0, 0.074, 0.091, 0.066);
    oval(head, hair, 0.33 * side, 0.13, 0.14, 0.072, 0.164, 0.091, side * 0.22);
  }
  oval(head, skin, 0, -0.033, 0.373, 0.034, 0.027, 0.031);
  // The nape is visible in tracking shots, even with the school cap on.
  oval(head, hair, 0, 0.033, -0.209, 0.354, 0.252, 0.213);
  if (variant % 4 === 3) {
    for (const side of [-1, 1]) {
      oval(head, hair, side * 0.288, -0.094, -0.219, 0.121, 0.176, 0.115, side * 0.32);
    }
  }
  const fringe = new THREE.Group();
  head.add(fringe);
  if (variant % 3 === 1) {
    for (let i = -2; i <= 2; i++) {
      oval(fringe, hair, i * 0.13, 0.287 - i * i * 0.012, 0.23 - i * i * 0.023, 0.143, 0.133, 0.138);
    }
  } else {
    oval(fringe, hair, -part * 0.113, 0.275, 0.245, 0.245, 0.094, 0.112, part * 0.49);
    oval(fringe, hair, part * 0.218, 0.238, 0.175, 0.147, 0.091, 0.119, -part * 0.71);
    oval(fringe, hair, -part * 0.056, 0.354, 0.083, 0.214, 0.093, 0.19, part * 0.26);
  }
  return fringe;
}

function blinkAnimation(eyes: THREE.Mesh[], seed: number) {
  return (time: number) => {
    const phase = (time + (seed % 19) * 0.36) % 3.7;
    const openness = THREE.MathUtils.smoothstep(Math.abs(phase - 1.72), 0, 0.094);
    eyes[0].scale.y = eyes[1].scale.y = 0.13 + openness * 1.12;
    eyes[2].visible = eyes[3].visible = openness > 0.66;
  };
}

export type StudentExpression = "normal" | "happy" | "panic";

export interface ChibiStudentParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  blink: (time: number) => void;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  folderMesh: THREE.Mesh;
  auraRing: THREE.Mesh | null;
  smkAccessories: THREE.Group;
  setExpression: (expr: StudentExpression) => void;
  transformToPutihAbuAbu: () => void;
  setCharred: (on: boolean) => void;
  setElectrocuted: (on: boolean, flashHigh?: boolean) => void;
}

const SKIN_TONES = [0xffdfc4, 0xf7cfa9, 0xebba8e, 0xfad7bc];
const HAIR_COLORS = [0x1e293b, 0x3b2314, 0x0f172a, 0x451a03];

export function createChibiStudentMesh(
  majorColor: string,
  isVip: boolean,
  toonMap: THREE.DataTexture,
  seed: number,
  isGiftSultan = false
): ChibiStudentParts {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinColor = SKIN_TONES[seed % SKIN_TONES.length];
  const hairColor = HAIR_COLORS[(seed * 3) % HAIR_COLORS.length];

  const skinMat = new THREE.MeshToonMaterial({
    color: skinColor,
    gradientMap: toonMap,
  });
  const hairMat = new THREE.MeshToonMaterial({
    color: hairColor,
    gradientMap: toonMap,
  });
  const uniformMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(majorColor),
    gradientMap: toonMap,
  });
  const whiteMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap: toonMap,
  });
  const pantsMat = new THREE.MeshToonMaterial({
    color: 0x334155,
    gradientMap: toonMap,
  });
  const shoeMat = new THREE.MeshToonMaterial({
    color: 0x0f172a,
    gradientMap: toonMap,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.1, 0.24, 4, 8);
  legGeo.translate(0, -0.12, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(0.13, 0.38, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(-0.13, 0.38, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const shoeGeo = new RoundedBoxGeometry(0.19, 0.13, 0.28, 2, 0.045);
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
  shoeL.position.set(0, -0.30, 0.04);
  leftLeg.add(shoeL);

  const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
  shoeR.position.set(0, -0.30, 0.04);
  rightLeg.add(shoeR);

  // Chibi torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.31, 0.56, 12),
    uniformMat
  );
  torso.position.y = 0.68;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // White collar V
  const collar = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 4), whiteMat);
  collar.rotation.x = Math.PI;
  collar.rotation.y = Math.PI / 4;
  collar.position.set(0, 0.86, 0.22);
  bodyGroup.add(collar);

  // Matching major-colored backpack (kept even after Putih Abu-Abu swap!)
  const packColor = new THREE.Color(majorColor).offsetHSL(0, 0.05, -0.14);
  const packMat = new THREE.MeshToonMaterial({
    color: packColor,
    gradientMap: toonMap,
  });
  const backpack = new THREE.Mesh(
    new RoundedBoxGeometry(0.44, 0.48, 0.23, 2, 0.07),
    packMat
  );
  backpack.position.set(0, 0.7, -0.3);
  backpack.castShadow = true;
  bodyGroup.add(backpack);

  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.16, 0.06),
    whiteMat
  );
  pocket.position.set(0, 0.62, -0.42);
  bodyGroup.add(pocket);
  for (const side of [-1, 1]) {
    oval(bodyGroup, packMat, side * 0.206, 0.78, 0.148, 0.037, 0.19, 0.057, -side * 0.23);
  }
  for (const shoe of [shoeL, shoeR]) {
    oval(shoe, whiteMat, 0, -0.05, 0, 0.102, 0.03, 0.146);
  }

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.08, 0.28, 4, 8);
  armGeo.translate(0, -0.14, 0);
  const leftArm = new THREE.Mesh(armGeo, uniformMat);
  leftArm.position.set(0.29, 0.86, 0);
  leftArm.rotation.z = 0.2;
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, uniformMat);
  rightArm.position.set(-0.29, 0.86, 0);
  rightArm.rotation.z = -0.2;
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);
  for (const arm of [leftArm, rightArm]) {
    const wrist = 0.36;
    oval(arm, skinMat, 0, -wrist, 0, 0.092, 0.105, 0.096);
    oval(arm, skinMat, arm === leftArm ? -0.063 : 0.063, -wrist + 0.01, 0.054, 0.044, 0.054, 0.05);
    oval(arm, whiteMat, 0, -wrist + 0.096, 0, 0.096, 0.04, 0.096);
  }

  // Keep the folder in the hand facing the review camera.
  const folderMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(majorColor),
    emissive: new THREE.Color(majorColor),
    emissiveIntensity: 0.15,
    gradientMap: toonMap,
  });
  const folderMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.26, 0.05),
    folderMat
  );
  folderMesh.position.set(0.04, -0.46, 0.04);
  folderMesh.rotation.x = 0.45;
  const paperSlip = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.22, 0.06),
    whiteMat
  );
  paperSlip.position.set(0, 0.03, 0);
  folderMesh.add(paperSlip);
  leftArm.add(folderMesh);

  // Expressive Oversized Chibi Head Group
  const head = new THREE.Group();
  head.position.set(0, 1.3, 0);
  bodyGroup.add(head);

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 28, 20),
    skinMat
  );
  headSphere.castShadow = true;
  head.add(headSphere);

  // Hair cap + bangs tuft
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.408, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.46),
    hairMat
  );
  hair.position.set(0, 0.04, -0.02);

  hair.rotation.x = -0.2;
  head.add(hair);
  const fringe = stylePortrait(head, skinMat, hairMat, seed);

  // --- Expression Group 1: NORMAL (Cute sparkling eyes + gentle smile) ---
  const normalFace = new THREE.Group();
  const eyeGeo = new THREE.SphereGeometry(0.052, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.13, 0.02, 0.345);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.13, 0.02, 0.345);

  const glintGeo = new THREE.SphereGeometry(0.019, 6, 6);
  const glintL = new THREE.Mesh(glintGeo, eyeHighlightMat);
  glintL.position.set(-0.115, 0.04, 0.385);
  const glintR = new THREE.Mesh(glintGeo, eyeHighlightMat);
  glintR.position.set(0.145, 0.04, 0.385);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.014, 6, 12, Math.PI),
    eyeMat
  );
  smile.position.set(0, -0.075, 0.355);
  smile.rotation.z = Math.PI;
  normalFace.add(eyeL, eyeR, glintL, glintR, smile);
  head.add(normalFace);

  // --- Expression Group 2: HAPPY (Joyful ^ ^ eyes + big open happy smile!) ---
  const happyFace = new THREE.Group();
  happyFace.visible = false;
  const arcEyeGeo = new THREE.TorusGeometry(0.055, 0.016, 6, 12, Math.PI);
  const happyEyeL = new THREE.Mesh(arcEyeGeo, eyeMat);
  happyEyeL.position.set(-0.13, 0.01, 0.355);
  const happyEyeR = new THREE.Mesh(arcEyeGeo, eyeMat);
  happyEyeR.position.set(0.13, 0.01, 0.355);
  const bigSmile = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    new THREE.MeshBasicMaterial({ color: 0xe11d48 })
  );
  bigSmile.position.set(0, -0.065, 0.34);
  happyFace.add(happyEyeL, happyEyeR, bigSmile);
  head.add(happyFace);

  // --- Expression Group 3: PANIC (Giant O_O shocked eyes + screaming mouth!) ---
  const panicFace = new THREE.Group();
  panicFace.visible = false;
  const whiteEyeGeo = new THREE.SphereGeometry(0.085, 10, 10);
  const pEyeL = new THREE.Mesh(whiteEyeGeo, eyeHighlightMat);
  pEyeL.position.set(-0.135, 0.03, 0.335);
  const pEyeR = new THREE.Mesh(whiteEyeGeo, eyeHighlightMat);
  pEyeR.position.set(0.135, 0.03, 0.335);
  const tinyPupilGeo = new THREE.SphereGeometry(0.025, 8, 8);
  const pPupL = new THREE.Mesh(tinyPupilGeo, eyeMat);
  pPupL.position.set(-0.135, 0.03, 0.415);
  const pPupR = new THREE.Mesh(tinyPupilGeo, eyeMat);
  pPupR.position.set(0.135, 0.03, 0.415);
  const oMouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x881337 })
  );
  oMouth.scale.set(0.85, 1.25, 0.5);
  oMouth.position.set(0, -0.1, 0.36);
  panicFace.add(pEyeL, pEyeR, pPupL, pPupR, oMouth);
  head.add(panicFace);

  // Rosy cheeks
  const blushGeo = new THREE.SphereGeometry(0.05, 6, 6);
  const blushL = new THREE.Mesh(blushGeo, blushMat);
  blushL.scale.set(1.25, 0.65, 0.4);
  blushL.position.set(-0.22, -0.05, 0.32);
  const blushR = new THREE.Mesh(blushGeo, blushMat);
  blushR.scale.set(1.25, 0.65, 0.4);
  blushR.position.set(0.22, -0.05, 0.32);
  head.add(blushL, blushR);

  const setExpression = (expr: StudentExpression) => {
    normalFace.visible = expr === "normal";
    happyFace.visible = expr === "happy";
    panicFace.visible = expr === "panic";
  };

  // VIP accessories: Golden Royal Crown + Red-Gold Cape (for Gift Sultan!) OR Golden Toga Cap (for Follow VIP) + Sunglasses + Golden Aura Ring
  let auraRing: THREE.Mesh | null = null;
  if (isVip) {
    if (isGiftSultan) {
      // Majestic Royal Golden Crown for Gift Sultan!
      const sultanCrown = createCrownMesh(toonMap);
      // Hide the floating "#1" badge on the crown so Sultan's head & avatar look ultra clean
      for (const child of sultanCrown.children) {
        if (child instanceof THREE.Sprite) child.visible = false;
      }
      sultanCrown.position.set(0, 0.31, 0);
      sultanCrown.scale.setScalar(0.86);
      head.add(sultanCrown);

      // Royal Crimson & Gold VIP Cape flowing behind backpack!
      const capeMat = new THREE.MeshToonMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.22,
        side: THREE.DoubleSide,
        gradientMap: toonMap,
      });
      const capeTrimMat = new THREE.MeshToonMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.3,
        gradientMap: toonMap,
      });
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.05), capeMat);
      cape.position.set(0, 0.56, -0.44);
      cape.rotation.x = 0.24;
      const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.09, 0.07), capeTrimMat);
      capeTrim.position.set(0, 0.23, -0.52);
      capeTrim.rotation.x = 0.24;
      bodyGroup.add(cape, capeTrim);
    } else {
      const togaCap = createTogaCapMesh(toonMap, true);
      togaCap.position.set(0, 0.32, 0);
      togaCap.scale.setScalar(1.12);
      head.add(togaCap);

      // Glorious Golden-White Star Wings on the back for Follow VIP!
      const wingGoldMat = new THREE.MeshToonMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.42,
        gradientMap: toonMap,
      });
      const wingTipMat = new THREE.MeshToonMaterial({
        color: 0xfef9c3,
        emissive: 0xfacc15,
        emissiveIntensity: 0.55,
        gradientMap: toonMap,
      });
      for (const side of [-1, 1] as const) {
        const wing = new THREE.Group();
        wing.position.set(side * 0.24, 0.78, -0.36);
        wing.rotation.y = side * -0.32;
        wing.rotation.z = side * 0.28;

        const feather1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.17, 0.05), wingGoldMat);
        feather1.position.set(side * 0.26, 0.16, 0);
        feather1.rotation.z = side * 0.24;
        const feather2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.05), wingTipMat);
        feather2.position.set(side * 0.22, 0.0, 0.01);
        feather2.rotation.z = side * 0.08;
        const feather3 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.05), wingGoldMat);
        feather3.position.set(side * 0.16, -0.14, 0.02);
        feather3.rotation.z = side * -0.08;
        wing.add(feather1, feather2, feather3);
        bodyGroup.add(wing);
      }
    }

    // Cool VIP sunglasses (just like the reference VIP close-up!)
    const shadesMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const frameMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const shadeBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.05), shadesMat);
    shadeBar.position.set(0, 0.025, 0.365);
    const shadeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.03, 0.055), frameMat);
    shadeTrim.position.set(0, 0.085, 0.365);
    head.add(shadeBar, shadeTrim);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    auraRing = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.74, 24), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.04;
    // Add 4 glowing mini orbit orbs right onto the rotating aura ring!
    const orbGeo = new THREE.OctahedronGeometry(0.11, 0);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let oi = 0; oi < 4; oi++) {
      const a = (oi / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.32 + (oi % 2) * 0.36);
      auraRing.add(orb);
    }
    root.add(auraRing);
  }

  // === ICONIC INDONESIAN SMK PUTIH ABU-ABU ACCESSORIES (revealed on acceptance!) ===
  const smkAccessories = new THREE.Group();
  smkAccessories.visible = false;

  const abuMat = new THREE.MeshToonMaterial({
    color: 0x64748b,
    gradientMap: toonMap,
  });
  const abuCapMat = new THREE.MeshToonMaterial({
    color: 0x475569,
    gradientMap: toonMap,
  });
  const beltMat = new THREE.MeshToonMaterial({
    color: 0x0f172a,
    gradientMap: toonMap,
  });
  const osisGoldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const osisRedMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });

  // Gray SMK Necktie
  const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.08), abuMat);
  tieKnot.position.set(0, 0.88, 0.28);
  smkAccessories.add(tieKnot);

  const tieBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.06), abuMat);
  tieBody.position.set(0, 0.68, 0.295);
  smkAccessories.add(tieBody);

  // Chest Pocket + OSIS Patch
  const pocketPatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.045),
    whiteMat
  );
  pocketPatch.position.set(0.145, 0.75, 0.26);
  smkAccessories.add(pocketPatch);

  const osisBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.068, 0.055),
    osisGoldMat
  );
  osisBadge.position.set(0.145, 0.76, 0.275);
  smkAccessories.add(osisBadge);

  const sleeveBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.09, 0.055),
    osisRedMat
  );
  sleeveBadge.position.set(-0.075, -0.09, 0.014);
  sleeveBadge.visible = false;
  rightArm.add(sleeveBadge);

  // Black Waist Belt with Gold Buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.312, 0.32, 0.09, 12),
    beltMat
  );
  belt.position.set(0, 0.44, 0);
  smkAccessories.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.085, 0.065),
    osisGoldMat
  );
  buckle.position.set(0, 0.44, 0.31);
  smkAccessories.add(buckle);

  bodyGroup.add(smkAccessories);

  // Classic Gray SMK OSIS Cap attached to head (for non-VIP)
  const smkCapGroup = new THREE.Group();
  smkCapGroup.visible = false;
  if (!isVip) {
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.445, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
      abuCapMat
    );
    capCrown.position.set(0, 0.04, 0.01);
    smkCapGroup.add(capCrown);

    const capVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.29,
        0.34,
        0.05,
        12,
        1,
        false,
        -Math.PI * 0.35,
        Math.PI * 0.7
      ),
      abuMat
    );
    capVisor.position.set(0, 0.14, 0.24);
    capVisor.rotation.x = 0.06;
    smkCapGroup.add(capVisor);

    const capLogo = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      osisGoldMat
    );
    capLogo.position.set(0, 0.24, 0.408);
    smkCapGroup.add(capLogo);
  }
  head.add(smkCapGroup);

  // === CARTOON X-RAY SKELETON RIG (GLOWING SKULL, RIBCAGE, SPINE & BONES ON LIGHTNING STRIKE!) ===
  const skeletonGroup = new THREE.Group();
  skeletonGroup.visible = false;
  const boneMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

  // 1. Glowing White Cartoon Skull inside head (y = 1.30)
  const skullGroup = new THREE.Group();
  skullGroup.position.set(0, 1.3, 0);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), boneMat);
  cranium.position.y = 0.04;
  skullGroup.add(cranium);

  // Cheekbones + Upper Jaw
  const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.28), boneMat);
  upperJaw.position.set(0, -0.17, 0.07);
  skullGroup.add(upperJaw);

  // Chattering Lower Jaw with teeth stripes!
  const skeletonJaw = new THREE.Group();
  skeletonJaw.position.set(0, -0.26, 0.08);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.1, 0.24), boneMat);
  skeletonJaw.add(lowerJaw);
  for (let ti = -2; ti <= 2; ti++) {
    const gap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.09, 0.04), socketMat);
    gap.position.set(ti * 0.052, 0.045, 0.115);
    skeletonJaw.add(gap);
  }
  skullGroup.add(skeletonJaw);

  // Hollow Dark Eye Sockets + Nose Triangle (facing +Z of head!)
  const sockGeo = new THREE.SphereGeometry(0.085, 10, 10);
  const sockL = new THREE.Mesh(sockGeo, socketMat);
  sockL.scale.set(1.05, 1.15, 0.55);
  sockL.position.set(-0.11, 0.03, 0.28);
  const sockR = new THREE.Mesh(sockGeo, socketMat);
  sockR.scale.set(1.05, 1.15, 0.55);
  sockR.position.set(0.11, 0.03, 0.28);
  const noseHole = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 3), socketMat);
  noseHole.position.set(0, -0.075, 0.305);
  skullGroup.add(sockL, sockR, noseHole);
  skeletonGroup.add(skullGroup);

  // 2. Spine + 4 Pairs of Curved White Ribcage Bones inside torso!
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.58, 8), boneMat);
  spine.position.set(0, 0.72, -0.02);
  skeletonGroup.add(spine);

  const collarBone = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.07), boneMat);
  collarBone.position.set(0, 0.92, 0.04);
  skeletonGroup.add(collarBone);

  for (let ri = 0; ri < 4; ri++) {
    const ribRadius = 0.21 - ri * 0.014;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(ribRadius, 0.028, 6, 16, Math.PI * 1.35),
      boneMat
    );
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -Math.PI * 0.175;
    rib.position.set(0, 0.85 - ri * 0.088, 0.02);
    skeletonGroup.add(rib);
  }

  // Pelvis Bone
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.16), boneMat);
  pelvis.position.set(0, 0.45, 0);
  skeletonGroup.add(pelvis);

  // Arm & Leg Bones with Rounded Joints!
  const boneRodGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.32, 6);
  const jointGeo = new THREE.SphereGeometry(0.055, 6, 6);
  for (const side of [-1, 1] as const) {
    const armB = new THREE.Mesh(boneRodGeo, boneMat);
    armB.position.set(side * 0.36, 0.74, 0);
    armB.rotation.z = side * -0.45;
    const shJ = new THREE.Mesh(jointGeo, boneMat);
    shJ.position.set(side * 0.28, 0.88, 0);
    const legB = new THREE.Mesh(boneRodGeo, boneMat);
    legB.position.set(side * 0.13, 0.38, 0);
    const knJ = new THREE.Mesh(jointGeo, boneMat);
    knJ.position.set(side * 0.13, 0.12, 0);
    skeletonGroup.add(armB, shJ, legB, knJ);
  }

  // Crackling Electric Arcs orbiting the X-Ray Skeleton!
  const xrayArcsGroup = new THREE.Group();
  const arcGoldMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const arcCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (let ai = 0; ai < 6; ai++) {
    const a = (ai / 6) * Math.PI * 2;
    const arc = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      ai % 2 === 0 ? arcGoldMat : arcCyanMat
    );
    arc.scale.set(0.45, 2.4, 0.45);
    arc.position.set(Math.cos(a) * 0.56, 0.55 + (ai % 3) * 0.42, Math.sin(a) * 0.45);
    arc.rotation.z = (ai % 2 === 0 ? 1 : -1) * 0.65;
    xrayArcsGroup.add(arc);
  }
  skeletonGroup.add(xrayArcsGroup);
  bodyGroup.add(skeletonGroup);

  // === COMIC ELECTROCUTED HAIR SPIKES & CRACKLING BOLTS (revealed on lightning strike!) ===
  const charredFxGroup = new THREE.Group();
  charredFxGroup.visible = false;
  const sootHairMat = new THREE.MeshToonMaterial({
    color: 0x090d16,
    gradientMap: toonMap,
  });
  const spikeGeo = new THREE.ConeGeometry(0.13, 0.5, 6);
  for (let si = 0; si < 9; si++) {
    const a = (si / 9) * Math.PI * 2;
    const spike = new THREE.Mesh(spikeGeo, sootHairMat);
    spike.position.set(Math.cos(a) * 0.27, 0.36 + (si % 2) * 0.1, Math.sin(a) * 0.24);
    spike.rotation.z = -Math.cos(a) * 0.62;
    spike.rotation.x = Math.sin(a) * 0.52;
    charredFxGroup.add(spike);
  }
  const sparkBoltMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let zi = 0; zi < 4; zi++) {
    const a = (zi / 4) * Math.PI * 2 + 0.4;
    const zb = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sparkBoltMat);
    zb.scale.set(0.6, 1.9, 0.6);
    zb.position.set(Math.cos(a) * 0.52, 0.1 + (zi % 2) * 0.22, Math.sin(a) * 0.44);
    zb.rotation.z = (zi % 2 === 0 ? 1 : -1) * 0.6;
    charredFxGroup.add(zb);
  }
  head.add(charredFxGroup);

  const origUniformHex = new THREE.Color(majorColor).getHex();
  const origPackHex = packColor.getHex();
  const bodyMats = [skinMat, hairMat, uniformMat, pantsMat, packMat, whiteMat, shoeMat];

  const setElectrocuted = (on: boolean, flashHigh = true) => {
    skeletonGroup.visible = on;
    if (on) {
      normalFace.visible = false;
      happyFace.visible = false;
      panicFace.visible = false;
      blushL.visible = false;
      blushR.visible = false;
      folderMesh.visible = false;

      // Translucent X-Ray blue-black silhouette revealing bright glowing white skeleton inside!
      const shellHex = flashHigh ? 0x0c4a6e : 0x090d16;
      const shellEmissive = flashHigh ? 0x38bdf8 : 0xfacc15;
      for (const m of bodyMats) {
        m.transparent = true;
        m.opacity = flashHigh ? 0.24 : 0.32;
        m.depthWrite = false;
        m.color.setHex(shellHex);
        m.emissive.setHex(shellEmissive);
        m.emissiveIntensity = flashHigh ? 0.85 : 0.55;
        m.needsUpdate = true;
      }
      boneMat.color.setHex(flashHigh ? 0xffffff : 0xfef08a);
      skeletonJaw.position.y = flashHigh ? -0.28 : -0.23;
      xrayArcsGroup.rotation.y += 0.55;
      charredFxGroup.visible = true;
    } else {
      for (const m of bodyMats) {
        m.transparent = false;
        m.opacity = 1;
        m.depthWrite = true;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.needsUpdate = true;
      }
      blushL.visible = true;
      blushR.visible = true;
    }
  };

  const setCharred = (on: boolean) => {
    setElectrocuted(false);
    if (on) {
      skinMat.color.setHex(0x18181b);
      hairMat.color.setHex(0x09090b);
      uniformMat.color.setHex(0x111827);
      pantsMat.color.setHex(0x0f172a);
      packMat.color.setHex(0x111827);
      whiteMat.color.setHex(0x334155);
      shoeMat.color.setHex(0x09090b);
      blushMat.color.setHex(0x27272a);
      charredFxGroup.visible = true;
      setExpression("panic");
    } else {
      skinMat.color.setHex(skinColor);
      hairMat.color.setHex(hairColor);
      uniformMat.color.setHex(smkAccessories.visible ? 0xffffff : origUniformHex);
      pantsMat.color.setHex(smkAccessories.visible ? 0x94a3b8 : 0x334155);
      packMat.color.setHex(origPackHex);
      whiteMat.color.setHex(0xffffff);
      shoeMat.color.setHex(0x0f172a);
      blushMat.color.setHex(0xfb7185);
      charredFxGroup.visible = false;
    }
    for (const m of bodyMats) m.needsUpdate = true;
    blushMat.needsUpdate = true;
  };

  const transformToPutihAbuAbu = () => {
    setCharred(false);
    uniformMat.color.setHex(0xffffff);
    uniformMat.needsUpdate = true;
    pantsMat.color.setHex(0x94a3b8);
    pantsMat.needsUpdate = true;
    smkAccessories.visible = true;
    sleeveBadge.visible = true;
    smkCapGroup.visible = true;
    if (!isVip) fringe.visible = false;
    folderMesh.visible = false;
    setExpression("happy");
  };

  return {
    root,
    bodyGroup,
    blink: blinkAnimation([eyeL, eyeR, glintL, glintR], seed),
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    folderMesh,
    auraRing,
    smkAccessories,
    setExpression,
    transformToPutihAbuAbu,
    setCharred,
    setElectrocuted,
  };
}

export type OfficerExpression =
  | "happy"
  | "thinking"
  | "angry"
  | "excited"
  | "shocked"
  | "smug";

function createEmotionBubbleTexture(
  symbol: string,
  bgColor: string,
  borderColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;

  ctx.beginPath();
  ctx.arc(80, 74, 58, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Comic speech pointer at bottom-left
  ctx.beginPath();
  ctx.moveTo(46, 118);
  ctx.lineTo(26, 148);
  ctx.lineTo(72, 126);
  ctx.closePath();
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 62px "Apple Color Emoji", "Segoe UI Emoji", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(symbol, 80, 78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface HeroOfficerParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  blink: (time: number) => void;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  stampProp: THREE.Group;
  stampPadMat: THREE.MeshToonMaterial;
  badgeSprite: THREE.Sprite;
  emotionSprite: THREE.Sprite;
  shirtMat: THREE.MeshToonMaterial;
  applyPersonality: (officerIndex: number, shirtHex?: string) => void;
  setExpression: (expr: OfficerExpression) => void;
}

/**
 * Builds the expressive foreground Hero Panitia Officer with hot-swappable
 * personality accessories AND 6 lively dynamic facial expressions + comic emotion icon:
 * - 0 (Bu Ramah 😊): Emerald jacket, hair bun
 * - 1 (Kak Teliti 🧐): Royal blue jacket, oversized cartoon golden glasses
 * - 2 (Pak Galak 😡): Crimson jacket, signature mustache
 */
export function createHeroOfficerMesh(
  toonMap: THREE.DataTexture,
  name: string,
  emoji: string,
  initialPct: number
): HeroOfficerParts {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshToonMaterial({
    color: 0xfad7bc,
    gradientMap: toonMap,
  });
  const hairMat = new THREE.MeshToonMaterial({
    color: 0x1e293b,
    gradientMap: toonMap,
  });
  const shirtMat = new THREE.MeshToonMaterial({
    color: 0x059669,
    gradientMap: toonMap,
  });
  const pantsMat = new THREE.MeshToonMaterial({
    color: 0x1e293b,
    gradientMap: toonMap,
  });
  const bootMat = new THREE.MeshToonMaterial({
    color: 0x78350f,
    gradientMap: toonMap,
  });
  const tieMat = new THREE.MeshToonMaterial({
    color: 0xdc2626,
    gradientMap: toonMap,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const whiteBasicMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
  const angryFlushMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const mouthRedMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
  const mouthDarkMat = new THREE.MeshBasicMaterial({ color: 0x881337 });

  // Legs with sturdy boots (clearly visible during flying side-kick!)
  const legGeo = new THREE.CapsuleGeometry(0.115, 0.36, 4, 8);
  legGeo.translate(0, -0.18, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.16, 0.53, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.16, 0.53, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const bootGeo = new THREE.BoxGeometry(0.22, 0.16, 0.36);
  const bootL = new THREE.Mesh(bootGeo, bootMat);
  bootL.position.set(0, -0.42, 0.07);
  leftLeg.add(bootL);

  const bootR = new THREE.Mesh(bootGeo, bootMat);
  bootR.position.set(0, -0.42, 0.07);
  rightLeg.add(bootR);

  // Torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.78, 12),
    shirtMat
  );
  torso.position.y = 0.96;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.07), tieMat);
  tie.position.set(0, 1.02, 0.32);
  bodyGroup.add(tie);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.095, 0.34, 4, 8);
  armGeo.translate(0, -0.17, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(0.35, 1.22, 0.08);
  leftArm.rotation.x = -0.55;
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(-0.35, 1.22, 0.08);
  rightArm.rotation.x = -0.55;
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);
  for (const arm of [leftArm, rightArm]) {
    const wrist = 0.44;
    oval(arm, skinMat, 0, -wrist, 0, 0.092, 0.105, 0.096);
    oval(arm, skinMat, arm === leftArm ? -0.063 : 0.063, -wrist + 0.01, 0.054, 0.044, 0.054, 0.05);
    oval(arm, whiteBasicMat, 0, -wrist + 0.096, 0, 0.096, 0.04, 0.096);
  }

  // Giant Cartoon Rubber Stamp held in Right Hand (for dramatic desk slam!)
  const stampProp = new THREE.Group();
  stampProp.position.set(0, -0.42, 0.16);
  stampProp.visible = false;
  const handleMat = new THREE.MeshToonMaterial({
    color: 0x92400e,
    gradientMap: toonMap,
  });
  const stampPadMat = new THREE.MeshToonMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.35,
    gradientMap: toonMap,
  });
  const sHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.05, 0.28, 10),
    handleMat
  );
  sHandle.position.y = 0.14;
  const sKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), handleMat);
  sKnob.position.y = 0.3;
  const sBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.12, 0.26),
    stampPadMat
  );
  stampProp.add(sHandle, sKnob, sBase);
  rightArm.add(stampProp);

  // Head Group
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  bodyGroup.add(head);

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 28, 20),
    skinMat
  );
  headSphere.castShadow = true;
  head.add(headSphere);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.408, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.46),
    hairMat
  );
  hair.position.set(0, 0.04, -0.02);
  hair.rotation.x = -0.2;
  head.add(hair);
  stylePortrait(head, skinMat, hairMat, 0);

  // === PERSONALITY ACCESSORIES (Persistent across facial expressions!) ===
  // 0: Bu Ramah 😊 (Hair Bun + Pearls)
  const ramahAccessories = new THREE.Group();
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), hairMat);
  const hairPin = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.024, 6, 12),
    new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: toonMap })
  );
  hairPin.position.set(0, 0.22, -0.28);
  bun.position.set(0, 0.362, -0.193);
  for (const side of [-1, 1]) {
    oval(ramahAccessories, whiteBasicMat, side * 0.39, -0.108, 0.035, 0.042, 0.048, 0.042);
    oval(bodyGroup, whiteBasicMat, side * 0.086, 1.242, 0.303, 0.065, 0.143, 0.043, -side * 0.53);
  }
  oval(ramahAccessories, tieMat, 0.302, 0.23, 0.223, 0.063, 0.044, 0.05);
  ramahAccessories.add(bun, hairPin);
  head.add(ramahAccessories);

  // 1: Kak Teliti 🧐 (Big Round Golden Eyeglasses)
  const telitiAccessories = new THREE.Group();
  telitiAccessories.visible = false;
  const glassMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    gradientMap: toonMap,
  });
  const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 6, 16), glassMat);
  rimL.position.set(-0.13, 0.02, 0.375);
  const rimR = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 6, 16), glassMat);
  rimR.position.set(0.13, 0.02, 0.375);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.025), glassMat);
  bridge.position.set(0, 0.03, 0.38);
  telitiAccessories.add(rimL, rimR, bridge);
  head.add(telitiAccessories);

  // 2: Pak Galak 😡 (Signature Mustache)
  const galakAccessories = new THREE.Group();
  galakAccessories.visible = false;
  const mustache = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.055, 0.06),
    hairMat
  );
  mustache.position.set(0, -0.065, 0.375);
  galakAccessories.add(mustache);
  head.add(galakAccessories);

  // === 6 DYNAMIC FACIAL EXPRESSIONS FOR OFFICER ===
  const eyeGeo = new THREE.SphereGeometry(0.05, 10, 10);
  const glintGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const blushGeo = new THREE.SphereGeometry(0.052, 6, 6);
  const browGeo = new THREE.BoxGeometry(0.16, 0.042, 0.045);

  // 1. HAPPY (Warm sparkling eyes, smile, rosy cheeks)
  const happyFace = new THREE.Group();
  const hEyeL = new THREE.Mesh(eyeGeo, eyeMat);
  hEyeL.position.set(-0.125, 0.025, 0.35);
  const hEyeR = new THREE.Mesh(eyeGeo, eyeMat);
  hEyeR.position.set(0.125, 0.025, 0.35);
  const hGlintL = new THREE.Mesh(glintGeo, whiteBasicMat);
  hGlintL.position.set(-0.11, 0.045, 0.39);
  const hGlintR = new THREE.Mesh(glintGeo, whiteBasicMat);
  hGlintR.position.set(0.14, 0.045, 0.39);
  for (const side of [-1, 1]) {
    oval(happyFace, hairMat, side * 0.13, 0.126, 0.341, 0.054, 0.014, 0.019, -side * 0.16);
  }
  const hSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.017, 6, 12, Math.PI),
    eyeMat
  );
  hSmile.position.set(0, -0.085, 0.355);
  hSmile.rotation.z = Math.PI;
  const hBlushL = new THREE.Mesh(blushGeo, blushMat);
  hBlushL.scale.set(1.2, 0.65, 0.4);
  hBlushL.position.set(-0.22, -0.05, 0.315);
  const hBlushR = new THREE.Mesh(blushGeo, blushMat);
  hBlushR.scale.set(1.2, 0.65, 0.4);
  hBlushR.position.set(0.22, -0.05, 0.315);
  happyFace.add(hEyeL, hEyeR, hGlintL, hGlintR, hSmile, hBlushL, hBlushR);
  head.add(happyFace);

  // 2. THINKING (Inspecting squint + raised skeptical brow + tiny side mouth)
  const thinkingFace = new THREE.Group();
  thinkingFace.visible = false;
  const tEyeL = new THREE.Mesh(eyeGeo, eyeMat);
  tEyeL.scale.set(1.05, 0.62, 1);
  tEyeL.position.set(-0.125, 0.02, 0.355);
  const tEyeR = new THREE.Mesh(eyeGeo, eyeMat);
  tEyeR.scale.set(1.12, 1.05, 1);
  tEyeR.position.set(0.125, 0.03, 0.355);
  const tBrowL = new THREE.Mesh(browGeo, hairMat);
  tBrowL.position.set(-0.13, 0.1, 0.365);
  tBrowL.rotation.z = -0.18;
  const tBrowR = new THREE.Mesh(browGeo, hairMat);
  tBrowR.position.set(0.13, 0.145, 0.365);
  tBrowR.rotation.z = 0.24;
  const tMouth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.026, 0.022), eyeMat);
  tMouth.position.set(0.03, -0.115, 0.36);
  tMouth.rotation.z = 0.12;
  thinkingFace.add(tEyeL, tEyeR, tBrowL, tBrowR, tMouth);
  head.add(thinkingFace);

  // 3. ANGRY (Furious V-brows, sharp blazing eyes, shouting open mouth with teeth, red flush!)
  const angryFace = new THREE.Group();
  angryFace.visible = false;
  const aScleraGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const aScleraL = new THREE.Mesh(aScleraGeo, whiteBasicMat);
  aScleraL.position.set(-0.125, 0.02, 0.34);
  const aScleraR = new THREE.Mesh(aScleraGeo, whiteBasicMat);
  aScleraR.position.set(0.125, 0.02, 0.34);
  const aPupilGeo = new THREE.SphereGeometry(0.03, 8, 8);
  const aPupL = new THREE.Mesh(aPupilGeo, eyeMat);
  aPupL.position.set(-0.12, 0.015, 0.4);
  const aPupR = new THREE.Mesh(aPupilGeo, eyeMat);
  aPupR.position.set(0.12, 0.015, 0.4);
  const aBrowL = new THREE.Mesh(browGeo, hairMat);
  aBrowL.scale.set(1.22, 1.25, 1.1);
  aBrowL.position.set(-0.13, 0.115, 0.375);
  aBrowL.rotation.z = -0.44;
  const aBrowR = new THREE.Mesh(browGeo, hairMat);
  aBrowR.scale.set(1.22, 1.25, 1.1);
  aBrowR.position.set(0.13, 0.115, 0.375);
  aBrowR.rotation.z = 0.44;
  const aMouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.095, 0.045), mouthDarkMat);
  aMouth.position.set(0, -0.145, 0.355);
  const aTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.05), whiteBasicMat);
  aTeeth.position.set(0, -0.118, 0.362);
  const aFlushL = new THREE.Mesh(blushGeo, angryFlushMat);
  aFlushL.scale.set(1.2, 0.65, 0.4);
  aFlushL.position.set(-0.22, -0.05, 0.315);
  const aFlushR = new THREE.Mesh(blushGeo, angryFlushMat);
  aFlushR.scale.set(1.2, 0.65, 0.4);
  aFlushR.position.set(0.22, -0.05, 0.315);
  angryFace.add(
    aScleraL,
    aScleraR,
    aPupL,
    aPupR,
    aBrowL,
    aBrowR,
    aMouth,
    aTeeth,
    aFlushL,
    aFlushR
  );
  head.add(angryFace);

  // 4. EXCITED (Joyful ^ ^ happy arc eyes + big open laughing smile!)
  const excitedFace = new THREE.Group();
  excitedFace.visible = false;
  const arcGeo = new THREE.TorusGeometry(0.06, 0.018, 6, 12, Math.PI);
  const eEyeL = new THREE.Mesh(arcGeo, eyeMat);
  eEyeL.position.set(-0.125, 0.02, 0.36);
  const eEyeR = new THREE.Mesh(arcGeo, eyeMat);
  eEyeR.position.set(0.125, 0.02, 0.36);
  const eMouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    mouthRedMat
  );
  eMouth.position.set(0, -0.085, 0.34);
  const eBlushL = new THREE.Mesh(blushGeo, blushMat);
  eBlushL.scale.set(1.4, 0.75, 0.4);
  eBlushL.position.set(-0.23, -0.04, 0.315);
  const eBlushR = new THREE.Mesh(blushGeo, blushMat);
  eBlushR.scale.set(1.4, 0.75, 0.4);
  eBlushR.position.set(0.23, -0.04, 0.315);
  excitedFace.add(eEyeL, eEyeR, eMouth, eBlushL, eBlushR);
  head.add(excitedFace);

  // 5. SHOCKED (Wide O_O eyes + jaw-drop O mouth for UFO Abduction!)
  const shockedFace = new THREE.Group();
  shockedFace.visible = false;
  const sWhiteGeo = new THREE.SphereGeometry(0.088, 10, 10);
  const sEyeL = new THREE.Mesh(sWhiteGeo, whiteBasicMat);
  sEyeL.position.set(-0.13, 0.03, 0.335);
  const sEyeR = new THREE.Mesh(sWhiteGeo, whiteBasicMat);
  sEyeR.position.set(0.13, 0.03, 0.335);
  const sPupGeo = new THREE.SphereGeometry(0.026, 8, 8);
  const sPupL = new THREE.Mesh(sPupGeo, eyeMat);
  sPupL.position.set(-0.13, 0.03, 0.415);
  const sPupR = new THREE.Mesh(sPupGeo, eyeMat);
  sPupR.position.set(0.13, 0.03, 0.415);
  const sBrowL = new THREE.Mesh(browGeo, hairMat);
  sBrowL.position.set(-0.13, 0.16, 0.355);
  sBrowL.rotation.z = 0.22;
  const sBrowR = new THREE.Mesh(browGeo, hairMat);
  sBrowR.position.set(0.13, 0.16, 0.355);
  sBrowR.rotation.z = -0.22;
  const sMouth = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), mouthDarkMat);
  sMouth.scale.set(0.82, 1.25, 0.5);
  sMouth.position.set(0, -0.135, 0.355);
  shockedFace.add(sEyeL, sEyeR, sPupL, sPupR, sBrowL, sBrowR, sMouth);
  head.add(shockedFace);

  // 6. SMUG (Cheeky grin + squinted eyes when iron cage drops!)
  const smugFace = new THREE.Group();
  smugFace.visible = false;
  const smEyeGeo = new THREE.BoxGeometry(0.11, 0.032, 0.03);
  const smEyeL = new THREE.Mesh(smEyeGeo, eyeMat);
  smEyeL.position.set(-0.125, 0.025, 0.365);
  smEyeL.rotation.z = -0.12;
  const smEyeR = new THREE.Mesh(smEyeGeo, eyeMat);
  smEyeR.position.set(0.125, 0.025, 0.365);
  smEyeR.rotation.z = 0.12;
  const smBrowL = new THREE.Mesh(browGeo, hairMat);
  smBrowL.position.set(-0.13, 0.12, 0.365);
  smBrowL.rotation.z = -0.18;
  const smBrowR = new THREE.Mesh(browGeo, hairMat);
  smBrowR.position.set(0.13, 0.14, 0.365);
  smBrowR.rotation.z = 0.25;
  const smGrin = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI * 0.85),
    eyeMat
  );
  smGrin.position.set(0.02, -0.095, 0.358);
  smGrin.rotation.z = Math.PI + 0.18;
  smugFace.add(smEyeL, smEyeR, smBrowL, smBrowR, smGrin);
  head.add(smugFace);

  // Floating 3D Comic Emotion Icon next to Officer's head!
  const emotionTextures: Record<Exclude<OfficerExpression, "happy">, THREE.CanvasTexture> = {
    angry: createEmotionBubbleTexture("💢", "#fef2f2", "#ef4444"),
    thinking: createEmotionBubbleTexture("🧐", "#fefce8", "#eab308"),
    excited: createEmotionBubbleTexture("✨", "#ecfdf5", "#10b981"),
    shocked: createEmotionBubbleTexture("😱", "#eff6ff", "#38bdf8"),
    smug: createEmotionBubbleTexture("😆", "#fff7ed", "#f97316"),
  };

  const emotionMat = new THREE.SpriteMaterial({
    map: emotionTextures.excited,
    transparent: true,
    depthTest: false,
  });
  const emotionSprite = new THREE.Sprite(emotionMat);
  emotionSprite.scale.set(0.54, 0.54, 1);
  emotionSprite.position.set(-0.56, 2.1, 0.18);
  emotionSprite.renderOrder = 8;
  emotionSprite.visible = false;
  bodyGroup.add(emotionSprite);

  // Compact Officer badge (hidden by default since desk plaque already shows officer cleanly without clutter!)
  const badgeTex = createOfficerBadgeTexture(name, emoji, initialPct);
  const badgeSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthTest: false,
    })
  );
  badgeSprite.scale.set(1.2, 0.36, 1);
  badgeSprite.position.set(0, 2.35, 0);
  badgeSprite.renderOrder = 6;
  badgeSprite.visible = false;
  bodyGroup.add(badgeSprite);

  let currentExpr: OfficerExpression = "happy";

  const setExpression = (expr: OfficerExpression) => {
    if (currentExpr === expr) return;
    currentExpr = expr;
    happyFace.visible = expr === "happy";
    thinkingFace.visible = expr === "thinking";
    angryFace.visible = expr === "angry";
    excitedFace.visible = expr === "excited";
    shockedFace.visible = expr === "shocked";
    smugFace.visible = expr === "smug";

    if (expr === "happy") {
      emotionSprite.visible = false;
    } else {
      emotionMat.map = emotionTextures[expr];
      emotionMat.needsUpdate = true;
      emotionSprite.visible = true;
    }
  };

  const SHIRT_BY_OFFICER = [0x059669, 0x1d4ed8, 0xbe123c];

  const applyPersonality = (officerIndex: number, shirtHex?: string) => {
    const idx = officerIndex === 0 || officerIndex === 2 ? officerIndex : 1;
    if (shirtHex && /^#[0-9a-fA-F]{6}$/.test(shirtHex)) {
      shirtMat.color.set(shirtHex);
    } else {
      shirtMat.color.setHex(SHIRT_BY_OFFICER[idx]);
    }
    shirtMat.needsUpdate = true;
    ramahAccessories.visible = idx === 0;
    telitiAccessories.visible = idx === 1;
    galakAccessories.visible = idx === 2;
    // Set default signature expression for each officer personality
    setExpression(idx === 0 ? "happy" : idx === 1 ? "thinking" : "angry");
  };

  return {
    root,
    bodyGroup,
    blink: blinkAnimation([hEyeL, hEyeR, hGlintL, hGlintR], 0),
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    stampProp,
    stampPadMat,
    badgeSprite,
    emotionSprite,
    shirtMat,
    applyPersonality,
    setExpression,
  };
}

// ============================================================================
// GIFT SULTAN RED CARPET GALA & CHEERING SPECTATOR CROWD RIG
// ============================================================================

function createRedCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Rich Royal Crimson Velvet Base
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "#991b1b");
  grad.addColorStop(0.14, "#dc2626");
  grad.addColorStop(0.5, "#ef4444");
  grad.addColorStop(0.86, "#dc2626");
  grad.addColorStop(1, "#991b1b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Double Gold Trim Borders along both edges
  ctx.fillStyle = "#facc15";
  ctx.fillRect(10, 0, 14, 512);
  ctx.fillRect(232, 0, 14, 512);
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(30, 0, 5, 512);
  ctx.fillRect(221, 0, 5, 512);

  // Subtle Royal Golden Star Emblems repeating down the center
  ctx.fillStyle = "rgba(254, 240, 138, 0.36)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 54px "Plus Jakarta Sans", system-ui, sans-serif`;
  for (let y = 64; y < 512; y += 128) {
    ctx.fillText("★", 128, y);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.needsUpdate = true;
  return tex;
}

function createCheerBubbleTexture(
  label: string,
  bgColor: string,
  borderColor: string,
  textColor = "#0f172a"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 116;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 10, 8, 300, 74, 24);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Speech pointer
  ctx.beginPath();
  ctx.moveTo(146, 80);
  ctx.lineTo(160, 106);
  ctx.lineTo(174, 80);
  ctx.closePath();
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = bgColor;
  ctx.fillRect(148, 75, 24, 9);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = textColor;
  ctx.font = `900 30px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(label, 160, 46, 276);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCameraFlashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const cx = 96;
  const cy = 96;

  const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
  rad.addColorStop(0, "rgba(255, 255, 255, 1)");
  rad.addColorStop(0.28, "rgba(254, 249, 195, 0.92)");
  rad.addColorStop(0.65, "rgba(250, 204, 21, 0.32)");
  rad.addColorStop(1, "rgba(250, 204, 21, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 192, 192);

  // Crisp 4-point Hollywood starburst flare
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.ellipse(0, 0, i % 2 === 0 ? 84 : 52, i % 2 === 0 ? 7 : 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpectatorAvatarTexture(
  nickname: string,
  accentColor: string,
  avatarUrl?: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 220;
  canvas.height = 148;
  const ctx = canvas.getContext("2d")!;

  const draw = (img?: HTMLImageElement | null) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = 110;
    const cy = 48;
    const r = 36;

    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const size = r * 2;
      const sc = Math.max(size / img.naturalWidth, size / img.naturalHeight);
      const dw = img.naturalWidth * sc;
      const dh = img.naturalHeight * sc;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 38px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText((nickname.trim().charAt(0) || "P").toUpperCase(), cx, cy + 2);
    }
    ctx.restore();

    drawRoundedRect(ctx, 18, 96, 184, 42, 21);
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#facc15";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 22px "Plus Jakarta Sans", system-ui, sans-serif`;
    const clipped = nickname.length > 10 ? `${nickname.slice(0, 9)}…` : nickname;
    ctx.fillText(clipped, 110, 118, 164);
  };

  draw(null);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const safeSrc = resolveAvatarSrc(avatarUrl);
  if (safeSrc && typeof window !== "undefined") {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      draw(img);
      tex.needsUpdate = true;
    };
    img.src = safeSrc;
  }

  return tex;
}

export interface RedCarpetSpectator {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  avatarSprite: THREE.Sprite;
  cheerSprite: THREE.Sprite;
  baseZ: number;
  side: -1 | 1;
  phaseOffset: number;
  accentColor: string;
}

export interface RedCarpetFlash {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  cooldown: number;
  life: number;
}

export interface RedCarpetParadeRig {
  group: THREE.Group;
  carpetPivot: THREE.Group;
  carpetRoll: THREE.Mesh;
  stanchionPairs: Array<{ group: THREE.Group; z: number }>;
  spectators: RedCarpetSpectator[];
  spotlights: Array<{ cone: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseX: number }>;
  flashes: RedCarpetFlash[];
  setSpectatorViewers: (
    viewers: Array<{ nickname: string; avatarUrl?: string }>
  ) => void;
  dispose: () => void;
}

const SPECTATOR_SHIRT_COLORS = [
  "#38bdf8",
  "#f43f5e",
  "#a855f7",
  "#10b981",
  "#f97316",
  "#ec4899",
  "#eab308",
  "#6366f1",
  "#14b8a6",
  "#2563eb",
];

const LIGHTSTICK_COLORS = [
  0xfacc15, 0x38bdf8, 0xf43f5e, 0x4ade80, 0xc084fc, 0xfb923c,
];

const CHEER_SPECS: Array<[string, string, string, string]> = [
  ["KEREN!! 👑", "#fef08a", "#ca8a04", "#1c1917"],
  ["WOOHOO!! 🔥", "#ffffff", "#ef4444", "#991b1b"],
  ["LUAR BIASA!! ✨", "#ecfdf5", "#10b981", "#065f46"],
  ["JUARA!! 🏆", "#fef3c7", "#d97706", "#78350f"],
  ["MANTAP!! 👏", "#eff6ff", "#2563eb", "#1e3a8a"],
  ["HEBAT!! 🎉", "#fdf2f8", "#db2777", "#831843"],
  ["RESMI LOLOS ⭐", "#f5f3ff", "#7c3aed", "#4c1d95"],
];

/**
 * Builds the reusable Royal Red Carpet VIP Gala + 10 Cheering Spectators + Velvet Stanchions
 * + Golden Stage Spotlights + Paparazzi Camera Flashes along the main walkway!
 */
export function createRedCarpetParadeRig(
  toonMap: THREE.DataTexture
): RedCarpetParadeRig {
  const group = new THREE.Group();
  group.visible = false;

  const CARPET_START_Z = 8.55;
  const CARPET_LEN = 7.4;

  // 1. Plush Unrolling Royal Red Carpet anchored at z = 8.55 unrolling toward desk (z = 1.15)
  const carpetTex = createRedCarpetTexture();
  const carpetPivot = new THREE.Group();
  carpetPivot.position.set(0, 0.095, CARPET_START_Z);
  carpetPivot.scale.set(1, 1, 0.01);

  const carpetMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, 0.032, CARPET_LEN),
    new THREE.MeshToonMaterial({ map: carpetTex, gradientMap: toonMap })
  );
  carpetMesh.position.set(0, 0, -CARPET_LEN / 2);
  carpetMesh.receiveShadow = true;
  carpetPivot.add(carpetMesh);
  group.add(carpetPivot);

  // Rolling Red-Gold Carpet Cylinder traveling along the leading edge as it unfurls!
  const carpetRollMat = new THREE.MeshToonMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.25,
    gradientMap: toonMap,
  });
  const carpetRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 2.02, 16),
    carpetRollMat
  );
  carpetRoll.rotation.z = Math.PI / 2;
  carpetRoll.position.set(0, 0.24, CARPET_START_Z);
  // Gold end-caps on the carpet roll
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    gradientMap: toonMap,
  });
  const rollCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 12), goldMat);
  rollCapL.position.y = 0.99;
  const rollCapR = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 12), goldMat);
  rollCapR.position.y = -0.99;
  carpetRoll.add(rollCapL, rollCapR);
  group.add(carpetRoll);

  // 2. Gold Stanchion Posts & Velvet Ropes along both sides of the Red Carpet
  const stanchionPairs: Array<{ group: THREE.Group; z: number }> = [];
  const stanchionZs = [7.9, 6.4, 4.9, 3.4, 1.9];
  const ropeMat = new THREE.MeshToonMaterial({
    color: 0xe11d48,
    emissive: 0x9f1239,
    emissiveIntensity: 0.2,
    gradientMap: toonMap,
  });

  stanchionZs.forEach((sz, idx) => {
    const pairGroup = new THREE.Group();
    pairGroup.position.set(0, 0.06, sz);
    pairGroup.scale.set(1, 0.001, 1);

    for (const side of [-1, 1] as const) {
      const px = side * 1.02;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.07, 10), goldMat);
      base.position.set(px, 0.035, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.72, 8), goldMat);
      pole.position.set(px, 0.42, 0);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), goldMat);
      finial.position.set(px, 0.81, 0);
      pairGroup.add(base, pole, finial);

      // Velvet rope connecting forward to next stanchion
      if (idx < stanchionZs.length - 1) {
        const ropeSeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.026, 0.026, 1.5, 8),
          ropeMat
        );
        ropeSeg.rotation.x = Math.PI / 2;
        ropeSeg.position.set(px, 0.65, -0.75);
        pairGroup.add(ropeSeg);
      }
    }

    group.add(pairGroup);
    stanchionPairs.push({ group: pairGroup, z: sz });
  });

  // 3. Shared Comic Cheer Speech Bubble Textures (zero per-frame texture creation)
  const cheerTextures = CHEER_SPECS.map(([label, bg, border, txt]) =>
    createCheerBubbleTexture(label, bg, border, txt)
  );

  // 4. 10 Cheering Chibi Spectators lining Left & Right of the Red Carpet!
  const spectators: RedCarpetSpectator[] = [];
  const spectatorZs = [7.45, 6.2, 4.95, 3.7, 2.45];
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const smileRedMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
  const pantsMat = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonMap });
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.22, 4, 8);
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.25, 4, 8);
  const stickGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.34, 8);

  let specIdx = 0;
  for (let row = 0; row < spectatorZs.length; row++) {
    const sz = spectatorZs[row];
    for (const side of [-1, 1] as const) {
      const accentColor = SPECTATOR_SHIRT_COLORS[specIdx % SPECTATOR_SHIRT_COLORS.length];
      const skinColor = SKIN_TONES[(specIdx + 1) % SKIN_TONES.length];
      const hairColor = HAIR_COLORS[(specIdx * 2) % HAIR_COLORS.length];

      const specRoot = new THREE.Group();
      specRoot.position.set(side * 1.48, 0.05, sz + (side === 1 ? -0.16 : 0.12));
      // Angle cheering fans toward the Red Carpet AND visibly toward the runway camera (-Z)!
      specRoot.rotation.y = side === -1 ? Math.PI * 0.74 : -Math.PI * 0.74;
      specRoot.scale.setScalar(0.001);

      const bodyGroup = new THREE.Group();
      specRoot.add(bodyGroup);

      const shirtMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(accentColor),
        gradientMap: toonMap,
      });
      const skinMat = new THREE.MeshToonMaterial({ color: skinColor, gradientMap: toonMap });
      const hairMat = new THREE.MeshToonMaterial({ color: hairColor, gradientMap: toonMap });

      const legL = new THREE.Mesh(legGeo, pantsMat);
      legL.position.set(-0.11, 0.22, 0);
      const legR = new THREE.Mesh(legGeo, pantsMat);
      legR.position.set(0.11, 0.22, 0);
      bodyGroup.add(legL, legR);

      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.26, 0.48, 10),
        shirtMat
      );
      torso.position.y = 0.6;
      torso.castShadow = true;
      bodyGroup.add(torso);

      // Raised cheering arms holding glowing neon concert lightsticks!
      const stickColor = LIGHTSTICK_COLORS[specIdx % LIGHTSTICK_COLORS.length];
      const stickMat = new THREE.MeshBasicMaterial({ color: stickColor });

      const leftArm = new THREE.Mesh(armGeo, shirtMat);
      leftArm.position.set(-0.29, 0.72, 0.04);
      leftArm.rotation.z = 2.4;
      const stickL = new THREE.Mesh(stickGeo, stickMat);
      stickL.position.set(0, -0.25, 0);
      leftArm.add(stickL);

      const rightArm = new THREE.Mesh(armGeo, shirtMat);
      rightArm.position.set(0.29, 0.72, 0.04);
      rightArm.rotation.z = -2.4;
      const stickR = new THREE.Mesh(stickGeo, stickMat);
      stickR.position.set(0, -0.25, 0);
      rightArm.add(stickR);
      bodyGroup.add(leftArm, rightArm);

      // Joyful Chibi Head with ^ ^ excited eyes!
      const head = new THREE.Group();
      head.position.set(0, 1.15, 0);
      bodyGroup.add(head);

      const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), skinMat);
      headSphere.castShadow = true;
      head.add(headSphere);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hair.position.set(0, 0.04, -0.02);
      head.add(hair);

      const arcEyeGeo = new THREE.TorusGeometry(0.048, 0.014, 6, 10, Math.PI);
      const hEyeL = new THREE.Mesh(arcEyeGeo, eyeMat);
      hEyeL.position.set(-0.11, 0.02, 0.305);
      const hEyeR = new THREE.Mesh(arcEyeGeo, eyeMat);
      hEyeR.position.set(0.11, 0.02, 0.305);
      const cheerMouth = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        smileRedMat
      );
      cheerMouth.position.set(0, -0.08, 0.295);
      head.add(hEyeL, hEyeR, cheerMouth);

      // Spectator Avatar Photo + Name Sprite
      const initAvatarTex = createSpectatorAvatarTexture(
        `Fans ${specIdx + 1}`,
        accentColor
      );
      const avatarSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: initAvatarTex,
          transparent: true,
          depthTest: false,
        })
      );
      avatarSprite.scale.set(0.76, 0.52, 1);
      avatarSprite.position.set(0, 1.88, 0);
      avatarSprite.renderOrder = 6;
      specRoot.add(avatarSprite);

      // Comic Cheer Speech Bubble popping overhead!
      const cheerTex = cheerTextures[specIdx % cheerTextures.length];
      const cheerSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: cheerTex,
          transparent: true,
          depthTest: false,
        })
      );
      cheerSprite.scale.set(1.08, 0.4, 1);
      cheerSprite.position.set(0, 2.38, 0);
      cheerSprite.renderOrder = 9;
      cheerSprite.visible = false;
      specRoot.add(cheerSprite);

      group.add(specRoot);
      spectators.push({
        root: specRoot,
        bodyGroup,
        leftArm,
        rightArm,
        avatarSprite,
        cheerSprite,
        baseZ: sz,
        side,
        phaseOffset: specIdx * 0.72,
        accentColor,
      });

      specIdx++;
    }
  }

  // 5. Two Sweeping Golden Stage Spotlight Cones shining onto the Sultan VIP!
  const spotlights: Array<{
    cone: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
  }> = [];
  for (const sx of [-2.4, 2.4]) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.45, 7.6, 18, 1, true), mat);
    cone.position.set(sx * 0.45, 3.8, 4.8);
    cone.rotation.z = sx < 0 ? 0.32 : -0.32;
    group.add(cone);
    spotlights.push({ cone, mat, baseX: sx });
  }

  // 6. Paparazzi Starburst Camera Flash Sprites around the crowd!
  const flashTex = createCameraFlashTexture();
  const flashes: RedCarpetFlash[] = [];
  const flashCoords: Array<[number, number, number]> = [
    [-1.44, 1.45, 6.9],
    [1.44, 1.55, 6.2],
    [-1.46, 1.35, 5.1],
    [1.46, 1.5, 4.3],
    [-1.44, 1.45, 3.2],
    [1.44, 1.4, 2.6],
  ];
  flashCoords.forEach(([fx, fy, fz], i) => {
    const mat = new THREE.SpriteMaterial({
      map: flashTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(fx, fy, fz);
    sprite.scale.set(1.15, 1.15, 1);
    sprite.renderOrder = 11;
    group.add(sprite);
    flashes.push({
      sprite,
      mat,
      cooldown: 0.12 + i * 0.17,
      life: 0,
    });
  });

  let dynamicAvatarTextures: THREE.Texture[] = spectators.map(
    (s) => (s.avatarSprite.material as THREE.SpriteMaterial).map!
  );

  const setSpectatorViewers = (
    viewers: Array<{ nickname: string; avatarUrl?: string }>
  ) => {
    const FALLBACK_NAMES = [
      "Budi",
      "Siti",
      "Raka",
      "Nadia",
      "Fajar",
      "Dina",
      "Bayu",
      "Ayu",
      "Gilang",
      "Putri",
    ];
    for (const oldTex of dynamicAvatarTextures) {
      oldTex.dispose();
    }
    dynamicAvatarTextures = [];

    spectators.forEach((spec, idx) => {
      const v = viewers[idx];
      const name = v?.nickname || FALLBACK_NAMES[idx % FALLBACK_NAMES.length];
      const tex = createSpectatorAvatarTexture(name, spec.accentColor, v?.avatarUrl);
      dynamicAvatarTextures.push(tex);
      const mat = spec.avatarSprite.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.needsUpdate = true;
    });
  };

  const dispose = () => {
    carpetTex.dispose();
    flashTex.dispose();
    for (const t of cheerTextures) t.dispose();
    for (const t of dynamicAvatarTextures) t.dispose();
    dynamicAvatarTextures = [];
  };

  return {
    group,
    carpetPivot,
    carpetRoll,
    stanchionPairs,
    spectators,
    spotlights,
    flashes,
    setSpectatorViewers,
    dispose,
  };
}

// ============================================================================
// 3 VIRAL INDONESIAN WOW EXIT RIGS: ABANG OJOL, AMBULANS, MERIAM RAKSASA!
// ============================================================================

export interface OjolRig {
  group: THREE.Group;
  wheeliePivot: THREE.Group;
  frontWheel: THREE.Mesh;
  rearWheel: THREE.Mesh;
  passengerAnchor: THREE.Object3D;
  dispose: () => void;
}

function createOjolSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 6, 6, 244, 84, 20);
  ctx.fillStyle = "#16a34a";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 38px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("GO-PULANG", 128, 50, 220);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Chunky 3D Toon Indonesian Abang Ojol riding a green-black scooter!
 * Faces +X so it zooms in from left road, picks up student on rear pillion, pops a wheelie & zooms right!
 */
export function createOjolScooterMesh(toonMap: THREE.DataTexture): OjolRig {
  const group = new THREE.Group();
  group.visible = false;

  // Pivot around rear wheel axle so tilting wheeliePivot.rotation.z pops an instant cartoon wheelie!
  const wheeliePivot = new THREE.Group();
  wheeliePivot.position.set(-0.62, 0.3, 0);
  group.add(wheeliePivot);

  const scooter = new THREE.Group();
  scooter.position.set(0.62, -0.3, 0);
  wheeliePivot.add(scooter);

  const ojolGreen = new THREE.MeshToonMaterial({
    color: 0x16a34a,
    emissive: 0x14532d,
    emissiveIntensity: 0.15,
    gradientMap: toonMap,
  });
  const brightGreen = new THREE.MeshToonMaterial({
    color: 0x22c55e,
    gradientMap: toonMap,
  });
  const blackMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonMap });
  const tireMat = new THREE.MeshToonMaterial({ color: 0x0f172a, gradientMap: toonMap });
  const rimMat = new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: toonMap });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const skinMat = new THREE.MeshToonMaterial({ color: 0xf7cfa9, gradientMap: toonMap });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  // Wheels (cylinder rotated on X so they spin around Z axis!)
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 10);
  hubGeo.rotateX(Math.PI / 2);

  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.position.set(-0.62, 0.3, 0);
  rearWheel.castShadow = true;
  rearWheel.add(new THREE.Mesh(hubGeo, rimMat));
  scooter.add(rearWheel);

  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0.68, 0.3, 0);
  frontWheel.castShadow = true;
  frontWheel.add(new THREE.Mesh(hubGeo, rimMat));
  scooter.add(frontWheel);

  // Scooter body, floorboard, front shield & rear body
  const floorboard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.52), blackMat);
  floorboard.position.set(0.06, 0.32, 0);
  scooter.add(floorboard);

  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.56), ojolGreen);
  rearBody.position.set(-0.42, 0.58, 0);
  rearBody.castShadow = true;
  scooter.add(rearBody);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.46), blackMat);
  seat.position.set(-0.32, 0.86, 0);
  scooter.add(seat);

  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.54), ojolGreen);
  frontShield.position.set(0.58, 0.72, 0);
  frontShield.rotation.z = 0.18;
  frontShield.castShadow = true;
  scooter.add(frontShield);

  const handlebarStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), blackMat);
  handlebarStem.position.set(0.48, 1.05, 0);
  handlebarStem.rotation.z = 0.2;
  scooter.add(handlebarStem);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.74, 8), blackMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.44, 1.24, 0);
  scooter.add(handlebar);

  // Glowing headlight + taillight + chrome exhaust
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), headlightMat);
  headlight.position.set(0.74, 0.94, 0);
  const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.28), tailMat);
  taillight.position.set(-0.91, 0.68, 0);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 8), rimMat);
  exhaust.rotation.z = Math.PI / 2 - 0.12;
  exhaust.position.set(-0.62, 0.36, 0.34);
  scooter.add(headlight, taillight, exhaust);

  // Iconic "GO-PULANG" Sign Plate on Side of Scooter!
  const signTex = createOjolSignTexture();
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const sideSignR = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.28), signMat);
  sideSignR.position.set(-0.42, 0.58, 0.295);
  const sideSignL = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.28), signMat);
  sideSignL.position.set(-0.42, 0.58, -0.295);
  sideSignL.rotation.y = Math.PI;
  scooter.add(sideSignR, sideSignL);

  // === ABANG OJOL DRIVER (Bright Green Jacket + Green Helmet + Happy Smile!) ===
  const driver = new THREE.Group();
  driver.position.set(0.02, 0.88, 0);
  scooter.add(driver);

  const dTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.52, 10), brightGreen);
  dTorso.position.y = 0.28;
  dTorso.rotation.z = -0.18;
  dTorso.castShadow = true;
  driver.add(dTorso);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.48), blackMat);
  stripe.position.set(0, 0.42, 0);
  driver.add(stripe);

  // Arms gripping handlebars
  const dArmGeo = new THREE.CapsuleGeometry(0.065, 0.34, 4, 8);
  const dArmL = new THREE.Mesh(dArmGeo, brightGreen);
  dArmL.position.set(0.24, 0.38, -0.24);
  dArmL.rotation.z = Math.PI / 2 - 0.15;
  const dArmR = new THREE.Mesh(dArmGeo, brightGreen);
  dArmR.position.set(0.24, 0.38, 0.24);
  dArmR.rotation.z = Math.PI / 2 - 0.15;
  driver.add(dArmL, dArmR);

  // Driver Head + Signature Bright Green Ojol Helmet!
  const dHead = new THREE.Group();
  dHead.position.set(0.06, 0.78, 0);
  driver.add(dHead);
  dHead.add(new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), skinMat));
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    ojolGreen
  );
  helmet.position.set(-0.02, 0.05, 0);
  helmet.rotation.z = 0.15;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.44), blackMat);
  visor.position.set(0.25, 0.06, 0);
  const dEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
  dEyeL.position.set(0.26, -0.02, -0.1);
  const dEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
  dEyeR.position.set(0.26, -0.02, 0.1);
  dHead.add(helmet, visor, dEyeL, dEyeR);

  // Rear passenger pillion anchor where the rejected student hops on!
  const passengerAnchor = new THREE.Object3D();
  passengerAnchor.position.set(-0.56, 0.72, 0);
  scooter.add(passengerAnchor);

  return {
    group,
    wheeliePivot,
    frontWheel,
    rearWheel,
    passengerAnchor,
    dispose: () => {
      signTex.dispose();
    },
  };
}

export interface AmbulanceRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  redBeaconMat: THREE.MeshBasicMaterial;
  blueBeaconMat: THREE.MeshBasicMaterial;
  redGlowMat: THREE.MeshBasicMaterial;
  blueGlowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createAmbulanceDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 384, 192);
  // Crimson racing stripe
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(0, 126, 384, 34);

  // Big crisp Red Cross emblem on left
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(58, 28, 30, 82);
  ctx.fillRect(32, 54, 82, 30);

  // Bold AMBULANS text
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#dc2626";
  ctx.font = `900 44px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("AMBULANS", 136, 70, 232);

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 22px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("UNIT MEDIS SPMB", 36, 144, 320);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Chunky 3D Toon Ambulance Van with flashing Red/Blue roof siren & swinging rear doors!
 * Faces +X so it zooms in from left road, opens rear doors to scoop student, and speeds off!
 */
export function createAmbulanceMesh(toonMap: THREE.DataTexture): AmbulanceRig {
  const group = new THREE.Group();
  group.visible = false;

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const whiteMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonMap });
  const redMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonMap });
  const glassMat = new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: toonMap });
  const tireMat = new THREE.MeshToonMaterial({ color: 0x0f172a, gradientMap: toonMap });
  const rimMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: toonMap });
  const bumperMat = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonMap });

  // Main rear box + sloped front cab
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.48, 1.42), whiteMat);
  box.position.set(-0.36, 1.08, 0);
  box.castShadow = true;
  bodyGroup.add(box);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.12, 1.38), whiteMat);
  cab.position.set(1.06, 0.9, 0);
  cab.castShadow = true;
  bodyGroup.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 1.2), glassMat);
  windshield.position.set(1.48, 1.12, 0);
  windshield.rotation.z = 0.2;
  bodyGroup.add(windshield);

  const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 1.42), redMat);
  cabStripe.position.set(1.06, 0.62, 0);
  bodyGroup.add(cabStripe);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.48), bumperMat);
  bumperF.position.set(1.56, 0.42, 0);
  bodyGroup.add(bumperF);

  const headL = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  headL.position.set(1.54, 0.65, -0.45);
  const headR = headL.clone();
  headR.position.z = 0.45;
  bodyGroup.add(headL, headR);

  // Side AMBULANS decals
  const decalTex = createAmbulanceDecalTexture();
  const decalMat = new THREE.MeshBasicMaterial({ map: decalTex });
  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.12), decalMat);
  sideR.position.set(-0.36, 1.06, 0.725);
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.12), decalMat);
  sideL.position.set(-0.36, 1.06, -0.725);
  sideL.rotation.y = Math.PI;
  bodyGroup.add(sideR, sideL);

  // Hinged Swinging Rear Doors at x = -1.44!
  const doorGeo = new THREE.BoxGeometry(0.08, 1.24, 0.64);
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-1.44, 1.04, -0.66);
  const leftDoor = new THREE.Mesh(doorGeo, whiteMat);
  leftDoor.position.set(0, 0, 0.32);
  const leftDoorWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.42), glassMat);
  leftDoorWin.position.set(0, 0.22, 0.32);
  leftDoorPivot.add(leftDoor, leftDoorWin);
  bodyGroup.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(-1.44, 1.04, 0.66);
  const rightDoor = new THREE.Mesh(doorGeo, whiteMat);
  rightDoor.position.set(0, 0, -0.32);
  const rightDoorWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.42), glassMat);
  rightDoorWin.position.set(0, 0.22, -0.32);
  rightDoorPivot.add(rightDoor, rightDoorWin);
  bodyGroup.add(rightDoorPivot);

  // Flashing Red & Blue Roof Emergency Siren Bar!
  const sirenBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 1.02), bumperMat);
  sirenBase.position.set(0.32, 1.86, 0);
  bodyGroup.add(sirenBase);

  const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const blueBeaconMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.42), redBeaconMat);
  redBeacon.position.set(0.32, 2.0, -0.25);
  const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.42), blueBeaconMat);
  blueBeacon.position.set(0.32, 2.0, 0.25);
  bodyGroup.add(redBeacon, blueBeacon);

  const redGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2244,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const blueGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const redGlow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), redGlowMat);
  redGlow.position.set(0.32, 2.05, -0.28);
  const blueGlow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), blueGlowMat);
  blueGlow.position.set(0.32, 2.05, 0.28);
  bodyGroup.add(redGlow, blueGlow);

  // 4 Spinning Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.26, 10);
  hubGeo.rotateX(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-0.82, -0.74],
    [-0.82, 0.74],
    [0.98, -0.74],
    [0.98, 0.74],
  ] as Array<[number, number]>) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.34, wz);
    w.add(new THREE.Mesh(hubGeo, rimMat));
    group.add(w);
    wheels.push(w);
  }

  return {
    group,
    bodyGroup,
    wheels,
    leftDoorPivot,
    rightDoorPivot,
    redBeaconMat,
    blueBeaconMat,
    redGlowMat,
    blueGlowMat,
    dispose: () => {
      decalTex.dispose();
    },
  };
}

export interface CannonRig {
  group: THREE.Group;
  barrelGroup: THREE.Group;
  fuseSpark: THREE.Mesh;
  fuseSparkMat: THREE.MeshBasicMaterial;
  muzzlePoint: THREE.Object3D;
}

/**
 * Giant Shiny Black-Iron & Gold-Banded Circus Cannon on wooden wheels with sparkling fuse!
 * Aimed diagonally up (+X, +Y, -Z) so the human cannonball launches dramatically across the sky!
 */
export function createGiantCannonMesh(toonMap: THREE.DataTexture): CannonRig {
  const group = new THREE.Group();
  group.visible = false;

  const ironMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonMap });
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.3,
    gradientMap: toonMap,
  });
  const woodMat = new THREE.MeshToonMaterial({ color: 0x92400e, gradientMap: toonMap });
  const redTrimMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonMap });

  // Heavy Wooden Circus Carriage + 4 Wheels
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 0.92), woodMat);
  carriage.position.set(0, 0.44, 0);
  carriage.castShadow = true;
  group.add(carriage);

  const carriageTrim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.12, 0.96), redTrimMat);
  carriageTrim.position.set(0, 0.56, 0);
  group.add(carriageTrim);

  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.14, 14);
  wheelGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.48, -0.52],
    [-0.48, 0.52],
    [0.48, -0.52],
    [0.48, 0.52],
  ] as Array<[number, number]>) {
    const w = new THREE.Mesh(wheelGeo, woodMat);
    w.position.set(wx, 0.36, wz);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10).rotateX(Math.PI / 2),
      goldMat
    );
    w.add(hub);
    group.add(w);
  }

  // Tilted Iron Barrel Group (aimed up +X at 40 degrees!)
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, 0.85, 0);
  barrelGroup.rotation.z = 0.68; // Aimed ~39 degrees upward toward +X!
  group.add(barrelGroup);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.52, 1.85, 16),
    ironMat
  );
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.x = 0.25;
  barrel.castShadow = true;
  barrelGroup.add(barrel);

  // Shiny Gold Muzzle Ring & Mid-Band & Breech Ball
  const muzzleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.08, 10, 18),
    goldMat
  );
  muzzleRing.rotation.y = Math.PI / 2;
  muzzleRing.position.x = 1.16;
  barrelGroup.add(muzzleRing);

  const midBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.47, 0.49, 0.14, 16),
    goldMat
  );
  midBand.rotation.z = -Math.PI / 2;
  midBand.position.x = 0.15;
  barrelGroup.add(midBand);

  const breechBall = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), ironMat);
  breechBall.position.x = -0.68;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
  knob.position.x = -1.04;
  barrelGroup.add(breechBall, knob);

  // Fuse & Glowing Fiery Spark at breech!
  const fuse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8),
    new THREE.MeshToonMaterial({ color: 0xfef3c7, gradientMap: toonMap })
  );
  fuse.position.set(-0.76, 0.44, 0);
  fuse.rotation.z = 0.45;
  barrelGroup.add(fuse);

  const fuseSparkMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const fuseSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), fuseSparkMat);
  fuseSpark.position.set(-0.86, 0.64, 0);
  barrelGroup.add(fuseSpark);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(1.22, 0, 0);
  barrelGroup.add(muzzlePoint);

  return {
    group,
    barrelGroup,
    fuseSpark,
    fuseSparkMat,
    muzzlePoint,
  };
}

// ============================================================================
// FOLLOW VIP GOLDEN STARLIGHT ARCHWAY & COLD-SPARKLER FOUNTAINS + FIREWORK HALO
// ============================================================================

export function createFireworkFlashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const cx = 128;
  const cy = 128;

  const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 124);
  rad.addColorStop(0, "rgba(255, 255, 255, 1)");
  rad.addColorStop(0.24, "rgba(255, 250, 210, 0.92)");
  rad.addColorStop(0.55, "rgba(255, 220, 120, 0.38)");
  rad.addColorStop(1, "rgba(255, 200, 80, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp radiant glowing pinpoint + soft neon corona + 4-point star flare
 * for blazing AdditiveBlending 3D firework sparks & cold-sparkler fountains!
 */
export function createFireworkSparkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const c = 64;

  // Soft neon outer corona
  const glow = ctx.createRadialGradient(c, c, 2, c, c, 60);
  glow.addColorStop(0, "rgba(255, 255, 255, 1)");
  glow.addColorStop(0.18, "rgba(255, 255, 255, 0.96)");
  glow.addColorStop(0.42, "rgba(255, 255, 255, 0.45)");
  glow.addColorStop(0.75, "rgba(255, 255, 255, 0.1)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle crisp 4-point star flare spikes
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    const spike = ctx.createLinearGradient(-56, 0, 56, 0);
    spike.addColorStop(0, "rgba(255,255,255,0)");
    spike.addColorStop(0.45, "rgba(255,255,255,0.65)");
    spike.addColorStop(0.5, "rgba(255,255,255,1)");
    spike.addColorStop(0.55, "rgba(255,255,255,0.65)");
    spike.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spike;
    ctx.fillRect(-56, -2.5, 112, 5);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarlightVipCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Royal Sapphire-Indigo Starlight Carpet
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "#1e3a8a");
  grad.addColorStop(0.16, "#2563eb");
  grad.addColorStop(0.5, "#3b82f6");
  grad.addColorStop(0.84, "#2563eb");
  grad.addColorStop(1, "#1e3a8a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Glowing Gold Double Trim
  ctx.fillStyle = "#facc15";
  ctx.fillRect(10, 0, 14, 512);
  ctx.fillRect(232, 0, 14, 512);
  ctx.fillStyle = "#fef9c3";
  ctx.fillRect(30, 0, 5, 512);
  ctx.fillRect(221, 0, 5, 512);

  // Sparkling VIP Star Crests
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let y = 64; y < 512; y += 128) {
    ctx.fillStyle = "rgba(254, 240, 138, 0.55)";
    ctx.font = `900 46px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText("★", 128, y);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.font = `900 22px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText("JALUR PRESTASI", 128, y + 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.5);
  tex.needsUpdate = true;
  return tex;
}

function createFollowVipBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 640, 160);
  grad.addColorStop(0, "#fef08a");
  grad.addColorStop(0.5, "#f59e0b");
  grad.addColorStop(1, "#fde047");

  drawRoundedRect(ctx, 10, 10, 620, 140, 30);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#1e3a8a";
  ctx.stroke();

  drawRoundedRect(ctx, 28, 26, 584, 108, 20);
  ctx.fillStyle = "#0f172a";
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde047";
  ctx.font = `900 46px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("★ JALUR PRESTASI ★", 320, 66, 540);

  ctx.fillStyle = "#38bdf8";
  ctx.font = `800 24px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("PRIORITAS PENDAFTAR", 320, 112, 520);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface FollowVipGateRig {
  group: THREE.Group;
  carpetPivot: THREE.Group;
  archGroup: THREE.Group;
  portalRingOuter: THREE.Mesh;
  portalRingInner: THREE.Mesh;
  bulbMats: THREE.MeshBasicMaterial[];
  spotlights: Array<{ cone: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseX: number }>;
  fountainNozzles: Array<[number, number]>;
  dispose: () => void;
}

/**
 * Grand Golden Starlight VIP Archway + Royal Blue-Gold Carpet + 12 Flashing Marquee Bulbs
 * + Spinning Portal Rings + 4 Cold-Sparkler Fountain Bases for Follow VIP!
 */
export function createFollowVipGateRig(
  toonMap: THREE.DataTexture
): FollowVipGateRig {
  const group = new THREE.Group();
  group.visible = false;

  const CARPET_START_Z = 7.75;
  const CARPET_LEN = 6.6;

  // 1. Royal Blue-Gold Starlight VIP Carpet
  const carpetTex = createStarlightVipCarpetTexture();
  const carpetPivot = new THREE.Group();
  carpetPivot.position.set(0, 0.095, CARPET_START_Z);
  carpetPivot.scale.set(1, 1, 0.01);

  const carpetMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.032, CARPET_LEN),
    new THREE.MeshToonMaterial({ map: carpetTex, gradientMap: toonMap })
  );
  carpetMesh.position.set(0, 0, -CARPET_LEN / 2);
  carpetMesh.receiveShadow = true;
  carpetPivot.add(carpetMesh);
  group.add(carpetPivot);

  // 2. Grand Glowing Golden VIP Archway at z = 6.15 (framed 100% clear of HUD!)
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0.06, 6.15);
  archGroup.scale.setScalar(0.01);
  group.add(archGroup);

  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.38,
    gradientMap: toonMap,
  });
  const royalMat = new THREE.MeshToonMaterial({
    color: 0x1d4ed8,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.25,
    gradientMap: toonMap,
  });

  // Left & Right Pillars
  for (const side of [-1, 1] as const) {
    const px = side * 1.18;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.46), goldMat);
    base.position.set(px, 0.12, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 2.55, 12), royalMat);
    pillar.position.set(px, 1.48, 0);
    pillar.castShadow = true;
    const ringMid = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 14), goldMat);
    ringMid.rotation.x = Math.PI / 2;
    ringMid.position.set(px, 1.45, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.44), goldMat);
    cap.position.set(px, 2.8, 0);
    const starTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
    starTop.position.set(px, 3.12, 0);
    archGroup.add(base, pillar, ringMid, cap, starTop);
  }

  // Curved Golden Arch Spanning Overhead
  const archRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.13, 10, 24, Math.PI),
    goldMat
  );
  archRing.position.set(0, 2.72, 0);
  archGroup.add(archRing);

  // 12 Flashing Marquee Lightbulbs lining the Golden Arch!
  const bulbMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 11) * Math.PI;
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffffff : 0xfef08a,
    });
    bulbMats.push(mat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat);
    bulb.position.set(Math.cos(angle) * 1.18, 2.72 + Math.sin(angle) * 1.18, -0.15);
    archGroup.add(bulb);
  }

  // Top Illuminated Crest Banner ("★ JALUR PRESTASI VIP ★") facing BOTH front (-Z) & back (+Z)!
  const bannerTex = createFollowVipBannerTexture();
  const bannerBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.28, 0.6, 0.16),
    [
      goldMat,
      goldMat,
      goldMat,
      goldMat,
      new THREE.MeshBasicMaterial({ map: bannerTex }),
      new THREE.MeshBasicMaterial({ map: bannerTex }),
    ]
  );
  bannerBox.position.set(0, 3.42, 0);
  archGroup.add(bannerBox);

  // Swirling Holographic Golden Portal Rings inside the Arch!
  const portalRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.04, 8, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    })
  );
  portalRingOuter.position.set(0, 1.62, 0);
  const portalRingInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.035, 8, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    })
  );
  portalRingInner.position.set(0, 1.62, 0);
  archGroup.add(portalRingOuter, portalRingInner);

  // 3. Four Cold-Sparkler Fountain Bases flanking the Starlight Carpet!
  const fountainNozzles: Array<[number, number]> = [
    [-1.06, 4.15],
    [1.06, 4.15],
    [-1.06, 6.75],
    [1.06, 6.75],
  ];
  for (const [fx, fz] of fountainNozzles) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.24, 10), goldMat);
    pot.position.set(fx, 0.16, fz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10), royalMat);
    ring.position.set(fx, 0.28, fz);
    group.add(pot, ring);
  }

  // 4. Two Subtle Stage Spotlights shining onto the Follow VIP Star!
  const spotlights: Array<{
    cone: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
  }> = [];
  for (const sx of [-2.1, 2.1]) {
    const mat = new THREE.MeshBasicMaterial({
      color: sx < 0 ? 0xfef08a : 0x7dd3fc,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 7.2, 18, 1, true), mat);
    cone.position.set(sx * 0.45, 3.6, 3.6);
    cone.rotation.z = sx < 0 ? 0.28 : -0.28;
    group.add(cone);
    spotlights.push({ cone, mat, baseX: sx });
  }

  return {
    group,
    carpetPivot,
    archGroup,
    portalRingOuter,
    portalRingInner,
    bulbMats,
    spotlights,
    fountainNozzles,
    dispose: () => {
      carpetTex.dispose();
      bannerTex.dispose();
    },
  };
}

// ============================================================================
// WHALE VIP GOLDEN HELICOPTER (100+ COINS GIFT TIER!)
// ============================================================================

function createHeliLiveryTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 8, 8, 496, 128, 28);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde047";
  ctx.font = `900 48px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("★ JALUR PRESTASI ★", 256, 56, 460);

  ctx.fillStyle = "#34d399";
  ctx.font = `800 24px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("BEASISWA EMAS UTAMA", 256, 102, 440);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface GoldHelicopterRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  rotorBlurMat: THREE.MeshBasicMaterial;
  navRedMat: THREE.MeshBasicMaterial;
  navGreenMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  lightConeMat: THREE.MeshBasicMaterial;
  washRing: THREE.Mesh;
  washRingMat: THREE.MeshBasicMaterial;
  landingMat: THREE.Mesh;
  dispose: () => void;
}

/**
 * Luxury Golden & Royal Emerald VIP Helicopter for Whale Gifts (100+ coins)!
 * Features spinning 4-blade main rotor + blur disc, tail rotor, glass cockpit,
 * landing skids, flashing nav lights, searchlight cone, rotor-wash dust ring & gold mat.
 */
export function createGoldHelicopterMesh(
  toonMap: THREE.DataTexture
): GoldHelicopterRig {
  const group = new THREE.Group();
  group.visible = false;

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 1.05;
  group.add(bodyGroup);

  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    gradientMap: toonMap,
  });
  const royalGoldMat = new THREE.MeshToonMaterial({
    color: 0xfef08a,
    emissive: 0xd97706,
    emissiveIntensity: 0.25,
    gradientMap: toonMap,
  });
  const darkTrimMat = new THREE.MeshToonMaterial({
    color: 0x0f172a,
    gradientMap: toonMap,
  });
  const emeraldStripeMat = new THREE.MeshToonMaterial({
    color: 0x059669,
    emissive: 0x047857,
    emissiveIntensity: 0.22,
    gradientMap: toonMap,
  });
  const glassMat = new THREE.MeshToonMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.86,
    gradientMap: toonMap,
  });

  // Main Cabin Fuselage (oriented facing +X)
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 1.18, 1.24),
    goldMat
  );
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Sleek rounded nose cone + panoramic glass cockpit windshield
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 16, 12),
    royalGoldMat
  );
  nose.scale.set(1.3, 0.86, 0.94);
  nose.position.set(1.08, -0.06, 0);
  nose.castShadow = true;
  bodyGroup.add(nose);

  const windshield = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 16, 12, -Math.PI * 0.45, Math.PI * 0.9, 0.2, Math.PI * 0.55),
    glassMat
  );
  windshield.scale.set(1.15, 0.92, 0.96);
  windshield.position.set(1.05, 0.08, 0);
  windshield.rotation.y = Math.PI / 2;
  bodyGroup.add(windshield);

  // Royal Emerald racing stripe along waist
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.16, 1.28),
    emeraldStripeMat
  );
  stripe.position.set(0, -0.22, 0);
  bodyGroup.add(stripe);

  // Double-sided "★ SULTAN VIP ★" livery plaque on both cabin flanks
  const liveryTex = createHeliLiveryTexture();
  const liveryMat = new THREE.MeshBasicMaterial({ map: liveryTex });
  for (const side of [-1, 1] as const) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.5), liveryMat);
    sign.position.set(-0.08, 0.14, side * 0.635);
    if (side < 0) sign.rotation.y = Math.PI;
    bodyGroup.add(sign);
  }

  // Sweeping Engine Cowling Dome + Mast on roof
  const cowling = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.34, 0.82),
    darkTrimMat
  );
  cowling.position.set(-0.18, 0.72, 0);
  bodyGroup.add(cowling);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 0.46, 10),
    darkTrimMat
  );
  mast.position.set(0.0, 1.02, 0);
  bodyGroup.add(mast);

  // Tail Boom + Vertical Fin + Horizontal Stabilizer
  const boom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.3, 2.35, 10),
    goldMat
  );
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-2.15, 0.14, 0);
  boom.castShadow = true;
  bodyGroup.add(boom);

  const boomStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.24, 0.55, 10),
    emeraldStripeMat
  );
  boomStripe.rotation.z = Math.PI / 2;
  boomStripe.position.set(-2.35, 0.14, 0);
  bodyGroup.add(boomStripe);

  const tailFin = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.96, 0.14),
    goldMat
  );
  tailFin.position.set(-3.18, 0.45, 0);
  tailFin.rotation.z = 0.28;
  bodyGroup.add(tailFin);

  const stab = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.1, 1.08),
    darkTrimMat
  );
  stab.position.set(-2.75, 0.18, 0);
  bodyGroup.add(stab);

  // Spinning 4-Blade Main Rotor + High-Speed Translucent Blur Disc!
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0.0, 1.24, 0);
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12),
    royalGoldMat
  );
  mainRotor.add(hub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.04, 0.18),
      b % 2 === 0 ? darkTrimMat : goldMat
    );
    blade.position.set(
      Math.cos((b * Math.PI) / 2) * 1.25,
      0,
      Math.sin((b * Math.PI) / 2) * 1.25
    );
    blade.rotation.y = -(b * Math.PI) / 2;
    mainRotor.add(blade);
  }
  const rotorBlurMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blurDisc = new THREE.Mesh(new THREE.RingGeometry(0.32, 2.48, 32), rotorBlurMat);
  blurDisc.rotation.x = -Math.PI / 2;
  blurDisc.position.y = -0.02;
  mainRotor.add(blurDisc);
  bodyGroup.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-3.28, 0.62, 0.18);
  const tBlade1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.1, 0.05),
    royalGoldMat
  );
  const tBlade2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.95, 0.05),
    darkTrimMat
  );
  tailRotor.add(tBlade1, tBlade2);
  bodyGroup.add(tailRotor);

  // Sturdy Twin Landing Skids & Struts
  for (const side of [-1, 1] as const) {
    const skid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 2.35, 10),
      darkTrimMat
    );
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.08, -0.96, side * 0.72);
    bodyGroup.add(skid);

    const skidTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 8, 8),
      goldMat
    );
    skidTip.position.set(1.26, -0.91, side * 0.72);
    bodyGroup.add(skidTip);

    for (const sx of [-0.55, 0.65]) {
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.52, 8),
        goldMat
      );
      strut.position.set(sx, -0.74, side * 0.58);
      strut.rotation.x = side * 0.45;
      bodyGroup.add(strut);
    }
  }

  // Flashing Navigation Lights & Golden Roof Beacon
  const navRedMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), navRedMat);
  navL.position.set(0.1, -0.35, -0.76);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), navGreenMat);
  navR.position.set(0.1, -0.35, 0.76);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), beaconMat);
  beacon.position.set(-3.2, 0.96, 0);
  bodyGroup.add(navL, navR, beacon);

  // Subtle Golden Downward Landing Searchlight Cone
  const lightConeMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const searchCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 2.9, 18, 1, true),
    lightConeMat
  );
  searchCone.position.set(1.52, -1.65, 0);
  searchCone.rotation.z = -0.38;
  bodyGroup.add(searchCone);

  // Ground Rotor-Wash Dust Ring (expands softly beneath skids while landing/hovering)
  const washRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const washRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.85, 28), washRingMat);
  washRing.rotation.x = -Math.PI / 2;
  washRing.position.y = 0.08;
  group.add(washRing);

  // Pop-out Golden VIP Landing Mat next to Helicopter skid
  const landingMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.04, 1.35),
    new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: toonMap })
  );
  landingMat.position.set(0.05, 0.07, 1.35);
  landingMat.visible = false;
  group.add(landingMat);

  return {
    group,
    bodyGroup,
    mainRotor,
    tailRotor,
    rotorBlurMat,
    navRedMat,
    navGreenMat,
    beaconMat,
    lightConeMat,
    washRing,
    washRingMat,
    landingMat,
    dispose: () => {
      liveryTex.dispose();
    },
  };
}

// ============================================================================
// EXIT STYLE 7: STERN INDONESIAN GURU BK + GIANT BROOM / RULER CHASE!
// ============================================================================

function createGuruBkBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext("2d")!;
  drawRoundedRect(ctx, 8, 8, 240, 64, 22);
  ctx.fillStyle = "#991b1b";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 32px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("GURU BK 😡", 128, 41);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface GuruBkRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  broomPivot: THREE.Group;
  angerVein: THREE.Group;
  dispose: () => void;
}

/**
 * Iconic stern Indonesian Guru BK in khaki safari/batik vest, gleaming stern glasses,
 * lanyard whistle, pulsing red anger vein, giant Sapu Lidi broom & 100cm wooden ruler!
 */
export function createGuruBkMesh(toonMap: THREE.DataTexture): GuruBkRig {
  const group = new THREE.Group();
  group.visible = false;

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const skinMat = new THREE.MeshToonMaterial({ color: 0xf0c29e, gradientMap: toonMap });
  const hairMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonMap });
  const khakiMat = new THREE.MeshToonMaterial({ color: 0xb48a54, gradientMap: toonMap }); // Classic PNS khaki uniform!
  const batikVestMat = new THREE.MeshToonMaterial({ color: 0x7c2d12, gradientMap: toonMap }); // Batik brown trim
  const pantsMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonMap });
  const woodMat = new THREE.MeshToonMaterial({ color: 0x92400e, gradientMap: toonMap });
  const strawMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: toonMap });
  const silverMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: toonMap });

  const legGeo = new THREE.CapsuleGeometry(0.115, 0.35, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.16, 0.35, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.16, 0.35, 0);
  bodyGroup.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.37, 0.78, 12),
    khakiMat
  );
  torso.position.y = 0.94;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Batik shoulder sash & chest name-tag + red lanyard + silver school whistle!
  const vestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.44), batikVestMat);
  vestTrim.position.set(0, 0.62, 0);
  const lanyard = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.018, 6, 14),
    new THREE.MeshBasicMaterial({ color: 0xe11d48 })
  );
  lanyard.position.set(0, 1.15, 0.24);
  lanyard.rotation.x = 0.45;
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 8), silverMat);
  whistle.rotation.z = Math.PI / 2;
  whistle.position.set(0, 0.98, 0.36);
  bodyGroup.add(vestTrim, lanyard, whistle);

  const armGeo = new THREE.CapsuleGeometry(0.095, 0.32, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, khakiMat);
  leftArm.position.set(-0.42, 1.0, 0.06);
  const rightArm = new THREE.Mesh(armGeo, khakiMat);
  rightArm.position.set(0.42, 1.0, 0.06);
  bodyGroup.add(leftArm, rightArm);

  // Left hand holds a Giant Yellow Wooden Classroom Ruler (100cm)!
  const ruler = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.25, 0.05),
    new THREE.MeshToonMaterial({ color: 0xfde047, gradientMap: toonMap })
  );
  ruler.position.set(0, 0.45, 0.25);
  ruler.rotation.x = 0.35;
  for (let m = -4; m <= 4; m++) {
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.025, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    tick.position.set(-0.03, m * 0.12, 0);
    ruler.add(tick);
  }
  leftArm.add(ruler);

  // Right hand wields a GIANT SAPU LIDI BROOM raised high!
  const broomPivot = new THREE.Group();
  broomPivot.position.set(0, 0.16, 0.18);
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.06, 1.85, 8),
    woodMat
  );
  handle.position.set(0, 0.72, 0.28);
  handle.rotation.x = 0.48;
  const broomHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.82, 10),
    strawMat
  );
  broomHead.position.set(0, 1.66, 0.74);
  broomHead.rotation.x = 0.48;
  const broomBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.16, 10),
    new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonMap })
  );
  broomBand.position.set(0, 1.38, 0.6);
  broomBand.rotation.x = 0.48;
  broomPivot.add(handle, broomHead, broomBand);
  rightArm.add(broomPivot);

  // Stern Head + Hair Bun + Glowing Anime Glint Glasses + Thick V-Brows + Shouting Mouth + Pulsing 💢!
  const head = new THREE.Group();
  head.position.set(0, 1.64, 0);
  bodyGroup.add(head);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), skinMat);
  headMesh.castShadow = true;
  head.add(headMesh);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 0.04, -0.02);
  head.add(hair);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), hairMat);
  bun.position.set(0, 0.22, -0.35);
  head.add(bun);

  // Iconic Anime Stern Glinting Glasses (white glowing lenses framed in dark gold!)
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.125, 0.04), frameMat);
  rimL.position.set(-0.125, 0.025, 0.365);
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.046), lensMat);
  lensL.position.set(-0.125, 0.025, 0.37);
  const rimR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.125, 0.04), frameMat);
  rimR.position.set(0.125, 0.025, 0.365);
  const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.046), lensMat);
  lensR.position.set(0.125, 0.025, 0.37);
  const glBridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.04), frameMat);
  glBridge.position.set(0, 0.03, 0.37);

  // Thick furious V-eyebrows
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.055), hairMat);
  browL.position.set(-0.125, 0.135, 0.385);
  browL.rotation.z = -0.42;
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.055), hairMat);
  browR.position.set(0.125, 0.135, 0.385);
  browR.rotation.z = 0.42;

  // Shouting mouth + white teeth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.11, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x881337 })
  );
  mouth.position.set(0, -0.14, 0.365);
  const teeth = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, 0.035, 0.048),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  teeth.position.set(0, -0.105, 0.37);

  // 3D Red Comic Anger Cross-Vein (💢) popping on temple!
  const angerVein = new THREE.Group();
  angerVein.position.set(0.32, 0.24, 0.22);
  const veinMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), veinMat);
  v1.rotation.z = Math.PI / 4;
  const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), veinMat);
  v2.rotation.z = -Math.PI / 4;
  angerVein.add(v1, v2);
  head.add(rimL, lensL, rimR, lensR, glBridge, browL, browR, mouth, teeth, angerVein);

  // Floating "GURU BK 😡" nameplate
  const badgeTex = createGuruBkBadgeTexture();
  const badge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
  );
  badge.scale.set(1.38, 0.44, 1);
  badge.position.set(0, 2.42, 0);
  badge.renderOrder = 9;
  bodyGroup.add(badge);

  return {
    group,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    broomPivot,
    angerVein,
    dispose: () => {
      badgeTex.dispose();
    },
  };
}

// ============================================================================
// EXIT STYLE 8: COMIC THUNDERCLOUD & MULTI-BRANCH 3D LIGHTNING STRIKE ("ZZZT!")
// ============================================================================

export interface LightningStormRig {
  group: THREE.Group;
  cloudGroup: THREE.Group;
  cloudFlashMat: THREE.MeshBasicMaterial;
  boltGroup: THREE.Group;
  boltMat: THREE.MeshBasicMaterial;
  beamAuraMat: THREE.MeshBasicMaterial;
  shockRing: THREE.Mesh;
  shockRingMat: THREE.MeshBasicMaterial;
  scorchRing: THREE.Mesh;
  scorchMat: THREE.MeshBasicMaterial;
}

export function createLightningStormRig(
  toonMap: THREE.DataTexture
): LightningStormRig {
  const group = new THREE.Group();
  group.visible = false;

  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(0, 4.55, 0);
  group.add(cloudGroup);

  const darkCloudMat = new THREE.MeshToonMaterial({
    color: 0x334155,
    gradientMap: toonMap,
  });
  const darkerCloudMat = new THREE.MeshToonMaterial({
    color: 0x1e293b,
    gradientMap: toonMap,
  });
  const puffs: Array<[number, number, number, number, boolean]> = [
    [0, 0.16, 0, 1.02, false],
    [-0.92, -0.05, 0.14, 0.78, true],
    [0.92, -0.05, -0.08, 0.82, true],
    [-0.45, 0.48, -0.15, 0.72, false],
    [0.48, 0.42, 0.18, 0.68, false],
    [0, -0.18, 0.38, 0.62, true],
  ];
  for (const [px, py, pz, r, dark] of puffs) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 10),
      dark ? darkerCloudMat : darkCloudMat
    );
    m.position.set(px, py, pz);
    cloudGroup.add(m);
  }
  const cloudFlashMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.12, 10, 10), cloudFlashMat);
  core.position.set(0, -0.22, 0);
  cloudGroup.add(core);

  // Thick Jagged Multi-Branch 3D Lightning Bolt + Glowing Electric Column!
  const boltGroup = new THREE.Group();
  boltGroup.visible = false;
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 1,
  });
  const whiteBoltMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cyanBranchMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const segs: Array<[number, number, number, number, number]> = [
    [0.14, 3.85, 0.34, 0.98, 0.36],
    [-0.22, 3.05, 0.32, 1.05, -0.46],
    [0.24, 2.22, 0.3, 1.02, 0.48],
    [-0.14, 1.4, 0.27, 0.98, -0.35],
    [0.02, 0.72, 0.22, 0.72, 0.16],
  ];
  for (const [sx, sy, w, h, rz] of segs) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.24), boltMat);
    seg.position.set(sx, sy, 0);
    seg.rotation.z = rz;
    const inner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, h * 0.96, 0.28), whiteBoltMat);
    inner.position.set(sx, sy, 0.01);
    inner.rotation.z = rz;
    boltGroup.add(seg, inner);
  }
  // Dramatic jagged branching side forks!
  const branchL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), cyanBranchMat);
  branchL.position.set(-0.56, 2.55, 0.12);
  branchL.rotation.z = -0.82;
  const branchR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.14), cyanBranchMat);
  branchR.position.set(0.62, 1.85, -0.1);
  branchR.rotation.z = 0.78;
  boltGroup.add(branchL, branchR);

  // Additive glowing electric cylinder wrapping the strike!
  const beamAuraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamAura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.82, 4.3, 14, 1, true),
    beamAuraMat
  );
  beamAura.position.y = 2.2;
  boltGroup.add(beamAura);
  group.add(boltGroup);

  // Pulsing Electric Cyan-Gold Shock Ring during electrocution!
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.25, 24), shockRingMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.08;
  group.add(shockRing);

  // Permanent charred black crater mark under feet after strike!
  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x09090b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const scorchRing = new THREE.Mesh(new THREE.CircleGeometry(1.05, 22), scorchMat);
  scorchRing.rotation.x = -Math.PI / 2;
  scorchRing.position.y = 0.06;
  group.add(scorchRing);

  return {
    group,
    cloudGroup,
    cloudFlashMat,
    boltGroup,
    boltMat,
    beamAuraMat,
    shockRing,
    shockRingMat,
    scorchRing,
    scorchMat,
  };
}

// ============================================================================
// EXIT STYLE 9: RADIANT DRAGON-BALL STYLE GOLDEN AWAN KINTON ("FLY!")
// ============================================================================

export interface KintonRig {
  group: THREE.Group;
  cloudBody: THREE.Group;
  tailGroup: THREE.Group;
  auraRing: THREE.Mesh;
  passengerAnchor: THREE.Object3D;
}

export function createKintonCloudMesh(toonMap: THREE.DataTexture): KintonRig {
  const group = new THREE.Group();
  group.visible = false;

  const cloudBody = new THREE.Group();
  group.add(cloudBody);

  // Rich vibrant Dragon-Ball Sunset-Gold & Luminous Yellow Nimbus palette!
  const deepGoldMat = new THREE.MeshToonMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    gradientMap: toonMap,
  });
  const sunnyGoldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.52,
    gradientMap: toonMap,
  });
  const creamHighlightMat = new THREE.MeshToonMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.58,
    gradientMap: toonMap,
  });

  const spheres: Array<[number, number, number, number, number]> = [
    [0, 0.16, 0, 0.62, 2],
    [0.52, 0.05, 0.08, 0.5, 1],
    [-0.52, 0.02, -0.06, 0.52, 0],
    [0.88, -0.06, -0.04, 0.36, 2],
    [-0.86, -0.08, 0.06, 0.38, 0],
    [0.2, 0.02, 0.42, 0.42, 1],
    [-0.22, -0.02, -0.4, 0.42, 0],
    [0.12, 0.32, -0.12, 0.38, 2],
  ];
  for (const [x, y, z, r, matIdx] of spheres) {
    const mat =
      matIdx === 2 ? creamHighlightMat : matIdx === 1 ? sunnyGoldMat : deepGoldMat;
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    p.position.set(x, y, z);
    p.castShadow = true;
    cloudBody.add(p);
  }

  // Iconic Flowing Golden Nimbus Tail Wisps trailing behind the cloud!
  const tailGroup = new THREE.Group();
  for (const [tx, ty, tz, r, sx] of [
    [-1.25, -0.08, 0, 0.28, 1.45],
    [-1.68, -0.02, 0.06, 0.21, 1.5],
    [-2.05, 0.04, -0.04, 0.14, 1.6],
  ] as Array<[number, number, number, number, number]>) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), sunnyGoldMat);
    wisp.position.set(tx, ty, tz);
    wisp.scale.set(sx, 0.78, 0.85);
    tailGroup.add(wisp);
  }
  cloudBody.add(tailGroup);

  // Dual Swirling Golden Magic Halo Rings underneath!
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1.24, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = -0.22;
  cloudBody.add(auraRing);

  const passengerAnchor = new THREE.Object3D();
  passengerAnchor.position.set(0.08, 0.42, 0);
  group.add(passengerAnchor);

  return { group, cloudBody, tailGroup, auraRing, passengerAnchor };
}

// ============================================================================
// CAMPUS STREETLAMP (GLOWS WARM AT SENJA / MALAM / HUJAN!)
// ============================================================================

export interface StreetLampRig {
  group: THREE.Group;
  bulbMat: THREE.MeshBasicMaterial;
  glowConeMat: THREE.MeshBasicMaterial;
}

export function createStreetLampMesh(toonMap: THREE.DataTexture): StreetLampRig {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonMap });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.28, 8), poleMat);
  base.position.y = 0.14;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.15, 8), poleMat);
  pole.position.y = 2.2;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), poleMat);
  arm.position.set(0.28, 4.25, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 8), poleMat);
  cap.position.set(0.56, 4.18, 0);
  group.add(base, pole, arm, cap);

  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bulbMat);
  bulb.position.set(0.56, 4.0, 0);
  group.add(bulb);

  const glowConeMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.0, 16, 1, true), glowConeMat);
  cone.position.set(0.56, 2.02, 0);
  group.add(cone);

  return { group, bulbMat, glowConeMat };
}

// ============================================================================
// ALUMNI CROWD SPEECH BUBBLE TEXTURE
// ============================================================================

export function createAlumniBubbleTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 104;
  const ctx = canvas.getContext("2d")!;

  drawRoundedRect(ctx, 8, 6, 304, 72, 24);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#10b981";
  ctx.stroke();

  // Speech pointer
  ctx.beginPath();
  ctx.moveTo(142, 76);
  ctx.lineTo(160, 98);
  ctx.lineTo(178, 76);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#10b981";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#065f46";
  ctx.font = `900 26px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(text, 160, 42, 276);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
