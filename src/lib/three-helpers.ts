import * as THREE from "three";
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
  ctx.fillText("JALUR VIP ★", 192, 74, 340);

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
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.lineWidth = 10;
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
    const badgeLabel = isVip ? "VIP" : majorCode;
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

  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const even = ((x / tile + y / tile) & 1) === 0;
      ctx.fillStyle = even ? "#f8fafc" : "#e8eff7";
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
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
  ctx.font = `900 44px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText("⛓️ PENJARA!", 160, 50);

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

export type StudentExpression = "normal" | "happy" | "panic";

export interface ChibiStudentParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  folderMesh: THREE.Mesh;
  auraRing: THREE.Mesh | null;
  smkAccessories: THREE.Group;
  setExpression: (expr: StudentExpression) => void;
  transformToPutihAbuAbu: () => void;
}

const SKIN_TONES = [0xffdfc4, 0xf7cfa9, 0xebba8e, 0xfad7bc];
const HAIR_COLORS = [0x1e293b, 0x3b2314, 0x0f172a, 0x451a03];

export function createChibiStudentMesh(
  majorColor: string,
  isVip: boolean,
  toonMap: THREE.DataTexture,
  seed: number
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
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.13, 0.26, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.13, 0.26, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const shoeGeo = new THREE.BoxGeometry(0.17, 0.11, 0.26);
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
  shoeL.position.set(0, -0.18, 0.04);
  leftLeg.add(shoeL);

  const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
  shoeR.position.set(0, -0.18, 0.04);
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
    new THREE.BoxGeometry(0.38, 0.44, 0.2),
    packMat
  );
  backpack.position.set(0, 0.7, -0.3);
  backpack.castShadow = true;
  bodyGroup.add(backpack);

  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.16, 0.06),
    whiteMat
  );
  pocket.position.set(0, 0.62, -0.4);
  bodyGroup.add(pocket);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.08, 0.28, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, uniformMat);
  leftArm.position.set(-0.34, 0.72, 0);
  leftArm.rotation.z = 0.2;
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, uniformMat);
  rightArm.position.set(0.34, 0.72, 0);
  rightArm.rotation.z = -0.2;
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);

  // Registration Folder ("Map Berkas Jurusan") held in right hand!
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
  folderMesh.position.set(0.02, -0.18, 0.16);
  folderMesh.rotation.x = 0.45;
  const paperSlip = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.22, 0.06),
    whiteMat
  );
  paperSlip.position.set(0, 0.03, 0);
  folderMesh.add(paperSlip);
  rightArm.add(folderMesh);

  // Expressive Oversized Chibi Head Group
  const head = new THREE.Group();
  head.position.set(0, 1.3, 0);
  bodyGroup.add(head);

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 16, 14),
    skinMat
  );
  headSphere.castShadow = true;
  head.add(headSphere);

  // Hair cap + bangs tuft
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 0.04, -0.02);
  hair.rotation.x = -0.18;
  head.add(hair);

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

  // VIP accessories: Golden Graduation Cap + Stylish VIP Sunglasses + Golden Aura Ring
  let auraRing: THREE.Mesh | null = null;
  if (isVip) {
    const togaCap = createTogaCapMesh(toonMap, true);
    togaCap.position.set(0, 0.32, 0);
    togaCap.scale.setScalar(1.1);
    head.add(togaCap);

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
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    auraRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.7, 24), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.04;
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
  sleeveBadge.position.set(-0.4, 0.78, 0.04);
  smkAccessories.add(sleeveBadge);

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
      new THREE.SphereGeometry(0.41, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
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
    capVisor.position.set(0, 0.08, 0.24);
    capVisor.rotation.x = 0.14;
    smkCapGroup.add(capVisor);

    const capLogo = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      osisGoldMat
    );
    capLogo.position.set(0, 0.2, 0.37);
    smkCapGroup.add(capLogo);
  }
  head.add(smkCapGroup);

  const transformToPutihAbuAbu = () => {
    uniformMat.color.setHex(0xffffff);
    uniformMat.needsUpdate = true;
    pantsMat.color.setHex(0x94a3b8);
    pantsMat.needsUpdate = true;
    smkAccessories.visible = true;
    smkCapGroup.visible = true;
    folderMesh.visible = false;
    setExpression("happy");
  };

  return {
    root,
    bodyGroup,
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
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.16, 0.35, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.16, 0.35, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const bootGeo = new THREE.BoxGeometry(0.22, 0.16, 0.36);
  const bootL = new THREE.Mesh(bootGeo, bootMat);
  bootL.position.set(0, -0.24, 0.07);
  leftLeg.add(bootL);

  const bootR = new THREE.Mesh(bootGeo, bootMat);
  bootR.position.set(0, -0.24, 0.07);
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
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.42, 1.04, 0.14);
  leftArm.rotation.x = -0.55;
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.42, 1.04, 0.14);
  rightArm.rotation.x = -0.55;
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);

  // Giant Cartoon Rubber Stamp held in Right Hand (for dramatic desk slam!)
  const stampProp = new THREE.Group();
  stampProp.position.set(0, -0.22, 0.22);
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
    new THREE.SphereGeometry(0.38, 16, 14),
    skinMat
  );
  headSphere.castShadow = true;
  head.add(headSphere);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 0.04, -0.02);
  head.add(hair);

  // === PERSONALITY ACCESSORIES (Persistent across facial expressions!) ===
  // 0: Bu Ramah 😊 (Hair Bun + Pearls)
  const ramahAccessories = new THREE.Group();
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), hairMat);
  bun.position.set(0, 0.24, -0.32);
  const hairPin = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.024, 6, 12),
    new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: toonMap })
  );
  hairPin.position.set(0, 0.22, -0.28);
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
