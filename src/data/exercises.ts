import type { ExerciseDefinition, PrototypeThresholds } from "../types/physio";

export const EXERCISES: ExerciseDefinition[] = [
  {
    id: "quadriceps_sets",
    name: "Quadriceps Sets (Seated Knee Extension)",
    shortLabel: "Quadriceps Sets",
    description:
      "Seated lower-limb strengthening exercise focusing on controlled knee extension while keeping the thigh and hip steady.",
    instructions: [
      "Sit upright on a firm chair or mat with your back supported and feet flat.",
      "Slowly straighten one knee until the leg is comfortably extended in front of you.",
      "Hold briefly at full extension while keeping your thigh resting steady, then lower slowly.",
    ],
    monitoredJoints: ["Hip", "Knee", "Ankle"],
    cameraFramingTip:
      "Place the camera to the side (profile view) so your hip, knee, and ankle remain clearly visible.",
    primaryMetricLabel: "Knee Extension Angle",
    primaryMetricUnit: "°",
    secondaryMetricLabel: "Thigh Vertical Drift",
    secondaryMetricUnit: "% height",
  },
  {
    id: "shoulder_external_rotation",
    name: "Shoulder External Rotation",
    shortLabel: "Shoulder Rotation",
    description:
      "Rotator-cuff mobility and strengthening movement rotating the forearm outward while maintaining a stable elbow and shoulder line.",
    instructions: [
      "Stand or sit upright with your upper arm resting close against the side of your torso and your elbow bent to roughly 90°.",
      "Rotate your forearm slowly outward away from your midline while keeping your elbow tucked near your side.",
      "Pause at comfortable end range without shrugging your shoulder, then return slowly.",
    ],
    monitoredJoints: ["Shoulder", "Elbow", "Wrist"],
    cameraFramingTip:
      "Face the camera directly (frontal view) with both shoulders, elbows, and wrists unobstructed.",
    primaryMetricLabel: "Forearm Sweep Angle",
    primaryMetricUnit: "°",
    secondaryMetricLabel: "Elbow & Shoulder Drift",
    secondaryMetricUnit: "% span",
  },
  {
    id: "ankle_dorsiflexion_circles",
    name: "Ankle Dorsiflexion Circles",
    shortLabel: "Ankle Circles",
    description:
      "Ankle mobility exercise guiding the foot through smooth, multi-directional circular rotations around the ankle joint.",
    instructions: [
      "Sit comfortably with your lower leg supported or slightly elevated so the foot can move freely.",
      "Draw slow, controlled circles with your toes and forefoot, moving upward toward your shin and around.",
      "Keep the knee and shin relatively steady so motion originates from the ankle.",
    ],
    monitoredJoints: ["Knee", "Ankle", "Heel", "Foot Index"],
    cameraFramingTip:
      "Position the camera at a front-angle or three-quarter view showing your knee, ankle, heel, and toes.",
    primaryMetricLabel: "Ankle Angle",
    primaryMetricUnit: "°",
    secondaryMetricLabel: "Foot Trajectory Span",
    secondaryMetricUnit: "% frame",
  },
  {
    id: "seated_hip_abduction",
    name: "Seated Hip Abduction",
    shortLabel: "Seated Hip Abduction",
    description:
      "Seated hip stabilizer exercise moving the leg laterally away from the body's midline without leaning the trunk or pelvis.",
    instructions: [
      "Sit upright near the front edge of a stable chair with both knees bent and feet resting lightly.",
      "Slide or lift one leg slowly outward to the side away from your midline.",
      "Keep your torso tall and pelvis level as you return the leg smoothly to center.",
    ],
    monitoredJoints: ["Shoulders", "Hips", "Knees", "Ankles"],
    cameraFramingTip:
      "Face the camera straight-on so both shoulders, hips, knees, and ankles stay in view.",
    primaryMetricLabel: "Hip Lateral Abduction",
    primaryMetricUnit: "°",
    secondaryMetricLabel: "Trunk Tilt Angle",
    secondaryMetricUnit: "°",
  },
];

export const DEFAULT_THRESHOLDS: PrototypeThresholds = {
  minLandmarkVisibility: 0.5,
  minTrackingCoveragePct: 40,
  quadMinExtensionRomDeg: 18,
  quadMaxThighDriftNorm: 6.5,
  shoulderMinRotationSweepDeg: 15,
  shoulderMaxElbowDriftNorm: 7.5,
  ankleMinCircularSpanNorm: 2.8,
  hipAbductionMinLateralRomDeg: 10,
  hipMaxTrunkTiltDeg: 9,
};
