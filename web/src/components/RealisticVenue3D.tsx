import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Booth, ComputedRoute, ExpoEvent } from '../types/expo';
import type { LiveUserPose } from './MapTwin';

export type CameraViewMode = 'overview' | 'street';

interface RealisticVenue3DProps {
  event: ExpoEvent;
  selectedBoothId: string | null;
  highlightedBoothIds: Set<string> | null;
  route: ComputedRoute | null;
  viewMode: CameraViewMode;
  liveUserPose: LiveUserPose | null;
  cameraTargetBooth: Booth | null;
  onSelectBooth: (booth: Booth) => void;
}

function createSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.45, '#93c5fd');
  grad.addColorStop(0.75, '#dbeafe');
  grad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNameboardTexture(booth: Booth): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = booth.accentColor;
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 118, 512, 10);

  ctx.fillStyle = booth.accentColor;
  ctx.fillRect(18, 34, 96, 62);
  ctx.fillStyle = '#020617';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(booth.id, 66, 66);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(booth.companyName.slice(0, 22), 132, 58);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px sans-serif';
  ctx.fillText(booth.category, 132, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEntranceBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 1016, 152);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUT-BIX EXPO 2026 — MAIN ENTRANCE', 512, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(50, 30);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function boothFacingRotation(booth: Booth): number {
  const cx = (booth.bounds.minX + booth.bounds.maxX) / 2;
  const cy = (booth.bounds.minY + booth.bounds.maxY) / 2;
  const dx = booth.doorX - cx;
  const dy = booth.doorY - cy;
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy < 0 ? 0 : Math.PI;
  }
  return dx > 0 ? Math.PI / 2 : -Math.PI / 2;
}

function CitySkyAndSkyline() {
  const skyTex = useMemo(() => createSkyDomeTexture(), []);
  const buildings = useMemo(
    () => [
      { x: -35, z: -90, w: 18, h: 38, d: 18, c: '#94a3b8' },
      { x: -10, z: -105, w: 22, h: 56, d: 20, c: '#cbd5e1' },
      { x: 25, z: -98, w: 20, h: 48, d: 18, c: '#94a3b8' },
      { x: 60, z: -108, w: 24, h: 64, d: 22, c: '#cbd5e1' },
      { x: 95, z: -95, w: 18, h: 42, d: 18, c: '#94a3b8' },
      { x: 130, z: -90, w: 22, h: 52, d: 20, c: '#cbd5e1' },
      { x: -38, z: -20, w: 18, h: 34, d: 24, c: '#cbd5e1' },
      { x: 135, z: -25, w: 20, h: 44, d: 24, c: '#94a3b8' },
    ],
    []
  );

  return (
    <group>
      {/* Daylight Sky Dome */}
      <mesh>
        <sphereGeometry args={[210, 32, 24]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} />
      </mesh>

      {/* Surrounding Urban Ground */}
      <mesh position={[50, -0.08, -30]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[420, 420]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
      </mesh>

      {/* Distant City Skyline Silhouette */}
      {buildings.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2 - 0.1, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={b.c} roughness={0.7} metalness={0.15} />
        </mesh>
      ))}
    </group>
  );
}

interface BoothMeshProps {
  booth: Booth;
  isSelected: boolean;
  isDimmed: boolean;
  onSelect: (booth: Booth) => void;
}

function BoothMesh({ booth, isSelected, isDimmed, onSelect }: BoothMeshProps) {
  const w = booth.bounds.maxX - booth.bounds.minX;
  const d = booth.bounds.maxY - booth.bounds.minY;
  const h = booth.heightMeters;
  const cx = (booth.bounds.minX + booth.bounds.maxX) / 2;
  const cz = -((booth.bounds.minY + booth.bounds.maxY) / 2);
  const rotY = boothFacingRotation(booth);
  const isSponsor = booth.tier === 'Sponsor';

  const nameboardTex = useMemo(() => createNameboardTexture(booth), [booth]);
  const wallColor = isSelected ? '#22d3ee' : isDimmed ? '#94a3b8' : '#f8fafc';
  const accent = isDimmed ? '#64748b' : booth.accentColor;

  return (
    <group
      position={[cx, 0, cz]}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(booth);
      }}
    >
      {/* Carpeted Booth Floor */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[w, 0.08, d]} />
        <meshStandardMaterial color={accent} roughness={0.7} metalness={0.05} opacity={isDimmed ? 0.4 : 0.92} transparent />
      </mesh>

      {/* Back & Side Walls */}
      <mesh position={[0, h / 2, -d / 2 + 0.08]} castShadow receiveShadow>
        <boxGeometry args={[w, h, 0.14]} />
        <meshStandardMaterial color={wallColor} roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[-w / 2 + 0.08, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, h, d]} />
        <meshStandardMaterial color={wallColor} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[w / 2 - 0.08, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, h, d]} />
        <meshStandardMaterial color={wallColor} roughness={0.4} metalness={0.1} />
      </mesh>

      {/* Metallic Front Pillars */}
      <mesh position={[-w / 2 + 0.1, h / 2, d / 2 - 0.1]} castShadow>
        <boxGeometry args={[0.16, h, 0.16]} />
        <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[w / 2 - 0.1, h / 2, d / 2 - 0.1]} castShadow>
        <boxGeometry args={[0.16, h, 0.16]} />
        <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Overhead 3D Fascia Nameboard */}
      <mesh position={[0, h - 0.35, d / 2 - 0.06]} castShadow>
        <boxGeometry args={[w, 0.7, 0.18]} />
        <meshStandardMaterial map={nameboardTex} emissive="#ffffff" emissiveMap={nameboardTex} emissiveIntensity={0.25} roughness={0.3} />
      </mesh>

      {/* Reception Counter + Display Screen */}
      <mesh position={[0, 0.5, d / 2 - 0.7]} castShadow receiveShadow>
        <boxGeometry args={[Math.min(1.8, w * 0.55), 0.95, 0.5]} />
        <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.4} />
      </mesh>
      <mesh position={[0, 1.55, -d / 2 + 0.2]} castShadow>
        <boxGeometry args={[Math.min(1.8, w * 0.5), 1.0, 0.06]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.4} />
      </mesh>

      {/* Sponsor Double-Deck Tower */}
      {isSponsor && (
        <mesh position={[0, h + 0.6, 0]} castShadow>
          <boxGeometry args={[w * 0.65, 1.1, d * 0.65]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.2} roughness={0.3} metalness={0.45} />
        </mesh>
      )}

      {isSelected && (
        <Html position={[0, h + (isSponsor ? 1.6 : 0.7), 0]} center distanceFactor={24}>
          <div className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-cyan-400 text-[11px] font-mono text-cyan-300 whitespace-nowrap shadow-xl pointer-events-none">
            {booth.id} · {w.toFixed(1)}m × {d.toFixed(1)}m × {h.toFixed(1)}m
          </div>
        </Html>
      )}
    </group>
  );
}

function VenueArchitecture({ event }: { event: ExpoEvent }) {
  const floorTex = useMemo(() => createFloorGridTexture(), []);
  const bannerTex = useMemo(() => createEntranceBannerTexture(), []);

  return (
    <group>
      {/* Bright Exhibition Hall Floor */}
      <mesh position={[event.hallWidthMeters / 2, -0.02, -event.hallDepthMeters / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[event.hallWidthMeters, event.hallDepthMeters]} />
        <meshStandardMaterial map={floorTex} roughness={0.55} metalness={0.1} />
      </mesh>

      {/* Roadways: Central Boulevard & Cross Aisles */}
      <mesh position={[50, 0.01, -30]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6, 56]} />
        <meshStandardMaterial color="#334155" roughness={0.75} />
      </mesh>
      <mesh position={[50, 0.02, -30]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.18, 54]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.3} />
      </mesh>

      {[4, 15, 30, 45].map((y) => (
        <mesh key={y} position={[50, 0.008, -y]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[92, 4]} />
          <meshStandardMaterial color="#475569" roughness={0.8} />
        </mesh>
      ))}

      {/* Main Entrance Archway at (50, 2) */}
      <group position={[50, 0, -2]}>
        <mesh position={[-4.5, 2.75, 0]} castShadow>
          <boxGeometry args={[0.6, 5.5, 0.8]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[4.5, 2.75, 0]} castShadow>
          <boxGeometry args={[0.6, 5.5, 0.8]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[0, 5.2, 0]} castShadow>
          <boxGeometry args={[9.6, 1.3, 0.9]} />
          <meshStandardMaterial map={bannerTex} emissive="#ffffff" emissiveMap={bannerTex} emissiveIntensity={0.25} />
        </mesh>
      </group>

      {/* Architectural Glass Perimeter Walls */}
      <mesh position={[50, 4.5, -60]}>
        <boxGeometry args={[100, 9, 0.3]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.35} roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh position={[0, 4.5, -30]}>
        <boxGeometry args={[0.3, 9, 60]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.35} roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh position={[100, 4.5, -30]}>
        <boxGeometry args={[0.3, 9, 60]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.35} roughness={0.1} metalness={0.2} />
      </mesh>

      {/* Overhead Ceiling Trusses */}
      {[12, 26, 40, 54].map((y) => (
        <mesh key={y} position={[50, 9.2, -y]}>
          <boxGeometry args={[96, 0.35, 0.45]} />
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function RouteRibbon({ route }: { route: ComputedRoute | null }) {
  const geometry = useMemo(() => {
    if (!route || route.meterPoints.length < 2) return null;
    const curvePts = route.meterPoints.map((p) => new THREE.Vector3(p.x, 0.1, -p.y));
    const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.05);
    return new THREE.TubeGeometry(curve, route.meterPoints.length * 10, 0.16, 8, false);
  }, [route]);

  if (!geometry) return null;

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={1.1} roughness={0.2} />
    </mesh>
  );
}

function GroundGpsIndicator({ pose }: { pose: LiveUserPose }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const s = 1 + 0.15 * Math.sin(clock.getElapsedTime() * 3.5);
      ringRef.current.scale.set(s, s, 1);
    }
  });

  const rad = (-pose.bearing * Math.PI) / 180;
  return (
    <group position={[pose.x, 0.06, -pose.y]}>
      {/* Pulsing GPS Accuracy Radius Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.35, 32]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.55} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 32]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.18} />
      </mesh>
      {/* Forward Compass Cone */}
      <mesh rotation={[-Math.PI / 2, 0, rad]} position={[0, 0.01, 0]}>
        <coneGeometry args={[0.45, 1.1, 3]} />
        <meshBasicMaterial color="#0284c7" />
      </mesh>
    </group>
  );
}

function CameraController({
  viewMode,
  liveUserPose,
  cameraTargetBooth,
}: {
  viewMode: CameraViewMode;
  liveUserPose: LiveUserPose | null;
  cameraTargetBooth: Booth | null;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const desiredPos = useRef(new THREE.Vector3(50, 38, 16));
  const desiredLook = useRef(new THREE.Vector3(50, 0, -28));
  const initialized = useRef(false);

  useEffect(() => {
    if (liveUserPose && liveUserPose.followCamera) {
      const rad = (liveUserPose.bearing * Math.PI) / 180;
      if (viewMode === 'street') {
        // Clean First-Person Phone Camera (no capsule blocking lens)
        desiredPos.current.set(liveUserPose.x, 1.7, -liveUserPose.y);
        desiredLook.current.set(
          liveUserPose.x + Math.sin(rad) * 12,
          1.6,
          -liveUserPose.y - Math.cos(rad) * 12
        );
      } else {
        desiredPos.current.set(
          liveUserPose.x - Math.sin(rad) * 8,
          9,
          -liveUserPose.y + Math.cos(rad) * 8
        );
        desiredLook.current.set(
          liveUserPose.x + Math.sin(rad) * 10,
          1.0,
          -liveUserPose.y - Math.cos(rad) * 10
        );
      }
      return;
    }

    if (cameraTargetBooth && viewMode === 'street') {
      const cx = (cameraTargetBooth.bounds.minX + cameraTargetBooth.bounds.maxX) / 2;
      const cy = (cameraTargetBooth.bounds.minY + cameraTargetBooth.bounds.maxY) / 2;
      const dx = cameraTargetBooth.doorX - cx;
      const dy = cameraTargetBooth.doorY - cy;
      const len = Math.hypot(dx, dy) || 1;
      const standX = cameraTargetBooth.doorX + (dx / len) * 2.4;
      const standY = cameraTargetBooth.doorY + (dy / len) * 2.4;
      desiredPos.current.set(standX, 1.7, -standY);
      desiredLook.current.set(cx, 1.7, -cy);
      return;
    }

    if (viewMode === 'street') {
      desiredPos.current.set(50, 1.7, -4);
      desiredLook.current.set(50, 1.7, -25);
    } else {
      desiredPos.current.set(50, 38, 18);
      desiredLook.current.set(50, 0, -28);
    }
  }, [viewMode, liveUserPose, cameraTargetBooth]);

  useFrame((_, delta) => {
    if (!initialized.current) {
      camera.position.copy(desiredPos.current);
      controlsRef.current?.target.copy(desiredLook.current);
      initialized.current = true;
      return;
    }

    const alpha = Math.min(1, delta * 4.5);
    if (liveUserPose?.followCamera || viewMode === 'street') {
      camera.position.lerp(desiredPos.current, alpha);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredLook.current, alpha);
        controlsRef.current.update();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.02}
      minDistance={1.5}
      maxDistance={95}
    />
  );
}

export function RealisticVenue3D({
  event,
  selectedBoothId,
  highlightedBoothIds,
  route,
  viewMode,
  liveUserPose,
  cameraTargetBooth,
  onSelectBooth,
}: RealisticVenue3DProps) {
  return (
    <div className="w-full h-full bg-sky-100">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 55, near: 0.2, far: 300, position: [50, 38, 18] }}
      >
        <fog attach="fog" args={['#dbeafe', 85, 200]} />

        <hemisphereLight args={['#e0f2fe', '#cbd5e1', 0.95]} />
        <directionalLight
          position={[45, 65, 30]}
          intensity={1.45}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-65}
          shadow-camera-right={65}
          shadow-camera-top={65}
          shadow-camera-bottom={-65}
        />

        <CitySkyAndSkyline />
        <VenueArchitecture event={event} />

        {event.booths.map((booth) => (
          <BoothMesh
            key={booth.id}
            booth={booth}
            isSelected={booth.id === selectedBoothId}
            isDimmed={highlightedBoothIds ? !highlightedBoothIds.has(booth.id) : false}
            onSelect={onSelectBooth}
          />
        ))}

        <RouteRibbon route={route} />

        {/* Ground GPS accuracy ring in Street Mode; 3D avatar only in Bird's-Eye Overview */}
        {liveUserPose && (
          viewMode === 'street' ? (
            <GroundGpsIndicator pose={liveUserPose} />
          ) : (
            <group>
              <GroundGpsIndicator pose={liveUserPose} />
              <mesh position={[liveUserPose.x, 0.9, -liveUserPose.y]} castShadow>
                <capsuleGeometry args={[0.25, 1.0, 8, 16]} />
                <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={0.4} />
              </mesh>
            </group>
          )
        )}

        <CameraController
          viewMode={viewMode}
          liveUserPose={liveUserPose}
          cameraTargetBooth={cameraTargetBooth}
        />
      </Canvas>
    </div>
  );
}
