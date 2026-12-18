'use client';

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Clone, OrbitControls, useAnimations, useGLTF } from '@react-three/drei';
import { Box3, Vector3, type Group } from 'three';
import { assetUrl } from '@/lib/assets';
import { pickClip } from '@/lib/motion';

export interface Model3DProps {
  /** WordPress upload URL of a GLB/glTF. */
  url: string;
  /** Registered animation id (or clip name) to play. */
  animation?: string;
  /** Registered `clip_name` for the animation, when different from its id. */
  clipName?: string;
  /** Orbit with the mouse (character library preview). */
  interactive?: boolean;
  /** Reports the clips found in the file, and which one matched `animation` (null = none). */
  onClips?: (clips: string[], playing: string | null) => void;
  className?: string;
}

class ModelErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="w-full h-full flex items-center justify-center text-amber-300 text-xs text-center p-2">
          تعذّر تحميل النموذج ثلاثي الأبعاد
        </div>
      );
    }
    return this.props.children;
  }
}

const TARGET_HEIGHT = 2;

function Rig({ url, animation, clipName, onClips }: Pick<Model3DProps, 'animation' | 'clipName' | 'onClips'> & { url: string }) {
  const gltf = useGLTF(url);
  const group = useRef<Group>(null);
  const { actions, names } = useAnimations(gltf.animations, group);

  // Fit any model to the same height and stand it on the floor, centered.
  const fit = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const scale = size.y > 0 ? TARGET_HEIGHT / size.y : 1;
    return { scale, offset: [-center.x * scale, -box.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [gltf.scene]);

  const clip = useMemo(() => pickClip(names, animation, clipName), [names, animation, clipName]);

  useEffect(() => {
    onClips?.(names, clip);
  }, [names, clip, onClips]);

  useEffect(() => {
    if (!clip) return;
    const action = actions[clip];
    action?.reset().fadeIn(0.2).play();
    return () => {
      action?.fadeOut(0.2);
    };
  }, [actions, clip]);

  return (
    <group position={fit.offset} scale={fit.scale}>
      <group ref={group}>
        <Clone object={gltf.scene} />
      </group>
    </group>
  );
}

/** Transparent R3F canvas showing one GLB character. Load via the lazy wrapper. */
export function Model3D({ url, animation, clipName, interactive = false, onClips, className }: Model3DProps) {
  const src = assetUrl(url);
  if (!src) {
    return <div className={className}>لا يوجد نموذج</div>;
  }
  return (
    <div className={className}>
      <ModelErrorBoundary>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 1.1, 4.8], fov: 32 }}
          gl={{ alpha: true, antialias: true }}
          // Models are fitted to 2 units tall standing on y=0: aim at their middle.
          onCreated={({ camera }) => camera.lookAt(0, 1, 0)}
        >
          <ambientLight intensity={1.1} />
          <directionalLight position={[3, 5, 4]} intensity={2.2} />
          <directionalLight position={[-4, 2, -3]} intensity={0.7} />
          <Suspense fallback={null}>
            <Rig url={src} animation={animation} clipName={clipName} onClips={onClips} />
          </Suspense>
          {interactive && (
            <OrbitControls enablePan={false} target={[0, 1, 0]} minDistance={2.5} maxDistance={8} maxPolarAngle={Math.PI / 2 + 0.2} />
          )}
        </Canvas>
      </ModelErrorBoundary>
    </div>
  );
}
