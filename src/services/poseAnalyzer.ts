import {
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import { EXERCISES } from "../data/exercises";
import type {
  AnalysisProgress,
  AssessmentStatus,
  CapturedPoseFrame,
  ExerciseId,
  FrameMeasurement,
  MovementCheckResult,
  PoseAnalysisResult,
  PrototypeThresholds,
} from "../types/physio";

// MediaPipe Pose 33-landmark indices
const LM = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

const LANDMARK_NAMES: Record<number, string> = {
  11: "Left Shoulder",
  12: "Right Shoulder",
  13: "Left Elbow",
  14: "Right Elbow",
  15: "Left Wrist",
  16: "Right Wrist",
  23: "Left Hip",
  24: "Right Hip",
  25: "Left Knee",
  26: "Right Knee",
  27: "Left Ankle",
  28: "Right Ankle",
  29: "Left Heel",
  30: "Right Heel",
  31: "Left Foot Index",
  32: "Right Foot Index",
};

// Standard full-body pose connections for skeletal visualization
const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [27, 29],
  [27, 31],
  [29, 31],
  [24, 26],
  [26, 28],
  [28, 30],
  [28, 32],
  [30, 32],
];

let cachedLandmarker: PoseLandmarker | null = null;
let landmarkerPromise: Promise<PoseLandmarker> | null = null;

async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (cachedLandmarker) {
    return cachedLandmarker;
  }
  if (landmarkerPromise) {
    return landmarkerPromise;
  }

  landmarkerPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    try {
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/mediapipe/pose_landmarker_lite.task",
          delegate: "GPU",
        },
        runningMode: "IMAGE",
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
      cachedLandmarker = landmarker;
      return landmarker;
    } catch {
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/mediapipe/pose_landmarker_lite.task",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
      cachedLandmarker = landmarker;
      return landmarker;
    }
  })().catch((err) => {
    landmarkerPromise = null;
    throw err;
  });

  return landmarkerPromise;
}

function getVisibility(lm: NormalizedLandmark | undefined): number {
  if (!lm) return 0;
  return typeof lm.visibility === "number" ? lm.visibility : 1;
}

function angleDeg2D(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark,
  aspectRatio: number
): number {
  const bax = (a.x - b.x) * aspectRatio;
  const bay = a.y - b.y;
  const bcx = (c.x - b.x) * aspectRatio;
  const bcy = c.y - b.y;

  const magBA = Math.hypot(bax, bay);
  const magBC = Math.hypot(bcx, bcy);
  if (magBA < 1e-5 || magBC < 1e-5) {
    return 0;
  }

  const cosTheta = Math.max(-1, Math.min(1, (bax * bcx + bay * bcy) / (magBA * magBC)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

function segmentAngleFromVerticalDeg(
  origin: NormalizedLandmark,
  target: NormalizedLandmark,
  aspectRatio: number
): number {
  const dx = (target.x - origin.x) * aspectRatio;
  const dy = target.y - origin.y;
  return (Math.atan2(dx, Math.abs(dy) < 1e-4 ? 1e-4 : dy) * 180) / Math.PI;
}

function lineTiltFromHorizontalDeg(
  leftPt: NormalizedLandmark,
  rightPt: NormalizedLandmark,
  aspectRatio: number
): number {
  const dx = (rightPt.x - leftPt.x) * aspectRatio;
  const dy = rightPt.y - leftPt.y;
  if (Math.hypot(dx, dy) < 1e-5) return 0;
  const raw = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Normalize tilt around horizontal regardless of left/right orientation
  let normalized = Math.abs(raw);
  if (normalized > 90) normalized = 180 - normalized;
  return normalized;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

interface RawSampledFrame {
  timestampSec: number;
  landmarks: NormalizedLandmark[] | null;
  imageDataUrl: string;
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
      window.clearTimeout(timer);
    };
    const onSeeked = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Failed while decoding a video frame."));
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    }, 2500);

    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);
    if (Math.abs(video.currentTime - timeSec) < 0.002) {
      settled = true;
      cleanup();
      resolve();
      return;
    }
    video.currentTime = timeSec;
  });
}

function loadVideoMetadata(video: HTMLVideoElement, objectUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("error", onError);
      window.clearTimeout(timer);
    };
    const onReady = () => {
      cleanup();
      if (!Number.isFinite(video.duration) || video.duration <= 0 || video.videoWidth <= 0) {
        reject(new Error("The selected video has invalid duration or dimensions."));
        return;
      }
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(
        new Error(
          "This video could not be decoded by your browser. Try an H.264 MP4 or WebM file."
        )
      );
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Timed out waiting for the browser to decode the video."));
    }, 10000);

    video.addEventListener("loadeddata", onReady);
    video.addEventListener("error", onError);
    video.src = objectUrl;
    video.load();
  });
}

function getHighlightedJoints(
  exerciseId: ExerciseId,
  activeSide: "left" | "right" | "bilateral" | "unknown"
): Set<number> {
  const isLeft = activeSide === "left";
  switch (exerciseId) {
    case "quadriceps_sets":
      return new Set(
        isLeft
          ? [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE]
          : [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE]
      );
    case "shoulder_external_rotation":
      return new Set(
        isLeft
          ? [LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST]
          : [LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST]
      );
    case "ankle_dorsiflexion_circles":
      return new Set(
        isLeft
          ? [LM.LEFT_KNEE, LM.LEFT_ANKLE, LM.LEFT_HEEL, LM.LEFT_FOOT_INDEX]
          : [LM.RIGHT_KNEE, LM.RIGHT_ANKLE, LM.RIGHT_HEEL, LM.RIGHT_FOOT_INDEX]
      );
    case "seated_hip_abduction":
      return new Set([
        LM.LEFT_SHOULDER,
        LM.RIGHT_SHOULDER,
        LM.LEFT_HIP,
        LM.RIGHT_HIP,
        LM.LEFT_KNEE,
        LM.RIGHT_KNEE,
        LM.LEFT_ANKLE,
        LM.RIGHT_ANKLE,
      ]);
  }
}

async function renderAnnotatedFrame(
  sourceDataUrl: string,
  landmarks: NormalizedLandmark[] | null,
  highlightedIndices: Set<number>,
  minVisibility: number,
  overlayCaption: string
): Promise<string> {
  const img = new Image();
  img.src = sourceDataUrl;
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || 640;
  canvas.height = img.naturalHeight || 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return sourceDataUrl;

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  if (landmarks && landmarks.length >= 33) {
    // Draw skeleton connections
    for (const [startIdx, endIdx] of POSE_CONNECTIONS) {
      const p1 = landmarks[startIdx];
      const p2 = landmarks[endIdx];
      if (!p1 || !p2) continue;
      if (getVisibility(p1) < minVisibility * 0.8 || getVisibility(p2) < minVisibility * 0.8) {
        continue;
      }

      const isFocusSegment =
        highlightedIndices.has(startIdx) && highlightedIndices.has(endIdx);

      ctx.beginPath();
      ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
      ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
      ctx.strokeStyle = isFocusSegment ? "#14B8A6" : "rgba(226, 232, 240, 0.72)";
      ctx.lineWidth = isFocusSegment ? Math.max(3.5, canvas.width * 0.006) : Math.max(1.8, canvas.width * 0.003);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // Draw landmark points
    for (let idx = 0; idx < landmarks.length; idx++) {
      const pt = landmarks[idx];
      if (!pt || getVisibility(pt) < minVisibility * 0.8) continue;

      const isFocus = highlightedIndices.has(idx);
      const radius = isFocus ? Math.max(5, canvas.width * 0.0085) : Math.max(2.8, canvas.width * 0.0045);

      ctx.beginPath();
      ctx.arc(pt.x * canvas.width, pt.y * canvas.height, radius, 0, Math.PI * 2);
      ctx.fillStyle = isFocus ? "#0284C7" : "#F8FAFC";
      ctx.fill();
      ctx.lineWidth = isFocus ? 2 : 1;
      ctx.strokeStyle = isFocus ? "#FFFFFF" : "#0F172A";
      ctx.stroke();
    }
  }

  // Subtle dark HUD strip at top-left for timestamp & metric readout
  const fontSize = Math.max(12, Math.round(canvas.width * 0.022));
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  const textMetrics = ctx.measureText(overlayCaption);
  const padX = 12;
  const padY = 8;
  const boxW = Math.min(canvas.width - 20, textMetrics.width + padX * 2);
  const boxH = fontSize + padY * 2;

  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.beginPath();
  ctx.roundRect(10, 10, boxW, boxH, 6);
  ctx.fill();

  ctx.fillStyle = "#F8FAFC";
  ctx.textBaseline = "middle";
  ctx.fillText(overlayCaption, 10 + padX, 10 + boxH / 2, boxW - padX * 2);

  return canvas.toDataURL("image/jpeg", 0.84);
}

function chooseBestSide(
  frames: RawSampledFrame[],
  leftIndices: number[],
  rightIndices: number[]
): "left" | "right" {
  let leftScore = 0;
  let rightScore = 0;

  for (const frame of frames) {
    if (!frame.landmarks) continue;
    for (const idx of leftIndices) {
      leftScore += getVisibility(frame.landmarks[idx]);
    }
    for (const idx of rightIndices) {
      rightScore += getVisibility(frame.landmarks[idx]);
    }
  }

  return leftScore >= rightScore ? "left" : "right";
}

function summarizeValues(values: Array<{ value: number; timestampSec: number }>) {
  if (values.length === 0) {
    return {
      min: null,
      max: null,
      rangeOfMotion: null,
      start: null,
      end: null,
      peakTimestampSec: null,
    };
  }
  let min = Infinity;
  let max = -Infinity;
  let peakTimestampSec = values[0].timestampSec;

  for (const item of values) {
    if (item.value < min) min = item.value;
    if (item.value > max) {
      max = item.value;
      peakTimestampSec = item.timestampSec;
    }
  }

  return {
    min: round1(min),
    max: round1(max),
    rangeOfMotion: round1(max - min),
    start: round1(values[0].value),
    end: round1(values[values.length - 1].value),
    peakTimestampSec: round2(peakTimestampSec),
  };
}

export async function analyzeExerciseVideo(
  file: File,
  objectUrl: string,
  exerciseId: ExerciseId,
  thresholds: PrototypeThresholds,
  onProgress: (progress: AnalysisProgress) => void
): Promise<PoseAnalysisResult> {
  const exerciseDef = EXERCISES.find((ex) => ex.id === exerciseId);
  if (!exerciseDef) {
    throw new Error("Unsupported exercise selected.");
  }

  onProgress({
    stage: "loading_model",
    currentFrame: 0,
    totalFrames: 0,
    timestampSec: 0,
    message: "Loading MediaPipe Pose Landmarker (33 body landmarks)...",
  });

  const landmarker = await getPoseLandmarker();

  onProgress({
    stage: "loading_video",
    currentFrame: 0,
    totalFrames: 0,
    timestampSec: 0,
    message: "Preparing local video decoder in browser...",
  });

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  await loadVideoMetadata(video, objectUrl);

  const duration = video.duration;
  const videoWidth = video.videoWidth;
  const videoHeight = video.videoHeight;
  const aspectRatio = videoWidth / videoHeight;

  // Controlled frame sampling: ~5 fps, bounded between 18 and 60 frames
  const totalFrames = Math.min(60, Math.max(18, Math.round(duration * 5)));
  const startOffset = Math.min(0.05, duration * 0.02);
  const endOffset = Math.max(startOffset, duration - Math.min(0.05, duration * 0.02));
  const step = totalFrames > 1 ? (endOffset - startOffset) / (totalFrames - 1) : 0;

  const canvas = document.createElement("canvas");
  const maxWidth = 720;
  const scale = videoWidth > maxWidth ? maxWidth / videoWidth : 1;
  canvas.width = Math.max(160, Math.round(videoWidth * scale));
  canvas.height = Math.max(120, Math.round(videoHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context for frame extraction.");
  }

  const rawFrames: RawSampledFrame[] = [];

  for (let i = 0; i < totalFrames; i++) {
    const t = round2(startOffset + i * step);
    onProgress({
      stage: "sampling_frames",
      currentFrame: i + 1,
      totalFrames,
      timestampSec: t,
      message: `Detecting body landmarks on frame ${i + 1} of ${totalFrames} (${t.toFixed(1)}s)...`,
    });

    await seekVideo(video, t);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const detection = landmarker.detect(canvas);
    const landmarks = detection.landmarks?.[0] ?? null;

    rawFrames.push({
      timestampSec: t,
      landmarks,
      imageDataUrl: canvas.toDataURL("image/jpeg", 0.78),
    });
  }

  // Evaluate exercise-specific landmarks and angles
  let activeSide: "left" | "right" | "bilateral" | "unknown" = "unknown";
  let requiredIndices: number[] = [];

  if (exerciseId === "quadriceps_sets") {
    activeSide = chooseBestSide(
      rawFrames,
      [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
      [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE]
    );
    requiredIndices =
      activeSide === "left"
        ? [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE]
        : [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE];
  } else if (exerciseId === "shoulder_external_rotation") {
    activeSide = chooseBestSide(
      rawFrames,
      [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST],
      [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST]
    );
    requiredIndices =
      activeSide === "left"
        ? [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST, LM.RIGHT_SHOULDER]
        : [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST, LM.LEFT_SHOULDER];
  } else if (exerciseId === "ankle_dorsiflexion_circles") {
    activeSide = chooseBestSide(
      rawFrames,
      [LM.LEFT_KNEE, LM.LEFT_ANKLE, LM.LEFT_FOOT_INDEX],
      [LM.RIGHT_KNEE, LM.RIGHT_ANKLE, LM.RIGHT_FOOT_INDEX]
    );
    requiredIndices =
      activeSide === "left"
        ? [LM.LEFT_KNEE, LM.LEFT_ANKLE, LM.LEFT_FOOT_INDEX]
        : [LM.RIGHT_KNEE, LM.RIGHT_ANKLE, LM.RIGHT_FOOT_INDEX];
  } else {
    activeSide = "bilateral";
    requiredIndices = [
      LM.LEFT_SHOULDER,
      LM.RIGHT_SHOULDER,
      LM.LEFT_HIP,
      LM.RIGHT_HIP,
      LM.LEFT_KNEE,
      LM.RIGHT_KNEE,
    ];
  }

  // Track which landmarks failed visibility most frequently
  const landmarkMissCounts = new Map<number, number>();
  for (const idx of requiredIndices) {
    landmarkMissCounts.set(idx, 0);
  }

  const timeSeries: FrameMeasurement[] = [];
  const validPrimarySeries: Array<{ value: number; timestampSec: number }> = [];
  const validSecondarySeries: Array<{ value: number; timestampSec: number }> = [];
  const auxPoints: Array<{ x: number; y: number }> = [];

  // Baseline anchors for drift calculations (from first valid frame)
  let baseHipY: number | null = null;
  let baseThighMidY: number | null = null;
  let baseElbowPos: { x: number; y: number } | null = null;
  let baseShoulderMidX: number | null = null;
  let hipAbductionSide: "left" | "right" | null = null;

  if (exerciseId === "seated_hip_abduction") {
    // Determine which leg exhibits greater lateral excursion across valid frames
    const leftXs: number[] = [];
    const rightXs: number[] = [];
    for (const rf of rawFrames) {
      if (!rf.landmarks) continue;
      const lk = rf.landmarks[LM.LEFT_KNEE];
      const rk = rf.landmarks[LM.RIGHT_KNEE];
      if (getVisibility(lk) >= thresholds.minLandmarkVisibility) leftXs.push(lk.x);
      if (getVisibility(rk) >= thresholds.minLandmarkVisibility) rightXs.push(rk.x);
    }
    const leftSpan = leftXs.length > 1 ? Math.max(...leftXs) - Math.min(...leftXs) : 0;
    const rightSpan = rightXs.length > 1 ? Math.max(...rightXs) - Math.min(...rightXs) : 0;
    hipAbductionSide = leftSpan >= rightSpan ? "left" : "right";
  }

  let totalVisibilityAccum = 0;
  let framesWithPose = 0;

  for (const rf of rawFrames) {
    if (!rf.landmarks || rf.landmarks.length < 33) {
      for (const idx of requiredIndices) {
        landmarkMissCounts.set(idx, (landmarkMissCounts.get(idx) ?? 0) + 1);
      }
      timeSeries.push({
        timestampSec: rf.timestampSec,
        trackingValid: false,
        avgVisibility: 0,
        primaryValue: null,
        secondaryValue: null,
        auxiliaryX: null,
        auxiliaryY: null,
        note: "No pose detected",
      });
      continue;
    }

    framesWithPose++;
    let frameVisSum = 0;
    let allRequiredVisible = true;

    for (const idx of requiredIndices) {
      const v = getVisibility(rf.landmarks[idx]);
      frameVisSum += v;
      if (v < thresholds.minLandmarkVisibility) {
        allRequiredVisible = false;
        landmarkMissCounts.set(idx, (landmarkMissCounts.get(idx) ?? 0) + 1);
      }
    }

    const avgVis = frameVisSum / requiredIndices.length;
    totalVisibilityAccum += avgVis;

    if (!allRequiredVisible) {
      timeSeries.push({
        timestampSec: rf.timestampSec,
        trackingValid: false,
        avgVisibility: round2(avgVis),
        primaryValue: null,
        secondaryValue: null,
        auxiliaryX: null,
        auxiliaryY: null,
        note: "Target landmark visibility below threshold",
      });
      continue;
    }

    let primaryVal: number | null = null;
    let secondaryVal: number | null = null;
    let auxX: number | null = null;
    let auxY: number | null = null;

    if (exerciseId === "quadriceps_sets") {
      const isLeft = activeSide === "left";
      const hip = rf.landmarks[isLeft ? LM.LEFT_HIP : LM.RIGHT_HIP];
      const knee = rf.landmarks[isLeft ? LM.LEFT_KNEE : LM.RIGHT_KNEE];
      const ankle = rf.landmarks[isLeft ? LM.LEFT_ANKLE : LM.RIGHT_ANKLE];

      primaryVal = round1(angleDeg2D(hip, knee, ankle, aspectRatio));
      const thighMidY = (hip.y + knee.y) / 2;
      if (baseHipY === null) baseHipY = hip.y;
      if (baseThighMidY === null) baseThighMidY = thighMidY;

      const hipShift = Math.abs(hip.y - baseHipY);
      const thighShift = Math.abs(thighMidY - baseThighMidY);
      secondaryVal = round1(Math.max(hipShift, thighShift) * 100);
    } else if (exerciseId === "shoulder_external_rotation") {
      const isLeft = activeSide === "left";
      const shoulder = rf.landmarks[isLeft ? LM.LEFT_SHOULDER : LM.RIGHT_SHOULDER];
      const oppShoulder = rf.landmarks[isLeft ? LM.RIGHT_SHOULDER : LM.LEFT_SHOULDER];
      const elbow = rf.landmarks[isLeft ? LM.LEFT_ELBOW : LM.RIGHT_ELBOW];
      const wrist = rf.landmarks[isLeft ? LM.LEFT_WRIST : LM.RIGHT_WRIST];

      // Forearm horizontal angle relative to vertical axis passing through elbow
      primaryVal = round1(segmentAngleFromVerticalDeg(elbow, wrist, aspectRatio));

      if (baseElbowPos === null) {
        baseElbowPos = { x: elbow.x * aspectRatio, y: elbow.y };
      }
      if (baseShoulderMidX === null) {
        baseShoulderMidX = ((shoulder.x + oppShoulder.x) / 2) * aspectRatio;
      }

      const currentShoulderMidX = ((shoulder.x + oppShoulder.x) / 2) * aspectRatio;
      const shoulderShiftX = currentShoulderMidX - baseShoulderMidX;
      const elbowDriftDist = Math.hypot(
        elbow.x * aspectRatio - shoulderShiftX - baseElbowPos.x,
        elbow.y - baseElbowPos.y
      );
      const shoulderTilt = lineTiltFromHorizontalDeg(
        rf.landmarks[LM.LEFT_SHOULDER],
        rf.landmarks[LM.RIGHT_SHOULDER],
        aspectRatio
      );
      secondaryVal = round1(Math.max(elbowDriftDist * 100, shoulderTilt * 0.5));
    } else if (exerciseId === "ankle_dorsiflexion_circles") {
      const isLeft = activeSide === "left";
      const knee = rf.landmarks[isLeft ? LM.LEFT_KNEE : LM.RIGHT_KNEE];
      const ankle = rf.landmarks[isLeft ? LM.LEFT_ANKLE : LM.RIGHT_ANKLE];
      const footIdx = rf.landmarks[isLeft ? LM.LEFT_FOOT_INDEX : LM.RIGHT_FOOT_INDEX];

      primaryVal = round1(angleDeg2D(knee, ankle, footIdx, aspectRatio));
      auxX = round2((footIdx.x - ankle.x) * aspectRatio * 100);
      auxY = round2((footIdx.y - ankle.y) * 100);
      auxPoints.push({ x: auxX, y: auxY });
      secondaryVal = round1(Math.hypot(auxX, auxY));
    } else {
      const lShoulder = rf.landmarks[LM.LEFT_SHOULDER];
      const rShoulder = rf.landmarks[LM.RIGHT_SHOULDER];
      const lHip = rf.landmarks[LM.LEFT_HIP];
      const rHip = rf.landmarks[LM.RIGHT_HIP];
      const activeHip = hipAbductionSide === "left" ? lHip : rHip;
      const activeKnee =
        hipAbductionSide === "left"
          ? rf.landmarks[LM.LEFT_KNEE]
          : rf.landmarks[LM.RIGHT_KNEE];

      // Lateral abduction angle of the thigh away from vertical downward line
      primaryVal = round1(Math.abs(segmentAngleFromVerticalDeg(activeHip, activeKnee, aspectRatio)));
      const shoulderTilt = lineTiltFromHorizontalDeg(lShoulder, rShoulder, aspectRatio);
      const hipTilt = lineTiltFromHorizontalDeg(lHip, rHip, aspectRatio);
      secondaryVal = round1(Math.max(shoulderTilt, hipTilt));
    }

    if (primaryVal !== null) {
      validPrimarySeries.push({ value: primaryVal, timestampSec: rf.timestampSec });
    }
    if (secondaryVal !== null) {
      validSecondarySeries.push({ value: secondaryVal, timestampSec: rf.timestampSec });
    }

    timeSeries.push({
      timestampSec: rf.timestampSec,
      trackingValid: true,
      avgVisibility: round2(avgVis),
      primaryValue: primaryVal,
      secondaryValue: secondaryVal,
      auxiliaryX: auxX,
      auxiliaryY: auxY,
    });
  }

  const validTrackedFramesCount = timeSeries.filter((f) => f.trackingValid).length;
  const trackingCoveragePct = Math.round((validTrackedFramesCount / totalFrames) * 100);
  const averageVisibilityPct =
    framesWithPose > 0 ? Math.round((totalVisibilityAccum / framesWithPose) * 100) : 0;

  const isTrackingSufficient =
    validTrackedFramesCount >= 5 && trackingCoveragePct >= thresholds.minTrackingCoveragePct;

  const missingLandmarks: string[] = [];
  for (const [idx, missCount] of landmarkMissCounts.entries()) {
    if (missCount / totalFrames > 0.45 && LANDMARK_NAMES[idx]) {
      missingLandmarks.push(LANDMARK_NAMES[idx]);
    }
  }

  const metricSummary = summarizeValues(validPrimarySeries);
  const secondarySummaryRaw = summarizeValues(validSecondarySeries);

  // Exercise-specific prototype movement checks
  const movementChecks: MovementCheckResult[] = [];

  if (!isTrackingSufficient) {
    movementChecks.push({
      id: "tracking_coverage",
      label: "Pose Landmark Visibility & Coverage",
      passed: false,
      detail: `Only ${validTrackedFramesCount} of ${totalFrames} sampled frames (${trackingCoveragePct}%) had sufficient visibility for the target joints.`,
      measuredValue: `${trackingCoveragePct}% valid frames`,
      thresholdUsed: `>= ${thresholds.minTrackingCoveragePct}% frames at >= ${Math.round(
        thresholds.minLandmarkVisibility * 100
      )}% visibility`,
    });
  } else if (exerciseId === "quadriceps_sets") {
    const rom = metricSummary.rangeOfMotion ?? 0;
    const startVal = metricSummary.start ?? 0;
    const maxVal = metricSummary.max ?? 0;
    const endVal = metricSummary.end ?? 0;
    const returnedTowardStart = maxVal - endVal >= Math.min(10, rom * 0.35);

    movementChecks.push({
      id: "quad_extension_rom",
      label: "Knee Extension & Return Excursion",
      passed: rom >= thresholds.quadMinExtensionRomDeg,
      detail:
        rom >= thresholds.quadMinExtensionRomDeg
          ? `Knee angle changed by ${rom}° (from ${metricSummary.min}° to ${maxVal}°)${
              returnedTowardStart ? " and returned after peak extension." : ", with partial return captured."
            }`
          : `Measured knee angle range (${rom}°) was below the prototype movement check (${thresholds.quadMinExtensionRomDeg}°), suggesting minimal extension or limited side visibility.`,
      measuredValue: `${rom}° ROM (min ${metricSummary.min}° -> max ${maxVal}°; start ${startVal}° -> end ${endVal}°)`,
      thresholdUsed: `>= ${thresholds.quadMinExtensionRomDeg}° knee ROM`,
    });

    const maxThighDrift = secondarySummaryRaw.max ?? 0;
    const thighStable = maxThighDrift <= thresholds.quadMaxThighDriftNorm;
    movementChecks.push({
      id: "quad_thigh_stability",
      label: "Thigh & Hip Stability Check",
      passed: thighStable,
      detail: thighStable
        ? `Thigh and hip vertical position remained steady (max drift ${maxThighDrift}% of frame height).`
        : `Noticeable vertical thigh or hip movement (${maxThighDrift}% of frame height) was observed during the extension, which may indicate hip-flexor compensation.`,
      measuredValue: `${maxThighDrift}% vertical drift`,
      thresholdUsed: `<= ${thresholds.quadMaxThighDriftNorm}% drift`,
    });
  } else if (exerciseId === "shoulder_external_rotation") {
    const rom = metricSummary.rangeOfMotion ?? 0;
    const sweepPassed = rom >= thresholds.shoulderMinRotationSweepDeg;

    movementChecks.push({
      id: "shoulder_rotation_sweep",
      label: "Forearm External Rotation Sweep",
      passed: sweepPassed,
      detail: sweepPassed
        ? `Forearm rotation sweep of ${rom}° was observed across the movement sequence.`
        : `Forearm sweep (${rom}°) was smaller than the prototype threshold (${thresholds.shoulderMinRotationSweepDeg}°).`,
      measuredValue: `${rom}° forearm sweep`,
      thresholdUsed: `>= ${thresholds.shoulderMinRotationSweepDeg}° sweep`,
    });

    const maxElbowDrift = secondarySummaryRaw.max ?? 0;
    const elbowStable = maxElbowDrift <= thresholds.shoulderMaxElbowDriftNorm;
    movementChecks.push({
      id: "shoulder_elbow_stability",
      label: "Elbow Position & Shoulder Alignment",
      passed: elbowStable,
      detail: elbowStable
        ? `Elbow and shoulder alignment remained consistent throughout the rotation (max drift ${maxElbowDrift}%).`
        : `Noticeable elbow drift or shoulder alignment shift (${maxElbowDrift}%) was detected, suggesting the upper arm moved away from the torso or the shoulder elevated.`,
      measuredValue: `${maxElbowDrift}% drift`,
      thresholdUsed: `<= ${thresholds.shoulderMaxElbowDriftNorm}% drift`,
    });
  } else if (exerciseId === "ankle_dorsiflexion_circles") {
    const xVals = auxPoints.map((p) => p.x);
    const yVals = auxPoints.map((p) => p.y);
    const xSpan = xVals.length > 1 ? round1(Math.max(...xVals) - Math.min(...xVals)) : 0;
    const ySpan = yVals.length > 1 ? round1(Math.max(...yVals) - Math.min(...yVals)) : 0;
    const ankleRom = metricSummary.rangeOfMotion ?? 0;
    const circularVisible =
      xSpan >= thresholds.ankleMinCircularSpanNorm &&
      ySpan >= thresholds.ankleMinCircularSpanNorm;

    movementChecks.push({
      id: "ankle_circular_pattern",
      label: "Multi-Directional Circular Foot Pattern",
      passed: circularVisible,
      detail: circularVisible
        ? `Both horizontal (${xSpan}%) and vertical (${ySpan}%) foot trajectory excursions were detected around the ankle, consistent with circular motion.`
        : `Foot trajectory excursion (horizontal ${xSpan}%, vertical ${ySpan}%) was limited along at least one axis, so a clear circular pattern was not confirmed.`,
      measuredValue: `X span ${xSpan}% · Y span ${ySpan}%`,
      thresholdUsed: `X and Y span >= ${thresholds.ankleMinCircularSpanNorm}%`,
    });

    movementChecks.push({
      id: "ankle_angle_motion",
      label: "Ankle Dorsiflexion / Plantarflexion Excursion",
      passed: ankleRom >= 8,
      detail:
        ankleRom >= 8
          ? `Ankle joint angle varied by ${ankleRom}° during the recorded cycles.`
          : `Ankle joint angle change was small (${ankleRom}°); ensure the side or front-three-quarter angle captures foot flexion clearly.`,
      measuredValue: `${ankleRom}° ankle angle change`,
      thresholdUsed: `>= 8° excursion`,
    });
  } else {
    const rom = metricSummary.rangeOfMotion ?? 0;
    const abductionOk = rom >= thresholds.hipAbductionMinLateralRomDeg;
    movementChecks.push({
      id: "hip_abduction_excursion",
      label: "Lateral Leg Abduction Away From Midline",
      passed: abductionOk,
      detail: abductionOk
        ? `Active leg moved laterally by ${rom}° away from the vertical midline (up to ${metricSummary.max}°).`
        : `Measured lateral leg movement (${rom}°) was below the prototype check (${thresholds.hipAbductionMinLateralRomDeg}°).`,
      measuredValue: `${rom}° lateral excursion`,
      thresholdUsed: `>= ${thresholds.hipAbductionMinLateralRomDeg}°`,
    });

    const maxTilt = secondarySummaryRaw.max ?? 0;
    const trunkSteady = maxTilt <= thresholds.hipMaxTrunkTiltDeg;
    movementChecks.push({
      id: "hip_trunk_compensation",
      label: "Trunk & Pelvic Alignment Check",
      passed: trunkSteady,
      detail: trunkSteady
        ? `Shoulder and pelvic alignment stayed level (max tilt ${maxTilt}°).`
        : `Noticeable compensatory trunk or pelvic tilt (${maxTilt}°) was observed as the leg moved outward.`,
      measuredValue: `${maxTilt}° max tilt`,
      thresholdUsed: `<= ${thresholds.hipMaxTrunkTiltDeg}° tilt`,
    });
  }

  let prototypeAssessment: AssessmentStatus = "Appears Correct";
  if (!isTrackingSufficient) {
    prototypeAssessment = "Insufficient Tracking";
  } else if (movementChecks.some((c) => !c.passed)) {
    prototypeAssessment = "Possible Technique Issue";
  }

  // Select up to 6 representative frames to render with skeletal overlays
  const candidateIndices = new Set<number>();
  if (rawFrames.length > 0) {
    candidateIndices.add(0);
    candidateIndices.add(Math.floor(rawFrames.length * 0.25));
    candidateIndices.add(Math.floor(rawFrames.length * 0.5));
    candidateIndices.add(Math.floor(rawFrames.length * 0.75));
    candidateIndices.add(rawFrames.length - 1);
  }

  if (metricSummary.peakTimestampSec !== null) {
    const peakIdx = rawFrames.findIndex(
      (f) => Math.abs(f.timestampSec - (metricSummary.peakTimestampSec ?? -1)) < 0.05
    );
    if (peakIdx >= 0) candidateIndices.add(peakIdx);
  }

  const sortedIndices = Array.from(candidateIndices)
    .filter((i) => i >= 0 && i < rawFrames.length)
    .sort((a, b) => a - b)
    .slice(0, 6);

  const highlighted = getHighlightedJoints(exerciseId, activeSide);
  const capturedFrames: CapturedPoseFrame[] = [];

  for (let k = 0; k < sortedIndices.length; k++) {
    const idx = sortedIndices[k];
    const rf = rawFrames[idx];
    const ts = timeSeries[idx];

    let label = "Mid-Movement";
    if (idx === 0) label = "Start Frame";
    else if (idx === rawFrames.length - 1) label = "End Frame";
    else if (
      metricSummary.peakTimestampSec !== null &&
      Math.abs(rf.timestampSec - metricSummary.peakTimestampSec) < 0.05
    ) {
      label = "Peak Excursion";
    } else if (!ts.trackingValid) {
      label = "Low Visibility";
    }

    const primaryMetricText =
      ts.primaryValue !== null
        ? `${ts.primaryValue}${exerciseDef.primaryMetricUnit}`
        : "Unreliable";
    const secondaryMetricText =
      ts.secondaryValue !== null
        ? `${ts.secondaryValue}${exerciseDef.secondaryMetricUnit}`
        : "—";

    const caption = `t=${rf.timestampSec.toFixed(1)}s · ${exerciseDef.primaryMetricLabel}: ${primaryMetricText}`;
    const annotatedUrl = await renderAnnotatedFrame(
      rf.imageDataUrl,
      rf.landmarks,
      highlighted,
      thresholds.minLandmarkVisibility,
      caption
    );

    capturedFrames.push({
      timestampSec: rf.timestampSec,
      label,
      imageDataUrl: annotatedUrl,
      trackingValid: ts.trackingValid,
      avgVisibilityPct: Math.round(ts.avgVisibility * 100),
      primaryMetricText,
      secondaryMetricText,
    });
  }

  return {
    exerciseId,
    exerciseName: exerciseDef.name,
    videoFileName: file.name,
    videoDurationSec: round2(duration),
    videoWidth,
    videoHeight,
    sampledFramesCount: totalFrames,
    validTrackedFramesCount,
    trackingCoveragePct,
    averageVisibilityPct,
    trackingStatus: isTrackingSufficient ? "sufficient" : "insufficient",
    activeSide,
    primaryMetricName: exerciseDef.primaryMetricLabel,
    primaryMetricUnit: exerciseDef.primaryMetricUnit,
    secondaryMetricName: exerciseDef.secondaryMetricLabel,
    secondaryMetricUnit: exerciseDef.secondaryMetricUnit,
    metricSummary,
    secondaryMetricSummary: {
      name: exerciseDef.secondaryMetricLabel,
      unit: exerciseDef.secondaryMetricUnit,
      min: secondarySummaryRaw.min,
      max: secondarySummaryRaw.max,
      delta: secondarySummaryRaw.rangeOfMotion,
    },
    timeSeries,
    capturedFrames,
    movementChecks,
    missingLandmarks,
    prototypeAssessment,
  };
}
