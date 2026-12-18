// Core domain types matching the WordPress REST API shapes

export interface Character {
  id: number;
  name: string;
  status: string;
  created_at: string;
  updated_at: string;
  description: string;
  model_attachment_id: number;
  model_url: string;
  model_mime: string;
  /** Sanitized SVG for 2D puppets (0 / '' when none). */
  svg_attachment_id: number;
  svg_url: string;
  /** 2d = SVG puppet, 3d = GLB/glTF, image = still picture, none = nothing uploaded. */
  render_mode: 'none' | 'image' | '2d' | '3d';
  thumbnail_url: string;
  accent_color: string;
  tags: string[];
  animations: string[];
}

export interface Background {
  id: number;
  name: string;
  status: string;
  created_at: string;
  updated_at: string;
  description: string;
  attachment_id: number;
  attachment_url: string;
  kind: 'image' | 'svg' | 'model' | '';
  thumbnail_url: string;
  tags: string[];
  camera_default: CameraSettings;
}

export interface Animation {
  id: number;
  name: string;
  animation_id: string;
  clip_name: string;
  duration: number;
  category: AnimationCategory;
  loop: boolean;
  character_ids: number[];
  characters: { id: number; name: string }[];
  is_universal: boolean;
}

export type AnimationCategory =
  | 'idle'
  | 'walk'
  | 'run'
  | 'talk'
  | 'gesture'
  | 'emote'
  | 'action'
  | 'custom';

export interface Episode {
  id: number;
  name: string;
  status: string;
  created_at: string;
  updated_at: string;
  story_text: string;
  character_ids: number[];
  background_ids: number[];
  planner_source: string;
  planned_at: string;
  episode_status: 'draft' | 'planned' | 'ready';
  scene_count: number;
  total_duration: number;
  characters: Character[];
  backgrounds: Background[];
}

export interface SceneCharacter {
  character_id: number;
  name: string;
  animation_id: string;
  animation_name: string;
  position: [number, number, number];
  scale: number;
}

export interface DialogueLine {
  character_id: number;
  text: string;
}

export interface CameraSettings {
  type: 'wide' | 'front' | 'close' | 'side' | 'top' | 'custom';
  position: [number, number, number];
  target: [number, number, number];
  zoom: number;
}

export interface Scene {
  id: number;
  name: string;
  episode_id: number;
  scene_number: number;
  title: string;
  duration: number;
  background_id: number;
  characters: SceneCharacter[];
  dialogue: DialogueLine[];
  camera: CameraSettings;
  transition: 'none' | 'fade' | 'slide' | 'zoom';
  sfx: string[];
}

export interface ValidationIssue {
  scene: number;
  level: 'error' | 'warning';
  code: string;
  message: string;
}

export interface PlanResult {
  episode_id: number;
  source: 'ai' | 'fallback';
  scenes: Partial<Scene>[];
  validation: ValidationIssue[];
  saved?: boolean;
}

export interface RenderJob {
  id: number;
  episode_id: number;
  status: 'not_configured' | 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  output_url: string;
  error: string;
  created_at: string;
}

export interface ApiList<T> {
  ok: boolean;
  data: T[];
  total: number;
  total_pages: number;
}

export interface ApiItem<T> {
  ok: boolean;
  data: T;
}

export interface HealthResponse {
  ok: boolean;
  data: {
    status: string;
    plugin: string;
    version: string;
    wp: string;
    time: string;
    ai_configured: boolean;
    render_worker_configured: boolean;
    svg_converter_configured?: boolean;
  };
}

export interface UploadedAsset {
  id: number;
  url: string;
  mime: string;
  kind: 'model' | 'image' | 'svg';
  thumbnail_url: string;
}

export interface SvgJob {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  source_attachment_id: number;
  target: 'character' | 'background';
  error: string;
  created_at: string;
  updated_at: string;
  result: null | {
    attachment_id: number;
    url: string;
    elements: number;
    layers: string[];
    bytes: number;
  };
}
