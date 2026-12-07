export type ExerciseId =
  | "quadriceps_sets"
  | "shoulder_external_rotation"
  | "ankle_dorsiflexion_circles"
  | "seated_hip_abduction";

export interface ExerciseDefinition {
  id: ExerciseId;
  name: string;
  shortLabel: string;
  description: string;
  instructions: string[];
  monitoredJoints: string[];
  cameraFramingTip: string;
  primaryMetricLabel: string;
  primaryMetricUnit: string;
  secondaryMetricLabel: string;
  secondaryMetricUnit: string;
}

export interface PrototypeThresholds {
  minLandmarkVisibility: number;
  minTrackingCoveragePct: number;
  quadMinExtensionRomDeg: number;
  quadMaxThighDriftNorm: number;
  shoulderMinRotationSweepDeg: number;
  shoulderMaxElbowDriftNorm: number;
  ankleMinCircularSpanNorm: number;
  hipAbductionMinLateralRomDeg: number;
  hipMaxTrunkTiltDeg: number;
}

export interface FrameMeasurement {
  timestampSec: number;
  trackingValid: boolean;
  avgVisibility: number;
  primaryValue: number | null;
  secondaryValue: number | null;
  auxiliaryX: number | null;
  auxiliaryY: number | null;
  note?: string;
}

export interface CapturedPoseFrame {
  timestampSec: number;
  label: string;
  imageDataUrl: string;
  trackingValid: boolean;
  avgVisibilityPct: number;
  primaryMetricText: string;
  secondaryMetricText: string;
}

export interface MovementCheckResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  measuredValue?: string;
  thresholdUsed?: string;
}

export type AssessmentStatus =
  | "Appears Correct"
  | "Possible Technique Issue"
  | "Insufficient Tracking";

export interface PoseAnalysisResult {
  exerciseId: ExerciseId;
  exerciseName: string;
  videoFileName: string;
  videoDurationSec: number;
  videoWidth: number;
  videoHeight: number;
  sampledFramesCount: number;
  validTrackedFramesCount: number;
  trackingCoveragePct: number;
  averageVisibilityPct: number;
  trackingStatus: "sufficient" | "insufficient";
  activeSide: "left" | "right" | "bilateral" | "unknown";
  primaryMetricName: string;
  primaryMetricUnit: string;
  secondaryMetricName: string;
  secondaryMetricUnit: string;
  metricSummary: {
    min: number | null;
    max: number | null;
    rangeOfMotion: number | null;
    start: number | null;
    end: number | null;
    peakTimestampSec: number | null;
  };
  secondaryMetricSummary: {
    name: string;
    unit: string;
    min: number | null;
    max: number | null;
    delta: number | null;
  };
  timeSeries: FrameMeasurement[];
  capturedFrames: CapturedPoseFrame[];
  movementChecks: MovementCheckResult[];
  missingLandmarks: string[];
  prototypeAssessment: AssessmentStatus;
}

export interface AiFeedbackReport {
  overallAssessment: AssessmentStatus;
  detectedObservations: string[];
  possibleTechniqueErrors: string[];
  jointAttention: string;
  suggestions: string[];
  overallSummary: string;
}

export interface AnalysisProgress {
  stage: "loading_model" | "loading_video" | "sampling_frames" | "generating_feedback";
  currentFrame: number;
  totalFrames: number;
  timestampSec: number;
  message: string;
}
