"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as THREE from "three";
import { festival } from "@/lib/festival";
import type { Wave } from "@/lib/lineup";
import { createCampus } from "@/lib/campus";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildDemoAvatarDataUri } from "@/lib/avatar";
import {
  getOfficerForLane,
  OFFICER_PROFILES,
} from "@/lib/defaults";
import {
  createAmbulanceMesh,
  createAlumniBubbleTexture,
  createChibiStudentMesh,
  createCourtyardTexture,
  createDeskFrontTexture,
  createFireworkFlashTexture,
  createFireworkSparkTexture,
  createFollowVipGateRig,
  createGiantCannonMesh,
  createGoldHelicopterMesh,
  createGuruBkMesh,
  createHeartGeometry,
  createHeroOfficerMesh,
  createIronCageMesh,
  createKintonCloudMesh,
  createLightningStormRig,
  createNametagTexture,
  createOjolScooterMesh,
  createPowBurstTexture,
  createRedCarpetParadeRig,
  createSchoolBoardTexture,
  createStarGeometry,
  createStreetLampMesh,
  createTogaCapMesh,
  createToonGradientMap,
  createToonTreeMesh,
  createTrophyMesh,
  createUfoMesh,
  type AmbulanceRig,
  type CannonRig,
  type ChibiStudentParts,
  type FollowVipGateRig,
  type GoldHelicopterRig,
  type GuruBkRig,
  type HeroOfficerParts,
  type KintonRig,
  type LightningStormRig,
  type OjolRig,
  type RedCarpetParadeRig,
  type StreetLampRig,
  type UfoRig,
} from "@/lib/three-helpers";
import type {
  CameraPreset,
  RegistrationDecision,
  RejectionStyle,
  SceneTheme,
  SchoolConfig,
  SessionStats,
  SpmbEvent,
} from "@/lib/types";

export type StageApplicantStatus =
  | "idle"
  | "approaching"
  | "reviewing"
  | "accepted"
  | "rejected";

export interface StageStatusSnapshot {
  applicant: SpmbEvent | null;
  status: StageApplicantStatus;
  queueCount: number;
  acceptedPassEvent: SpmbEvent | null;
  acceptedPassNumber: number;
  aiReply: string | null;
  aiReplySource: string | null;
  acceptStreak: number;
  redCarpetActive?: boolean;
  followVipActive?: boolean;
  followParadeCount?: number;
  helicopterActive?: boolean;
  smallGiftActive?: boolean;
}

type PlayWave = (
  wave: Wave,
  done: (shown: string[]) => void,
  greetRow?: (row: number) => Promise<void> | void,
) => boolean;
export interface SpmbSceneHandle {
  playWave: PlayWave;
  finishRow: (waveId: string) => void;
  triggerEvent: (event: SpmbEvent) => void;
  setActiveAiReply: (eventId: string, reply: string, source: string) => void;
  completeActiveAiReply: (eventId: string) => void;
  showGeneralChatReply: (event: SpmbEvent, reply: string, source: string) => void;
  triggerAlumniWave: (uniqueId: string, nickname: string, message?: string) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setTheme: (theme: SceneTheme) => void;
  setPaused: (paused: boolean) => void;
  triggerFireworks: () => void;
  clearEntities: () => void;
}

interface SpmbScene3DProps {
  config: SchoolConfig;
  stats: SessionStats;
  cameraPreset?: CameraPreset;
  onApplicantAppear?: (event: SpmbEvent) => void;
  onReviewStart?: (event: SpmbEvent) => void;
  onStamp?: (isVip: boolean) => void;
  onTransform?: (event: SpmbEvent) => void;
  onReject?: (event: SpmbEvent) => void;
  onKick?: () => void;
  onCageDrop?: () => void;
  onUfoAbduct?: () => void;
  onOjolPickup?: () => void;
  onAmbulancePickup?: () => void;
  onCannonFire?: () => void;
  onGuruBkChase?: () => void;
  onLightningStrike?: () => void;
  onKintonPickup?: () => void;
  onSmallGift?: () => void;
  onHelicopterStart?: (event: SpmbEvent) => void;
  onAlumniWave?: () => void;
  onFireworkLaunch?: () => void;
  onFirework?: () => void;
  onRedCarpetStart?: (event: SpmbEvent) => void;
  onFollowVipStart?: (event: SpmbEvent) => void;
  onFollowParadeSpeak?: (names: string[], remaining: number) => void;
  onStageChange?: (snapshot: StageStatusSnapshot) => void;
  className?: string;
}

// === CLEAN REFERENCE-STYLE STREET STAGE COORDINATES ===
// Desk sits at (0, 0, 0), Officer stands behind at (0.1, 0, -0.9) facing +Z (toward student & camera).
// Students walk down the sidewalk from z = +8.5 toward front spot (-0.75, 0, +1.55).
// Accepted students transform into Putih Abu-Abu and hang out in the crowd behind the officer (z = -2.6..-5.8)!
const OFFICER_HOME = new THREE.Vector3(0.12, 0, -0.92);
const STUDENT_DESK_POS = new THREE.Vector3(-0.78, 0, 1.55);
const STUDENT_SPAWN_Z = 8.4;
const MAX_CROWD_SIZE = 14;
const MAX_FOLLOW_PARADE_QUEUE = 600;
const MAX_ACTIVE_PARADERS = 10;

interface FollowParader {
  event: SpmbEvent;
  parts: ChibiStudentParts;
  texturesToDispose: THREE.Texture[];
  laneOffset: number;
  x: number;
  y: number;
  z: number;
  walkPhase: number;
  wavePhase: number;
  transformed: boolean;
  yeeted: boolean;
  yeetVx: number;
  yeetVy: number;
  yeetVz: number;
  speed: number;
  waveLeft: boolean;
}

const CROWD_SLOTS: Array<[number, number]> = [
  [-1.35, -2.55],
  [1.45, -2.6],
  [-0.25, -3.15],
  [0.75, -3.2],
  [-2.15, -3.35],
  [2.25, -3.4],
  [-1.1, -4.1],
  [0.15, -4.2],
  [1.35, -4.15],
  [-2.35, -4.65],
  [2.45, -4.7],
  [-0.65, -5.1],
  [0.85, -5.15],
  [-1.75, -5.5],
];

interface ActiveApplicant {
  id: string;
  event: SpmbEvent;
  parts: ChibiStudentParts;
  nameSprite: THREE.Sprite;
  isVip: boolean;
  decision: RegistrationDecision;
  rejectionStyle: RejectionStyle;
  officerIndex: number;
  phase:
    | "approaching"
    | "vip_showcase"
    | "small_gift_showcase"
    | "red_carpet_parade"
    | "helicopter_landing"
    | "reviewing"
    | "accepted_transform"
    | "walking_to_crowd"
    | "reject_button"
    | "kicked_sky"
    | "reject_cage"
    | "reject_ufo"
    | "reject_ojol"
    | "reject_ambulance"
    | "reject_cannon"
    | "reject_gurubk"
    | "reject_lightning"
    | "reject_kinton";
  timer: number;
  walkPhase: number;
  transformed: boolean;
  aiDone: boolean;
  cageSlammed: boolean;
  ufoBeamStarted: boolean;
  paradeSparkled: boolean;
  paradeEncoreFired: boolean;
  sceneBurstFired: boolean;
  smokeCooldown: number;
  kickVx: number;
  kickVy: number;
  kickVz: number;
  crowdSlotIdx: number;
  texturesToDispose: THREE.Texture[];
}

interface CrowdMember {
  uniqueId: string;
  nickname: string;
  parts: ChibiStudentParts;
  slotX: number;
  slotZ: number;
  bobPhase: number;
  waveTimer: number;
  alumniSprite: THREE.Sprite;
  alumniMat: THREE.SpriteMaterial;
  texturesToDispose: THREE.Texture[];
}

interface FloatingParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  age: number;
  maxAge: number;
  gravity?: number;
  drag?: number;
  twinkle?: boolean;
  baseScale?: number;
}

type FireworkShape = "chrysanthemum" | "double_ring" | "heart" | "willow";

interface FireworkRocket {
  mesh: THREE.Group;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  delay: number;
  age: number;
  duration: number;
  launched: boolean;
  trailCooldown: number;
  palette: number[];
  shape: FireworkShape;
  facingRunway: boolean;
}

interface FireworkFlash {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface FireworkSpark {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  gravity: number;
  drag: number;
  baseScale: number;
  color: number;
  shedTrail: boolean;
  trailCd: number;
  twinklePhase: number;
}

interface BouncingRainItem {
  obj: THREE.Object3D;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  age: number;
  maxAge: number;
}

interface PowBurstEffect {
  sprite: THREE.Sprite;
  age: number;
  maxAge: number;
}

interface TransformPillarEffect {
  group: THREE.Group;
  pillarMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface SceneRuntime {
  scene: THREE.Scene;
  toonMap: THREE.DataTexture;
  schoolBoardMesh: THREE.Mesh;
  lastSchoolKey: string;
  deskFrontMesh: THREE.Mesh;
  redButtonMesh: THREE.Mesh;
  redButtonPress: number;
  officer: HeroOfficerParts;
  activeOfficerIdx: number;
  officerState:
    | "idle"
    | "inspecting"
    | "cheering"
    | "dancing"
    | "slam_button"
    | "leaping_kick"
    | "kicking"
    | "returning";
  officerTimer: number;
  officerSwapHop: number;
  lastDeskKey: string;
  pendingEvents: SpmbEvent[];
  active: ActiveApplicant | null;
  crowd: CrowdMember[];
  passCounter: number;
  acceptStreak: number;
  acceptedPassEvent: SpmbEvent | null;
  acceptedPassTimer: number;
  aiReply: string | null;
  aiReplySource: string | null;
  generalChatEvent: SpmbEvent | null;
  generalChatTimer: number;
  paused: boolean;
  ironCage: THREE.Group;
  ufoRig: UfoRig;
  ojolRig: OjolRig;
  ambulanceRig: AmbulanceRig;
  cannonRig: CannonRig;
  heliRig: GoldHelicopterRig;
  helicopterActive: boolean;
  smallGiftActive: boolean;
  guruBkRig: GuruBkRig;
  lightningRig: LightningStormRig;
  kintonRig: KintonRig;
  cameraPreset: CameraPreset;
  sceneTheme: SceneTheme;
  lightningFlash: number;
  redCarpetRig: RedCarpetParadeRig;
  redCarpetActive: boolean;
  redCarpetProgress: number;
  redCarpetFade: number;
  redCarpetTime: number;
  followVipRig: FollowVipGateRig;
  followVipActive: boolean;
  followVipProgress: number;
  followVipFade: number;
  followVipTime: number;
  fountainCooldown: number;
  followParadeQueue: SpmbEvent[];
  followParaders: FollowParader[];
  followParadeSpawnCd: number;
  followParadeRowToggle: number;
  followParadeRecentNames: string[];
  followParadeSpeakCd: number;
  followParadeWasActive: boolean;
  fireworkRockets: FireworkRocket[];
  fireworkFlashes: FireworkFlash[];
  fireworkSparks: FireworkSpark[];
  fireworkCameraTimer: number;
  fireworkTwilightTimer: number;
  skyTwilightBlend: number;
  recentViewers: Array<{ nickname: string; avatarUrl?: string }>;
  cameraShake: number;
  curCamPos: THREE.Vector3;
  curLookAt: THREE.Vector3;
  curFov: number;
  flagGeo: THREE.PlaneGeometry;
  flagOrigZ: Float32Array;
  clouds: THREE.Group[];
  particles: FloatingParticle[];
  rainItems: BouncingRainItem[];
  powEffects: PowBurstEffect[];
  transformPillars: TransformPillarEffect[];
  heartGeo: THREE.ExtrudeGeometry;
  starGeo: THREE.ExtrudeGeometry;
  powTex: THREE.CanvasTexture;
  kickTex: THREE.CanvasTexture;
  boomTex: THREE.CanvasTexture;
  ojolTex: THREE.CanvasTexture;
  zzztTex: THREE.CanvasTexture;
  awasTex: THREE.CanvasTexture;
  flyTex: THREE.CanvasTexture;
  sultanTex: THREE.CanvasTexture;
  entitySeed: number;
  clearEntities: () => void;
  enqueueEvent: (event: SpmbEvent, cfg: SchoolConfig) => void;
  setActiveAiReply: (eventId: string, reply: string, source: string) => void;
  completeActiveAiReply: (eventId: string) => void;
  showGeneralChatReply: (event: SpmbEvent, reply: string, source: string) => void;
  triggerAlumniWave: (uniqueId: string, nickname: string, message?: string) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setTheme: (theme: SceneTheme) => void;
  setPaused: (paused: boolean) => void;
  triggerFireworks: () => void;
  refreshDeskAndOfficer: (officerIndex: number, cfg: SchoolConfig) => void;
}

function disposeTextures(textures: THREE.Texture[]) {
  for (const t of textures) t.dispose();
  textures.length = 0;
}

export const SpmbScene3D = forwardRef<SpmbSceneHandle, SpmbScene3DProps>(
  function SpmbScene3D(
    {
      config,
      stats,
      cameraPreset = "auto",
      onApplicantAppear,
      onReviewStart,
      onStamp,
      onTransform,
      onReject,
      onKick,
      onCageDrop,
      onUfoAbduct,
      onOjolPickup,
      onAmbulancePickup,
      onCannonFire,
      onGuruBkChase,
      onLightningStrike,
      onKintonPickup,
      onSmallGift,
      onHelicopterStart,
      onAlumniWave,
      onFireworkLaunch,
      onFirework,
      onRedCarpetStart,
      onFollowVipStart,
      onFollowParadeSpeak,
      onStageChange,
      className,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const finishRowRef = useRef<string | null>(null);
    const playRef = useRef<PlayWave | null>(null);
    const runtimeRef = useRef<SceneRuntime | null>(null);
    const configRef = useRef(config);
    const statsRef = useRef(stats);
    const onApplicantAppearRef = useRef(onApplicantAppear);
    const onReviewStartRef = useRef(onReviewStart);
    const onStampRef = useRef(onStamp);
    const onTransformRef = useRef(onTransform);
    const onRejectRef = useRef(onReject);
    const onKickRef = useRef(onKick);
    const onCageDropRef = useRef(onCageDrop);
    const onUfoAbductRef = useRef(onUfoAbduct);
    const onOjolPickupRef = useRef(onOjolPickup);
    const onAmbulancePickupRef = useRef(onAmbulancePickup);
    const onCannonFireRef = useRef(onCannonFire);
    const onGuruBkChaseRef = useRef(onGuruBkChase);
    const onLightningStrikeRef = useRef(onLightningStrike);
    const onKintonPickupRef = useRef(onKintonPickup);
    const onSmallGiftRef = useRef(onSmallGift);
    const onHelicopterStartRef = useRef(onHelicopterStart);
    const onAlumniWaveRef = useRef(onAlumniWave);
    const onFireworkLaunchRef = useRef(onFireworkLaunch);
    const onFireworkRef = useRef(onFirework);
    const onRedCarpetStartRef = useRef(onRedCarpetStart);
    const onFollowVipStartRef = useRef(onFollowVipStart);
    const onFollowParadeSpeakRef = useRef(onFollowParadeSpeak);
    const onStageChangeRef = useRef(onStageChange);

    useEffect(() => {
      configRef.current = config;
    }, [config]);

    useEffect(() => {
      statsRef.current = stats;
    }, [stats]);

    useEffect(() => {
      onApplicantAppearRef.current = onApplicantAppear;
      onReviewStartRef.current = onReviewStart;
      onStampRef.current = onStamp;
      onTransformRef.current = onTransform;
      onRejectRef.current = onReject;
      onKickRef.current = onKick;
      onCageDropRef.current = onCageDrop;
      onUfoAbductRef.current = onUfoAbduct;
      onOjolPickupRef.current = onOjolPickup;
      onAmbulancePickupRef.current = onAmbulancePickup;
      onCannonFireRef.current = onCannonFire;
      onGuruBkChaseRef.current = onGuruBkChase;
      onLightningStrikeRef.current = onLightningStrike;
      onKintonPickupRef.current = onKintonPickup;
      onSmallGiftRef.current = onSmallGift;
      onHelicopterStartRef.current = onHelicopterStart;
      onAlumniWaveRef.current = onAlumniWave;
      onFireworkLaunchRef.current = onFireworkLaunch;
      onFireworkRef.current = onFirework;
      onRedCarpetStartRef.current = onRedCarpetStart;
      onFollowVipStartRef.current = onFollowVipStart;
      onFollowParadeSpeakRef.current = onFollowParadeSpeak;
      onStageChangeRef.current = onStageChange;
    }, [
      onApplicantAppear,
      onReviewStart,
      onStamp,
      onTransform,
      onReject,
      onKick,
      onCageDrop,
      onUfoAbduct,
      onOjolPickup,
      onAmbulancePickup,
      onCannonFire,
      onGuruBkChase,
      onLightningStrike,
      onKintonPickup,
      onSmallGift,
      onHelicopterStart,
      onAlumniWave,
      onFireworkLaunch,
      onFirework,
      onRedCarpetStart,
      onFollowVipStart,
      onFollowParadeSpeak,
      onStageChange,
    ]);

    useImperativeHandle(ref, () => ({
      finishRow: (id) => { finishRowRef.current = id; },
      playWave: (wave, done, greetRow) => playRef.current?.(wave, done, greetRow) ?? false,
      triggerEvent: (event: SpmbEvent) => {
        runtimeRef.current?.enqueueEvent(event, configRef.current);
      },
      setActiveAiReply: (eventId: string, reply: string, source: string) => {
        runtimeRef.current?.setActiveAiReply(eventId, reply, source);
      },
      completeActiveAiReply: (eventId: string) => {
        runtimeRef.current?.completeActiveAiReply(eventId);
      },
      showGeneralChatReply: (event: SpmbEvent, reply: string, source: string) => {
        runtimeRef.current?.showGeneralChatReply(event, reply, source);
      },
      triggerAlumniWave: (uniqueId: string, nickname: string, message?: string) => {
        runtimeRef.current?.triggerAlumniWave(uniqueId, nickname, message);
      },
      setCameraPreset: (preset: CameraPreset) => {
        runtimeRef.current?.setCameraPreset(preset);
      },
      setTheme: (theme: SceneTheme) => {
        runtimeRef.current?.setTheme(theme);
      },
      setPaused: (paused: boolean) => {
        runtimeRef.current?.setPaused(paused);
      },
      triggerFireworks: () => {
        runtimeRef.current?.triggerFireworks();
      },
      clearEntities: () => {
        runtimeRef.current?.clearEntities();
      },
    }));

    // Sync camera preset prop changes immediately
    useEffect(() => {
      runtimeRef.current?.setCameraPreset(cameraPreset);
    }, [cameraPreset]);

    // Sync dynamic school signboard, theme & desk plaque when config changes
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;

      const schoolKey = `${config.schoolName}||${config.boardTitle}`;
      if (schoolKey !== rt.lastSchoolKey) {
        const mat = rt.schoolBoardMesh.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.map = createSchoolBoardTexture(config.schoolName, config.boardTitle);
        mat.needsUpdate = true;
        rt.lastSchoolKey = schoolKey;
      }

      if (config.sceneTheme && config.sceneTheme !== rt.sceneTheme) {
        rt.setTheme(config.sceneTheme);
      }

      rt.refreshDeskAndOfficer(rt.activeOfficerIdx, config);
    }, [config, stats.officerMode]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x87cefa);
      scene.fog = new THREE.Fog(0xbae6fd, 28, 65);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Reference-style vertical 1080×1920 camera (comfortably zoomed out so street, officer, crowd & action breathe!)
      const IDLE_FOV = 48;
      const BASE_ASPECT = 1080 / 1920;
      let fovScale = 1;
      const camera = new THREE.PerspectiveCamera(IDLE_FOV, BASE_ASPECT, 0.2, 120);
      const idleCamPos = new THREE.Vector3(-1.56, 2.24, 6.28);
      const idleLookAt = new THREE.Vector3(0.14, 1.64, -0.45);
      camera.position.copy(idleCamPos);
      camera.lookAt(idleLookAt);

      const updateViewportSize = () => {
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        renderer.setSize(w, h, false);
        const aspect = w / h;
        camera.aspect = aspect;
        fovScale = aspect < BASE_ASPECT ? Math.min(1.35, BASE_ASPECT / aspect) : 1;
        camera.updateProjectionMatrix();
      };
      updateViewportSize();

      const resizeObserver = new ResizeObserver(updateViewportSize);
      resizeObserver.observe(container);

      const toonMap = createToonGradientMap();

      // === SUNNY TOON DAYLIGHT ===
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xffe1cc, 1.25);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfffbeb, 1.45);
      sun.position.set(10, 18, 12);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 45;
      const d = 10;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.00035;
      sun.shadow.normalBias = 0.025;
      scene.add(sun);

      const fill = new THREE.DirectionalLight(0xffede0, 0.58);
      fill.position.set(-10, 8, 8);
      scene.add(fill);

      // Drifting Fluffy Clouds
      const clouds: THREE.Group[] = [];
      const cloudMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMap });
      for (const [cx, cy, cz] of [
        [-8, 12.5, -18],
        [1, 14.2, -22],
        [9, 13.0, -16],
        [-2, 16.5, -10],
      ] as Array<[number, number, number]>) {
        const cg = new THREE.Group();
        const p1 = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), cloudMat);
        const p2 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), cloudMat);
        p2.position.set(1.15, -0.18, 0);
        const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), cloudMat);
        p3.position.set(-1.1, -0.22, 0.1);
        cg.add(p1, p2, p3);
        cg.position.set(cx, cy, cz);
        scene.add(cg);
        clouds.push(cg);
      }

      // === CLEAN SUNNY SCHOOL STREET & SIDEWALK (ZERO CLUTTER!) ===
      const grass = new THREE.Mesh(
        new THREE.PlaneGeometry(90, 90),
        new THREE.MeshToonMaterial({ color: 0x65c466, gradientMap: toonMap })
      );
      grass.rotation.x = -Math.PI / 2;
      grass.position.y = -0.08;
      grass.receiveShadow = true;
      scene.add(grass);

      // Clean paved school plaza & walkway
      const paving = createCourtyardTexture();
      paving.repeat.set(1.6, 4);
      const walkway = paving.clone();
      walkway.repeat.set(0.5, 3);
      const plaza = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.14, 24),
        new THREE.MeshToonMaterial({ color: 0xffefd8, map: paving, gradientMap: toonMap })
      );
      plaza.position.set(0, -0.04, 1.5);
      plaza.receiveShadow = true;
      scene.add(plaza);

      // Crisp clean sidewalk strip leading up to desk
      const sidewalk = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.18, 14),
        new THREE.MeshToonMaterial({ color: 0xb2e5dc, map: walkway, gradientMap: toonMap })
      );
      sidewalk.position.set(-0.78, -0.01, 6.2);
      sidewalk.receiveShadow = true;
      scene.add(sidewalk);

      // Subtle dashed street center line on right road
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.1, 40),
        new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: toonMap })
      );
      road.position.set(-5.8, -0.06, -2);
      road.receiveShadow = true;
      scene.add(road);

      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let sz = -8; sz <= 12; sz += 2.6) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.15), stripeMat);
        dash.position.set(-5.8, 0.0, sz);
        scene.add(dash);
      }

      const campus = createCampus(scene);

      // Clean School Signboard mounted neatly on the back classroom building (ZERO overlap!)
      const initialConfig = configRef.current;
      const schoolBoardTex = createSchoolBoardTexture(
        initialConfig.schoolName,
        initialConfig.boardTitle
      );
      const schoolBoardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 1.6, 0.18),
        new THREE.MeshBasicMaterial({ map: schoolBoardTex })
      );
      schoolBoardMesh.position.set(0.4, 6.2, -9.94);
      scene.add(schoolBoardMesh);

      // Waving Indonesian Flag (Merah Putih) standing cleanly in the courtyard background
      const poleX = -4.2;
      const poleZ = -8.8;
      const whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMap });
      const goldMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: toonMap });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 7.2, 10), whiteMat);
      pole.position.set(poleX, 3.6, poleZ);
      const poleTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
      poleTip.position.set(poleX, 7.25, poleZ);
      scene.add(pole, poleTip);

      const flagCanvas = document.createElement("canvas");
      flagCanvas.width = 256;
      flagCanvas.height = 160;
      const fctx = flagCanvas.getContext("2d")!;
      fctx.fillStyle = "#dc2626";
      fctx.fillRect(0, 0, 256, 80);
      fctx.fillStyle = "#ffffff";
      fctx.fillRect(0, 80, 256, 80);
      const flagTex = new THREE.CanvasTexture(flagCanvas);
      flagTex.colorSpace = THREE.SRGBColorSpace;

      const flagGeo = new THREE.PlaneGeometry(1.65, 1.05, 14, 4);
      const flagOrigZ = new Float32Array(flagGeo.attributes.position.count);
      for (let i = 0; i < flagGeo.attributes.position.count; i++) {
        flagOrigZ[i] = flagGeo.attributes.position.getZ(i);
      }
      const flagMesh = new THREE.Mesh(
        flagGeo,
        new THREE.MeshToonMaterial({
          map: flagTex,
          side: THREE.DoubleSide,
          gradientMap: toonMap,
        })
      );
      flagMesh.position.set(poleX + 0.85, 6.55, poleZ);
      scene.add(flagMesh);

      // Clean Toon Trees & Streetlamps lining the campus (kept completely clear of the left camera corridor!)
      for (const [tx, tz, ts] of [
        [-4.5, -2.8, 1.15],
        [4.2, 2.8, 1.1],
        [4.0, -6.8, 1.25],
        [4.4, 7.4, 1.05],
      ] as Array<[number, number, number]>) {
        const tree = createToonTreeMesh(toonMap, ts);
        tree.position.set(tx, 0, tz);
        scene.add(tree);
      }

      // Campus Streetlamps (warm golden glow at Senja / Malam / Hujan — positioned cleanly outside all camera tracks!)
      const streetLamps: StreetLampRig[] = [];
      for (const [lx, lz, rotY] of [
        [-3.65, -2.15, 0],
        [3.15, 1.95, Math.PI],
        [3.35, -5.65, Math.PI],
      ] as Array<[number, number, number]>) {
        const lamp = createStreetLampMesh(toonMap);
        lamp.group.position.set(lx, 0, lz);
        lamp.group.rotation.y = rotY;
        scene.add(lamp.group);
        streetLamps.push(lamp);
      }

      // Night Sky Moon & Twinkling 3D Starfield (fades in smoothly during Malam!)
      const moonMat = new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0,
      });
      const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 14), moonMat);
      moonMesh.position.set(3.2, 9.8, -18);
      scene.add(moonMesh);

      const nightStarCount = 110;
      const nightStarPos = new Float32Array(nightStarCount * 3);
      for (let i = 0; i < nightStarCount; i++) {
        nightStarPos[i * 3] = (Math.random() - 0.5) * 32;
        nightStarPos[i * 3 + 1] = 6.8 + Math.random() * 10.5;
        nightStarPos[i * 3 + 2] = -23 + Math.random() * 15;
      }
      const nightStarsGeo = new THREE.BufferGeometry();
      nightStarsGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(nightStarPos, 3)
      );
      const nightStarsMat = new THREE.PointsMaterial({
        color: 0xfefce8,
        size: 0.28,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const nightStars = new THREE.Points(nightStarsGeo, nightStarsMat);
      scene.add(nightStars);

      // Animated 3D Rain Streaks & Ground Splash Ripples (visible during Hujan!)
      const rainCount = 150;
      const rainPos = new Float32Array(rainCount * 6);
      const rainSeeds: Array<{ x: number; y: number; z: number; spd: number }> = [];
      for (let i = 0; i < rainCount; i++) {
        const x = (Math.random() - 0.5) * 14;
        const y = Math.random() * 13;
        const z = -6 + Math.random() * 16;
        const spd = 13 + Math.random() * 5;
        rainSeeds.push({ x, y, z, spd });
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
      const rainMat = new THREE.LineBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const rainLines = new THREE.LineSegments(rainGeo, rainMat);
      rainLines.visible = false;
      scene.add(rainLines);

      const splashRings: Array<{
        mesh: THREE.Mesh;
        mat: THREE.MeshBasicMaterial;
        phase: number;
      }> = [];
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.2, 16), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(
          (Math.random() - 0.5) * 6.5,
          0.06,
          -3 + Math.random() * 11
        );
        scene.add(mesh);
        splashRings.push({ mesh, mat, phase: Math.random() });
      }

      // === CLEAN WOODEN OFFICER VERIFICATION DESK (EXACT REFERENCE STYLE!) ===
      const campusObjects = new Set(scene.children);
      campusObjects.delete(campus.shade);
      const deskGroup = new THREE.Group();
      deskGroup.position.set(0.12, 0, 0);
      scene.add(deskGroup);

      const woodMat = new THREE.MeshToonMaterial({ color: 0x15525b, gradientMap: toonMap });
      const woodTopMat = new THREE.MeshToonMaterial({ color: 0xe69851, gradientMap: toonMap });

      const deskBody = new THREE.Mesh(new RoundedBoxGeometry(2.55, 1.02, 0.96, 3, 0.07), woodMat);
      deskBody.position.y = 0.51;
      deskBody.castShadow = true;
      deskBody.receiveShadow = true;
      deskGroup.add(deskBody);

      const deskTop = new THREE.Mesh(new RoundedBoxGeometry(2.74, 0.13, 1.14, 3, 0.055), woodTopMat);
      deskTop.position.y = 1.06;
      deskTop.castShadow = true;
      deskGroup.add(deskTop);

      // Clean Gold-Framed Plaque on Desk Front ("★ [NAMA PETUGAS] ★ / SMK ABDI NEGARA")
      const initProfile = initialConfig.officers?.[0] ?? OFFICER_PROFILES[0];
      const deskFrontTex = createDeskFrontTexture(
        initProfile.name,
        initialConfig.schoolName
      );
      const deskFrontMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.72, 0.64),
        new THREE.MeshBasicMaterial({ map: deskFrontTex })
      );
      deskFrontMesh.position.set(0, 0.54, 0.495);
      deskGroup.add(deskFrontMesh);

      // Iconic BIG RED REJECT BUTTON on Desk Left Corner (just like Officer Diki's!)
      const btnBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.08, 0.38),
        new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonMap })
      );
      btnBase.position.set(-0.92, 1.16, 0.22);
      deskGroup.add(btnBase);

      const redButtonMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.12, 14),
        new THREE.MeshToonMaterial({
          color: 0xef4444,
          emissive: 0xb91c1c,
          emissiveIntensity: 0.35,
          gradientMap: toonMap,
        })
      );
      redButtonMesh.position.set(-0.92, 1.24, 0.22);
      deskGroup.add(redButtonMesh);

      // Clean Stylized Laptop on Desk Right Corner
      const lapMat = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonMap });
      const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.36), lapMat);
      lapBase.position.set(0.75, 1.14, -0.05);
      deskGroup.add(lapBase);

      const lapLid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.04), lapMat);
      lapLid.position.set(0.75, 1.3, 0.12);
      lapLid.rotation.x = -0.25;
      deskGroup.add(lapLid);

      // === HERO PANITIA OFFICER STANDING BEHIND DESK ===
      const officer = createHeroOfficerMesh(
        toonMap,
        initProfile.name,
        initProfile.emoji,
        80
      );
      officer.root.position.copy(OFFICER_HOME);
      officer.root.rotation.y = 0; // Facing +Z straight at approaching student & camera!
      officer.applyPersonality(0);
      scene.add(officer.root);

      // Reusable Iron Jail Cage & Flying Saucer UFO Props (hidden until triggered!)
      const ironCage = createIronCageMesh(toonMap);
      ironCage.visible = false;
      scene.add(ironCage);

      const ufoRig = createUfoMesh(toonMap);
      ufoRig.group.visible = false;
      scene.add(ufoRig.group);

      // Reusable Royal Red Carpet + 10 Cheering Spectators + Spotlights + Paparazzi Flashes Rig!
      const redCarpetRig = createRedCarpetParadeRig(toonMap);
      redCarpetRig.group.position.set(STUDENT_DESK_POS.x, 0, 0);
      scene.add(redCarpetRig.group);

      // Reusable Grand Golden Starlight VIP Archway + 4 Sparkler Fountains Rig for Follow VIP!
      const followVipRig = createFollowVipGateRig(toonMap);
      followVipRig.group.position.set(STUDENT_DESK_POS.x, 0, 0);
      scene.add(followVipRig.group);

      // 3 Viral Indonesian Exit Props: Abang Ojol Scooter, Ambulans Van, Giant Circus Cannon!
      const ojolRig = createOjolScooterMesh(toonMap);
      scene.add(ojolRig.group);

      const ambulanceRig = createAmbulanceMesh(toonMap);
      scene.add(ambulanceRig.group);

      const cannonRig = createGiantCannonMesh(toonMap);
      scene.add(cannonRig.group);

      // Whale Gift VIP Golden Helicopter + 3 New Iconic School Exit Rigs!
      const heliRig = createGoldHelicopterMesh(toonMap);
      scene.add(heliRig.group);

      const guruBkRig = createGuruBkMesh(toonMap);
      scene.add(guruBkRig.group);

      const lightningRig = createLightningStormRig(toonMap);
      scene.add(lightningRig.group);

      const kintonRig = createKintonCloudMesh(toonMap);
      scene.add(kintonRig.group);

      // Reusable Particle Geometries & Comic Bursts
      const heartGeo = createHeartGeometry();
      const starGeo = createStarGeometry(0.22, 0.1);
      const sparkOrbGeo = new THREE.OctahedronGeometry(0.11, 0);
      const fwFlashTex = createFireworkFlashTexture();
      const fwSparkTex = createFireworkSparkTexture();
      const powTex = createPowBurstTexture("POW!");
      const kickTex = createPowBurstTexture("TERBANG!");
      const boomTex = createPowBurstTexture("BOOM!");
      const ojolTex = createPowBurstTexture("GO-PULANG!");
      const zzztTex = createPowBurstTexture("ZZZT!");
      const awasTex = createPowBurstTexture("AWAS!");
      const flyTex = createPowBurstTexture("FLY!");
      const sultanTex = createPowBurstTexture("JUARA!");

      const pendingEvents: SpmbEvent[] = [];
      const crowd: CrowdMember[] = [];
      const particles: FloatingParticle[] = [];
      const rainItems: BouncingRainItem[] = [];
      const powEffects: PowBurstEffect[] = [];
      const transformPillars: TransformPillarEffect[] = [];
      const fireworkRockets: FireworkRocket[] = [];
      const fireworkFlashes: FireworkFlash[] = [];
      const fireworkSparks: FireworkSpark[] = [];
      const daySkyColor = new THREE.Color(0x87cefa);
      const sunsetSkyColor = new THREE.Color(0xf97316);
      const nightSkyColor = new THREE.Color(0x0b1128);
      const rainSkyColor = new THREE.Color(0x475569);
      const twilightSkyColor = new THREE.Color(0x090f26);
      const dayFogColor = new THREE.Color(0xbae6fd);
      const sunsetFogColor = new THREE.Color(0xfdba74);
      const nightFogColor = new THREE.Color(0x162044);
      const rainFogColor = new THREE.Color(0x64748b);
      const twilightFogColor = new THREE.Color(0x131d42);
      const curBaseSky = daySkyColor.clone();
      const curBaseFog = dayFogColor.clone();
      const daySunColor = new THREE.Color(0xfffbeb);
      const sunsetSunColor = new THREE.Color(0xfb923c);
      const nightSunColor = new THREE.Color(0x93c5fd);
      const rainSunColor = new THREE.Color(0xcbd5e1);
      const dayHemiSky = new THREE.Color(0xe0f2fe);
      const sunsetHemiSky = new THREE.Color(0xfed7aa);
      const nightHemiSky = new THREE.Color(0x334155);
      const rainHemiSky = new THREE.Color(0x94a3b8);
      const dayCloudColor = new THREE.Color(0xffffff);
      const sunsetCloudColor = new THREE.Color(0xffedd5);
      const nightCloudColor = new THREE.Color(0x334155);
      const rainCloudColor = new THREE.Color(0x64748b);

      // Cached alumni speech bubble textures (zero runtime canvas leak!)
      const alumniBubbleTexCache = new Map<string, THREE.CanvasTexture>();
      const getAlumniTex = (label: string) => {
        const key = label.trim() || "Sudah keterima! 🎉";
        let tex = alumniBubbleTexCache.get(key);
        if (!tex) {
          tex = createAlumniBubbleTexture(key);
          alumniBubbleTexCache.set(key, tex);
        }
        return tex;
      };

      const emitStageSnapshot = (
        applicant: SpmbEvent | null,
        status: StageApplicantStatus
      ) => {
        const rt = runtimeRef.current;
        if (!rt) return;
        onStageChangeRef.current?.({
          applicant,
          status,
          queueCount: rt.pendingEvents.length,
          acceptedPassEvent: rt.acceptedPassEvent,
          acceptedPassNumber: rt.passCounter,
          aiReply: rt.aiReply,
          aiReplySource: rt.aiReplySource,
          acceptStreak: rt.acceptStreak,
          redCarpetActive: rt.redCarpetActive,
          followVipActive: rt.followVipActive,
          followParadeCount:
            rt.followParaders.length + rt.followParadeQueue.length,
          helicopterActive: rt.helicopterActive,
          smallGiftActive: rt.smallGiftActive,
        });
      };

      const spawnGlowingSpark = (
        x: number,
        y: number,
        z: number,
        vx: number,
        vy: number,
        vz: number,
        color: number,
        scale: number,
        maxAge: number,
        gravity: number,
        drag: number,
        shedTrail = false
      ) => {
        if (fireworkSparks.length > 520) {
          const old = fireworkSparks.shift();
          if (old) {
            scene.remove(old.sprite);
            old.mat.dispose();
          }
        }
        const mat = new THREE.SpriteMaterial({
          map: fwSparkTex,
          color,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(x, y, z);
        sprite.scale.set(scale, scale, 1);
        scene.add(sprite);
        fireworkSparks.push({
          sprite,
          mat,
          vx,
          vy,
          vz,
          age: 0,
          maxAge,
          gravity,
          drag,
          baseScale: scale,
          color,
          shedTrail,
          trailCd: 0.04 + Math.random() * 0.04,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      };

      const detonateFireworkRocket = (rocket: FireworkRocket) => {
        const cx = rocket.targetX;
        const cy = rocket.targetY;
        const cz = rocket.targetZ;
        const pal = rocket.palette;
        const mainColor = pal[0];

        // 1. Blazing Sky Flash Bloom (white-hot core + huge colored corona!)
        for (let fi = 0; fi < 2; fi++) {
          const mat = new THREE.SpriteMaterial({
            map: fwFlashTex,
            color: fi === 0 ? 0xffffff : mainColor,
            transparent: true,
            opacity: fi === 0 ? 1.0 : 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const sprite = new THREE.Sprite(mat);
          sprite.position.set(cx, cy, cz);
          const s0 = fi === 0 ? 0.8 : 1.2;
          sprite.scale.set(s0, s0, 1);
          scene.add(sprite);
          fireworkFlashes.push({
            sprite,
            mat,
            age: 0,
            maxAge: fi === 0 ? 0.32 : 0.78,
            startScale: s0,
            endScale: fi === 0 ? 5.2 : 8.2,
          });
        }

        // 2. Real Luminous 3D Firework Shells with Trailing Glitter Streamers!
        if (rocket.shape === "heart") {
          const count = 42;
          const rotY = rocket.facingRunway ? 0 : 0.34;
          const cosR = Math.cos(rotY);
          const sinR = Math.sin(rotY);
          for (let k = 0; k < count; k++) {
            const t = (k / count) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) * 0.24;
            const hy =
              (13 * Math.cos(t) -
                5 * Math.cos(2 * t) -
                2 * Math.cos(3 * t) -
                Math.cos(4 * t)) *
              0.24;
            const vx = hx * cosR;
            const vz = -hx * sinR + (Math.random() - 0.5) * 0.3;
            const color = k % 4 === 0 ? 0xffffff : pal[k % pal.length];
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              vx * 1.9,
              hy * 1.9 + 0.75,
              vz * 1.9,
              color,
              0.68 + Math.random() * 0.24,
              1.75 + Math.random() * 0.4,
              1.35,
              1.85,
              k % 2 === 0
            );
          }
          for (let c = 0; c < 18; c++) {
            const a = (c / 18) * Math.PI * 2;
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              Math.cos(a) * 2.5,
              Math.sin(a) * 2.5 + 0.5,
              (Math.random() - 0.5) * 1.1,
              0xfef08a,
              0.52,
              1.2,
              1.4,
              2.0,
              false
            );
          }
        } else if (rocket.shape === "double_ring") {
          const tilt = (Math.random() - 0.5) * 0.45;
          for (let k = 0; k < 38; k++) {
            const a = (k / 38) * Math.PI * 2;
            const spd = 7.4 + Math.random() * 0.65;
            const vx = Math.cos(a) * spd;
            const vy = Math.sin(a) * spd * Math.cos(tilt) + 0.85;
            const vz = Math.sin(a) * spd * Math.sin(tilt);
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              vx,
              vy,
              vz,
              pal[k % pal.length],
              0.68 + Math.random() * 0.24,
              1.75 + Math.random() * 0.45,
              1.55,
              1.75,
              k % 2 === 0
            );
          }
          for (let k = 0; k < 22; k++) {
            const a = (k / 22) * Math.PI * 2 + 0.15;
            const spd = 3.9 + Math.random() * 0.45;
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              Math.cos(a) * spd,
              Math.sin(a) * spd + 0.6,
              (Math.random() - 0.5) * 1.2,
              0xffffff,
              0.56,
              1.35 + Math.random() * 0.3,
              1.5,
              1.85,
              false
            );
          }
        } else if (rocket.shape === "willow") {
          // Majestic Gold & Silver Drooping Glittering Willow!
          const count = 48;
          for (let k = 0; k < count; k++) {
            const goldenRatio = (1 + Math.sqrt(5)) / 2;
            const theta = (2 * Math.PI * k) / goldenRatio;
            const phi = Math.acos(1 - (2 * (k + 0.5)) / count);
            const spd = 6.2 + Math.random() * 2.4;
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              Math.sin(phi) * Math.cos(theta) * spd,
              Math.cos(phi) * spd + 1.5,
              Math.sin(phi) * Math.sin(theta) * spd,
              k % 4 === 0 ? 0xffffff : k % 2 === 0 ? 0xfacc15 : 0xfef08a,
              0.66 + Math.random() * 0.26,
              2.25 + Math.random() * 0.55,
              2.45,
              1.5,
              true
            );
          }
        } else {
          // Huge Peony / Chrysanthemum 3D Burst with Bright White-Gold Core!
          const outerCount = 46;
          for (let k = 0; k < outerCount; k++) {
            const goldenRatio = (1 + Math.sqrt(5)) / 2;
            const theta = (2 * Math.PI * k) / goldenRatio;
            const phi = Math.acos(1 - (2 * (k + 0.5)) / outerCount);
            const spd = 6.6 + Math.random() * 2.1;
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              Math.sin(phi) * Math.cos(theta) * spd,
              Math.cos(phi) * spd + 1.1,
              Math.sin(phi) * Math.sin(theta) * spd,
              pal[k % pal.length],
              0.68 + Math.random() * 0.28,
              1.85 + Math.random() * 0.45,
              1.75,
              1.68,
              k % 2 === 0
            );
          }
          for (let k = 0; k < 20; k++) {
            const a = (k / 20) * Math.PI * 2;
            const spd = 3.1 + Math.random() * 0.9;
            spawnGlowingSpark(
              cx,
              cy,
              cz,
              Math.cos(a) * spd,
              (Math.random() - 0.35) * 3.1 + 0.7,
              Math.sin(a) * spd,
              0xffffff,
              0.52,
              1.25 + Math.random() * 0.3,
              1.65,
              1.85,
              false
            );
          }
        }

        const rt = runtimeRef.current;
        if (rt) {
          rt.cameraShake = Math.max(rt.cameraShake, 0.14);
        }
        onFireworkRef.current?.();
      };

      const spawnFireworkBurst = (
        waveCount = 6,
        options?: { direction?: "back" | "runway"; tiltCameraIfIdle?: boolean }
      ) => {
        const direction = options?.direction ?? "back";
        const tiltCameraIfIdle = options?.tiltCameraIfIdle ?? false;
        const rt = runtimeRef.current;

        const palettes: number[][] = [
          [0xfacc15, 0xfef08a, 0xf97316, 0xffffff],
          [0xff2e88, 0xfb7185, 0xff77c8, 0xffffff],
          [0x22d3ee, 0x38bdf8, 0x34d399, 0xffffff],
          [0xc084fc, 0xe879f9, 0xfacc15, 0xffffff],
          [0xfb923c, 0xf43f5e, 0xfef08a, 0x38bdf8],
          [0x4ade80, 0x38bdf8, 0xfacc15, 0xffffff],
        ];
        const shapes: FireworkShape[] = [
          "chrysanthemum",
          "heart",
          "double_ring",
          "willow",
          "chrysanthemum",
          "double_ring",
        ];

        // High sky coordinates cleanly ABOVE classroom roof (y > 7.4) against pure midnight sky!
        const highSkyTargets: Array<[number, number, number]> = [
          [-1.35, 8.9, -8.5],
          [1.85, 9.75, -9.2],
          [0.25, 8.35, -7.8],
          [-2.05, 10.1, -9.8],
          [2.15, 8.85, -8.6],
          [0.55, 10.55, -10.2],
          [-0.65, 9.4, -9.0],
        ];
        const deskSkyTargets: Array<[number, number, number]> = [
          [-1.55, 5.8, -7.2],
          [1.65, 6.4, -7.8],
          [0.05, 5.5, -6.5],
          [-2.05, 6.6, -8.4],
          [2.15, 5.8, -7.1],
          [0.45, 6.8, -8.2],
        ];
        const runwayTargets: Array<[number, number, number]> = [
          [-2.25, 5.1, 12.2],
          [0.85, 5.4, 12.6],
          [-0.75, 5.95, 13.4],
          [-1.85, 5.65, 13.0],
          [0.55, 4.95, 11.8],
          [-0.6, 6.2, 13.8],
        ];
        const targets =
          direction === "runway"
            ? runwayTargets
            : tiltCameraIfIdle && !rt?.active
              ? highSkyTargets
              : deskSkyTargets;

        for (let i = 0; i < waveCount; i++) {
          const [tx, ty, tz] = targets[i % targets.length];
          const jitterX = (Math.random() - 0.5) * 0.45;
          const jitterY = (Math.random() - 0.5) * 0.35;
          const finalTx = tx + jitterX;
          const finalTy = ty + jitterY;
          const finalTz = tz + (Math.random() - 0.5) * 0.5;

          const rocketGroup = new THREE.Group();
          const cometSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: fwSparkTex,
              color: 0xffffff,
              transparent: true,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          cometSprite.scale.set(0.85, 0.85, 1);
          const haloSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: fwSparkTex,
              color: palettes[i % palettes.length][0],
              transparent: true,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          haloSprite.scale.set(1.35, 1.35, 1);
          rocketGroup.add(haloSprite, cometSprite);
          rocketGroup.visible = false;
          scene.add(rocketGroup);

          const startX = finalTx + (Math.random() - 0.5) * 1.1;
          const startY = direction === "runway" ? 1.2 : 2.6;
          const startZ = finalTz + (direction === "runway" ? -0.4 : 0.4);
          rocketGroup.position.set(startX, startY, startZ);

          fireworkRockets.push({
            mesh: rocketGroup,
            startX,
            startY,
            startZ,
            targetX: finalTx,
            targetY: finalTy,
            targetZ: finalTz,
            delay: i * 0.28,
            age: 0,
            duration: 0.52 + Math.random() * 0.14,
            launched: false,
            trailCooldown: 0,
            palette: palettes[i % palettes.length],
            shape: shapes[i % shapes.length],
            facingRunway: direction === "runway",
          });
        }

        if (rt) {
          rt.fireworkTwilightTimer = Math.max(
            rt.fireworkTwilightTimer,
            waveCount * 0.32 + 2.6
          );
          if (tiltCameraIfIdle && !rt.active) {
            rt.fireworkCameraTimer = Math.max(
              rt.fireworkCameraTimer,
              waveCount * 0.34 + 2.4
            );
          }
        }
      };

      const refreshDeskAndOfficer = (officerIndex: number, cfg: SchoolConfig) => {
        const rt = runtimeRef.current;
        if (!rt) return;
        const profile =
          cfg.officers?.[officerIndex] ??
          OFFICER_PROFILES[officerIndex] ??
          OFFICER_PROFILES[1];
        const key = `${profile.index}_${profile.name}_${profile.shirtColor}_${cfg.schoolName}`;
        if (key === rt.lastDeskKey) return;
        rt.lastDeskKey = key;

        if (rt.activeOfficerIdx !== profile.index) {
          rt.activeOfficerIdx = profile.index;
          rt.officerSwapHop = 1.0;
        }
        rt.officer.applyPersonality(profile.index, profile.shirtColor);

        const dMat = rt.deskFrontMesh.material as THREE.MeshBasicMaterial;
        dMat.map?.dispose();
        dMat.map = createDeskFrontTexture(profile.name, cfg.schoolName);
        dMat.needsUpdate = true;
      };

      const spawnTransformPillar = (x: number, z: number, isVip: boolean) => {
        const group = new THREE.Group();
        group.position.set(x, 0.05, z);

        const pillarMat = new THREE.MeshBasicMaterial({
          color: isVip ? 0xfef08a : 0x6ee7b7,
          transparent: true,
          opacity: 0,
          side: THREE.BackSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.72, 0.78, 0.16, 32, 1, true),
          pillarMat
        );
        pillar.position.y = 0.1;
        group.add(pillar);

        const ringMat = new THREE.MeshBasicMaterial({
          color: isVip ? 0xfacc15 : 0xffffff,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40), ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.y = 0.08;
        group.add(ringMesh);

        scene.add(group);
        transformPillars.push({
          group,
          pillarMat,
          ringMesh,
          ringMat,
          age: 0,
          maxAge: 1.25,
        });
      };

      const spawnSparkles = (x: number, y: number, z: number, isVip: boolean) => {
        const colors = isVip
          ? [0xfacc15, 0xfef08a, 0xffffff, 0xf59e0b]
          : [0xffffff, 0x34d399, 0xfacc15, 0x94a3b8];
        for (let k = 0; k < 16; k++) {
          const color = colors[k % colors.length];
          const mesh = new THREE.Mesh(
            starGeo,
            new THREE.MeshToonMaterial({
              color,
              emissive: color,
              emissiveIntensity: 0.55,
              gradientMap: toonMap,
            })
          );
          mesh.position.set(x, y, z);
          mesh.scale.setScalar(0.85);
          scene.add(mesh);
          const angle = (k / 16) * Math.PI * 2;
          particles.push({
            mesh,
            vx: Math.cos(angle) * (2.5 + Math.random() * 1.8),
            vy: 1.9 + Math.random() * 2.4,
            vz: Math.sin(angle) * (2.2 + Math.random() * 1.5),
            rotSpeed: (Math.random() - 0.5) * 11,
            age: 0,
            maxAge: 0.95 + Math.random() * 0.3,
          });
        }
      };

      const spawnPowAndPapers = (x: number, y: number, z: number) => {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: Math.random() < 0.5 ? kickTex : powTex,
            transparent: true,
            depthTest: false,
          })
        );
        sprite.position.set(x + 0.15, y, z + 0.25);
        sprite.scale.set(0.4, 0.4, 1);
        sprite.renderOrder = 14;
        scene.add(sprite);
        powEffects.push({ sprite, age: 0, maxAge: 0.95 });

        const sparkColors = [0xfacc15, 0xef4444, 0xf97316, 0xffffff];
        for (let k = 0; k < 12; k++) {
          const color = sparkColors[k % sparkColors.length];
          const mesh = new THREE.Mesh(
            starGeo,
            new THREE.MeshToonMaterial({
              color,
              emissive: color,
              emissiveIntensity: 0.55,
              gradientMap: toonMap,
            })
          );
          mesh.position.set(x, y, z);
          mesh.scale.setScalar(0.9);
          scene.add(mesh);
          const angle = (k / 12) * Math.PI * 2;
          particles.push({
            mesh,
            vx: Math.cos(angle) * (3.2 + Math.random() * 2.0),
            vy: 2.4 + Math.random() * 3.0,
            vz: Math.sin(angle) * 2.4,
            rotSpeed: (Math.random() - 0.5) * 14,
            age: 0,
            maxAge: 0.9 + Math.random() * 0.3,
          });
        }

        // Flying papers bursting out of folder
        for (let p = 0; p < 7; p++) {
          const sheet = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.02, 0.36),
            new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMap })
          );
          sheet.position.set(x, y + 0.1, z);
          scene.add(sheet);
          particles.push({
            mesh: sheet,
            vx: (Math.random() - 0.5) * 5.0,
            vy: 3.4 + Math.random() * 3.2,
            vz: (Math.random() - 0.5) * 4.5,
            rotSpeed: (Math.random() - 0.5) * 12,
            age: 0,
            maxAge: 1.6,
            gravity: 6.5,
          });
        }
      };

      const spawnSmokePuff = (
        x: number,
        y: number,
        z: number,
        count = 4,
        scale = 0.22,
        tint = 0xf1f5f9
      ) => {
        for (let i = 0; i < count; i++) {
          if (particles.length > 90) {
            const old = particles.shift();
            if (old) scene.remove(old.mesh);
          }
          const puff = new THREE.Mesh(
            new THREE.SphereGeometry(scale * (0.75 + Math.random() * 0.5), 8, 8),
            new THREE.MeshToonMaterial({ color: tint, gradientMap: toonMap })
          );
          puff.position.set(
            x + (Math.random() - 0.5) * 0.35,
            y + Math.random() * 0.25,
            z + (Math.random() - 0.5) * 0.35
          );
          scene.add(puff);
          particles.push({
            mesh: puff,
            vx: -0.6 + (Math.random() - 0.5) * 1.4,
            vy: 0.9 + Math.random() * 1.3,
            vz: (Math.random() - 0.5) * 0.9,
            rotSpeed: (Math.random() - 0.5) * 4,
            age: 0,
            maxAge: 0.75 + Math.random() * 0.35,
          });
        }
      };

      const spawnComicWord = (
        tex: THREE.CanvasTexture,
        x: number,
        y: number,
        z: number
      ) => {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
          })
        );
        sprite.position.set(x, y, z);
        sprite.scale.set(0.4, 0.4, 1);
        sprite.renderOrder = 14;
        scene.add(sprite);
        powEffects.push({ sprite, age: 0, maxAge: 1.05 });
      };

      const spawnLikeBurst = (count: number) => {
        const spawnNum = Math.min(16, Math.max(5, Math.ceil(count * 1.1)));
        const colors = [0xf43f5e, 0xec4899, 0xfb7185, 0xfacc15, 0x38bdf8];
        for (let i = 0; i < spawnNum; i++) {
          if (particles.length > 80) {
            const old = particles.shift();
            if (old) scene.remove(old.mesh);
          }
          const isHeart = Math.random() < 0.68;
          const color = colors[Math.floor(Math.random() * colors.length)];
          const mesh = new THREE.Mesh(
            isHeart ? heartGeo : starGeo,
            new THREE.MeshToonMaterial({
              color,
              emissive: color,
              emissiveIntensity: 0.28,
              gradientMap: toonMap,
            })
          );
          mesh.position.set(
            (Math.random() - 0.5) * 4.4,
            0.9 + Math.random() * 1.3,
            (Math.random() - 0.5) * 3.8
          );
          mesh.scale.setScalar(0.75 + Math.random() * 0.45);
          scene.add(mesh);
          particles.push({
            mesh,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 1.7 + Math.random() * 1.2,
            vz: (Math.random() - 0.5) * 0.35,
            rotSpeed: (Math.random() - 0.5) * 4.5,
            age: 0,
            maxAge: 2.1 + Math.random() * 0.9,
          });
        }
      };

      const spawnGiftOrRoseRain = (
        isRose: boolean,
        intensity = 26,
        centerZ = 0,
        centerX = 0
      ) => {
        const confettiColors = [0xfacc15, 0xef4444, 0x3b82f6, 0x10b981, 0xa855f7, 0xf43f5e];
        for (let i = 0; i < intensity; i++) {
          if (rainItems.length > 85) {
            const old = rainItems.shift();
            if (old) scene.remove(old.obj);
          }
          let obj: THREE.Object3D;
          const r = Math.random();
          if (isRose && r < 0.65) {
            obj = new THREE.Mesh(
              heartGeo,
              new THREE.MeshToonMaterial({
                color: 0xe11d48,
                emissive: 0xbe123c,
                emissiveIntensity: 0.35,
                gradientMap: toonMap,
              })
            );
            obj.scale.setScalar(0.85 + Math.random() * 0.3);
          } else if (r < 0.32) {
            obj = createTrophyMesh(toonMap);
            obj.scale.setScalar(0.75 + Math.random() * 0.25);
          } else if (r < 0.52) {
            obj = createTogaCapMesh(toonMap, Math.random() < 0.7);
            obj.scale.setScalar(0.75 + Math.random() * 0.25);
          } else if (r < 0.74) {
            obj = new THREE.Mesh(
              starGeo,
              new THREE.MeshToonMaterial({
                color: 0xfacc15,
                emissive: 0xca8a04,
                emissiveIntensity: 0.35,
                gradientMap: toonMap,
              })
            );
            obj.scale.setScalar(0.8 + Math.random() * 0.28);
          } else {
            const c = confettiColors[Math.floor(Math.random() * confettiColors.length)];
            obj = new THREE.Mesh(
              new THREE.BoxGeometry(0.24, 0.04, 0.14),
              new THREE.MeshToonMaterial({ color: c, gradientMap: toonMap })
            );
          }

          obj.position.set(
            centerX + (Math.random() - 0.5) * 4.0,
            5.2 + Math.random() * 3.4,
            centerZ + (Math.random() - 0.5) * 3.2
          );
          scene.add(obj);
          rainItems.push({
            obj,
            vx: (Math.random() - 0.5) * 1.3,
            vy: -(1.2 + Math.random() * 1.9),
            vz: (Math.random() - 0.5) * 1.1,
            rx: (Math.random() - 0.5) * 6,
            ry: (Math.random() - 0.5) * 6,
            rz: (Math.random() - 0.5) * 6,
            age: 0,
            maxAge: 4.2 + Math.random() * 1.4,
          });
        }
      };

      const GUEST_OUTFIT_COLORS = ["#0ea5e9", "#6366f1", "#ec4899", "#14b8a6", "#f97316"];

      const startNextApplicant = (event: SpmbEvent, cfg: SchoolConfig) => {
        const rt = runtimeRef.current;
        if (!rt) return;

        const majorIndex = event.majorId
          ? cfg.majors.findIndex((m) => m.id === event.majorId)
          : -1;
        const matchedMajor = majorIndex >= 0 ? cfg.majors[majorIndex] : null;
        const isVip = event.isVip;

        const seed = rt.entitySeed++;
        const isGift = event.type === "gift";
        const giftTier = isGift
          ? event.giftTier ??
            ((event.diamonds ?? 1) * (event.repeatCount ?? 1) >= 100
              ? "whale"
              : (event.diamonds ?? 1) * (event.repeatCount ?? 1) >= 10
                ? "medium"
                : "small")
          : null;
        const isGiftSultan = giftTier === "medium" || giftTier === "whale";
        const outfitColor =
          matchedMajor?.color ??
          GUEST_OUTFIT_COLORS[seed % GUEST_OUTFIT_COLORS.length];
        const badgeCode = matchedMajor?.code ?? "TAMU";

        const parts = createChibiStudentMesh(
          outfitColor,
          isVip,
          toonMap,
          seed,
          isGiftSultan
        );
        parts.root.position.set(
          STUDENT_DESK_POS.x,
          0,
          giftTier === "medium"
            ? 7.8
            : giftTier === "small"
              ? 4.6
              : isVip
                ? 5.2
                : STUDENT_SPAWN_Z
        );
        parts.root.rotation.y = Math.PI; // Walking toward desk (-Z)

        const texturesToDispose: THREE.Texture[] = [];
        const nameTex = createNametagTexture(
          event.nickname || event.uniqueId,
          badgeCode,
          outfitColor,
          isVip,
          event.avatarUrl
        );
        texturesToDispose.push(nameTex);
        const nameSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: nameTex,
            transparent: true,
            depthTest: false,
          })
        );
        nameSprite.scale.set(1.16, 0.68, 1);
        nameSprite.position.set(0, 2.02, 0);
        nameSprite.renderOrder = 7;
        parts.root.add(nameSprite);

        scene.add(parts.root);

        const resolvedDecision: RegistrationDecision =
          event.type === "gift"
            ? "accepted"
            : !matchedMajor && event.type !== "follow"
              ? "rejected"
              : event.decision ?? "accepted";
        const resolvedStyle: RejectionStyle = event.rejectionStyle ?? "kick";
        const assignedOfficerIdx =
          typeof event.officerIndex === "number"
            ? event.officerIndex
            : majorIndex >= 0
              ? getOfficerForLane(majorIndex, cfg.officers).index
              : seed % 3;

        refreshDeskAndOfficer(assignedOfficerIdx, cfg);

        const nextSlotIdx = rt.crowd.length % CROWD_SLOTS.length;

        // Clear any leftover AI reply / general chat from previous event
        rt.aiReply = null;
        rt.aiReplySource = null;
        rt.generalChatEvent = null;
        rt.generalChatTimer = 0;
        rt.ironCage.visible = false;
        rt.ufoRig.group.visible = false;
        rt.ojolRig.group.visible = false;
        rt.ambulanceRig.group.visible = false;
        rt.cannonRig.group.visible = false;
        rt.heliRig.group.visible = false;
        rt.heliRig.landingMat.visible = false;
        rt.guruBkRig.group.visible = false;
        rt.lightningRig.group.visible = false;
        rt.lightningRig.boltGroup.visible = false;
        rt.kintonRig.group.visible = false;
        rt.helicopterActive = false;
        rt.smallGiftActive = false;

        rt.active = {
          id: event.id,
          event,
          parts,
          nameSprite,
          isVip,
          decision: resolvedDecision,
          rejectionStyle: resolvedStyle,
          officerIndex: assignedOfficerIdx,
          phase:
            giftTier === "whale"
              ? "helicopter_landing"
              : giftTier === "medium"
                ? "red_carpet_parade"
                : giftTier === "small"
                  ? "small_gift_showcase"
                  : isVip
                    ? "vip_showcase"
                    : "approaching",
          timer: 0,
          walkPhase: 0,
          transformed: false,
          aiDone: false,
          cageSlammed: false,
          ufoBeamStarted: false,
          paradeSparkled: false,
          paradeEncoreFired: false,
          sceneBurstFired: false,
          smokeCooldown: 0,
          kickVx: 0,
          kickVy: 0,
          kickVz: 0,
          crowdSlotIdx: nextSlotIdx,
          texturesToDispose,
        };

        if (giftTier === "whale") {
          // === EPIC WHALE GIFT: GOLDEN HELICOPTER LANDING (+5 POINTS)! ===
          rt.followVipActive = false;
          rt.redCarpetActive = false;
          rt.helicopterActive = true;
          rt.heliRig.group.visible = true;
          rt.heliRig.group.position.set(-7.5, 10.5, 6.2);
          rt.heliRig.group.rotation.set(0.08, -0.35, -0.18);
          rt.heliRig.landingMat.visible = false;
          parts.root.visible = false;
          parts.root.position.set(STUDENT_DESK_POS.x, 0, 5.25);
          parts.root.rotation.y = Math.PI;
          parts.setExpression("happy");
          rt.officerState = "dancing";
          rt.officerTimer = 0;
          spawnFireworkBurst(7, { direction: "runway" });
          onHelicopterStartRef.current?.(event);
        } else if (giftTier === "small") {
          // === CUTE SMALL GIFT (1-9 COINS): ROSE BURST + QUICK DANCE (+1 POINT)! ===
          rt.followVipActive = false;
          rt.redCarpetActive = false;
          rt.smallGiftActive = true;
          parts.root.position.set(STUDENT_DESK_POS.x, 0, 4.35);
          parts.root.rotation.y = Math.PI;
          parts.setExpression("happy");
          rt.officerState = "dancing";
          rt.officerTimer = 0;
          spawnGiftOrRoseRain(true, 16, 2.2, STUDENT_DESK_POS.x);
          onSmallGiftRef.current?.();
        } else if (giftTier === "medium") {
          // === GRAND RED CARPET GALA & CHEERING VIEWER CROWD (+2 POINTS)! ===
          rt.followVipActive = false;
          const FALLBACK_FANS = [
            "Rina",
            "Budi",
            "Siti",
            "Raka",
            "Nadia",
            "Fajar",
            "Dina",
            "Bayu",
            "Ayu",
            "Gilang",
          ];
          const FAN_PALETTES: Array<[string, string]> = [
            ["#38bdf8", "#0284c7"],
            ["#f43f5e", "#be123c"],
            ["#a855f7", "#6d28d9"],
            ["#10b981", "#047857"],
            ["#f97316", "#c2410c"],
            ["#ec4899", "#be185d"],
            ["#eab308", "#a16207"],
            ["#6366f1", "#4338ca"],
            ["#14b8a6", "#0f766e"],
            ["#2563eb", "#1d4ed8"],
          ];
          const spectatorList: Array<{ nickname: string; avatarUrl?: string }> = [];
          const usedNames = new Set<string>([
            (event.nickname || event.uniqueId).toLowerCase(),
          ]);
          for (const rv of rt.recentViewers) {
            const key = rv.nickname.toLowerCase();
            if (usedNames.has(key)) continue;
            usedNames.add(key);
            spectatorList.push(rv);
            if (spectatorList.length >= 10) break;
          }
          let fbIdx = 0;
          while (spectatorList.length < 10) {
            const fanName = FALLBACK_FANS[fbIdx % FALLBACK_FANS.length];
            const [c1, c2] = FAN_PALETTES[fbIdx % FAN_PALETTES.length];
            spectatorList.push({
              nickname: fanName,
              avatarUrl: buildDemoAvatarDataUri(
                fanName,
                c1,
                c2,
                "#1e293b",
                "#ffdfc4",
                fbIdx % 2 === 0
              ),
            });
            fbIdx++;
          }
          rt.redCarpetRig.setSpectatorViewers(spectatorList);
          rt.redCarpetActive = true;
          rt.redCarpetProgress = 0.02;
          rt.redCarpetFade = 0.05;
          rt.redCarpetTime = 0;
          rt.redCarpetRig.group.visible = true;
          rt.officerState = "dancing";
          rt.officerTimer = 0;
          parts.setExpression("happy");
          // Rain trophies & confetti + runway sky fireworks directly ahead of the Red Carpet camera!
          spawnGiftOrRoseRain(false, 28, 5.6, STUDENT_DESK_POS.x);
          spawnFireworkBurst(5, { direction: "runway" });
          onRedCarpetStartRef.current?.(event);
        } else {
          rt.redCarpetActive = false;
          if (isVip) {
            // === SIMPLE, CLEAN FOLLOW VIP LANE (GOLDEN CARPET ONLY — NO ARCHWAY/FIREWORKS/SHOWTIME!) ===
            parts.root.position.set(STUDENT_DESK_POS.x, 0, 4.95);
            parts.root.rotation.y = Math.PI;
            parts.setExpression("happy");
            rt.followVipActive = true;
            rt.followVipProgress = 0.25;
            rt.followVipFade = 0.25;
            rt.followVipTime = 0;
            rt.fountainCooldown = 0;
            rt.followVipRig.group.visible = true;
            rt.followVipRig.archGroup.visible = false;
            rt.officerState = "idle";
            rt.officerTimer = 0;
          } else {
            rt.followVipActive = false;
          }
        }

        emitStageSnapshot(event, "approaching");
        onApplicantAppearRef.current?.(event);
      };

      let groupStage: ReturnType<typeof festival> | null = null;
      let playing: Wave | null = null;
      let report: ((ids:string[])=>void) | null = null;
      let visibleTime = 0;
      const projection = new THREE.Vector3();
      const runtime: SceneRuntime = {
        scene,
        toonMap,
        schoolBoardMesh,
        lastSchoolKey: `${initialConfig.schoolName}||${initialConfig.boardTitle}`,
        deskFrontMesh,
        redButtonMesh,
        redButtonPress: 0,
        officer,
        activeOfficerIdx: 0,
        officerState: "idle",
        officerTimer: 0,
        officerSwapHop: 0,
        lastDeskKey: `${initProfile.index}_${initProfile.name}_${initProfile.shirtColor}_${initialConfig.schoolName}`,
        pendingEvents,
        active: null,
        crowd,
        passCounter: 0,
        acceptStreak: 0,
        acceptedPassEvent: null,
        acceptedPassTimer: 0,
        aiReply: null,
        aiReplySource: null,
        generalChatEvent: null,
        generalChatTimer: 0,
        paused: false,
        ironCage,
        ufoRig,
        ojolRig,
        ambulanceRig,
        cannonRig,
        heliRig,
        helicopterActive: false,
        smallGiftActive: false,
        guruBkRig,
        lightningRig,
        kintonRig,
        cameraPreset: "auto",
        sceneTheme: initialConfig.sceneTheme ?? "day",
        lightningFlash: 0,
        redCarpetRig,
        redCarpetActive: false,
        redCarpetProgress: 0,
        redCarpetFade: 0,
        redCarpetTime: 0,
        followVipRig,
        followVipActive: false,
        followVipProgress: 0,
        followVipFade: 0,
        followVipTime: 0,
        fountainCooldown: 0,
        followParadeQueue: [],
        followParaders: [],
        followParadeSpawnCd: 0,
        followParadeRowToggle: 0,
        followParadeRecentNames: [],
        followParadeSpeakCd: 0,
        followParadeWasActive: false,
        fireworkRockets,
        fireworkFlashes,
        fireworkSparks,
        fireworkCameraTimer: 0,
        fireworkTwilightTimer: 0,
        skyTwilightBlend: 0,
        recentViewers: [],
        cameraShake: 0,
        curCamPos: idleCamPos.clone(),
        curLookAt: idleLookAt.clone(),
        curFov: IDLE_FOV,
        flagGeo,
        flagOrigZ,
        clouds,
        particles,
        rainItems,
        powEffects,
        transformPillars,
        heartGeo,
        starGeo,
        powTex,
        kickTex,
        boomTex,
        ojolTex,
        zzztTex,
        awasTex,
        flyTex,
        sultanTex,
        entitySeed: 1,
        refreshDeskAndOfficer,
        triggerAlumniWave: (uniqueId: string, nickname: string, message?: string) => {
          if (crowd.length === 0) return;
          const lowUid = uniqueId.toLowerCase();
          const lowNick = nickname.toLowerCase();
          const target =
            crowd.find(
              (c) =>
                (lowUid && c.uniqueId.toLowerCase() === lowUid) ||
                (lowNick && c.nickname.toLowerCase() === lowNick)
            ) ?? crowd[Math.floor(Math.random() * crowd.length)];
          if (!target) return;
          const msg = message || "Sudah keterima! 🎉";
          target.alumniMat.map = getAlumniTex(msg);
          target.alumniMat.needsUpdate = true;
          target.alumniSprite.visible = true;
          target.waveTimer = 2.8;
          spawnSparkles(target.slotX, 1.45, target.slotZ, true);
          onAlumniWaveRef.current?.();
        },
        setCameraPreset: (preset: CameraPreset) => {
          runtime.cameraPreset = preset;
        },
        setTheme: (theme: SceneTheme) => {
          runtime.sceneTheme = theme;
        },
        triggerFireworks: () => {
          spawnFireworkBurst(6, {
            direction: "back",
            tiltCameraIfIdle: true,
          });
        },
        setActiveAiReply: (eventId: string, reply: string, source: string) => {
          if (runtime.active?.id !== eventId) return;
          runtime.aiReply = reply;
          runtime.aiReplySource = source;
          emitStageSnapshot(
            runtime.active.event,
            runtime.active.phase === "approaching" ||
              runtime.active.phase === "vip_showcase" ||
              runtime.active.phase === "red_carpet_parade"
              ? "approaching"
              : runtime.active.phase === "reviewing"
                ? "reviewing"
                : runtime.active.phase === "accepted_transform" ||
                    runtime.active.phase === "walking_to_crowd"
                  ? "accepted"
                  : "rejected"
          );
        },
        completeActiveAiReply: (eventId: string) => {
          if (runtime.active?.id === eventId) {
            runtime.active.aiDone = true;
          }
        },
        showGeneralChatReply: (event: SpmbEvent, reply: string, source: string) => {
          // Only show general Q&A banner when no 3D student is actively at the desk
          if (runtime.active) return;
          const offIdx =
            typeof event.officerIndex === "number" ? event.officerIndex : 0;
          refreshDeskAndOfficer(offIdx, configRef.current);
          runtime.generalChatEvent = {
            ...event,
            officerIndex: offIdx,
            officerName: event.officerName || "Bu Ramah 😊",
          };
          runtime.generalChatTimer = 7.4;
          runtime.aiReply = reply;
          runtime.aiReplySource = source;
          runtime.officerSwapHop = 1.0;
          // Match officer body pose to character: Pak Galak protests/banters, Kak Teliti inspects, Bu Ramah cheers!
          runtime.officerState =
            offIdx === 2
              ? "inspecting"
              : offIdx === 1
                ? "inspecting"
                : "cheering";
          runtime.officerTimer = 0;
          emitStageSnapshot(runtime.generalChatEvent, "reviewing");
        },
        setPaused: (paused: boolean) => {
          runtime.paused = paused;
        },
        clearEntities: () => {
          groupStage?.dispose();
          groupStage=null;
          playing=null;
          report=null;
          pendingEvents.length = 0;
          if (runtime.active) {
            scene.remove(runtime.active.parts.root);
            disposeTextures(runtime.active.texturesToDispose);
            runtime.active = null;
          }
          while (crowd.length > 0) {
            const c = crowd.pop();
            if (c) {
              scene.remove(c.parts.root);
              disposeTextures(c.texturesToDispose);
            }
          }
          while (particles.length > 0) {
            const p = particles.pop();
            if (p) scene.remove(p.mesh);
          }
          while (rainItems.length > 0) {
            const r = rainItems.pop();
            if (r) scene.remove(r.obj);
          }
          while (powEffects.length > 0) {
            const pe = powEffects.pop();
            if (pe) scene.remove(pe.sprite);
          }
          while (transformPillars.length > 0) {
            const tp = transformPillars.pop();
            if (tp) {
              scene.remove(tp.group);
              tp.pillarMat.dispose();
              tp.ringMat.dispose();
            }
          }
          while (fireworkRockets.length > 0) {
            const rk = fireworkRockets.pop();
            if (rk) scene.remove(rk.mesh);
          }
          while (fireworkFlashes.length > 0) {
            const fl = fireworkFlashes.pop();
            if (fl) {
              scene.remove(fl.sprite);
              fl.mat.dispose();
            }
          }
          while (fireworkSparks.length > 0) {
            const sp = fireworkSparks.pop();
            if (sp) {
              scene.remove(sp.sprite);
              sp.mat.dispose();
            }
          }
          runtime.ironCage.visible = false;
          runtime.ufoRig.group.visible = false;
          runtime.ojolRig.group.visible = false;
          runtime.ambulanceRig.group.visible = false;
          runtime.cannonRig.group.visible = false;
          runtime.heliRig.group.visible = false;
          runtime.heliRig.landingMat.visible = false;
          runtime.guruBkRig.group.visible = false;
          runtime.lightningRig.group.visible = false;
          runtime.lightningRig.boltGroup.visible = false;
          runtime.kintonRig.group.visible = false;
          runtime.helicopterActive = false;
          runtime.smallGiftActive = false;
          runtime.lightningFlash = 0;
          runtime.redCarpetActive = false;
          runtime.redCarpetProgress = 0;
          runtime.redCarpetFade = 0;
          runtime.redCarpetRig.group.visible = false;
          runtime.followVipActive = false;
          runtime.followVipProgress = 0;
          runtime.followVipFade = 0;
          runtime.followVipRig.group.visible = false;
          runtime.followParadeQueue.length = 0;
          while (runtime.followParaders.length > 0) {
            const fp = runtime.followParaders.pop();
            if (fp) {
              scene.remove(fp.parts.root);
              disposeTextures(fp.texturesToDispose);
            }
          }
          runtime.followParadeSpawnCd = 0;
          runtime.followParadeRecentNames.length = 0;
          runtime.followParadeSpeakCd = 0;
          runtime.followParadeWasActive = false;
          runtime.fireworkCameraTimer = 0;
          runtime.fireworkTwilightTimer = 0;
          runtime.recentViewers.length = 0;
          runtime.passCounter = 0;
          runtime.acceptStreak = 0;
          runtime.acceptedPassEvent = null;
          runtime.acceptedPassTimer = 0;
          runtime.aiReply = null;
          runtime.aiReplySource = null;
          runtime.generalChatEvent = null;
          runtime.generalChatTimer = 0;
          runtime.officerState = "idle";
          runtime.officerTimer = 0;
          runtime.officer.root.position.copy(OFFICER_HOME);
          runtime.officer.root.rotation.set(0, 0, 0);
          runtime.cameraShake = 0;
          emitStageSnapshot(null, "idle");
        },
        enqueueEvent: (event: SpmbEvent, cfg: SchoolConfig) => {
          // Record real viewers so their names & avatars appear cheering along the Red Carpet!
          const viewerName = (event.nickname || event.uniqueId || "").trim();
          if (viewerName) {
            const idx = runtime.recentViewers.findIndex(
              (v) => v.nickname.toLowerCase() === viewerName.toLowerCase()
            );
            if (idx >= 0) runtime.recentViewers.splice(idx, 1);
            runtime.recentViewers.unshift({
              nickname: viewerName,
              avatarUrl: event.avatarUrl,
            });
            if (runtime.recentViewers.length > 24) {
              runtime.recentViewers.pop();
            }
          }

          if (event.type === "like") {
            spawnLikeBurst(event.likeCount ?? 5);
            return;
          }
          if (!event.majorId && (playing || runtime.active || pendingEvents.length)) return;
          if (!event.majorId && !event.comment) return;

          if (event.type === "follow") {
            // === OPEN WAVING FOLLOW PARADE LANE WHEN MULTIPLE FOLLOWS ARRIVE! ===
            // - 1 lone follow -> normal quick walk to desk + thank-you.
            // - 2+ follows close together (up to 500+ burst!) -> IMMEDIATELY open the golden
            //   JALUR PRESTASI carpet so EVERY follower marches in staggered 2-file order
            //   waving happily with their real TikTok avatar & name, without clogging comments/gifts!
            const hasActiveFollow = runtime.active?.event.type === "follow";
            const hasQueuedFollow = pendingEvents.some((p) => p.type === "follow");
            const paradeAlreadyOpen =
              runtime.followParadeQueue.length > 0 || runtime.followParaders.length > 0;

            if (paradeAlreadyOpen || hasActiveFollow || hasQueuedFollow) {
              // Preserve 100% FIFO order: move any waiting follows from pendingEvents into parade queue first!
              if (hasQueuedFollow) {
                for (let idx = 0; idx < pendingEvents.length; ) {
                  if (pendingEvents[idx].type === "follow") {
                    const [moved] = pendingEvents.splice(idx, 1);
                    if (runtime.followParadeQueue.length < MAX_FOLLOW_PARADE_QUEUE) {
                      runtime.followParadeQueue.push(moved);
                    }
                  } else {
                    idx += 1;
                  }
                }
              }
              if (runtime.followParadeQueue.length < MAX_FOLLOW_PARADE_QUEUE) {
                runtime.followParadeQueue.push(event);
              }
              if (!runtime.redCarpetActive && !runtime.helicopterActive) {
                runtime.followVipActive = true;
                runtime.followVipRig.group.visible = true;
              }
              emitStageSnapshot(
                runtime.active?.event ?? null,
                runtime.active ? "approaching" : "idle"
              );
              return;
            }

            // Single lone follow: place right after waiting gifts (never jumping ahead of a Gift!)
            let insertAt = 0;
            while (
              insertAt < pendingEvents.length &&
              (pendingEvents[insertAt].type === "gift" ||
                pendingEvents[insertAt].type === "follow")
            ) {
              insertAt += 1;
            }
            pendingEvents.splice(insertAt, 0, event);
          } else if (event.isVip) {
            // === GIFT PRIORITY: gifts always go BEFORE follows & comments! ===
            // Bigger gifts first (helikopter > karpet > mawar), same tier = first come first served.
            const rank = (e: SpmbEvent) =>
              e.type !== "gift"
                ? 0
                : e.giftTier === "whale"
                  ? 3
                  : e.giftTier === "medium"
                    ? 2
                    : 1;
            const myRank = rank(event);
            let insertAt = 0;
            while (insertAt < pendingEvents.length && rank(pendingEvents[insertAt]) >= myRank) {
              insertAt += 1;
            }
            pendingEvents.splice(insertAt, 0, event);
          } else {
            // 1 account can never stack duplicate 3D characters at the desk or in the queue!
            const uid = (event.uniqueId || "").toLowerCase();
            if (uid) {
              const alreadyActive =
                runtime.active &&
                !runtime.active.isVip &&
                runtime.active.event.uniqueId.toLowerCase() === uid;
              const alreadyQueued = pendingEvents.some(
                (p) => !p.isVip && p.uniqueId.toLowerCase() === uid
              );
              if (alreadyActive || alreadyQueued) {
                return;
              }
            }

            // When Live gets busy (>= 5 queued), prioritize genuine 5-major applicants over non-major guest comments!
            if (!event.majorId && pendingEvents.length >= 5) {
              return;
            }

            pendingEvents.push(event);
          }

          if (!runtime.active && !runtime.paused) {
            const next = pendingEvents.shift();
            if (next) startNextApplicant(next, cfg);
          } else if (runtime.active) {
            // Update queue badge count immediately
            emitStageSnapshot(
              runtime.active.event,
              runtime.active.phase === "approaching" ||
                runtime.active.phase === "vip_showcase" ||
                runtime.active.phase === "small_gift_showcase" ||
                runtime.active.phase === "red_carpet_parade" ||
                runtime.active.phase === "helicopter_landing"
                ? "approaching"
                : runtime.active.phase === "reviewing"
                  ? "reviewing"
                  : runtime.active.phase === "accepted_transform" ||
                      runtime.active.phase === "walking_to_crowd"
                    ? "accepted"
                    : "rejected"
            );
          } else {
            // Stage is idle but paused — update visible queue count so admin sees waiting viewers!
            emitStageSnapshot(null, "idle");
          }

          if (event.quotaReachedMajorId) {
            spawnGiftOrRoseRain(false, 22);
          }
        },
      };

      runtimeRef.current = runtime;
      playRef.current = (wave, done, greetRow) => {
        if (playing || runtime.paused || runtime.active || pendingEvents.length) return false;
        if (wave.action === "solo") runtime.enqueueEvent(wave.members[0],configRef.current);
        else groupStage = festival(
          wave, configRef.current, toonMap, scene, campusObjects, campus.counterTrim, greetRow,
          {
            transform: (event) => onTransformRef.current?.(event),
            kick: () => onKickRef.current?.(),
            cage: () => onCageDropRef.current?.(),
            ufo: () => onUfoAbductRef.current?.(),
            ojol: () => onOjolPickupRef.current?.(),
            ambulance: () => onAmbulancePickupRef.current?.(),
            cannon: () => onCannonFireRef.current?.(),
            gurubk: () => onGuruBkChaseRef.current?.(),
            lightning: () => onLightningStrikeRef.current?.(),
            kinton: () => onKintonPickupRef.current?.(),
          },
        );
        playing=wave;
        visibleTime=0;
        report=done;
        return true;
      };

      // === MAIN 60 FPS CINEMATIC ANIMATION LOOP ===
      let animId = 0;
      let prevTime = performance.now();
      let elapsed = 0;
      let idleDuration = 0;

      const animate = (now: number) => {
        animId = requestAnimationFrame(animate);
        const rawDt = Math.min(0.05, (now - prevTime) / 1000);
        prevTime = now;
        if (groupStage) {
          const ids=groupStage.render(renderer,runtime.paused ? 0 : rawDt, finishRowRef.current === playing?.id);
          if(ids){
            groupStage.dispose();
            groupStage=null;
            playing=null;
            report?.(ids);
            report=null;
          }
          return;
        }

        // Clear Kartu Pelajar popup timer
        if (runtime.acceptedPassTimer > 0) {
          runtime.acceptedPassTimer -= rawDt;
          if (runtime.acceptedPassTimer <= 0 && runtime.acceptedPassEvent) {
            runtime.acceptedPassEvent = null;
            emitStageSnapshot(
              runtime.active?.event ?? null,
              runtime.active ? "approaching" : "idle"
            );
          }
        }

        // Clear general live-chat Q&A reply banner cleanly after timeout
        if (runtime.generalChatTimer > 0) {
          runtime.generalChatTimer -= rawDt;
          if (runtime.generalChatTimer <= 0 && !runtime.active) {
            runtime.generalChatEvent = null;
            runtime.aiReply = null;
            runtime.aiReplySource = null;
            runtime.officerState = "idle";
            runtime.officerTimer = 0;
            emitStageSnapshot(null, "idle");
          }
        }

        // Start next queued applicant if stage is free and NOT paused by Admin!
        if (!runtime.active && !runtime.paused && runtime.pendingEvents.length > 0) {
          const next = runtime.pendingEvents.shift();
          if (next) startNextApplicant(next, configRef.current);
        }

        const act = runtime.active;
        let simDt = rawDt;
        const hasParadeNow =
          runtime.followParaders.length > 0 || runtime.followParadeQueue.length > 0;
        idleDuration = act || hasParadeNow ? 0 : idleDuration + rawDt;

        // === DYNAMIC CINEMATIC CAMERA TARGETS (ANTI-STATIC LIVE PATROL WHEN IDLE!) ===
        // After 5s of quiet chat, smoothly orbit/glide across the sunny plaza, flag & officer desk
        // so TikTok LIVE never flags the stream as a static/frozen frame!
        const patrolBlend =
          !act &&
          !hasParadeNow &&
          runtime.cameraPreset === "auto" &&
          runtime.fireworkCameraTimer <= 0
            ? Math.min(1, Math.max(0, (idleDuration - 5.0) / 3.5))
            : 0;
        const patrolPhase = elapsed * 0.28;
        const desiredCamPos = new THREE.Vector3(
          idleCamPos.x +
            Math.sin(elapsed * 0.5) * 0.12 +
            (0.6 + Math.sin(patrolPhase) * 1.14) * patrolBlend,
          idleCamPos.y +
            Math.sin(elapsed * 0.8) * 0.06 +
            (0.32 + Math.cos(patrolPhase * 0.7) * 0.28) * patrolBlend,
          idleCamPos.z + (0.14 + Math.cos(patrolPhase) * 0.35) * patrolBlend
        );
        const desiredLookAt = new THREE.Vector3(
          idleLookAt.x + Math.sin(patrolPhase * 0.85) * 0.2 * patrolBlend,
          idleLookAt.y + (0.13 + Math.sin(patrolPhase * 0.6) * 0.12) * patrolBlend,
          idleLookAt.z - Math.abs(Math.sin(patrolPhase * 0.5)) * 1.35 * patrolBlend
        );
        // A slow establishing shot pans toward the high street between arrivals.
        const streetView = patrolBlend * THREE.MathUtils.smootherstep(Math.sin(patrolPhase), 0.42, 0.97);
        desiredCamPos.x += 2.35 * streetView;
        desiredCamPos.y += 0.54 * streetView;
        desiredCamPos.z += 0.58 * streetView;
        desiredLookAt.x -= 0.66 * streetView;
        desiredLookAt.y += 0.38 * streetView;
        let desiredFov = IDLE_FOV + patrolBlend * 4 + streetView * 5;
        let dutchRoll = 0;
        let camSpeed = patrolBlend > 0.05 ? 2.4 : 4.8;

        // Open wide celebratory view of the golden Follow Parade carpet whenever followers are marching & desk is free!
        if (
          !act &&
          hasParadeNow &&
          runtime.cameraPreset === "auto" &&
          runtime.fireworkCameraTimer <= 0
        ) {
          desiredCamPos.set(-3.45, 3.05, 6.85);
          desiredLookAt.set(-0.75, 1.4, 1.55);
          desiredFov = 54;
          camSpeed = 4.2;
        }

        // When manual `🎆 Api 3D` Fireworks Show plays while idle, tilt up into the pure midnight sky above the school!
        if (!act && runtime.fireworkCameraTimer > 0 && runtime.cameraPreset === "auto") {
          runtime.fireworkCameraTimer = Math.max(0, runtime.fireworkCameraTimer - rawDt);
          desiredCamPos.set(-2.6, 2.25, 6.8);
          desiredLookAt.set(0.35, 6.95, -5.5);
          desiredFov = 54;
          camSpeed = 3.8;
        }

        if (runtime.cameraPreset !== "auto") {
          // === MANUAL BROADCAST QUICK CAMERA PRESETS (SYNCED LIVE TO /overlay!) ===
          if (runtime.cameraPreset === "wide") {
            desiredCamPos.set(
              4.92 + Math.sin(elapsed * 0.35) * 0.28,
              3.05 + Math.sin(elapsed * 0.5) * 0.08,
              6.65
            );
            desiredLookAt.set(-1.67, 2.22, -1.24);
            desiredFov = 58;
            camSpeed = 3.8;
          } else if (runtime.cameraPreset === "officer") {
            desiredCamPos.set(
              -1.45 + Math.sin(elapsed * 0.45) * 0.08,
              2.12 + Math.sin(elapsed * 0.7) * 0.04,
              2.95
            );
            desiredLookAt.set(OFFICER_HOME.x, 1.48, OFFICER_HOME.z);
            desiredFov = 42;
            camSpeed = 4.6;
          } else if (runtime.cameraPreset === "crowd") {
            desiredCamPos.set(
              -2.9 + Math.sin(elapsed * 0.4) * 0.18,
              3.15,
              1.45
            );
            desiredLookAt.set(0.05, 1.85, -3.85);
            desiredFov = 58;
            camSpeed = 4.0;
          }
        } else if (act) {
          if (act.phase === "approaching") {
            // Shot 2: Wider front-3/4 follow camera showing student walking down the street toward the desk!
            const sp = act.parts.root.position;
            desiredCamPos.set(sp.x - 2.65, 2.35, sp.z + 4.85);
            desiredLookAt.set(sp.x + 0.1, 1.22, sp.z - 0.5);
            desiredFov = 48;
            camSpeed = 5.5;
          } else if (act.phase === "helicopter_landing") {
            // === EPIC WHALE VIP GOLDEN HELICOPTER LANDING CAMERA (~7.2s)! ===
            const hp = runtime.heliRig.group.position;
            if (act.timer < 2.65) {
              // Phase A: Dramatic wide-low sky tracking shot following the descending Golden Helicopter!
              desiredCamPos.set(-3.2, 2.65, 0.25);
              desiredLookAt.set(
                THREE.MathUtils.lerp(STUDENT_DESK_POS.x, hp.x, 0.35),
                THREE.MathUtils.clamp(hp.y * 0.55 + 1.0, 1.85, 5.8),
                THREE.MathUtils.lerp(5.2, hp.z, 0.4)
              );
              desiredFov = 58;
              camSpeed = 5.2;
            } else if (act.timer < 5.65) {
              // Phase B: Hero wide-angle touchdown showcase showing full Helicopter cockpit, tail rotor, "★ SULTAN VIP ★" livery & Sultan waving beside it!
              desiredCamPos.set(STUDENT_DESK_POS.x - 1.55, 2.85, -0.35);
              desiredLookAt.set(STUDENT_DESK_POS.x + 0.05, 2.1, 6.05);
              desiredFov = 62;
              camSpeed = 5.4;
            } else {
              // Phase C: Smooth swing to Officer Desk as Sultan struts up!
              desiredCamPos.set(-3.05, 2.58, 5.15);
              desiredLookAt.set(0.05, 1.32, 0.15);
              desiredFov = 48;
              camSpeed = 5.4;
            }
          } else if (act.phase === "small_gift_showcase") {
            desiredCamPos.set(-3.05, 2.5, 5.65);
            desiredLookAt.set(STUDENT_DESK_POS.x + 0.15, 1.32, 2.2);
            desiredFov = 47;
            camSpeed = 5.6;
          } else if (act.phase === "red_carpet_parade") {
            // === EXTENDED HOLLYWOOD RED CARPET RUNWAY CAMERA (~6.6s SHOWTIME!) ===
            // Phase A (0 - 5.75s): Symmetrical runway premiere shot looking straight down the Red Carpet
            // at the Sultan VIP strutting, waving, spinning 360° & soaking in crowd cheers!
            const sp = act.parts.root.position;
            if (act.timer < 5.75) {
              const glide = Math.min(1, act.timer / 5.75);
              desiredCamPos.set(
                STUDENT_DESK_POS.x + 0.1 * (1 - glide),
                THREE.MathUtils.lerp(2.82, 2.52, glide),
                THREE.MathUtils.lerp(-0.85, -0.3, glide)
              );
              desiredLookAt.set(
                STUDENT_DESK_POS.x,
                1.74,
                THREE.MathUtils.clamp(sp.z, 3.6, 6.8)
              );
              desiredFov = 54;
              camSpeed = act.timer < 0.35 ? 9.5 : 4.8;
            } else {
              // Phase B (5.75 - 6.6s): Smooth cinematic swing to classic over-the-shoulder desk view!
              desiredCamPos.set(-3.05, 2.58, 5.15);
              desiredLookAt.set(0.05, 1.32, 0.15);
              desiredFov = 48;
              camSpeed = 5.5;
            }
          } else if (act.phase === "vip_showcase") {
            // === SIMPLE, CLEAN FOLLOW VIP LANE CAMERA (NO FLASHY ARCHWAY RUNWAY!) ===
            const sp = act.parts.root.position;
            desiredCamPos.set(-3.05, 2.55, 5.45);
            desiredLookAt.set(-0.2, 1.38, THREE.MathUtils.lerp(0.5, sp.z, 0.35));
            desiredFov = 48;
            camSpeed = 5.4;
          } else if (act.phase === "reviewing") {
            // Keep both faces on opposite sides of the counter.
            desiredCamPos.set(-5.32, 2.26, 3.65);
            desiredLookAt.set(-0.44, 1.42, 0.48);
            desiredFov = 49;
            camSpeed = 4.4;
          } else if (act.phase === "walking_to_crowd") {
            desiredCamPos.set(-3.25, 2.85, 5.75);
            desiredLookAt.set(-0.55, 1.36, -0.8);
            desiredFov = 51;
            camSpeed = 4.6;
          } else if (act.phase === "accepted_transform") {
            // Follow the jump, then hold a three-quarter portrait of the new uniform.
            desiredCamPos.set(-2.25, 1.62, 5.96);
            desiredLookAt.set(-0.72, 1.11 + 0.51 * Math.sin(Math.min(1, act.timer / 0.8) * Math.PI), 1.45);
            desiredFov = 44;
            camSpeed = 6.8;
          } else if (act.phase === "reject_button") {
            // Wider dramatic 2-shot showing Officer slamming red button & leaping over desk + full panicked Student!
            desiredCamPos.set(-3.3, 2.35, 4.95);
            desiredLookAt.set(-0.18, 1.3, 0.35);
            desiredFov = 46;
            dutchRoll = 0.03;
            camSpeed = 7.5;
          } else if (act.phase === "reject_cage") {
            // Clean dramatic angle framing the heavy iron jail cage slamming onto the student!
            desiredCamPos.set(-3.1, 2.35, 5.25);
            desiredLookAt.set(-0.45, 1.35, 1.15);
            desiredFov = 46;
            camSpeed = 6.5;
          } else if (act.phase === "reject_ufo") {
            // Smooth tilt upward framing the glowing green UFO tractor beam beaming the student up!
            const ascent = THREE.MathUtils.smoothstep(act.timer, 0.42, 1.7);
            desiredCamPos.set(-3.35, 2.25 + ascent * 0.63, 7.55);
            desiredLookAt.set(-0.62, 3.18 + ascent * 0.52, 1.34);
            desiredFov = 56;
            camSpeed = 5.5;
          } else if (act.phase === "reject_ojol") {
            // Wide street tracking shot showing Abang Ojol skidding in, student hopping on & wheelie zoom-away!
            const ox = runtime.ojolRig.group.position.x;
            desiredCamPos.set(-3.25, 2.45, 6.35);
            desiredLookAt.set(
              THREE.MathUtils.clamp(ox * 0.48, -1.6, 2.6),
              1.18,
              1.85
            );
            desiredFov = 50;
            camSpeed = 6.2;
          } else if (act.phase === "reject_ambulance") {
            // Wide emergency evacuation shot showing flashing Ambulans doors opening & scooping student!
            const ax = runtime.ambulanceRig.group.position.x;
            desiredCamPos.set(-3.35, 2.6, 6.75);
            desiredLookAt.set(
              THREE.MathUtils.clamp(ax * 0.42 - 0.25, -1.4, 2.6),
              1.3,
              2.0
            );
            desiredFov = 52;
            camSpeed = 5.8;
          } else if (act.phase === "reject_cannon") {
            // Anticipation close-wide on sizzling Giant Cannon -> Dramatic Sky Tilt watching Human Cannonball!
            if (act.timer < 1.15) {
              desiredCamPos.set(-3.15, 2.25, 5.55);
              desiredLookAt.set(-0.55, 1.35, 1.65);
              desiredFov = 48;
              camSpeed = 6.8;
            } else if (act.timer < 1.45) {
              simDt = rawDt * 0.32; // Juicy KABOOM impact slow-mo!
              desiredCamPos.set(-3.25, 2.2, 5.75);
              desiredLookAt.set(-0.2, 1.6, 1.5);
              desiredFov = 46;
              dutchRoll = 0.06;
              camSpeed = 10;
            } else {
              const sp = act.parts.root.position;
              desiredCamPos.set(-2.35, 2.15, 5.95);
              desiredLookAt.set(
                THREE.MathUtils.lerp(0.9, sp.x, 0.72),
                THREE.MathUtils.clamp(sp.y * 0.85 + 1.2, 2.2, 16.5),
                THREE.MathUtils.lerp(-1.2, sp.z, 0.55)
              );
              desiredFov = 48;
              camSpeed = 7.2;
            }
          } else if (act.phase === "reject_gurubk") {
            // Crisp medium-wide angle framing Guru BK's furious front-facing glasses + broom confrontation -> unobstructed chase track!
            const sx = act.parts.root.position.x;
            const bx = runtime.guruBkRig.group.position.x;
            if (act.timer < 1.35) {
              desiredCamPos.set(-2.95, 2.55, 6.45);
              desiredLookAt.set((sx + bx) * 0.5, 1.92, 1.95);
              desiredFov = 54;
              camSpeed = 6.5;
            } else {
              desiredCamPos.set(-2.25, 2.85, 5.75);
              desiredLookAt.set(THREE.MathUtils.clamp((sx + bx) * 0.45, -4.4, 0.8), 1.62, 2.05);
              desiredFov = 58;
              camSpeed = 6.4;
            }
          } else if (act.phase === "reject_lightning") {
            // Dramatic push-in during X-Ray Skeleton electrocution so Skull, Ribcage & Bolt are crystal-clear!
            if (act.timer >= 0.65 && act.timer < 1.55) {
              desiredCamPos.set(-2.72, 2.08, 5.15);
              desiredLookAt.set(STUDENT_DESK_POS.x + 0.06, 1.62, STUDENT_DESK_POS.z);
              desiredFov = 46;
              dutchRoll = Math.sin(act.timer * 42) * 0.035;
              camSpeed = 8.5;
            } else {
              desiredCamPos.set(-3.15, 2.28, 6.05);
              desiredLookAt.set(
                THREE.MathUtils.lerp(STUDENT_DESK_POS.x, act.parts.root.position.x, 0.55),
                1.85,
                STUDENT_DESK_POS.z
              );
              desiredFov = 50;
              camSpeed = 6.2;
            }
          } else if (act.phase === "reject_kinton") {
            const sp = act.parts.root.position;
            const kp = runtime.kintonRig.group.position;
            if (act.timer < 1.55) {
              desiredCamPos.set(-2.75, 2.48, 6.45);
              desiredLookAt.set(
                THREE.MathUtils.lerp(STUDENT_DESK_POS.x + 0.15, kp.x, 0.2),
                2.05,
                2.05
              );
              desiredFov = 54;
              camSpeed = 6.0;
            } else {
              // Keep ascending Kinton squarely centered in the open left-center sky (clear of both left edge and right HUD!)
              desiredCamPos.set(-2.75, 2.35, 6.55);
              desiredLookAt.set(
                THREE.MathUtils.lerp(-0.25, sp.x + 0.22, 0.72),
                THREE.MathUtils.clamp(sp.y * 0.82 + 1.4, 1.75, 13.0),
                THREE.MathUtils.lerp(1.6, sp.z, 0.45)
              );
              desiredFov = 53;
              camSpeed = 6.2;
            }
          } else if (act.phase === "kicked_sky") {
            // Shot 4: Unclipped Slow-Mo Kick Impact -> Wide Tilt Upward Past Tall Building into Blue Sky!
            if (act.timer < 0.34) {
              simDt = rawDt * 0.24; // Anime hit-stop slow motion!
              desiredCamPos.set(-3.4, 2.15, 5.1);
              desiredLookAt.set(-0.15, 1.4, 0.85);
              desiredFov = 45;
              dutchRoll = 0.07;
              camSpeed = 11;
            } else {
              // Tilt up cleanly into the sky watching them spin away past the pink building!
              const sp = act.parts.root.position;
              desiredCamPos.set(-2.2, 2.1, 5.8);
              desiredLookAt.set(
                THREE.MathUtils.lerp(0.8, sp.x, 0.72),
                THREE.MathUtils.clamp(sp.y * 0.85 + 1.2, 2.2, 16.5),
                THREE.MathUtils.lerp(-1.5, sp.z, 0.55)
              );
              desiredFov = 48;
              camSpeed = 7.2;
            }
          }
        }

        const dt = simDt;
        elapsed += dt;

        // Smooth camera interpolation + screen shake
        const alpha = Math.min(1, rawDt * camSpeed);
        runtime.curCamPos.lerp(desiredCamPos, alpha);
        runtime.curLookAt.lerp(desiredLookAt, alpha);
        runtime.curFov = THREE.MathUtils.lerp(
          runtime.curFov,
          desiredFov * fovScale,
          alpha
        );

        let shakeX = 0;
        let shakeY = 0;
        if (runtime.cameraShake > 0.005) {
          shakeX = (Math.random() - 0.5) * runtime.cameraShake;
          shakeY = (Math.random() - 0.5) * runtime.cameraShake;
          runtime.cameraShake = Math.max(0, runtime.cameraShake - rawDt * 1.5);
        } else {
          runtime.cameraShake = 0;
        }

        camera.position.set(
          runtime.curCamPos.x + shakeX,
          runtime.curCamPos.y + shakeY,
          runtime.curCamPos.z
        );
        camera.lookAt(
          runtime.curLookAt.x + shakeX * 0.3,
          runtime.curLookAt.y + shakeY * 0.3,
          runtime.curLookAt.z
        );
        if (Math.abs(dutchRoll) > 0.001) camera.rotateZ(dutchRoll);
        if (Math.abs(camera.fov - runtime.curFov) > 0.05) {
          camera.fov = runtime.curFov;
          camera.updateProjectionMatrix();
        }

        // Clouds & Waving Flag
        for (let i = 0; i < clouds.length; i++) {
          clouds[i].position.x += dt * (0.24 + i * 0.04);
          if (clouds[i].position.x > 16) clouds[i].position.x = -16;
        }
        const posAttr = flagGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i);
          const factor = Math.max(0, (vx + 0.825) / 1.65);
          posAttr.setZ(i, flagOrigZ[i] + Math.sin(elapsed * 5.0 - vx * 3.5) * 0.16 * factor);
        }
        posAttr.needsUpdate = true;

        // Animate Red Button Press
        if (runtime.redButtonPress > 0) {
          runtime.redButtonPress = Math.max(0, runtime.redButtonPress - dt * 3.5);
        }
        redButtonMesh.position.y = 1.24 - runtime.redButtonPress * 0.07;

        // === DYNAMIC TIME-OF-DAY & WEATHER THEME (PAGI / SENJA / MALAM / HUJAN) + FIREWORK TWILIGHT ===
        if (runtime.fireworkTwilightTimer > 0) {
          runtime.fireworkTwilightTimer = Math.max(
            0,
            runtime.fireworkTwilightTimer - rawDt
          );
        }
        const th = runtime.sceneTheme;
        const targetSky =
          th === "sunset"
            ? sunsetSkyColor
            : th === "night"
              ? nightSkyColor
              : th === "rain"
                ? rainSkyColor
                : daySkyColor;
        const targetFog =
          th === "sunset"
            ? sunsetFogColor
            : th === "night"
              ? nightFogColor
              : th === "rain"
                ? rainFogColor
                : dayFogColor;
        const targetSunCol =
          th === "sunset"
            ? sunsetSunColor
            : th === "night"
              ? nightSunColor
              : th === "rain"
                ? rainSunColor
                : daySunColor;
        const targetSunInt =
          th === "sunset" ? 1.15 : th === "night" ? 0.55 : th === "rain" ? 0.68 : 1.45;
        const targetHemiSky =
          th === "sunset"
            ? sunsetHemiSky
            : th === "night"
              ? nightHemiSky
              : th === "rain"
                ? rainHemiSky
                : dayHemiSky;
        const targetHemiInt =
          th === "sunset" ? 0.95 : th === "night" ? 0.52 : th === "rain" ? 0.78 : 1.25;
        const targetCloudCol =
          th === "sunset"
            ? sunsetCloudColor
            : th === "night"
              ? nightCloudColor
              : th === "rain"
                ? rainCloudColor
                : dayCloudColor;

        const themeBlend = Math.min(1, rawDt * 2.4);
        curBaseSky.lerp(targetSky, themeBlend);
        curBaseFog.lerp(targetFog, themeBlend);
        sun.color.lerp(targetSunCol, themeBlend);
        hemi.color.lerp(targetHemiSky, themeBlend);
        hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, targetHemiInt, themeBlend);
        cloudMat.color.lerp(targetCloudCol, themeBlend);

        // Streetlamps & classroom windows glow warm golden at Senja / Malam / Hujan!
        const targetGlow =
          th === "night" ? 1.0 : th === "sunset" ? 0.62 : th === "rain" ? 0.5 : 0.0;
        campus.update(elapsed, targetGlow, themeBlend);
        for (const lamp of streetLamps) {
          lamp.bulbMat.color.lerp(
            new THREE.Color(targetGlow > 0.25 ? 0xfef08a : 0xe2e8f0),
            themeBlend
          );
          lamp.glowConeMat.opacity = THREE.MathUtils.lerp(
            lamp.glowConeMat.opacity,
            targetGlow * 0.24,
            themeBlend
          );
        }

        // Moon & twinkling 3D stars appear smoothly at Night!
        const targetNightOpacity = th === "night" ? 0.92 : 0;
        moonMat.opacity = THREE.MathUtils.lerp(
          moonMat.opacity,
          targetNightOpacity,
          themeBlend
        );
        moonMesh.visible = moonMat.opacity > 0.02;
        const twinkleStar = 0.72 + Math.sin(elapsed * 3.1) * 0.2;
        nightStarsMat.opacity = THREE.MathUtils.lerp(
          nightStarsMat.opacity,
          targetNightOpacity * twinkleStar,
          themeBlend
        );
        nightStars.visible = nightStarsMat.opacity > 0.02;

        // Animated 3D Rain streaks & expanding ground ripples during Hujan!
        const targetRainOp = th === "rain" ? 0.62 : 0;
        rainMat.opacity = THREE.MathUtils.lerp(rainMat.opacity, targetRainOp, themeBlend);
        rainLines.visible = rainMat.opacity > 0.02;
        if (rainLines.visible) {
          const rp = rainGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < rainCount; i++) {
            const rs = rainSeeds[i];
            rs.y -= rs.spd * rawDt;
            rs.x -= 1.6 * rawDt;
            if (rs.y < 0.05) {
              rs.y = 11.5 + Math.random() * 2.5;
              rs.x = (Math.random() - 0.5) * 14;
              rs.z = -6 + Math.random() * 16;
            }
            const idx = i * 6;
            rp.array[idx] = rs.x;
            rp.array[idx + 1] = rs.y;
            rp.array[idx + 2] = rs.z;
            rp.array[idx + 3] = rs.x - 0.08;
            rp.array[idx + 4] = rs.y + 0.58;
            rp.array[idx + 5] = rs.z;
          }
          rp.needsUpdate = true;
        }
        for (const sr of splashRings) {
          if (th === "rain") {
            sr.phase = (sr.phase + rawDt * 1.45) % 1;
            const sc = 0.35 + sr.phase * 1.9;
            sr.mesh.scale.setScalar(sc);
            sr.mat.opacity = (1 - sr.phase) * 0.52 * Math.min(1, rainMat.opacity * 2);
            sr.mesh.visible = true;
          } else {
            sr.mat.opacity = Math.max(0, sr.mat.opacity - rawDt * 2.2);
            sr.mesh.visible = sr.mat.opacity > 0.01;
          }
        }

        const targetTwilight =
          runtime.fireworkTwilightTimer > 0 || fireworkRockets.length > 0 ? 1 : 0;
        runtime.skyTwilightBlend = THREE.MathUtils.lerp(
          runtime.skyTwilightBlend,
          targetTwilight,
          Math.min(1, rawDt * (targetTwilight ? 3.2 : 1.4))
        );
        if (runtime.skyTwilightBlend > 0.002) {
          (scene.background as THREE.Color).lerpColors(
            curBaseSky,
            twilightSkyColor,
            runtime.skyTwilightBlend * 0.94
          );
          if (scene.fog instanceof THREE.Fog) {
            scene.fog.color.lerpColors(
              curBaseFog,
              twilightFogColor,
              runtime.skyTwilightBlend * 0.92
            );
          }
          sun.intensity = THREE.MathUtils.lerp(targetSunInt, 0.85, runtime.skyTwilightBlend);
        } else {
          (scene.background as THREE.Color).copy(curBaseSky);
          if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(curBaseFog);
          sun.intensity = THREE.MathUtils.lerp(sun.intensity, targetSunInt, themeBlend);
        }

        // Brief blinding sky flash right on Lightning Bolt Strike!
        if (runtime.lightningFlash > 0.01) {
          (scene.background as THREE.Color).lerp(
            new THREE.Color(0xffffff),
            runtime.lightningFlash
          );
          runtime.lightningFlash = Math.max(0, runtime.lightningFlash - rawDt * 4.2);
        }

        // === UPDATE STAGGERED RISING 3D FIREWORK ROCKETS, FLASH HALOS & GLOWING SPARKS ===
        for (let i = fireworkRockets.length - 1; i >= 0; i--) {
          const rk = fireworkRockets[i];
          if (rk.delay > 0) {
            rk.delay -= rawDt;
            continue;
          }
          if (!rk.launched) {
            rk.launched = true;
            rk.mesh.visible = true;
            onFireworkLaunchRef.current?.();
          }
          rk.age += rawDt;
          const p = Math.min(1, rk.age / rk.duration);
          const easeY = 1 - Math.pow(1 - p, 1.8);
          const rx = THREE.MathUtils.lerp(rk.startX, rk.targetX, p);
          const ry = THREE.MathUtils.lerp(rk.startY, rk.targetY, easeY);
          const rz = THREE.MathUtils.lerp(rk.startZ, rk.targetZ, p);
          rk.mesh.position.set(rx, ry, rz);

          rk.trailCooldown -= rawDt;
          if (rk.trailCooldown <= 0) {
            rk.trailCooldown = 0.018;
            spawnGlowingSpark(
              rx + (Math.random() - 0.5) * 0.1,
              ry - 0.14,
              rz + (Math.random() - 0.5) * 0.1,
              (Math.random() - 0.5) * 0.7,
              -0.8 - Math.random() * 0.6,
              (Math.random() - 0.5) * 0.7,
              Math.random() < 0.5 ? 0xfef08a : 0xfb923c,
              0.44,
              0.42 + Math.random() * 0.18,
              1.9,
              1.6,
              false
            );
          }

          if (p >= 1) {
            scene.remove(rk.mesh);
            detonateFireworkRocket(rk);
            fireworkRockets.splice(i, 1);
          }
        }

        for (let i = fireworkFlashes.length - 1; i >= 0; i--) {
          const fl = fireworkFlashes[i];
          fl.age += rawDt;
          const t = Math.min(1, fl.age / fl.maxAge);
          const sc = THREE.MathUtils.lerp(
            fl.startScale,
            fl.endScale,
            1 - Math.pow(1 - t, 2.4)
          );
          fl.sprite.scale.set(sc, sc, 1);
          fl.mat.opacity = Math.max(0, (1 - t) * (1 - t));
          if (fl.age >= fl.maxAge) {
            scene.remove(fl.sprite);
            fl.mat.dispose();
            fireworkFlashes.splice(i, 1);
          }
        }

        for (let i = fireworkSparks.length - 1; i >= 0; i--) {
          const sp = fireworkSparks[i];
          sp.age += rawDt;
          const damp = Math.max(0, 1 - sp.drag * rawDt);
          sp.vx *= damp;
          sp.vy *= damp;
          sp.vz *= damp;
          sp.vy -= sp.gravity * rawDt;

          sp.sprite.position.x += sp.vx * rawDt;
          sp.sprite.position.y += sp.vy * rawDt;
          sp.sprite.position.z += sp.vz * rawDt;

          // Shed sparkling golden-colored glitter droplets along main firework streamers!
          if (sp.shedTrail && sp.age < sp.maxAge * 0.72) {
            sp.trailCd -= rawDt;
            if (sp.trailCd <= 0) {
              sp.trailCd = 0.085;
              spawnGlowingSpark(
                sp.sprite.position.x,
                sp.sprite.position.y,
                sp.sprite.position.z,
                sp.vx * 0.12,
                sp.vy * 0.12 - 0.25,
                sp.vz * 0.12,
                sp.color,
                sp.baseScale * 0.44,
                0.36 + Math.random() * 0.14,
                1.2,
                2.5,
                false
              );
            }
          }

          const remain = Math.max(0, 1 - sp.age / sp.maxAge);
          const twinkle =
            0.78 + Math.abs(Math.sin(elapsed * 24 + sp.twinklePhase)) * 0.42;
          const sc = sp.baseScale * (0.35 + remain * 0.65) * twinkle;
          sp.sprite.scale.set(sc, sc, 1);
          sp.mat.opacity = Math.min(1, remain * 1.45);

          if (sp.age >= sp.maxAge) {
            scene.remove(sp.sprite);
            sp.mat.dispose();
            fireworkSparks.splice(i, 1);
          }
        }

        // === ANIMATE CLEAN GOLDEN VIP CARPET FOR FOLLOW ===
        if (runtime.followVipActive || runtime.followVipFade > 0.005) {
          const frig = runtime.followVipRig;
          frig.group.visible = true;
          runtime.followVipTime += dt;

          if (runtime.followVipActive) {
            runtime.followVipProgress = Math.min(
              1,
              runtime.followVipProgress + dt / 0.78
            );
            runtime.followVipFade = Math.min(1, runtime.followVipFade + dt * 2.8);
          } else {
            runtime.followVipFade = Math.max(0, runtime.followVipFade - dt * 2.1);
            runtime.followVipProgress = Math.max(
              0.01,
              runtime.followVipProgress - dt * 1.8
            );
            if (runtime.followVipFade <= 0.005) {
              frig.group.visible = false;
            }
          }

          const easedCarpet = 1 - Math.pow(1 - runtime.followVipProgress, 2.2);
          frig.carpetPivot.scale.z = Math.max(0.01, easedCarpet);

          // Keep Follow VIP minimal & classy: neat golden VIP carpet only (no giant archway, spotlights, or sparkler fountains!)
          frig.archGroup.visible = false;
          for (let li = 0; li < frig.spotlights.length; li++) {
            frig.spotlights[li].mat.opacity = 0;
          }
        }

        // === CONTINUOUS 3D WAVING FOLLOW PARADE ("JALAN BERJAJAR DI KARPET PRESTASI") ===
        const giftRunwayBusy =
          runtime.redCarpetActive ||
          runtime.helicopterActive ||
          act?.phase === "red_carpet_parade" ||
          act?.phase === "helicopter_landing";

        if (runtime.followParadeSpawnCd > 0) {
          runtime.followParadeSpawnCd = Math.max(0, runtime.followParadeSpawnCd - dt);
        }
        if (runtime.followParadeSpeakCd > 0) {
          runtime.followParadeSpeakCd = Math.max(0, runtime.followParadeSpeakCd - rawDt);
        }

        // Keep golden carpet open automatically while parade runs (yields cleanly to Gift Red Carpet / Helicopter!)
        if (
          !giftRunwayBusy &&
          (runtime.followParadeQueue.length > 0 || runtime.followParaders.length > 0)
        ) {
          runtime.followVipActive = true;
        }

        // Spawn next follower from FIFO parade queue in neat staggered 2-file formation!
        if (
          !runtime.paused &&
          !giftRunwayBusy &&
          runtime.followParadeQueue.length > 0 &&
          runtime.followParaders.length < MAX_ACTIVE_PARADERS &&
          runtime.followParadeSpawnCd <= 0
        ) {
          const newest = runtime.followParaders[runtime.followParaders.length - 1];
          const spacingClear = !newest || newest.z < 7.25;
          if (spacingClear) {
            const fEvent = runtime.followParadeQueue.shift()!;
            const cfgNow = configRef.current;
            const mIdx = fEvent.majorId
              ? cfgNow.majors.findIndex((m) => m.id === fEvent.majorId)
              : -1;
            const matchedM = mIdx >= 0 ? cfgNow.majors[mIdx] : null;
            const seed = runtime.entitySeed++;
            const outfitCol =
              matchedM?.color ??
              GUEST_OUTFIT_COLORS[seed % GUEST_OUTFIT_COLORS.length];
            const badgeCode = matchedM?.code ?? "PRESTASI";

            const pParts = createChibiStudentMesh(outfitCol, true, toonMap, seed, false);
            const laneOffset = runtime.followParadeRowToggle % 2 === 0 ? -0.36 : 0.36;
            runtime.followParadeRowToggle += 1;

            const startX = STUDENT_DESK_POS.x + laneOffset;
            const startZ = 8.35;
            pParts.root.position.set(startX, 0, startZ);
            pParts.root.rotation.y = Math.PI;
            pParts.setExpression("happy");

            const pTextures: THREE.Texture[] = [];
            const pNameTex = createNametagTexture(
              fEvent.nickname || fEvent.uniqueId,
              badgeCode,
              outfitCol,
              true,
              fEvent.avatarUrl
            );
            pTextures.push(pNameTex);
            const pNameSprite = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: pNameTex,
                transparent: true,
                depthTest: false,
              })
            );
            pNameSprite.scale.set(1.06, 0.62, 1);
            pNameSprite.position.set(0, 2.02, 0);
            pNameSprite.renderOrder = 7;
            pParts.root.add(pNameSprite);
            scene.add(pParts.root);

            const qLen = runtime.followParadeQueue.length;
            const paceSpeed = qLen > 30 ? 4.55 : qLen > 8 ? 3.85 : 3.25;
            runtime.followParadeSpawnCd = qLen > 30 ? 0.24 : qLen > 8 ? 0.34 : 0.46;

            runtime.followParaders.push({
              event: fEvent,
              parts: pParts,
              texturesToDispose: pTextures,
              laneOffset,
              x: startX,
              y: 0,
              z: startZ,
              walkPhase: Math.random() * Math.PI * 2,
              wavePhase: Math.random() * Math.PI * 2,
              transformed: false,
              yeeted: false,
              yeetVx: 0,
              yeetVy: 0,
              yeetVz: 0,
              speed: paceSpeed,
              waveLeft: laneOffset < 0,
            });

            const cleanNick = (fEvent.nickname || fEvent.uniqueId)
              .replace(/[@_]+/g, " ")
              .trim()
              .slice(0, 20);
            if (cleanNick) {
              runtime.followParadeRecentNames.push(cleanNick);
            }
            runtime.followParadeWasActive = true;
            emitStageSnapshot(
              runtime.active?.event ?? null,
              runtime.active ? "approaching" : "idle"
            );
          }
        }

        // Advance every active waving follower along the golden carpet & smoothly past the desk!
        for (let i = runtime.followParaders.length - 1; i >= 0; i--) {
          const fp = runtime.followParaders[i];

          if (fp.yeeted) {
            // Rejected follower in the parade gets hilariously launched spinning into the sky!
            fp.yeetVy -= 7.8 * dt;
            fp.x += fp.yeetVx * dt;
            fp.y += fp.yeetVy * dt;
            fp.z += fp.yeetVz * dt;
            fp.parts.root.position.set(fp.x, fp.y, fp.z);
            fp.parts.bodyGroup.rotation.x += 13 * dt;
            fp.parts.bodyGroup.rotation.y += 16 * dt;
            fp.parts.bodyGroup.rotation.z += 11 * dt;
            const shrink = Math.max(0.08, 1 - Math.max(0, fp.y - 3.5) / 11);
            fp.parts.root.scale.setScalar(shrink);
            if (fp.y > 14.5 || fp.y < -1.5) {
              scene.remove(fp.parts.root);
              disposeTextures(fp.texturesToDispose);
              runtime.followParaders.splice(i, 1);
              emitStageSnapshot(
                runtime.active?.event ?? null,
                runtime.active ? "approaching" : "idle"
              );
            }
            continue;
          }

          fp.z -= fp.speed * dt;
          fp.walkPhase += dt * (fp.speed * 3.1);
          fp.wavePhase += dt * 11.5;

          // Compute clean curved path: straight on golden carpet -> curves left around desk & any commenter -> enters courtyard!
          let targetX = STUDENT_DESK_POS.x + fp.laneOffset;
          if (fp.z < 3.05 && fp.z > -2.35) {
            // Smooth bell-curve detour around the left of desk (x ~ -2.08) so ZERO clipping with desk or active applicant!
            const curveP = (3.05 - fp.z) / 5.4;
            const detour = Math.sin(Math.min(1, Math.max(0, curveP)) * Math.PI);
            targetX = THREE.MathUtils.lerp(
              STUDENT_DESK_POS.x + fp.laneOffset,
              -2.12 + fp.laneOffset * 0.48,
              detour
            );
          } else if (fp.z <= -2.35) {
            targetX = -1.25 + fp.laneOffset * 0.75;
          }

          const prevX = fp.x;
          fp.x = THREE.MathUtils.lerp(fp.x, targetX, Math.min(1, dt * 6.5));
          fp.parts.root.position.set(fp.x, 0, fp.z);

          // Face smoothly along movement direction with slight joyful turn toward camera!
          const vx = fp.x - prevX;
          const vz = -fp.speed * dt;
          const moveYaw = Math.atan2(vx, vz);
          fp.parts.root.rotation.y = moveYaw;

          // Joyful bouncy march + energetic waving hand + spinning golden aura ring!
          const swing = Math.sin(fp.walkPhase) * 0.58;
          fp.parts.leftLeg.rotation.x = swing;
          fp.parts.rightLeg.rotation.x = -swing;
          fp.parts.bodyGroup.position.y = Math.abs(Math.sin(fp.walkPhase)) * 0.16;
          fp.parts.head.rotation.y =
            (fp.waveLeft ? -0.22 : 0.22) + Math.sin(fp.wavePhase * 0.45) * 0.14;

          if (fp.waveLeft) {
            fp.parts.leftArm.rotation.set(-0.2, 0, 2.45 + Math.sin(fp.wavePhase) * 0.42);
            fp.parts.rightArm.rotation.set(swing * 0.45, 0, -0.22);
          } else {
            fp.parts.rightArm.rotation.set(-0.2, 0, -2.45 - Math.sin(fp.wavePhase) * 0.42);
            fp.parts.leftArm.rotation.set(-swing * 0.45, 0, 0.22);
          }
          if (fp.parts.auraRing) {
            fp.parts.auraRing.rotation.z = elapsed * 3.8 + i;
          }

          // Passing the Officer desk: accepted -> Putih Abu-Abu sparkle; rejected -> hilarious sky launch!
          if (!fp.transformed && fp.z <= 1.25) {
            fp.transformed = true;
            if (fp.event.decision === "rejected") {
              fp.yeeted = true;
              fp.parts.setExpression("panic");
              fp.yeetVx = 2.6 + Math.random() * 1.6;
              fp.yeetVy = 12.6 + Math.random() * 2.2;
              fp.yeetVz = -2.6;
              spawnPowAndPapers(fp.x, 1.35, fp.z);
              runtime.cameraShake = Math.max(runtime.cameraShake, 0.24);
              onKickRef.current?.();
            } else {
              fp.parts.transformToPutihAbuAbu();
              spawnSparkles(fp.x, 1.15, fp.z, true);
            }
          }

          // Smooth shrink-out deep in courtyard & full texture disposal (zero memory leak!)
          if (fp.z < -4.4) {
            const remain = Math.max(0.02, (fp.z + 5.35) / 0.95);
            fp.parts.root.scale.setScalar(remain);
          }
          if (fp.z <= -5.35) {
            scene.remove(fp.parts.root);
            disposeTextures(fp.texturesToDispose);
            runtime.followParaders.splice(i, 1);
            emitStageSnapshot(
              runtime.active?.event ?? null,
              runtime.active ? "approaching" : "idle"
            );
          }
        }

        // Throttled friendly group thank-you TTS while followers parade across the carpet!
        if (
          !act &&
          !runtime.paused &&
          runtime.followParadeSpeakCd <= 0 &&
          runtime.followParadeRecentNames.length > 0 &&
          (runtime.followParadeRecentNames.length >= 2 ||
            runtime.followParadeQueue.length === 0)
        ) {
          const namesBatch = runtime.followParadeRecentNames.splice(0, 4);
          const remainingCount =
            runtime.followParadeQueue.length + runtime.followParaders.length;
          runtime.followParadeSpeakCd = 6.2;
          onFollowParadeSpeakRef.current?.(namesBatch, remainingCount);
        }

        // Roll up golden carpet cleanly once the final parader finishes!
        if (
          runtime.followParadeWasActive &&
          runtime.followParaders.length === 0 &&
          runtime.followParadeQueue.length === 0
        ) {
          runtime.followParadeWasActive = false;
          if (!act || act.event.type !== "follow") {
            runtime.followVipActive = false;
          }
          emitStageSnapshot(
            runtime.active?.event ?? null,
            runtime.active ? "approaching" : "idle"
          );
        }

        // === ANIMATE RED CARPET GALA, VELVET STANCHIONS, CHEERING CROWD, SPOTLIGHTS & FLASHES ===
        if (runtime.redCarpetActive || runtime.redCarpetFade > 0.005) {
          const rig = runtime.redCarpetRig;
          rig.group.visible = true;
          runtime.redCarpetTime += dt;

          if (runtime.redCarpetActive) {
            runtime.redCarpetProgress = Math.min(
              1,
              runtime.redCarpetProgress + dt / 1.05
            );
            runtime.redCarpetFade = Math.min(1, runtime.redCarpetFade + dt * 2.5);
          } else {
            runtime.redCarpetFade = Math.max(0, runtime.redCarpetFade - dt * 1.9);
            runtime.redCarpetProgress = Math.max(
              0.01,
              runtime.redCarpetProgress - dt * 1.6
            );
            if (runtime.redCarpetFade <= 0.005) {
              rig.group.visible = false;
            }
          }

          const easedUnroll = 1 - Math.pow(1 - runtime.redCarpetProgress, 2.2);
          rig.carpetPivot.scale.z = Math.max(0.01, easedUnroll);

          // Spinning carpet roll stays locked to the unrolling front edge then vanishes cleanly!
          const leadingZ = 8.55 - 7.4 * easedUnroll;
          rig.carpetRoll.position.z = leadingZ;
          rig.carpetRoll.rotation.x -= dt * 16;
          const rollScale =
            runtime.redCarpetActive && easedUnroll < 0.98
              ? Math.max(0.05, 1 - easedUnroll * 0.65)
              : 0.001;
          rig.carpetRoll.scale.set(rollScale, 1, rollScale);
          rig.carpetRoll.visible = runtime.redCarpetActive && easedUnroll < 0.98;

          // Velvet-rope gold stanchions pop up right as the carpet reaches them
          for (const pair of rig.stanchionPairs) {
            const revealed = leadingZ <= pair.z + 0.35;
            const targetSy = revealed ? runtime.redCarpetFade : 0.001;
            pair.group.scale.y = THREE.MathUtils.lerp(
              pair.group.scale.y,
              Math.max(0.001, targetSy),
              Math.min(1, dt * 11)
            );
          }

          // 10 Cheering Spectators jump, wave glowing lightsticks & pop comic cheer bubbles!
          // Once camera swings to the Officer Desk view (timer >= 2.9s or reviewing+), gracefully clear
          // spectators so they NEVER block the desk, AI reply, Uniform Transform, or Kartu Pelajar!
          const showRunwayCrowd =
            runtime.redCarpetActive &&
            act?.phase === "red_carpet_parade" &&
            act.timer < 5.72;
          const rtNow = runtime.redCarpetTime;
          const superstarSurge =
            act?.phase === "red_carpet_parade" &&
            act.timer >= 2.75 &&
            act.timer <= 4.95
              ? 1.5
              : 1.0;

          for (let si = 0; si < rig.spectators.length; si++) {
            const spec = rig.spectators[si];
            const unlocked = showRunwayCrowd && leadingZ <= spec.baseZ + 0.85;
            const targetSc = unlocked ? runtime.redCarpetFade : 0.001;
            const curSc = THREE.MathUtils.lerp(
              spec.root.scale.x,
              Math.max(0.001, targetSc),
              Math.min(1, dt * (unlocked ? 10 : 14))
            );
            spec.root.scale.setScalar(curSc);
            spec.root.visible = curSc > 0.03;

            const beat = rtNow * 9.5 + spec.phaseOffset;
            spec.bodyGroup.position.y = Math.abs(Math.sin(beat)) * 0.25 * superstarSurge;
            spec.leftArm.rotation.z = 2.35 + Math.sin(beat * 1.6) * 0.42;
            spec.rightArm.rotation.z = -2.35 - Math.cos(beat * 1.6) * 0.42;

            // Staggered comic cheer speech bubbles popping up cleanly over fans!
            const cheerWave = Math.sin(rtNow * 2.1 + spec.phaseOffset * 1.4);
            const showCheer = unlocked && cheerWave > 0.15;
            spec.cheerSprite.visible = showCheer;
            if (showCheer) {
              const popSc = 0.95 + Math.sin(beat) * 0.08;
              spec.cheerSprite.scale.set(1.08 * popSc, 0.4 * popSc, 1);
              spec.cheerSprite.position.y = 2.38 + Math.abs(Math.sin(beat)) * 0.12;
            }
          }

          // Golden Stage Spotlights sweep & track the Gift Sultan (subtle warm theatrical glow)
          const targetSpotlightZ =
            act?.phase === "red_carpet_parade"
              ? act.parts.root.position.z
              : STUDENT_DESK_POS.z;
          for (let li = 0; li < rig.spotlights.length; li++) {
            const spLight = rig.spotlights[li];
            spLight.cone.position.z = THREE.MathUtils.lerp(
              spLight.cone.position.z,
              targetSpotlightZ,
              Math.min(1, dt * 4.5)
            );
            spLight.cone.rotation.z =
              (spLight.baseX < 0 ? 0.3 : -0.3) +
              Math.sin(rtNow * 2.6 + li * Math.PI) * 0.14;
            spLight.mat.opacity =
              (showRunwayCrowd ? 0.13 : 0.06) * runtime.redCarpetFade;
          }

          // Paparazzi Camera Flashes strobing brightly around the cheering crowd!
          for (const fl of rig.flashes) {
            if (fl.life > 0) {
              fl.life = Math.max(0, fl.life - dt * 5.2);
              fl.mat.opacity = fl.life * (showRunwayCrowd ? runtime.redCarpetFade : 0);
              const s = 0.75 + fl.life * 0.85;
              fl.sprite.scale.set(s, s, 1);
            } else if (showRunwayCrowd && easedUnroll > 0.35) {
              fl.cooldown -= dt;
              if (fl.cooldown <= 0) {
                fl.life = 1.0;
                fl.cooldown = 0.25 + Math.random() * 0.65;
              }
            } else {
              fl.mat.opacity = 0;
            }
          }
        }

        // Animate Accepted Putih Abu-Abu Crowd behind Officer (joyful idle bounce + Alumni Wave bubbles!)
        for (const c of crowd) {
          c.bobPhase += dt * 3.4;
          const isWavingAlumni = c.waveTimer > 0;
          c.parts.blink(elapsed);
          if (isWavingAlumni) {
            c.waveTimer = Math.max(0, c.waveTimer - rawDt);
            c.parts.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 12 + c.bobPhase)) * 0.36;
            c.parts.leftArm.rotation.z = 2.45 + Math.sin(elapsed * 18) * 0.35;
            c.parts.rightArm.rotation.z = -2.45 - Math.cos(elapsed * 18) * 0.35;
            const popSc = c.waveTimer > 2.45 ? 1.15 : c.waveTimer < 0.3 ? c.waveTimer / 0.3 : 1;
            c.alumniSprite.visible = true;
            c.alumniSprite.scale.set(1.26 * popSc, 0.42 * popSc, 1);
            c.alumniSprite.position.y = 2.46 + Math.abs(Math.sin(elapsed * 8)) * 0.08;
          } else {
            c.alumniSprite.visible = false;
            const excitement =
              runtime.officerState === "dancing" || runtime.officerState === "cheering"
                ? 0.24
                : 0.055;
            c.parts.bodyGroup.position.y = Math.abs(Math.sin(c.bobPhase)) * excitement;
            c.parts.leftArm.rotation.z =
              excitement > 0.1 ? 2.25 + Math.sin(c.bobPhase * 2) * 0.25 : 0.2;
            c.parts.rightArm.rotation.z =
              excitement > 0.1 ? -2.25 - Math.sin(c.bobPhase * 2) * 0.25 : -0.2;
          }
        }

        // === HERO OFFICER ANIMATION & DYNAMIC EXPRESSIONS ===
        const off = runtime.officer;
        if (runtime.officerSwapHop > 0) {
          runtime.officerSwapHop = Math.max(0, runtime.officerSwapHop - dt * 3.8);
        }
        const swapY = Math.sin(runtime.officerSwapHop * Math.PI) * 0.4;
        runtime.officerTimer += dt;
        const oState = runtime.officerState;
        off.blink(elapsed);
        if (oState !== "dancing") off.head.rotation.z = 0;
        if (act) {
          act.parts.blink(elapsed);
          // The broadcast HUD already names the applicant during the close-up.
          act.nameSprite.visible = act.phase !== "reviewing" && act.phase !== "accepted_transform" && act.phase !== "reject_ufo";
        }


        // Drive expressive Officer face + comic emotion bubble for every live situation!
        if (
          act?.phase === "reject_ufo" ||
          act?.phase === "reject_ambulance" ||
          act?.phase === "reject_lightning"
        ) {
          off.setExpression("shocked");
        } else if (
          (act?.phase === "reject_cage" && act.cageSlammed) ||
          act?.phase === "reject_ojol" ||
          act?.phase === "reject_cannon" ||
          act?.phase === "reject_gurubk" ||
          act?.phase === "reject_kinton"
        ) {
          off.setExpression("smug");
        } else if (
          oState === "slam_button" ||
          oState === "leaping_kick" ||
          oState === "kicking"
        ) {
          off.setExpression("angry");
        } else if (oState === "cheering" || oState === "dancing") {
          off.setExpression("excited");
        } else if (oState === "inspecting") {
          const activeComment =
            act?.event.comment || runtime.generalChatEvent?.comment || "";
          const cheeky =
            /(ganti|pecat|rebut|galak|galah|pinjem|pinjam|utang|jodoh|serem|sombong|geser|kursi|jabatan)/i.test(
              activeComment
            );
          if (runtime.activeOfficerIdx === 2) {
            // Pak Galak looks hilariously indignant (💢) when protesting cheeky banter or rejecting!
            if (!act?.event.majorId && !cheeky && activeComment) {
              off.setExpression("smug");
            } else if (cheeky || act?.decision === "rejected") {
              off.setExpression("angry");
            } else {
              off.setExpression("thinking");
            }
          } else if (runtime.activeOfficerIdx === 0) {
            off.setExpression(act?.decision === "accepted" || !act?.event.majorId ? "happy" : "thinking");
          } else {
            off.setExpression("thinking");
          }
        } else {
          // Idle signature expression per officer personality (Bu Ramah 😊, Kak Teliti 🧐, Pak Galak 😡)
          off.setExpression(
            runtime.activeOfficerIdx === 0
              ? "happy"
              : runtime.activeOfficerIdx === 1
                ? "thinking"
                : "angry"
          );
        }

        // Never let Officer's depthTest:false emotion sprite photobomb runway / helicopter cameras!
        if (
          act?.phase === "vip_showcase" ||
          act?.phase === "red_carpet_parade" ||
          act?.phase === "helicopter_landing"
        ) {
          off.emotionSprite.visible = false;
        }

        // Gentle playful bob & pulse on Officer's floating 3D emotion bubble!
        if (off.emotionSprite.visible) {
          const pulse = 0.54 + Math.sin(elapsed * 8.5) * 0.06;
          off.emotionSprite.scale.set(pulse, pulse, 1);
          off.emotionSprite.position.y = 2.1 + Math.sin(elapsed * 6.0) * 0.06;
        }

        if (oState === "idle") {
          // Expressive anti-static idle life: enthusiastic double-wave during Follow Parade, or periodic friendly wave & laptop check!
          const paradeWelcoming = !act && runtime.followParaders.length > 0;
          const idleCycle = elapsed % 9.0;
          const wave = act ? 0 : THREE.MathUtils.smoothstep(idleCycle, 1.85, 2.28) *
            (1 - THREE.MathUtils.smoothstep(idleCycle, 3.96, 4.42));
          const isWavingHello = wave > 0;
          const isCheckingLaptop =
            !paradeWelcoming && !act && idleCycle >= 5.6 && idleCycle <= 7.8;

          if (paradeWelcoming) {
            off.setExpression("excited");
          }

          off.root.position.lerp(OFFICER_HOME, Math.min(1, dt * 9));
          off.root.position.y = swapY;
          off.root.rotation.set(0, isCheckingLaptop ? -0.22 : paradeWelcoming ? -0.18 : 0, 0);
          off.bodyGroup.rotation.set(isCheckingLaptop ? 0.1 : 0, 0, 0);
          off.bodyGroup.position.y =
            Math.abs(Math.sin(elapsed * (paradeWelcoming ? 8.0 : isWavingHello ? 6.5 : 2.6))) *
            (paradeWelcoming ? 0.16 : isWavingHello ? 0.1 : 0.045);
          off.head.rotation.y = isCheckingLaptop
            ? 0.72 + Math.sin(elapsed * 3.5) * 0.08
            : Math.atan2(camera.position.x - OFFICER_HOME.x, camera.position.z - OFFICER_HOME.z) * 0.72 + Math.sin(elapsed * 1.35) * 0.09;
          off.head.rotation.x = isCheckingLaptop
            ? 0.14
            : Math.sin(elapsed * 1.8) * 0.06;

          if (paradeWelcoming) {
            off.leftArm.rotation.set(-0.2, 0, 2.3 + Math.sin(elapsed * 11.0) * 0.32);
            off.rightArm.rotation.set(-0.2, 0, -2.3 - Math.cos(elapsed * 11.0) * 0.32);
          } else if (isWavingHello) {
            off.leftArm.rotation.set(-0.4, 0, 0.18);
            off.rightArm.rotation.set(
              -0.25,
              0,
              -0.15 - wave * (2.2 + Math.sin(elapsed * 12.0) * 0.34)
            );
          } else if (isCheckingLaptop) {
            off.leftArm.rotation.set(-0.75 + Math.sin(elapsed * 11) * 0.12, 0, 0.12);
            off.rightArm.rotation.set(-0.78 + Math.cos(elapsed * 11) * 0.12, 0, -0.12);
          } else {
            off.leftArm.rotation.set(-0.45 + Math.sin(elapsed * 3.2) * 0.1, 0, 0.15);
            off.rightArm.rotation.set(-0.45 + Math.cos(elapsed * 3.2) * 0.1, 0, -0.15);
          }
          off.leftLeg.rotation.set(0, 0, 0);
          off.rightLeg.rotation.set(0, 0, 0);
        } else if (oState === "inspecting") {
          off.root.position.set(OFFICER_HOME.x, swapY, OFFICER_HOME.z);
          off.root.rotation.set(0, -0.2, 0);
          off.bodyGroup.rotation.x = 0.15;
          off.head.rotation.y = -0.13 + Math.sin(runtime.officerTimer * 3) * 0.09;
          off.head.rotation.x = 0.06 + Math.sin(runtime.officerTimer * 5.5) * 0.085;
          off.head.rotation.z = 0.065 * Math.sin(runtime.officerTimer * 2.8);
          off.leftArm.rotation.set(-0.85 + Math.sin(elapsed * 14) * 0.18, 0, 0.1);
          off.rightArm.rotation.set(-0.85 + Math.cos(elapsed * 14) * 0.18, 0, -0.1);
        } else if (oState === "cheering") {
          off.root.position.set(OFFICER_HOME.x, Math.abs(Math.sin(elapsed * 9)) * 0.2, OFFICER_HOME.z);
          off.bodyGroup.rotation.set(0, 0, 0);
          off.head.rotation.y = Math.sin(elapsed * 5) * 0.14;
          off.leftArm.rotation.set(-0.2, 0, 2.35);
          off.rightArm.rotation.set(-0.2, 0, -2.35);
        } else if (oState === "dancing") {
          // Hilarious Gift Dance behind the desk (just like Officer Diki!)
          const beat = elapsed * 11;
          off.root.position.set(
            OFFICER_HOME.x + Math.sin(beat * 0.5) * 0.25,
            Math.abs(Math.sin(beat)) * 0.28,
            OFFICER_HOME.z
          );
          off.bodyGroup.rotation.z = Math.sin(beat * 0.5) * 0.22;
          off.head.rotation.z = -Math.sin(beat * 0.5) * 0.25;
          off.leftArm.rotation.set(-0.4, 0, 2.1 + Math.sin(beat) * 0.55);
          off.rightArm.rotation.set(-0.4, 0, -2.1 + Math.sin(beat) * 0.55);
        } else if (oState === "slam_button") {
          // Officer slams the BIG RED BUTTON on the left corner of the desk!
          off.root.position.set(OFFICER_HOME.x - 0.35, 0, OFFICER_HOME.z + 0.15);
          off.root.rotation.y = -0.35;
          off.bodyGroup.rotation.x = 0.22;
          const press = THREE.MathUtils.smoothstep(runtime.officerTimer, 0.09, 0.21);
          off.rightArm.rotation.set(-2.35 + press * 1.05, 0, -0.16);
          off.leftArm.rotation.set(-0.4, 0, 0.3);
        } else if (oState === "leaping_kick") {
          // Vaults over the wooden desk straight toward the panicked student!
          const prog = Math.min(1, runtime.officerTimer / 0.42);
          off.root.position.x = THREE.MathUtils.lerp(OFFICER_HOME.x, STUDENT_DESK_POS.x + 0.35, prog);
          off.root.position.z = THREE.MathUtils.lerp(OFFICER_HOME.z, STUDENT_DESK_POS.z - 0.72, prog);
          off.root.position.y = Math.sin(prog * Math.PI) * 2.05;
          off.root.rotation.y = -0.35;
          off.leftArm.rotation.set(-1.5, 0, 0);
          off.rightArm.rotation.set(-1.5, 0, 0);
          off.rightLeg.rotation.x = 0.9 * prog;
        } else if (oState === "kicking") {
          // Huge flying kick pose!
          off.root.position.y = Math.sin(Math.min(1, runtime.officerTimer / 0.25) * Math.PI) * 0.5;
          off.bodyGroup.rotation.x = -0.32;
          off.rightLeg.rotation.x = -1.85;
          off.leftLeg.rotation.x = 0.4;
          off.leftArm.rotation.set(-1.1, 0, 0.35);
          off.rightArm.rotation.set(0.85, 0, -0.35);
          if (runtime.officerTimer >= 0.48) {
            runtime.officerState = "returning";
            runtime.officerTimer = 0;
          }
        } else if (oState === "returning") {
          const prog = Math.min(1, runtime.officerTimer / 0.45);
          off.root.position.x = THREE.MathUtils.lerp(STUDENT_DESK_POS.x + 0.35, OFFICER_HOME.x, prog);
          off.root.position.z = THREE.MathUtils.lerp(STUDENT_DESK_POS.z - 0.72, OFFICER_HOME.z, prog);
          off.root.position.y = Math.sin(prog * Math.PI) * 1.85;
          off.root.rotation.y = THREE.MathUtils.lerp(-0.35, 0, prog);
          off.bodyGroup.rotation.x = THREE.MathUtils.lerp(-0.32, 0, prog);
          off.rightLeg.rotation.x = THREE.MathUtils.lerp(-1.85, 0, prog);
          off.leftLeg.rotation.x = THREE.MathUtils.lerp(0.4, 0, prog);
          if (prog >= 1) {
            runtime.officerState = "idle";
            runtime.officerTimer = 0;
            off.root.position.copy(OFFICER_HOME);
            off.root.rotation.set(0, 0, 0);
          }
        }

        // === ACTIVE APPLICANT STATE MACHINE ===
        if (act) {
          // While Admin is speaking / stage is paused at desk, freeze reviewing timer so verdict waits cleanly!
          const holdForAdmin = runtime.paused && act.phase === "reviewing";
          if (!holdForAdmin) {
            act.timer += dt;
          }

          if (act.phase === "approaching") {
            // Walk briskly along the clean sidewalk toward the desk (~1.2s, plenty of time for 300ms TTS pre-fetch!)
            const speed = 5.6;
            const dz = act.parts.root.position.z - STUDENT_DESK_POS.z;
            if (dz > 0.12) {
              act.parts.root.position.z -= Math.min(dz, speed * dt);
              act.walkPhase += dt * 15.5;
              const swing = Math.sin(act.walkPhase) * 0.55;
              act.parts.leftLeg.rotation.x = swing;
              act.parts.rightLeg.rotation.x = -swing;
              act.parts.leftArm.rotation.x = -0.35 - swing * 0.35;
              act.parts.rightArm.rotation.x = swing * 0.7;
              act.parts.bodyGroup.position.y = 0.055 + 0.075 * swing * swing;
              act.parts.bodyGroup.rotation.y = swing * 0.21;
              act.parts.head.rotation.z = swing * 0.09;
            } else {
              act.parts.bodyGroup.rotation.y = 0;
              act.parts.head.rotation.z = 0;
              act.parts.leftArm.rotation.x = 0;
              // Arrived at desk -> transition to Over-the-Shoulder Reviewing (AI Officer speaks here!)
              act.parts.root.position.copy(STUDENT_DESK_POS);
              act.parts.leftLeg.rotation.x = 0;
              act.parts.rightLeg.rotation.x = 0;
              act.phase = "reviewing";
              act.timer = 0;
              runtime.officerState = "inspecting";
              runtime.officerTimer = 0;
              emitStageSnapshot(act.event, "reviewing");
              onReviewStartRef.current?.(act.event);
            }
          } else if (act.phase === "red_carpet_parade") {
            // === EXTENDED 6.6s GRAND GIFT SULTAN RED CARPET SHOWTIME! ===
            if (act.parts.auraRing) {
              act.parts.auraRing.rotation.z = elapsed * 4.2;
            }

            if (act.timer < 1.05) {
              // 0.0 - 1.05s: Stand proudly at entrance waving while Red Carpet unrolls & crowd pops up!
              act.parts.root.position.set(STUDENT_DESK_POS.x, 0, 7.75);
              act.parts.root.rotation.y = Math.PI;
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(act.timer * 8)) * 0.2;
              act.parts.leftArm.rotation.set(0, 0, 2.35 + Math.sin(act.timer * 10) * 0.24);
              act.parts.rightArm.rotation.set(0, 0, -2.35 - Math.sin(act.timer * 10) * 0.24);
            } else if (act.timer < 2.85) {
              // 1.05 - 2.85s: Regal confident runway walk down the Red Carpet (z = 7.75 -> 4.55)!
              const walkP = (act.timer - 1.05) / 1.8;
              act.parts.root.position.z = THREE.MathUtils.lerp(7.75, 4.55, walkP);
              act.parts.root.rotation.y = Math.PI;
              act.walkPhase += dt * 10.2;
              const swing = Math.sin(act.walkPhase) * 0.52;
              act.parts.leftLeg.rotation.x = swing;
              act.parts.rightLeg.rotation.x = -swing;
              act.parts.leftArm.rotation.set(-swing * 0.55, 0, 0.35);
              act.parts.rightArm.rotation.set(swing * 0.55, 0, -0.35);
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(act.walkPhase)) * 0.16;
            } else if (act.timer < 3.85) {
              // 2.85 - 3.85s: Superstar Mid-Runway Wave Left & Right + Encore Fireworks & Trophy Shower!
              if (!act.paradeSparkled) {
                act.paradeSparkled = true;
                spawnSparkles(
                  act.parts.root.position.x,
                  1.2,
                  act.parts.root.position.z,
                  true
                );
                spawnGiftOrRoseRain(false, 22, 5.4, STUDENT_DESK_POS.x);
                spawnFireworkBurst(4, { direction: "runway" });
              }
              const waveT = act.timer - 2.85;
              act.parts.leftLeg.rotation.x = 0;
              act.parts.rightLeg.rotation.x = 0;
              act.parts.root.rotation.y = Math.PI + Math.sin(waveT * 5.2) * 0.55;
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(waveT * 9)) * 0.28;
              act.parts.leftArm.rotation.set(0, 0, 2.45 + Math.sin(waveT * 14) * 0.22);
              act.parts.rightArm.rotation.set(0, 0, -2.45 - Math.cos(waveT * 14) * 0.22);
            } else if (act.timer < 4.85) {
              // 3.85 - 4.85s: Joyful 360° Superstar Jump Twirl + Encore Sparkle Burst!
              const poseP = (act.timer - 3.85) / 1.0;
              if (!act.paradeEncoreFired) {
                act.paradeEncoreFired = true;
                spawnSparkles(
                  act.parts.root.position.x,
                  1.3,
                  act.parts.root.position.z,
                  true
                );
              }
              act.parts.root.rotation.y = Math.PI + poseP * Math.PI * 2;
              act.parts.bodyGroup.position.y = Math.sin(poseP * Math.PI) * 0.72;
              act.parts.leftArm.rotation.set(0, 0, 2.5);
              act.parts.rightArm.rotation.set(0, 0, -2.5);
            } else if (act.timer < 6.45) {
              // 4.85 - 6.45s: Final regal walk straight to Officer's desk (z = 4.55 -> 1.55)!
              const finalP = (act.timer - 4.85) / 1.6;
              act.parts.root.position.z = THREE.MathUtils.lerp(
                4.55,
                STUDENT_DESK_POS.z,
                finalP
              );
              act.parts.root.rotation.y = Math.PI;
              act.walkPhase += dt * 10.5;
              const swing = Math.sin(act.walkPhase) * 0.52;
              act.parts.leftLeg.rotation.x = swing;
              act.parts.rightLeg.rotation.x = -swing;
              act.parts.leftArm.rotation.set(-swing * 0.55, 0, 0.3);
              act.parts.rightArm.rotation.set(swing * 0.55, 0, -0.3);
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(act.walkPhase)) * 0.15;
            } else {
              // Arrived triumphantly at the desk -> Officer dances & praises Sultan via AI TTS!
              act.parts.root.position.copy(STUDENT_DESK_POS);
              act.parts.root.rotation.y = Math.PI - 0.35;
              act.parts.leftLeg.rotation.x = 0;
              act.parts.rightLeg.rotation.x = 0;
              act.phase = "reviewing";
              act.timer = 0;
              runtime.officerState = "dancing";
              runtime.officerTimer = 0;
              emitStageSnapshot(act.event, "reviewing");
              onReviewStartRef.current?.(act.event);
            }
          } else if (act.phase === "vip_showcase") {
            // === SIMPLE, SNAPPY 1.35s FOLLOW VIP LANE WALK STRAIGHT TO DESK (NO FANFARE/POSE!) ===
            if (act.parts.auraRing) {
              act.parts.auraRing.rotation.z = elapsed * 3.2;
            }

            if (act.timer < 1.35) {
              const walkP = act.timer / 1.35;
              act.parts.root.position.set(
                STUDENT_DESK_POS.x,
                0,
                THREE.MathUtils.lerp(4.95, STUDENT_DESK_POS.z, walkP)
              );
              act.parts.root.rotation.y = Math.PI;
              act.walkPhase += dt * 11.2;
              const swing = Math.sin(act.walkPhase) * 0.5;
              act.parts.leftLeg.rotation.x = swing;
              act.parts.rightLeg.rotation.x = -swing;
              act.parts.leftArm.rotation.set(-swing * 0.5, 0, 0.2);
              act.parts.rightArm.rotation.set(swing * 0.5, 0, -0.2);
              act.parts.bodyGroup.position.y = 0.055 + 0.075 * swing * swing;
              act.parts.bodyGroup.rotation.y = swing * 0.21;
              act.parts.head.rotation.z = swing * 0.09;
            } else {
              act.parts.bodyGroup.rotation.y = 0;
              act.parts.head.rotation.z = 0;
              act.parts.leftArm.rotation.x = 0;
              // Arrived cleanly at desk -> brief thank-you & direct VIP approval!
              act.parts.root.position.copy(STUDENT_DESK_POS);
              act.parts.root.rotation.y = Math.PI - 0.35;
              act.parts.leftLeg.rotation.x = 0;
              act.parts.rightLeg.rotation.x = 0;
              act.phase = "reviewing";
              act.timer = 0;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              emitStageSnapshot(act.event, "reviewing");
              onReviewStartRef.current?.(act.event);
            }
          } else if (act.phase === "small_gift_showcase") {
            // === CUTE 1.95s SMALL GIFT (1-9 COINS): JOYFUL WALK + ROSE SHOWER (+1)! ===
            if (act.parts.auraRing) act.parts.auraRing.rotation.z = elapsed * 3.8;
            if (act.timer < 0.75) {
              const p = act.timer / 0.75;
              act.parts.root.position.set(
                STUDENT_DESK_POS.x,
                0,
                THREE.MathUtils.lerp(4.35, 2.35, p)
              );
              act.walkPhase += dt * 11;
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(act.walkPhase)) * 0.14;
              act.parts.leftArm.rotation.set(0, 0, 2.2);
              act.parts.rightArm.rotation.set(0, 0, -2.2);
            } else if (act.timer < 1.85) {
              const p = (act.timer - 0.75) / 1.1;
              act.parts.root.position.z = THREE.MathUtils.lerp(2.35, STUDENT_DESK_POS.z, p);
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(act.timer * 10)) * 0.24;
              act.parts.leftArm.rotation.set(0, 0, 2.4 + Math.sin(act.timer * 15) * 0.2);
              act.parts.rightArm.rotation.set(0, 0, -2.4 - Math.cos(act.timer * 15) * 0.2);
            } else {
              act.parts.root.position.copy(STUDENT_DESK_POS);
              act.parts.root.rotation.y = Math.PI - 0.35;
              act.phase = "reviewing";
              act.timer = 0;
              runtime.officerState = "dancing";
              runtime.officerTimer = 0;
              emitStageSnapshot(act.event, "reviewing");
              onReviewStartRef.current?.(act.event);
            }
          } else if (act.phase === "helicopter_landing") {
            // === EPIC 7.2s WHALE VIP GOLDEN HELICOPTER LANDING (+5 POIN)! ===
            const heli = runtime.heliRig;
            heli.mainRotor.rotation.y += dt * (act.timer < 2.6 || act.timer > 5.0 ? 28 : 16);
            heli.tailRotor.rotation.z += dt * 36;
            const navBlink = Math.floor(act.timer * 7) % 2 === 0;
            heli.navRedMat.color.setHex(navBlink ? 0xff2244 : 0x450a0a);
            heli.navGreenMat.color.setHex(navBlink ? 0x052e16 : 0x22c55e);
            heli.beaconMat.color.setHex(navBlink ? 0xffffff : 0xfacc15);

            if (act.parts.auraRing) act.parts.auraRing.rotation.z = elapsed * 4.5;

            if (act.timer < 2.55) {
              // 0.0 - 2.55s: Swoop down smoothly from sky with rotor-wash ring expanding!
              const p = act.timer / 2.55;
              const ease = 1 - Math.pow(1 - p, 2.4);
              heli.group.position.set(
                THREE.MathUtils.lerp(-7.2, STUDENT_DESK_POS.x + 0.35, ease),
                THREE.MathUtils.lerp(10.6, 0.05, ease),
                THREE.MathUtils.lerp(6.8, 6.45, ease)
              );
              heli.group.rotation.set(
                THREE.MathUtils.lerp(0.14, 0, ease),
                THREE.MathUtils.lerp(-0.35, -0.22, ease),
                THREE.MathUtils.lerp(-0.22, 0, ease)
              );
              heli.washRingMat.opacity = Math.min(0.65, p * 0.8);
              const washSc = 0.85 + Math.sin(act.timer * 14) * 0.14 + p * 0.6;
              heli.washRing.scale.setScalar(washSc);
              if (act.smokeCooldown <= 0 && p > 0.35) {
                spawnSmokePuff(heli.group.position.x, 0.18, heli.group.position.z, 3, 0.25, 0xfef3c7);
                act.smokeCooldown = 0.12;
              } else {
                act.smokeCooldown -= dt;
              }
            } else if (act.timer < 3.15) {
              // 2.55 - 3.15s: Touchdown! Shake + "SULTAN!" comic pop + trophy rain + Sultan emerges!
              if (!act.sceneBurstFired) {
                act.sceneBurstFired = true;
                heli.group.position.set(STUDENT_DESK_POS.x + 0.35, 0.05, 6.45);
                heli.landingMat.visible = true;
                runtime.cameraShake = 0.42;
                spawnComicWord(runtime.sultanTex, STUDENT_DESK_POS.x + 0.15, 3.65, 6.1);
                spawnGiftOrRoseRain(false, 30, 5.8, STUDENT_DESK_POS.x);
                spawnSparkles(STUDENT_DESK_POS.x - 0.55, 1.4, 4.3, true);
              }
              heli.washRingMat.opacity = Math.max(0, 0.45 - (act.timer - 2.55) * 0.8);
              act.parts.root.visible = true;
              const hopP = (act.timer - 2.55) / 0.6;
              act.parts.root.position.set(
                THREE.MathUtils.lerp(STUDENT_DESK_POS.x, STUDENT_DESK_POS.x - 0.85, hopP),
                Math.sin(hopP * Math.PI) * 0.85,
                THREE.MathUtils.lerp(5.85, 4.25, hopP)
              );
              act.parts.root.rotation.y = Math.PI - 0.2;
              act.parts.leftArm.rotation.set(0, 0, 2.45);
              act.parts.rightArm.rotation.set(0, 0, -2.45);
            } else if (act.timer < 5.05) {
              // 3.15 - 5.05s: Superstar Hero Wave & 360° Jump Twirl right beside Golden Helicopter!
              const t = act.timer - 3.15;
              if (!act.paradeEncoreFired && t > 0.85) {
                act.paradeEncoreFired = true;
                spawnSparkles(STUDENT_DESK_POS.x - 0.85, 1.5, 4.25, true);
                spawnFireworkBurst(4, { direction: "runway" });
              }
              act.parts.root.position.set(STUDENT_DESK_POS.x - 0.85, 0, 4.25);
              if (t < 0.95) {
                act.parts.root.rotation.y = Math.PI - 0.2 + Math.sin(t * 5.6) * 0.45;
                act.parts.bodyGroup.position.y = Math.abs(Math.sin(t * 9.5)) * 0.25;
              } else {
                const sp = (t - 0.95) / 0.95;
                act.parts.root.rotation.y = Math.PI + sp * Math.PI * 2;
                act.parts.bodyGroup.position.y = Math.sin(sp * Math.PI) * 0.78;
              }
              act.parts.leftArm.rotation.set(0, 0, 2.45 + Math.sin(t * 14) * 0.22);
              act.parts.rightArm.rotation.set(0, 0, -2.45 - Math.cos(t * 14) * 0.22);
            } else if (act.timer < 6.85) {
              // 5.05 - 6.85s: Helicopter lifts off majestically while Sultan walks cleanly to the desk!
              const upP = (act.timer - 5.05) / 1.8;
              heli.landingMat.visible = false;
              heli.group.position.set(
                STUDENT_DESK_POS.x + 0.35 + upP * upP * 9.5,
                0.05 + upP * upP * 11.5,
                6.45 + upP * 2.5
              );
              heli.group.rotation.z = -0.18 * upP;
              heli.group.rotation.x = 0.14 * upP;

              const wp = Math.min(1, (act.timer - 5.05) / 1.45);
              act.parts.root.position.set(
                THREE.MathUtils.lerp(STUDENT_DESK_POS.x - 0.85, STUDENT_DESK_POS.x, wp),
                0,
                THREE.MathUtils.lerp(4.25, STUDENT_DESK_POS.z, wp)
              );
              act.parts.root.rotation.y = Math.PI;
              act.walkPhase += dt * 11;
              act.parts.leftLeg.rotation.x = Math.sin(act.walkPhase) * 0.5;
              act.parts.rightLeg.rotation.x = -Math.sin(act.walkPhase) * 0.5;
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(act.walkPhase)) * 0.14;
            } else {
              heli.group.visible = false;
              act.parts.root.position.copy(STUDENT_DESK_POS);
              act.parts.root.rotation.y = Math.PI - 0.35;
              act.parts.leftLeg.rotation.x = 0;
              act.parts.rightLeg.rotation.x = 0;
              act.phase = "reviewing";
              act.timer = 0;
              runtime.officerState = "dancing";
              runtime.officerTimer = 0;
              emitStageSnapshot(act.event, "reviewing");
              onReviewStartRef.current?.(act.event);
            }
          } else if (act.phase === "reviewing") {
            // Face-off over-the-shoulder while Officer AI replies to viewer comment!
            act.parts.root.rotation.y = THREE.MathUtils.lerp(
              act.parts.root.rotation.y,
              Math.PI + 0.04,
              Math.min(1, dt * 8)
            );
            const offer = THREE.MathUtils.smoothstep(act.timer, 0, 0.42);
            act.parts.leftArm.rotation.set(-0.55 - offer * 1.4, 0, 0.12);
            act.parts.rightArm.rotation.set(-0.28, 0, -0.22);
            act.parts.head.rotation.y = 0.26 + 0.1 * Math.sin(act.timer * 2);
            act.parts.head.rotation.x = 0.26 * Math.sin(offer * Math.PI) - 0.12;
            act.parts.bodyGroup.position.y = 0.06 + Math.sin(act.timer * 3) * 0.012;

            // Wait patiently until TTS finishes the VERY LAST syllable (and NEVER execute while Admin paused stage!)
            const readyToExecute =
              !runtime.paused &&
              ((act.aiDone && act.timer >= 0.2) || act.timer >= 28.0);

            if (readyToExecute) {
              if (act.decision === "rejected") {
                runtime.acceptStreak = 0;
                runtime.followVipActive =
                  runtime.followParaders.length > 0 ||
                  runtime.followParadeQueue.length > 0;
                act.parts.setExpression("panic");
                act.parts.head.rotation.set(0, 0, 0);
                act.parts.leftArm.rotation.set(-0.6, 0, 0.75);
                act.parts.rightArm.rotation.set(-0.6, 0, -0.75);
                runtime.officerState = "slam_button";
                runtime.officerTimer = 0;
                runtime.redButtonPress = 1.0;
                onRejectRef.current?.(act.event);
                emitStageSnapshot(act.event, "rejected");

                if (act.rejectionStyle === "cage") {
                  act.phase = "reject_cage";
                  act.timer = 0;
                  act.cageSlammed = false;
                  runtime.ironCage.visible = true;
                  runtime.ironCage.position.set(STUDENT_DESK_POS.x, 9.2, STUDENT_DESK_POS.z);
                } else if (act.rejectionStyle === "ufo") {
                  act.phase = "reject_ufo";
                  act.timer = 0;
                  act.ufoBeamStarted = false;
                  runtime.ufoRig.group.visible = true;
                  runtime.ufoRig.group.position.set(STUDENT_DESK_POS.x - 5.5, 6.2, STUDENT_DESK_POS.z);
                  runtime.ufoRig.beamMat.opacity = 0;
                } else if (act.rejectionStyle === "ojol") {
                  act.phase = "reject_ojol";
                  act.timer = 0;
                  act.sceneBurstFired = false;
                  act.smokeCooldown = 0;
                  runtime.ojolRig.group.visible = true;
                  runtime.ojolRig.group.position.set(-8.2, 0.05, 2.05);
                  runtime.ojolRig.wheeliePivot.rotation.z = 0;
                  onOjolPickupRef.current?.();
                } else if (act.rejectionStyle === "ambulance") {
                  act.phase = "reject_ambulance";
                  act.timer = 0;
                  act.sceneBurstFired = false;
                  act.smokeCooldown = 0;
                  runtime.ambulanceRig.group.visible = true;
                  runtime.ambulanceRig.group.position.set(-9.2, 0.05, 2.15);
                  runtime.ambulanceRig.leftDoorPivot.rotation.y = 0;
                  runtime.ambulanceRig.rightDoorPivot.rotation.y = 0;
                  onAmbulancePickupRef.current?.();
                } else if (act.rejectionStyle === "cannon") {
                  act.phase = "reject_cannon";
                  act.timer = 0;
                  act.sceneBurstFired = false;
                  runtime.cannonRig.group.visible = true;
                  runtime.cannonRig.group.position.set(
                    STUDENT_DESK_POS.x - 0.08,
                    0.05,
                    STUDENT_DESK_POS.z + 0.22
                  );
                  runtime.cannonRig.group.rotation.y = 0.34;
                  runtime.cannonRig.group.scale.setScalar(0.05);
                  runtime.cannonRig.barrelGroup.scale.set(1, 1, 1);
                  runtime.cannonRig.fuseSpark.visible = true;
                  onCannonFireRef.current?.();
                } else if (act.rejectionStyle === "gurubk") {
                  act.phase = "reject_gurubk";
                  act.timer = 0;
                  act.sceneBurstFired = false;
                  act.paradeEncoreFired = false;
                  act.smokeCooldown = 0;
                  runtime.aiReply = null;
                  runtime.aiReplySource = null;
                  emitStageSnapshot(act.event, "rejected");
                  runtime.guruBkRig.group.visible = true;
                  runtime.guruBkRig.group.position.set(4.4, 0, 2.05);
                  runtime.guruBkRig.group.rotation.y = -0.82;
                  onGuruBkChaseRef.current?.();
                } else if (act.rejectionStyle === "lightning") {
                  act.phase = "reject_lightning";
                  act.timer = 0;
                  act.sceneBurstFired = false;
                  act.paradeEncoreFired = false;
                  act.smokeCooldown = 0;
                  runtime.aiReply = null;
                  runtime.aiReplySource = null;
                  emitStageSnapshot(act.event, "rejected");
                  runtime.lightningRig.group.visible = true;
                  runtime.lightningRig.group.position.set(STUDENT_DESK_POS.x, 0, STUDENT_DESK_POS.z);
                  runtime.lightningRig.boltGroup.visible = false;
                  runtime.lightningRig.cloudFlashMat.opacity = 0;
                  runtime.lightningRig.shockRingMat.opacity = 0;
                  runtime.lightningRig.scorchMat.opacity = 0;
                  onLightningStrikeRef.current?.();
                } else if (act.rejectionStyle === "kinton") {
                  act.phase = "reject_kinton";
                  act.timer = 0;
                  act.sceneBurstFired = false;
                  act.paradeEncoreFired = false;
                  act.smokeCooldown = 0;
                  runtime.aiReply = null;
                  runtime.aiReplySource = null;
                  emitStageSnapshot(act.event, "rejected");
                  runtime.kintonRig.group.visible = true;
                  runtime.kintonRig.group.scale.setScalar(1);
                  runtime.kintonRig.group.rotation.set(0, 0, 0);
                  runtime.kintonRig.group.position.set(5.6, 5.8, 3.6);
                  onKintonPickupRef.current?.();
                } else {
                  // Default hilarious cartoon flying kick -> sky launch!
                  act.phase = "reject_button";
                  act.timer = 0;
                }
              } else {
                // ACCEPTED -> Instant Putih Abu-Abu Transform + Kartu Pelajar Pass!
                runtime.acceptStreak += 1;
                act.phase = "accepted_transform";
                act.timer = 0;
                runtime.officerState = act.event.type === "gift" ? "dancing" : "cheering";
                runtime.officerTimer = 0;
                spawnTransformPillar(STUDENT_DESK_POS.x, STUDENT_DESK_POS.z, act.isVip);
                if (runtime.acceptStreak >= 3 && runtime.acceptStreak % 3 === 0) {
                  spawnFireworkBurst(5, { direction: "back" });
                }
                onStampRef.current?.(act.isVip);
              }
            }
          } else if (act.phase === "accepted_transform") {
            const transformAt = 0.5;
            const t = act.timer;
            const rise = THREE.MathUtils.clamp((t - 0.14) / 0.72, 0, 1);
            const flight = 4 * rise * (1 - rise);
            const crouch = Math.sin(Math.PI * Math.min(t / 0.14, 1));
            const landing = Math.sin(Math.PI * THREE.MathUtils.clamp((t - 0.86) / 0.2, 0, 1));
            const turn = THREE.MathUtils.smootherstep(t, 0.1, 0.69);
            act.parts.root.rotation.y = Math.PI + 0.04 + (Math.PI - 0.37) * turn;
            act.parts.head.rotation.y = 0.26 * (1 - turn);
            act.parts.bodyGroup.position.y = 0.06 + flight * 0.74;
            act.parts.bodyGroup.scale.y = 1 - 0.13 * (crouch + landing);
            act.parts.leftLeg.rotation.x = 0.64 * flight;
            act.parts.rightLeg.rotation.x = -0.4 * flight;
            act.parts.head.rotation.x = -0.15 * flight;
            act.parts.head.rotation.z = 0.12 * turn;
            act.parts.leftArm.rotation.set(-1.95 + turn * 1.75, 0, 0.24 + 2.04 * turn + 0.32 * turn * Math.sin(t * 17));
            act.parts.rightArm.rotation.set(-0.28 * (1 - turn), 0, -0.24 - 1.9 * flight);
            if (t >= transformAt) {
              if (!act.transformed) {
                act.transformed = true;
                act.parts.transformToPutihAbuAbu();

                spawnSparkles(
                  act.parts.root.position.x,
                  1.2,
                  act.parts.root.position.z,
                  act.isVip
                );
                // Show crisp Kartu Pelajar SPMB popup card (just like City Pass!)
                runtime.passCounter += 1;
                runtime.acceptedPassEvent = act.event;
                runtime.acceptedPassTimer = 2.6;
                emitStageSnapshot(act.event, "accepted");
                onTransformRef.current?.(act.event);
              }
            }

            if (act.timer >= 1.55) {
              act.phase = "walking_to_crowd";
              act.timer = 0;
            }
          } else if (act.phase === "walking_to_crowd") {
            // Newly accepted Putih Abu-Abu student walks around desk & joins the cheering crowd behind Officer!
            const [sx, sz] = CROWD_SLOTS[act.crowdSlotIdx % CROWD_SLOTS.length];
            const pos = act.parts.root.position;
            // Keep the full shoulder width clear of the desk until past the rear edge.
            const passing = pos.z > -1.0;
            const gx = passing ? -2.08 : sx;
            const gz = passing ? (pos.x > -1.9 ? 1.16 : -1.2) : sz;
            const dx = gx - pos.x;
            const dz = gz - pos.z;
            const dist = Math.hypot(dx, dz);

            if (dist > 0.14 && act.timer < 2.6) {
              const step = Math.min(dist, 4.6 * dt);
              pos.x += (dx / dist) * step;
              pos.z += (dz / dist) * step;
              const turn = Math.atan2(dx, dz) - act.parts.root.rotation.y;
              act.parts.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 16);
              act.walkPhase += step * 3.6;
              const stride = 0.72 * Math.sin(act.walkPhase);
              act.parts.leftLeg.rotation.x = stride;
              act.parts.rightLeg.rotation.x = -stride;
              act.parts.leftArm.rotation.set(-stride, 0, 0.2);
              act.parts.rightArm.rotation.set(stride, 0, -0.2);
              act.parts.head.rotation.z = stride * 0.08;
              act.parts.bodyGroup.position.y = 0.055 * Math.cos(act.walkPhase) ** 2;
            } else {
              // Settled into Putih Abu-Abu crowd behind Officer!
              pos.set(sx, 0, sz);
              act.parts.head.rotation.z = 0;
              act.parts.leftLeg.rotation.x = act.parts.rightLeg.rotation.x = 0;
              act.parts.leftArm.rotation.x = act.parts.rightArm.rotation.x = 0;
              act.parts.root.rotation.y = 0; // Face forward watching future applicants!
              act.parts.bodyGroup.position.y = 0;
              act.nameSprite.visible = true;
              act.nameSprite.scale.set(0.95, 0.56, 1);
              act.nameSprite.position.y = 2.08;

              if (crowd.length >= MAX_CROWD_SIZE) {
                const oldest = crowd.shift();
                if (oldest) {
                  scene.remove(oldest.parts.root);
                  disposeTextures(oldest.texturesToDispose);
                }
              }
              const alumniMat = new THREE.SpriteMaterial({
                map: getAlumniTex("Sudah keterima! 🎉"),
                transparent: true,
                depthTest: false,
              });
              const alumniSprite = new THREE.Sprite(alumniMat);
              alumniSprite.scale.set(1.5, 0.48, 1);
              alumniSprite.position.set(0, 2.52, 0);
              alumniSprite.renderOrder = 10;
              alumniSprite.visible = false;
              act.parts.root.add(alumniSprite);

              crowd.push({
                uniqueId: act.event.uniqueId,
                nickname: act.event.nickname || act.event.uniqueId,
                parts: act.parts,
                slotX: sx,
                slotZ: sz,
                bobPhase: Math.random() * Math.PI * 2,
                waveTimer: 0,
                alumniSprite,
                alumniMat,
                texturesToDispose: act.texturesToDispose,
              });

              runtime.active = null;
              runtime.redCarpetActive = false;
              runtime.followVipActive =
                runtime.followParaders.length > 0 ||
                runtime.followParadeQueue.length > 0;
              runtime.helicopterActive = false;
              runtime.smallGiftActive = false;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_cage") {
            // === HILARIOUS IRON JAIL CAGE DROP SCENE! ===
            if (act.timer < 0.28) {
              // Heavy iron cage drops straight from sky!
              const p = act.timer / 0.28;
              runtime.ironCage.position.y = THREE.MathUtils.lerp(9.2, 0, p * p);
              act.parts.leftArm.rotation.set(0, 0, 2.6);
              act.parts.rightArm.rotation.set(0, 0, -2.6);
            } else if (act.timer < 1.95) {
              if (!act.cageSlammed) {
                act.cageSlammed = true;
                runtime.ironCage.position.y = 0;
                runtime.cameraShake = 0.65;
                runtime.officerState = "cheering";
                runtime.officerTimer = 0;
                onCageDropRef.current?.();
                spawnSparkles(STUDENT_DESK_POS.x, 0.3, STUDENT_DESK_POS.z, false);
              }
              // Trapped student frantically shakes & rattles bars in panic O_O!
              act.parts.root.rotation.y = Math.sin(act.timer * 14) * 0.45;
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 32) * 0.14;
              act.parts.leftArm.rotation.set(-1.3, 0, 0.35);
              act.parts.rightArm.rotation.set(-1.3, 0, -0.35);
              runtime.ironCage.position.x =
                STUDENT_DESK_POS.x + Math.sin(act.timer * 38) * 0.04;
            } else if (act.timer < 2.45) {
              // Trapdoor sinks cage & student cleanly down out of sight!
              const sink = (act.timer - 1.95) / 0.5;
              runtime.ironCage.position.y = -sink * 3.1;
              act.parts.root.position.y = -sink * 3.1;
            } else {
              runtime.ironCage.visible = false;
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.redCarpetActive = false;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_ufo") {
            // === HILARIOUS ALIEN UFO ABDUCTION SCENE! ===
            const ufo = runtime.ufoRig;
            ufo.lightsRing.rotation.y += dt * 7.5;

            if (act.timer < 0.55) {
              // Flying saucer swoops right above the panicked student!
              const p = act.timer / 0.55;
              ufo.group.position.x = THREE.MathUtils.lerp(
                STUDENT_DESK_POS.x - 5.5,
                STUDENT_DESK_POS.x,
                1 - Math.pow(1 - p, 2)
              );
              ufo.group.position.y = THREE.MathUtils.lerp(6.4, 4.65, p);
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 34) * 0.14;
              act.parts.leftArm.rotation.set(0, 0, 2.55);
              act.parts.rightArm.rotation.set(0, 0, -2.55);
            } else if (act.timer < 1.85) {
              // Glowing green tractor beam switches ON and lifts student spinning up into UFO!
              if (!act.ufoBeamStarted) {
                act.ufoBeamStarted = true;
                runtime.officerState = "idle";
                runtime.officerTimer = 0;
                onUfoAbductRef.current?.();
              }
              const p = (act.timer - 0.55) / 1.3;
              ufo.beamMat.opacity = 0.18 + Math.sin(act.timer * 18) * 0.04;
              ufo.group.position.y = 4.65 + Math.sin(act.timer * 6) * 0.12;
              act.parts.root.position.y = p * 4.25;
              act.parts.root.rotation.y += dt * 11;
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 18) * 0.25;
              const shrink = p > 0.72 ? Math.max(0.05, 1 - (p - 0.72) / 0.28) : 1;
              act.parts.root.scale.setScalar(shrink);
            } else if (act.timer < 2.45) {
              // Beam snaps OFF and UFO zips away at hyper-speed!
              const p = (act.timer - 1.85) / 0.6;
              ufo.beamMat.opacity = 0;
              act.parts.root.visible = false;
              ufo.group.position.x = STUDENT_DESK_POS.x + p * p * 12;
              ufo.group.position.y = 4.65 + p * p * 8;
              ufo.group.rotation.z = -0.35 * p;
            } else {
              ufo.group.visible = false;
              ufo.group.rotation.z = 0;
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.redCarpetActive = false;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_ojol") {
            // === VIRAL INDONESIAN ABANG OJOL PICKUP SCENE ("GO-PULANG 🏍️")! ===
            const ojol = runtime.ojolRig;
            if (act.timer < 0.65) {
              // 0.0 - 0.65s: Abang Ojol zooms in from left road and skids to a stop!
              const p = act.timer / 0.65;
              const eased = 1 - Math.pow(1 - p, 2.4);
              ojol.group.position.x = THREE.MathUtils.lerp(-8.2, -0.42, eased);
              ojol.frontWheel.rotation.z -= dt * 26 * (1 - p * 0.5);
              ojol.rearWheel.rotation.z -= dt * 26 * (1 - p * 0.5);
              ojol.wheeliePivot.rotation.z = p > 0.72 ? -0.09 * Math.sin(((p - 0.72) / 0.28) * Math.PI) : 0;
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 34) * 0.16;
              act.parts.leftArm.rotation.set(0, 0, 2.55);
              act.parts.rightArm.rotation.set(0, 0, -2.55);
              if (p > 0.78 && !act.sceneBurstFired) {
                act.sceneBurstFired = true;
                spawnSmokePuff(-0.9, 0.2, 2.05, 5, 0.2);
                runtime.officerState = "cheering";
                runtime.officerTimer = 0;
              }
            } else if (act.timer < 1.22) {
              // 0.65 - 1.22s: Panicked student leaps onto the back pillion seat (bonceng!)
              const hopP = (act.timer - 0.65) / 0.57;
              const anchorPos = new THREE.Vector3();
              ojol.passengerAnchor.getWorldPosition(anchorPos);
              act.parts.root.position.x = THREE.MathUtils.lerp(
                STUDENT_DESK_POS.x,
                anchorPos.x,
                hopP
              );
              act.parts.root.position.z = THREE.MathUtils.lerp(
                STUDENT_DESK_POS.z,
                anchorPos.z,
                hopP
              );
              act.parts.root.position.y =
                THREE.MathUtils.lerp(0, anchorPos.y, hopP) +
                Math.sin(hopP * Math.PI) * 1.1;
              act.parts.root.rotation.y = THREE.MathUtils.lerp(
                Math.PI + 0.04,
                Math.PI / 2,
                hopP
              );
              act.parts.folderMesh.visible = false;
              act.parts.leftArm.rotation.set(0, 0, 2.5);
              act.parts.rightArm.rotation.set(0, 0, -2.5);
            } else if (act.timer < 2.8) {
              // 1.22 - 2.8s: Comic "GO-PULANG!" burst + WHEELIE + Zoom off down the street!
              const rideT = act.timer - 1.22;
              if (act.smokeCooldown <= 0) {
                if (rideT < 0.08) {
                  spawnComicWord(runtime.ojolTex, -0.45, 2.25, 2.15);
                  runtime.cameraShake = 0.25;
                }
                spawnSmokePuff(ojol.group.position.x - 0.95, 0.35, 2.05, 3, 0.19);
                act.smokeCooldown = 0.11;
              } else {
                act.smokeCooldown -= dt;
              }
              const speed = 3.2 + rideT * 9.5;
              ojol.group.position.x += speed * dt;
              ojol.frontWheel.rotation.z -= dt * 34;
              ojol.rearWheel.rotation.z -= dt * 34;
              // Epic cartoon wheelie peak during launch!
              const wheelieTarget = rideT < 0.72 ? 0.38 : 0.14;
              ojol.wheeliePivot.rotation.z = THREE.MathUtils.lerp(
                ojol.wheeliePivot.rotation.z,
                wheelieTarget,
                Math.min(1, dt * 11)
              );

              // Keep panicked student riding right on the rear seat!
              const anchorPos = new THREE.Vector3();
              ojol.passengerAnchor.getWorldPosition(anchorPos);
              act.parts.root.position.copy(anchorPos);
              act.parts.root.rotation.y = Math.PI / 2;
              act.parts.bodyGroup.rotation.z = -ojol.wheeliePivot.rotation.z * 0.7;
              act.parts.leftArm.rotation.set(0, 0, 2.6 + Math.sin(act.timer * 24) * 0.22);
              act.parts.rightArm.rotation.set(0, 0, -2.6 - Math.sin(act.timer * 24) * 0.22);
            } else {
              ojol.group.visible = false;
              ojol.wheeliePivot.rotation.z = 0;
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_ambulance") {
            // === HILARIOUS EMERGENCY AMBULANCE EVACUATION SCENE ("WEE-WOO! 🚑")! ===
            const amb = runtime.ambulanceRig;
            // Alternate flashing Red & Blue emergency roof siren beacons!
            const sirenToggle = Math.floor(act.timer * 6.5) % 2 === 0;
            amb.redBeaconMat.color.setHex(sirenToggle ? 0xff2244 : 0x7f1d1d);
            amb.blueBeaconMat.color.setHex(sirenToggle ? 0x1e3a8a : 0x38bdf8);
            amb.redGlowMat.opacity = sirenToggle ? 0.72 : 0.08;
            amb.blueGlowMat.opacity = sirenToggle ? 0.08 : 0.72;

            if (act.timer < 0.78) {
              // 0.0 - 0.78s: Ambulance speeds in and brakes right beside the student!
              const p = act.timer / 0.78;
              const eased = 1 - Math.pow(1 - p, 2.3);
              amb.group.position.x = THREE.MathUtils.lerp(-9.2, 0.65, eased);
              for (const w of amb.wheels) w.rotation.z -= dt * 24 * (1 - p * 0.55);
              amb.bodyGroup.rotation.z = p > 0.75 ? -0.05 * Math.sin(((p - 0.75) / 0.25) * Math.PI) : 0;
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 34) * 0.16;
              act.parts.leftArm.rotation.set(0, 0, 2.6);
              act.parts.rightArm.rotation.set(0, 0, -2.6);
            } else if (act.timer < 1.56) {
              // 0.78 - 1.56s: Rear doors swing wide open & scoop panicked student inside!
              const p = (act.timer - 0.78) / 0.78;
              const doorOpen = Math.min(1, p * 2.8);
              amb.leftDoorPivot.rotation.y = -doorOpen * 2.05;
              amb.rightDoorPivot.rotation.y = doorOpen * 2.05;

              const pullP = Math.max(0, (p - 0.2) / 0.8);
              act.parts.folderMesh.visible = false;
              act.parts.root.position.x = THREE.MathUtils.lerp(
                STUDENT_DESK_POS.x,
                0.25,
                pullP
              );
              act.parts.root.position.y = Math.sin(pullP * Math.PI) * 0.65 + pullP * 0.6;
              act.parts.root.position.z = THREE.MathUtils.lerp(
                STUDENT_DESK_POS.z,
                2.15,
                pullP
              );
              act.parts.root.rotation.y += dt * 9;
              if (pullP > 0.62) {
                const shrink = Math.max(0.05, 1 - (pullP - 0.62) / 0.38);
                act.parts.root.scale.setScalar(shrink);
              }
              if (pullP >= 0.96) act.parts.root.visible = false;
            } else if (act.timer < 1.85) {
              // 1.56 - 1.85s: Doors slam shut with cartoon bounce!
              const closeP = Math.min(1, (act.timer - 1.56) / 0.22);
              amb.leftDoorPivot.rotation.y = -(1 - closeP) * 2.05;
              amb.rightDoorPivot.rotation.y = (1 - closeP) * 2.05;
              act.parts.root.visible = false;
              if (closeP >= 0.9 && !act.sceneBurstFired) {
                act.sceneBurstFired = true;
                runtime.cameraShake = 0.32;
                spawnSmokePuff(-0.9, 0.6, 2.15, 5, 0.24);
                runtime.officerState = "idle";
                runtime.officerTimer = 0;
              }
            } else if (act.timer < 3.05) {
              // 1.85 - 3.05s: Ambulance speeds off toward +X with sirens flashing!
              const driveT = act.timer - 1.85;
              amb.group.position.x += (3.8 + driveT * 10.5) * dt;
              for (const w of amb.wheels) w.rotation.z -= dt * 32;
              amb.bodyGroup.position.y = Math.abs(Math.sin(driveT * 22)) * 0.05;
              if (act.smokeCooldown <= 0) {
                spawnSmokePuff(amb.group.position.x - 1.55, 0.3, 2.15, 3, 0.22);
                act.smokeCooldown = 0.12;
              } else {
                act.smokeCooldown -= dt;
              }
            } else {
              amb.group.visible = false;
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_cannon") {
            // === LOONEY TUNES GIANT CIRCUS CANNON LAUNCH ("BOOM!! 💥")! ===
            const cannon = runtime.cannonRig;
            const muzzlePos = new THREE.Vector3();
            cannon.muzzlePoint.getWorldPosition(muzzlePos);

            if (act.timer < 0.38) {
              // 0.0 - 0.38s: Giant Cannon pops out of ground & student dives head-first into barrel!
              const p = act.timer / 0.38;
              const springSc = Math.min(1.06, p * 1.15);
              cannon.group.scale.setScalar(p < 0.85 ? springSc : 1.0);
              act.parts.folderMesh.visible = false;
              act.parts.root.position.lerpVectors(STUDENT_DESK_POS, muzzlePos, p);
              act.parts.root.position.y += Math.sin(p * Math.PI) * 0.8;
              act.parts.bodyGroup.rotation.z = p * 2.2;
              act.parts.leftLeg.rotation.x = Math.sin(act.timer * 36) * 0.7;
              act.parts.rightLeg.rotation.x = -Math.sin(act.timer * 36) * 0.7;
            } else if (act.timer < 1.15) {
              // 0.38 - 1.15s: Legs flailing wildly out of muzzle while sizzling fuse burns down!
              cannon.group.scale.setScalar(1.0);
              const burnP = (act.timer - 0.38) / 0.77;
              act.parts.root.position.set(
                muzzlePos.x - 0.12 * burnP,
                muzzlePos.y - 0.12 * burnP,
                muzzlePos.z
              );
              act.parts.bodyGroup.rotation.z = 2.25;
              act.parts.leftLeg.rotation.x = Math.sin(act.timer * 42) * 0.85;
              act.parts.rightLeg.rotation.x = -Math.sin(act.timer * 42) * 0.85;
              act.parts.root.scale.setScalar(Math.max(0.55, 1 - burnP * 0.35));

              // Flickering fiery fuse spark + swelling cartoon barrel anticipation!
              cannon.fuseSpark.visible = true;
              cannon.fuseSpark.rotation.y += dt * 18;
              const sparkPulse = 0.75 + Math.sin(act.timer * 45) * 0.38;
              cannon.fuseSpark.scale.setScalar(sparkPulse);
              cannon.fuseSparkMat.color.setHex(
                Math.floor(act.timer * 24) % 2 === 0 ? 0xfacc15 : 0xf97316
              );
              const swell = burnP > 0.65 ? 1 + ((burnP - 0.65) / 0.35) * 0.22 : 1;
              cannon.barrelGroup.scale.set(1, swell, swell);
            } else if (act.timer < 3.05) {
              // 1.15s: KABOOM!! Human cannonball blasts high into the blue sky!
              if (!act.sceneBurstFired) {
                act.sceneBurstFired = true;
                cannon.fuseSpark.visible = false;
                cannon.barrelGroup.scale.set(0.84, 1.15, 1.15);
                act.parts.root.scale.setScalar(1.0);
                act.parts.root.position.copy(muzzlePos);
                act.kickVx = 4.6;
                act.kickVy = 15.6;
                act.kickVz = -3.4;

                spawnComicWord(runtime.boomTex, muzzlePos.x + 0.15, muzzlePos.y + 0.35, muzzlePos.z + 0.2);
                spawnSmokePuff(muzzlePos.x, muzzlePos.y, muzzlePos.z, 9, 0.34, 0xe2e8f0);
                spawnSparkles(muzzlePos.x, muzzlePos.y, muzzlePos.z, true);
                runtime.cameraShake = 0.78;
                runtime.officerState = "cheering";
                runtime.officerTimer = 0;
              }
              // Smoothly recover barrel recoil
              cannon.barrelGroup.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 8));

              act.kickVy -= 6.4 * dt;
              act.parts.root.position.x += act.kickVx * dt;
              act.parts.root.position.y += act.kickVy * dt;
              act.parts.root.position.z += act.kickVz * dt;
              act.parts.bodyGroup.rotation.x += 15 * dt;
              act.parts.bodyGroup.rotation.y += 18 * dt;
              act.parts.bodyGroup.rotation.z += 12 * dt;

              const flightT = act.timer - 1.15;
              if (flightT > 0.7) {
                act.parts.root.scale.setScalar(Math.max(0.06, 1 - (flightT - 0.7) / 1.15));
              }
              if (flightT > 1.35) {
                cannon.group.scale.setScalar(Math.max(0.01, 1 - (flightT - 1.35) / 0.55));
              }
            } else {
              cannon.group.visible = false;
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_button") {
            // Student panics (O_O) while Officer slams red button then leaps over desk!
            act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 38) * 0.18;
            act.parts.leftArm.rotation.set(0, 0, 2.6);
            act.parts.rightArm.rotation.set(0, 0, -2.6);

            if (act.timer >= 0.3 && runtime.officerState === "slam_button") {
              runtime.officerState = "leaping_kick";
              runtime.officerTimer = 0;
            }

            if (act.timer >= 0.72) {
              // === BOOM! KICK IMPACT -> SKY LAUNCH! ===
              act.phase = "kicked_sky";
              act.timer = 0;
              act.parts.folderMesh.visible = false;
              runtime.officerState = "kicking";
              runtime.officerTimer = 0;

              // Launch high past the tall pastel building into the blue sky!
              act.kickVx = 3.2 + Math.random() * 1.4;
              act.kickVy = 15.8 + Math.random() * 2.0;
              act.kickVz = -3.8 - Math.random() * 1.5;

              spawnPowAndPapers(
                act.parts.root.position.x,
                1.3,
                act.parts.root.position.z
              );
              runtime.cameraShake = 0.65;
              onKickRef.current?.();
            }
          } else if (act.phase === "kicked_sky") {
            // Rocket high into the blue sky spinning wildly until turning into a tiny speck!
            act.kickVy -= 6.5 * dt; // Lighter gravity so they soar high into the sky!
            act.parts.root.position.x += act.kickVx * dt;
            act.parts.root.position.y += act.kickVy * dt;
            act.parts.root.position.z += act.kickVz * dt;

            act.parts.bodyGroup.rotation.x += 14 * dt;
            act.parts.bodyGroup.rotation.y += 17 * dt;
            act.parts.bodyGroup.rotation.z += 12 * dt;

            if (act.timer > 0.75) {
              const shrink = Math.max(0.06, 1 - (act.timer - 0.75) / 1.15);
              act.parts.root.scale.setScalar(shrink);
            }

            if (act.timer >= 1.9) {
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.redCarpetActive = false;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              if (runtime.pendingEvents.length === 0) {
                emitStageSnapshot(null, "idle");
              }
            }
          } else if (act.phase === "reject_gurubk") {
            // === HILARIOUS 3-STAGE INDONESIAN GURU BK CONFRONTATION & CHASE ("AWAS! 🧹") ===
            const bk = runtime.guruBkRig;
            const veinPulse = 1 + Math.sin(act.timer * 24) * 0.28;
            bk.angerVein.scale.setScalar(veinPulse);

            if (act.timer < 0.6) {
              // Stage 1 (0.0 - 0.6s): Guru BK storms in from RIGHT facing camera & student (-0.82 rad) so furious face, anime-glinting glasses, whistle, ruler & Sapu Lidi shine!
              const p = act.timer / 0.6;
              const ease = 1 - Math.pow(1 - p, 2.2);
              bk.group.position.set(THREE.MathUtils.lerp(4.4, 0.72, ease), 0, 2.05);
              bk.group.rotation.y = -0.82;
              bk.leftLeg.rotation.x = Math.sin(act.timer * 22) * 0.72;
              bk.rightLeg.rotation.x = -Math.sin(act.timer * 22) * 0.72;
              bk.leftArm.rotation.x = -0.75 + Math.sin(act.timer * 18) * 0.25;
              bk.broomPivot.rotation.x = -0.25 + Math.sin(act.timer * 22) * 0.35;

              // Panicked student spins to face Guru BK in sheer horror!
              act.parts.root.rotation.y = THREE.MathUtils.lerp(Math.PI - 0.38, Math.PI / 2 - 0.35, ease);
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 38) * 0.14;
              act.parts.leftArm.rotation.set(0, 0, 2.55);
              act.parts.rightArm.rotation.set(0, 0, -2.55);

              if (!act.sceneBurstFired && p > 0.55) {
                act.sceneBurstFired = true;
                spawnComicWord(runtime.awasTex, -0.05, 1.98, 2.05);
                runtime.officerState = "cheering";
                runtime.officerTimer = 0;
              }
            } else if (act.timer < 1.35) {
              // Stage 2 (0.6 - 1.35s): Stern front-facing confrontation! Guru BK swings giant Sapu Lidi & wooden ruler menacingly twice!
              const ct = act.timer - 0.6;
              bk.group.position.set(0.72 - Math.sin(ct * 12) * 0.12, 0, 2.05);
              bk.group.rotation.y = -0.82;
              bk.leftLeg.rotation.x = 0;
              bk.rightLeg.rotation.x = 0;
              bk.bodyGroup.rotation.x = 0.16;
              bk.leftArm.rotation.x = -1.1 + Math.sin(ct * 16) * 0.55;
              bk.broomPivot.rotation.x = -0.65 + Math.sin(ct * 17) * 0.85;

              // Terrified student hops backward trembling!
              act.parts.root.position.x = THREE.MathUtils.lerp(STUDENT_DESK_POS.x, STUDENT_DESK_POS.x - 0.55, ct / 0.75);
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(ct * 14)) * 0.32;
              act.parts.bodyGroup.rotation.z = Math.sin(ct * 42) * 0.18;
              act.parts.leftArm.rotation.set(0, 0, 2.65);
              act.parts.rightArm.rotation.set(0, 0, -2.65);
            } else if (act.timer < 3.45) {
              // Stage 3 (1.35 - 3.45s): Full cartoon chase sprinting left across the road with Guru BK hot on their heels!
              const runT = act.timer - 1.35;
              if (!act.paradeEncoreFired) {
                act.paradeEncoreFired = true;
                spawnSparkles(-0.2, 1.5, 1.95, false);
                spawnSmokePuff(act.parts.root.position.x, 0.25, 1.7, 5, 0.22);
              }
              act.parts.folderMesh.visible = false;
              act.parts.root.position.x = STUDENT_DESK_POS.x - 0.55 - runT * 5.8;
              act.parts.root.position.z = THREE.MathUtils.lerp(STUDENT_DESK_POS.z, 2.1, Math.min(1, runT * 2));
              act.parts.root.rotation.y = -Math.PI / 2;
              act.parts.leftLeg.rotation.x = Math.sin(runT * 30) * 0.95;
              act.parts.rightLeg.rotation.x = -Math.sin(runT * 30) * 0.95;
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(runT * 30)) * 0.3;
              act.parts.bodyGroup.rotation.x = 0.24;
              act.parts.bodyGroup.rotation.z = 0;
              act.parts.leftArm.rotation.set(0, 0, 2.6 + Math.sin(runT * 28) * 0.32);
              act.parts.rightArm.rotation.set(0, 0, -2.6 - Math.cos(runT * 28) * 0.32);

              bk.group.position.x = 0.65 - runT * 5.65;
              bk.group.rotation.y = -Math.PI / 2 + 0.32;
              bk.leftLeg.rotation.x = Math.sin(runT * 26) * 0.88;
              bk.rightLeg.rotation.x = -Math.sin(runT * 26) * 0.88;
              bk.bodyGroup.position.y = Math.abs(Math.sin(runT * 26)) * 0.24;
              bk.bodyGroup.rotation.x = 0.18;
              bk.leftArm.rotation.x = -1.0 + Math.sin(runT * 24) * 0.45;
              bk.broomPivot.rotation.x = -0.55 + Math.sin(runT * 28) * 0.85;

              if (act.smokeCooldown <= 0) {
                spawnSmokePuff(act.parts.root.position.x + 0.35, 0.22, act.parts.root.position.z, 2, 0.2);
                spawnSmokePuff(bk.group.position.x + 0.3, 0.2, bk.group.position.z, 1, 0.16);
                act.smokeCooldown = 0.09;
              } else {
                act.smokeCooldown -= dt;
              }
            } else {
              bk.group.visible = false;
              bk.bodyGroup.rotation.set(0, 0, 0);
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) emitStageSnapshot(null, "idle");
            }
          } else if (act.phase === "reject_lightning") {
            // === 4-STAGE COMIC LIGHTNING STRIKE: STORM -> X-RAY SKELETON ZAP -> GOSONG SMOKE -> FLEE! ===
            const lr = runtime.lightningRig;
            lr.cloudGroup.position.x = Math.sin(act.timer * 10) * 0.09;

            if (act.timer < 0.65) {
              // Stage 1 (0.0 - 0.65s): Dark storm cloud rumbles overhead; hero turns 3/4 TOWARD CAMERA looking up terrified!
              const p = act.timer / 0.65;
              lr.cloudGroup.scale.setScalar(Math.min(1.12, p * 1.4));
              lr.cloudFlashMat.opacity = Math.random() < 0.28 ? 0.55 : 0.1;
              act.parts.root.rotation.y = THREE.MathUtils.lerp(Math.PI - 0.38, -0.45, Math.min(1, p * 1.6));
              act.parts.head.rotation.x = -0.35; // Looking up at the scary storm cloud!
              act.parts.bodyGroup.rotation.z = Math.sin(act.timer * 38) * 0.14;
              act.parts.leftArm.rotation.set(0, 0, 2.55);
              act.parts.rightArm.rotation.set(0, 0, -2.55);
            } else if (act.timer < 1.55) {
              // Stage 2 (0.65 - 1.55s): BLINDING BOLT + GLOWING WHITE 3D X-RAY SKELETON ELECTROCUTION!!
              if (!act.sceneBurstFired) {
                act.sceneBurstFired = true;
                runtime.lightningFlash = 0.85;
                runtime.cameraShake = 0.85;
                act.parts.folderMesh.visible = false;
                lr.scorchMat.opacity = 0.78;
                spawnComicWord(runtime.zzztTex, STUDENT_DESK_POS.x + 0.58, 2.32, STUDENT_DESK_POS.z + 0.18);
                spawnSparkles(STUDENT_DESK_POS.x, 1.35, STUDENT_DESK_POS.z, true);
              }
              const zapT = act.timer - 0.65;
              const flashHigh = Math.floor(zapT * 22) % 2 === 0;
              act.parts.root.rotation.y = -0.45; // Face 3/4 straight at camera so Skull + Ribcage + Bones shine!
              act.parts.head.rotation.x = 0;
              act.parts.setElectrocuted(true, flashHigh);

              lr.boltGroup.visible = true;
              lr.boltGroup.rotation.y = flashHigh ? 0.12 : -0.16;
              lr.boltMat.color.setHex(flashHigh ? 0xfef08a : 0x38bdf8);
              lr.beamAuraMat.opacity = flashHigh ? 0.5 : 0.25;
              lr.cloudFlashMat.opacity = flashHigh ? 0.92 : 0.35;
              lr.shockRingMat.opacity = flashHigh ? 0.85 : 0.4;
              lr.shockRing.scale.setScalar(0.85 + Math.sin(zapT * 32) * 0.25);

              // Violent electrocuted cartoon jitter & levitation pulse!
              act.parts.bodyGroup.rotation.z = (flashHigh ? 1 : -1) * 0.18;
              act.parts.bodyGroup.position.y = flashHigh ? 0.22 : 0.04;
              act.parts.leftArm.rotation.set(0, 0, 1.9 + (flashHigh ? 0.4 : -0.2));
              act.parts.rightArm.rotation.set(0, 0, -1.9 - (flashHigh ? 0.4 : -0.2));

              // Crackling electric sparks flying off the skeleton!
              if (act.smokeCooldown <= 0) {
                spawnGlowingSpark(
                  STUDENT_DESK_POS.x + (Math.random() - 0.5) * 0.85,
                  0.8 + Math.random() * 1.1,
                  STUDENT_DESK_POS.z + (Math.random() - 0.5) * 0.5,
                  (Math.random() - 0.5) * 3.8,
                  1.2 + Math.random() * 2.2,
                  (Math.random() - 0.5) * 2.8,
                  flashHigh ? 0xfef08a : 0x38bdf8,
                  0.45,
                  0.38,
                  3.2,
                  1.5,
                  false
                );
                act.smokeCooldown = 0.06;
              } else {
                act.smokeCooldown -= dt;
              }
            } else if (act.timer < 2.38) {
              // Stage 3 (1.55 - 2.38s): Bolt ends -> HERO IS 100% GOSONG HITAM, SPIKY HAIR, DIZZY & SMOKING!
              if (!act.paradeEncoreFired) {
                act.paradeEncoreFired = true;
                act.parts.setCharred(true);
                lr.boltGroup.visible = false;
                lr.shockRingMat.opacity = 0;
                lr.cloudFlashMat.opacity = 0;
                spawnSmokePuff(STUDENT_DESK_POS.x, 1.4, STUDENT_DESK_POS.z, 6, 0.26, 0x334155);
              }
              const dazeT = act.timer - 1.55;
              lr.cloudGroup.scale.setScalar(Math.max(0.01, 1.12 - dazeT * 1.4));
              act.parts.root.rotation.y = -0.45 + Math.sin(dazeT * 5) * 0.22;
              act.parts.bodyGroup.position.y = 0;
              act.parts.bodyGroup.rotation.z = Math.sin(dazeT * 11) * 0.14;
              act.parts.leftArm.rotation.set(0.3, 0, 0.35);
              act.parts.rightArm.rotation.set(0.3, 0, -0.35);
              if (act.smokeCooldown <= 0) {
                spawnSmokePuff(STUDENT_DESK_POS.x, 1.65, STUDENT_DESK_POS.z, 3, 0.24, 0x334155);
                act.smokeCooldown = 0.11;
              } else {
                act.smokeCooldown -= dt;
              }
            } else if (act.timer < 3.55) {
              // Stage 4 (2.38 - 3.55s): Soot-black charred hero stumbles & sprints off trailing dark smoke!
              const runT = act.timer - 2.38;
              act.parts.root.position.x = STUDENT_DESK_POS.x + runT * 6.8;
              act.parts.root.rotation.y = Math.PI / 2;
              act.parts.leftLeg.rotation.x = Math.sin(runT * 26) * 0.85;
              act.parts.rightLeg.rotation.x = -Math.sin(runT * 26) * 0.85;
              act.parts.bodyGroup.position.y = Math.abs(Math.sin(runT * 26)) * 0.22;
              act.parts.bodyGroup.rotation.z = Math.sin(runT * 18) * 0.1;
              if (act.smokeCooldown <= 0) {
                spawnSmokePuff(act.parts.root.position.x - 0.2, 1.45, STUDENT_DESK_POS.z, 2, 0.22, 0x475569);
                act.smokeCooldown = 0.09;
              } else {
                act.smokeCooldown -= dt;
              }
            } else {
              lr.group.visible = false;
              lr.boltGroup.visible = false;
              lr.shockRingMat.opacity = 0;
              lr.cloudGroup.scale.setScalar(1);
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) emitStageSnapshot(null, "idle");
            }
          } else if (act.phase === "reject_kinton") {
            // === MAGICAL 3-STAGE DRAGON-BALL GOLDEN AWAN KINTON PICKUP ("FLY! ☁️") ===
            const kt = runtime.kintonRig;
            kt.auraRing.rotation.z += dt * 4.5;
            kt.tailGroup.rotation.y = Math.sin(act.timer * 10) * 0.18;

            if (act.timer < 0.85) {
              // Stage 1 (0.0 - 0.85s): Golden Awan Kinton sweeps gracefully from upper-right sky in an S-arc!
              const p = act.timer / 0.85;
              const ease = 1 - Math.pow(1 - p, 2.4);
              const arcDip = Math.sin(p * Math.PI) * 0.9;
              kt.group.position.set(
                THREE.MathUtils.lerp(5.6, STUDENT_DESK_POS.x, ease),
                THREE.MathUtils.lerp(5.8, 0.42, ease) - arcDip * 0.4,
                THREE.MathUtils.lerp(3.6, 2.25, ease)
              );
              kt.group.rotation.y = THREE.MathUtils.lerp(Math.PI, 0.25, ease);
              kt.group.rotation.z = Math.sin(p * Math.PI) * 0.25;

              // Student turns happily toward camera & arriving golden cloud!
              act.parts.root.rotation.y = THREE.MathUtils.lerp(Math.PI - 0.38, -0.35, ease);
              act.parts.setExpression("happy");

              if (act.smokeCooldown <= 0) {
                spawnGlowingSpark(
                  kt.group.position.x + (Math.random() - 0.5) * 0.5,
                  kt.group.position.y,
                  kt.group.position.z,
                  (Math.random() - 0.5) * 1.2,
                  0.6 + Math.random() * 0.8,
                  (Math.random() - 0.5) * 1.0,
                  0xfef08a,
                  0.52,
                  0.55,
                  1.2,
                  1.4,
                  false
                );
                act.smokeCooldown = 0.045;
              } else {
                act.smokeCooldown -= dt;
              }
            } else if (act.timer < 1.55) {
              // Stage 2 (0.85 - 1.55s): Joyful parabolic hop onto the golden cloud + wave goodbye facing camera!
              const hp = (act.timer - 0.85) / 0.7;
              kt.group.position.set(
                STUDENT_DESK_POS.x,
                0.42 + Math.sin(act.timer * 7) * 0.08,
                2.25
              );
              kt.group.rotation.set(0, 0.22, 0);

              if (!act.sceneBurstFired) {
                act.sceneBurstFired = true;
                spawnComicWord(runtime.flyTex, STUDENT_DESK_POS.x - 0.55, 2.65, 2.25);
                spawnSparkles(STUDENT_DESK_POS.x, 1.05, 2.25, true);
              }
              act.parts.folderMesh.visible = false;
              const ap = new THREE.Vector3();
              kt.passengerAnchor.getWorldPosition(ap);
              if (hp < 0.55) {
                const j = hp / 0.55;
                act.parts.root.position.set(
                  THREE.MathUtils.lerp(STUDENT_DESK_POS.x, ap.x, j),
                  THREE.MathUtils.lerp(0, ap.y, j) + Math.sin(j * Math.PI) * 0.95,
                  THREE.MathUtils.lerp(STUDENT_DESK_POS.z, ap.z, j)
                );
                act.parts.root.rotation.y = -0.35;
              } else {
                // Perched proudly surfing on Awan Kinton waving to the crowd!
                act.parts.root.position.copy(ap);
                act.parts.root.rotation.y = -0.35 + Math.sin(act.timer * 10) * 0.25;
              }
              act.parts.leftArm.rotation.set(0, 0, 2.45 + Math.sin(act.timer * 14) * 0.22);
              act.parts.rightArm.rotation.set(0, 0, -2.45 - Math.cos(act.timer * 14) * 0.22);
              act.parts.setExpression("happy");
            } else if (act.timer < 3.65) {
              // Stage 3 (1.55 - 3.65s): Slight anticipation dip -> majestic golden spiral climb up the open left-center sky!
              const ft = act.timer - 1.55;
              const dip = ft < 0.16 ? -Math.sin((ft / 0.16) * Math.PI) * 0.25 : 0;
              const climb = Math.max(0, ft - 0.12);
              const swirlX = Math.sin(climb * 4.0) * 0.45;
              kt.group.position.set(
                STUDENT_DESK_POS.x - climb * 0.25 + swirlX,
                0.42 + dip + climb * climb * 3.1,
                2.25 - climb * 1.65
              );
              kt.group.rotation.y = 0.22 - climb * 0.5;
              kt.group.rotation.z = -0.18;

              const ap = new THREE.Vector3();
              kt.passengerAnchor.getWorldPosition(ap);
              act.parts.root.position.copy(ap);
              act.parts.root.rotation.y = -0.25 + climb * 2.2;
              act.parts.leftArm.rotation.set(0, 0, 2.5);
              act.parts.rightArm.rotation.set(0, 0, -2.5);

              if (act.smokeCooldown <= 0) {
                spawnGlowingSpark(
                  kt.group.position.x - 0.5,
                  kt.group.position.y - 0.15,
                  kt.group.position.z,
                  (Math.random() - 0.5) * 1.1,
                  -0.4,
                  (Math.random() - 0.5) * 1.1,
                  Math.random() < 0.5 ? 0xfef08a : 0xfacc15,
                  0.58,
                  0.65,
                  0.9,
                  1.5,
                  false
                );
                spawnSmokePuff(kt.group.position.x - 0.45, kt.group.position.y - 0.15, kt.group.position.z, 1, 0.17, 0xfef08a);
                act.smokeCooldown = 0.05;
              } else {
                act.smokeCooldown -= dt;
              }
              if (ft > 1.45) {
                const shrink = Math.max(0.08, 1 - (ft - 1.45) / 0.65);
                kt.group.scale.setScalar(shrink);
                act.parts.root.scale.setScalar(shrink);
              }
            } else {
              kt.group.visible = false;
              kt.group.scale.setScalar(1);
              kt.group.rotation.set(0, 0, 0);
              scene.remove(act.parts.root);
              disposeTextures(act.texturesToDispose);
              runtime.active = null;
              runtime.aiReply = null;
              runtime.aiReplySource = null;
              runtime.officerState = "idle";
              runtime.officerTimer = 0;
              if (runtime.pendingEvents.length === 0) emitStageSnapshot(null, "idle");
            }
          }
        }

        // Update Magic Pillars
        for (let i = transformPillars.length - 1; i >= 0; i--) {
          const tp = transformPillars[i];
          tp.age += dt;
          const t = tp.age / tp.maxAge;
          tp.group.position.y = 0.08 + THREE.MathUtils.smoothstep(t, 0.08, 0.6) * 2.6;
          tp.ringMesh.scale.setScalar(0.7 + t * 2.4);
          tp.ringMat.opacity = Math.max(0, (1 - t) * 0.9);
          tp.pillarMat.opacity =
            t < 0.35
              ? (t / 0.35) * 0.55
              : Math.max(0, (1 - (t - 0.35) / 0.65) * 0.55);
          if (tp.age >= tp.maxAge) {
            scene.remove(tp.group);
            tp.pillarMat.dispose();
            tp.ringMat.dispose();
            transformPillars.splice(i, 1);
          }
        }

        // Update Comic POW!/KICK!
        for (let i = powEffects.length - 1; i >= 0; i--) {
          const pe = powEffects[i];
          pe.age += dt;
          const t = pe.age / pe.maxAge;
          const sc =
            t < 0.18
              ? THREE.MathUtils.lerp(0.4, 1.65, t / 0.18)
              : 1.65 + Math.sin(pe.age * 30) * 0.1;
          pe.sprite.scale.set(sc, sc, 1);
          pe.sprite.position.y += dt * 0.45;
          (pe.sprite.material as THREE.SpriteMaterial).opacity =
            t > 0.55 ? Math.max(0, 1 - (t - 0.55) / 0.45) : 1;
          if (pe.age >= pe.maxAge) {
            scene.remove(pe.sprite);
            (pe.sprite.material as THREE.SpriteMaterial).dispose();
            powEffects.splice(i, 1);
          }
        }

        // Update Floating Particles, Papers, Firework Willow Sparks & Cold-Sparkler Fountains
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.age += dt;
          if (p.drag) {
            const damp = Math.max(0, 1 - p.drag * dt);
            p.vx *= damp;
            p.vy *= damp;
            p.vz *= damp;
          }
          if (p.gravity) p.vy -= p.gravity * dt;
          p.mesh.position.x += (p.vx + (p.drag ? 0 : Math.sin(elapsed * 4 + i) * 0.2)) * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.y += p.rotSpeed * dt;
          p.mesh.rotation.x += p.rotSpeed * 0.4 * dt;

          const remain = 1 - p.age / p.maxAge;
          const bScale = p.baseScale ?? 1;
          const fadeSc = remain < 0.32 ? Math.max(0.01, remain / 0.32) : 1;
          if (p.twinkle) {
            const flicker = 0.72 + Math.abs(Math.sin(elapsed * 26 + i * 2.1)) * 0.55;
            p.mesh.scale.setScalar(Math.max(0.01, bScale * fadeSc * flicker));
          } else if (remain < 0.28) {
            p.mesh.scale.setScalar(Math.max(0.01, bScale * (remain / 0.28)));
          }
          if (p.age >= p.maxAge) {
            scene.remove(p.mesh);
            (p.mesh.material as THREE.Material).dispose();
            particles.splice(i, 1);
          }
        }

        // Update Gift Trophy / Rose / Confetti Rain
        for (let i = rainItems.length - 1; i >= 0; i--) {
          const item = rainItems[i];
          item.age += dt;
          item.vy -= 13.0 * dt;
          item.obj.position.x += item.vx * dt;
          item.obj.position.y += item.vy * dt;
          item.obj.position.z += item.vz * dt;
          item.obj.rotation.x += item.rx * dt;
          item.obj.rotation.y += item.ry * dt;
          item.obj.rotation.z += item.rz * dt;

          if (item.obj.position.y <= 0.16 && item.vy < 0) {
            item.obj.position.y = 0.16;
            item.vy = -item.vy * 0.52;
            item.vx *= 0.82;
            item.vz *= 0.82;
            if (Math.abs(item.vy) < 0.65) {
              item.vy = 0;
              item.rx = 0;
              item.rz = 0;
            }
          }
          const remain = item.maxAge - item.age;
          if (remain < 0.65) {
            item.obj.scale.setScalar(Math.max(0.01, remain / 0.65));
          }
          if (item.age >= item.maxAge) {
            scene.remove(item.obj);
            rainItems.splice(i, 1);
          }
        }

        campus.sky.position.copy(camera.position);
        campus.contacts.begin();
        if (act) campus.contacts.add(act.parts.root.position, act.parts.bodyGroup.position.y);
        for (const c of runtime.crowd) campus.contacts.add(c.parts.root.position, c.parts.bodyGroup.position.y);
        campus.contacts.finish();
        renderer.render(scene, camera);
        if (playing && playing.action === "solo"){
          const id=playing.members[0].id;
          if(act?.event.id===id && act.parts.root.visible && !renderer.getContext().isContextLost()){
            const point=act.parts.head.getWorldPosition(projection).project(camera);
            if (Math.abs(point.x)<0.91 && Math.abs(point.y)<0.82 && Math.abs(point.z)<1)
              visibleTime+=rawDt;
          }
          if(!runtime.active && !pendingEvents.length){
            report?.(visibleTime>=0.65 ? [id] : []);
            report=null;
            playing=null;
          }
        }
      };

      animId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(animId);
        resizeObserver.disconnect();
        runtime.clearEntities();
        runtime.redCarpetRig.dispose();
        runtime.followVipRig.dispose();
        runtime.heliRig.dispose();
        runtime.guruBkRig.dispose();
        runtime.ojolRig.dispose();
        runtime.ambulanceRig.dispose();
        playRef.current = null;
        runtimeRef.current = null;
        heartGeo.dispose();
        starGeo.dispose();
        sparkOrbGeo.dispose();
        nightStarsGeo.dispose();
        nightStarsMat.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        fwFlashTex.dispose();
        fwSparkTex.dispose();
        campus.dispose();
        paving.dispose();
        walkway.dispose();
        toonMap.dispose();
        flagTex.dispose();
        powTex.dispose();
        kickTex.dispose();
        boomTex.dispose();
        ojolTex.dispose();
        zzztTex.dispose();
        awasTex.dispose();
        flyTex.dispose();
        sultanTex.dispose();
        for (const t of alumniBubbleTexCache.values()) t.dispose();
        alumniBubbleTexCache.clear();
        renderer.dispose();
      };
    }, []);

    return (
      <div
        ref={containerRef}
        className={className ?? "h-full w-full overflow-hidden"}
      />
    );
  }
);
