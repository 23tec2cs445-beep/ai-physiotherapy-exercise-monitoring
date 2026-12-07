import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileVideo,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { DEFAULT_THRESHOLDS, EXERCISES } from "../data/exercises";
import type {
  AnalysisProgress,
  ExerciseId,
  PrototypeThresholds,
} from "../types/physio";
import { ExerciseJointDiagram } from "./ExerciseJointDiagram";

interface AnalyzeViewProps {
  selectedExerciseId: ExerciseId;
  onSelectExercise: (id: ExerciseId) => void;
  thresholds: PrototypeThresholds;
  onChangeThresholds: (next: PrototypeThresholds) => void;
  videoFile: File | null;
  videoUrl: string | null;
  onVideoSelected: (file: File) => void;
  onVideoRemoved: () => void;
  onRunAnalysis: () => void;
  isAnalyzing: boolean;
  progress: AnalysisProgress | null;
  analysisError: string | null;
}

const MAX_FILE_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB
const ALLOWED_EXTENSIONS = [".mp4", ".mov", ".webm"];
const ALLOWED_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return mins > 0 ? `${mins}m ${secs.toString().padStart(2, "0")}s` : `${seconds.toFixed(1)}s`;
}

export function AnalyzeView({
  selectedExerciseId,
  onSelectExercise,
  thresholds,
  onChangeThresholds,
  videoFile,
  videoUrl,
  onVideoSelected,
  onVideoRemoved,
  onRunAnalysis,
  isAnalyzing,
  progress,
  analysisError,
}: AnalyzeViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    duration: number;
    width: number;
    height: number;
  } | null>(null);
  const [videoDecodeError, setVideoDecodeError] = useState<string | null>(null);
  const [showThresholds, setShowThresholds] = useState(false);

  const selectedExercise =
    EXERCISES.find((e) => e.id === selectedExerciseId) ?? EXERCISES[0];

  const validateAndSelectFile = (file: File) => {
    setUploadError(null);
    setVideoDecodeError(null);
    setVideoMeta(null);

    const lowerName = file.name.toLowerCase();
    const hasValidExtension = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const hasValidMime = file.type ? ALLOWED_MIME_TYPES.includes(file.type) : false;

    if (!hasValidExtension && !hasValidMime) {
      setUploadError(
        "Unsupported file type. Please upload an MP4, MOV, or WebM video file."
      );
      return;
    }

    if (file.size <= 0) {
      setUploadError("The selected file appears to be empty.");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError(
        `File size (${formatBytes(file.size)}) exceeds the 200 MB prototype limit. Please upload a shorter clip.`
      );
      return;
    }

    onVideoSelected(file);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
  };

  const handleRemoveVideo = () => {
    setUploadError(null);
    setVideoDecodeError(null);
    setVideoMeta(null);
    onVideoRemoved();
  };

  const progressPct =
    progress && progress.totalFrames > 0
      ? Math.round((progress.currentFrame / progress.totalFrames) * 100)
      : progress?.stage === "generating_feedback"
      ? 100
      : 12;

  const canAnalyze = Boolean(videoFile && videoUrl && !videoDecodeError && !isAnalyzing);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Analyze Physiotherapy Exercise
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Select one of the four exercises, upload a recorded clip, and run local MediaPipe pose analysis.
        </p>
      </div>

      {/* Step 1: Exercise Selection */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            01. Select Exercise
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor="exercise-select" className="text-xs font-medium text-slate-500">
              Quick select:
            </label>
            <select
              id="exercise-select"
              value={selectedExerciseId}
              disabled={isAnalyzing}
              onChange={(e) => onSelectExercise(e.target.value as ExerciseId)}
              className="text-sm bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 disabled:opacity-60"
            >
              {EXERCISES.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {EXERCISES.map((exercise) => {
            const isSelected = exercise.id === selectedExerciseId;
            return (
              <button
                key={exercise.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => onSelectExercise(exercise.id)}
                className={`text-left rounded-xl p-4 border transition-colors cursor-pointer flex flex-col gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed ${
                  isSelected
                    ? "bg-teal-50/60 border-teal-600 ring-1 ring-teal-600"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <ExerciseJointDiagram exerciseId={exercise.id} className="w-11 h-11 shrink-0" />
                  <span
                    className={`text-xs font-medium ${
                      isSelected ? "text-teal-700" : "text-slate-400"
                    }`}
                  >
                    {isSelected ? "Selected" : "Select"}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {exercise.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Joints: {exercise.monitoredJoints.join(" · ")}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Exercise Instructions & Monitored Joints */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-medium text-teal-700">Selected Exercise Guide</p>
            <h3 className="text-lg font-semibold text-slate-900">
              {selectedExercise.name}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {selectedExercise.description}
            </p>
            <div className="pt-2 space-y-1 text-xs text-slate-600">
              <p>
                <span className="font-semibold text-slate-800">Monitored Joints:</span>{" "}
                {selectedExercise.monitoredJoints.join(" · ")}
              </p>
              <p>
                <span className="font-semibold text-slate-800">Primary Measurement:</span>{" "}
                {selectedExercise.primaryMetricLabel} ({selectedExercise.primaryMetricUnit})
              </p>
              <p>
                <span className="font-semibold text-slate-800">Camera Tip:</span>{" "}
                {selectedExercise.cameraFramingTip}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 lg:border-l lg:border-slate-100 lg:pl-6 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">
              Basic Performing Instructions
            </h4>
            <ol className="space-y-2.5 text-sm text-slate-700">
              {selectedExercise.instructions.map((step, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-teal-700 mt-0.5 shrink-0">
                    0{index + 1}.
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            {/* Collapsible Prototype Thresholds */}
            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowThresholds((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
                <span>Configure Prototype Movement Check Thresholds</span>
                {showThresholds ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showThresholds && (
                <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      Adjustable prototype movement heuristics (not medically validated clinical limits).
                    </p>
                    <button
                      type="button"
                      onClick={() => onChangeThresholds(DEFAULT_THRESHOLDS)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset Defaults
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="flex flex-col gap-1">
                      <span className="text-slate-700 font-medium">
                        Min Landmark Visibility ({Math.round(thresholds.minLandmarkVisibility * 100)}%)
                      </span>
                      <input
                        type="range"
                        min={0.3}
                        max={0.8}
                        step={0.05}
                        value={thresholds.minLandmarkVisibility}
                        onChange={(e) =>
                          onChangeThresholds({
                            ...thresholds,
                            minLandmarkVisibility: Number(e.target.value),
                          })
                        }
                        className="accent-teal-600"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-slate-700 font-medium">
                        Min Valid Frame Coverage ({thresholds.minTrackingCoveragePct}%)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        step={5}
                        value={thresholds.minTrackingCoveragePct}
                        onChange={(e) =>
                          onChangeThresholds({
                            ...thresholds,
                            minTrackingCoveragePct: Number(e.target.value),
                          })
                        }
                        className="accent-teal-600"
                      />
                    </label>

                    {selectedExerciseId === "quadriceps_sets" && (
                      <>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-700 font-medium">
                            Min Knee Extension ROM ({thresholds.quadMinExtensionRomDeg}°)
                          </span>
                          <input
                            type="range"
                            min={10}
                            max={45}
                            step={1}
                            value={thresholds.quadMinExtensionRomDeg}
                            onChange={(e) =>
                              onChangeThresholds({
                                ...thresholds,
                                quadMinExtensionRomDeg: Number(e.target.value),
                              })
                            }
                            className="accent-teal-600"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-700 font-medium">
                            Max Thigh Vertical Drift ({thresholds.quadMaxThighDriftNorm}%)
                          </span>
                          <input
                            type="range"
                            min={3}
                            max={15}
                            step={0.5}
                            value={thresholds.quadMaxThighDriftNorm}
                            onChange={(e) =>
                              onChangeThresholds({
                                ...thresholds,
                                quadMaxThighDriftNorm: Number(e.target.value),
                              })
                            }
                            className="accent-teal-600"
                          />
                        </label>
                      </>
                    )}

                    {selectedExerciseId === "shoulder_external_rotation" && (
                      <>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-700 font-medium">
                            Min Forearm Sweep ({thresholds.shoulderMinRotationSweepDeg}°)
                          </span>
                          <input
                            type="range"
                            min={8}
                            max={45}
                            step={1}
                            value={thresholds.shoulderMinRotationSweepDeg}
                            onChange={(e) =>
                              onChangeThresholds({
                                ...thresholds,
                                shoulderMinRotationSweepDeg: Number(e.target.value),
                              })
                            }
                            className="accent-teal-600"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-700 font-medium">
                            Max Elbow &amp; Shoulder Drift ({thresholds.shoulderMaxElbowDriftNorm}%)
                          </span>
                          <input
                            type="range"
                            min={3}
                            max={15}
                            step={0.5}
                            value={thresholds.shoulderMaxElbowDriftNorm}
                            onChange={(e) =>
                              onChangeThresholds({
                                ...thresholds,
                                shoulderMaxElbowDriftNorm: Number(e.target.value),
                              })
                            }
                            className="accent-teal-600"
                          />
                        </label>
                      </>
                    )}

                    {selectedExerciseId === "ankle_dorsiflexion_circles" && (
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-700 font-medium">
                          Min Circular Axis Span ({thresholds.ankleMinCircularSpanNorm}%)
                        </span>
                        <input
                          type="range"
                          min={1.5}
                          max={8}
                          step={0.5}
                          value={thresholds.ankleMinCircularSpanNorm}
                          onChange={(e) =>
                            onChangeThresholds({
                              ...thresholds,
                              ankleMinCircularSpanNorm: Number(e.target.value),
                            })
                          }
                          className="accent-teal-600"
                        />
                      </label>
                    )}

                    {selectedExerciseId === "seated_hip_abduction" && (
                      <>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-700 font-medium">
                            Min Lateral Abduction ROM ({thresholds.hipAbductionMinLateralRomDeg}°)
                          </span>
                          <input
                            type="range"
                            min={5}
                            max={30}
                            step={1}
                            value={thresholds.hipAbductionMinLateralRomDeg}
                            onChange={(e) =>
                              onChangeThresholds({
                                ...thresholds,
                                hipAbductionMinLateralRomDeg: Number(e.target.value),
                              })
                            }
                            className="accent-teal-600"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-700 font-medium">
                            Max Trunk/Pelvic Tilt ({thresholds.hipMaxTrunkTiltDeg}°)
                          </span>
                          <input
                            type="range"
                            min={4}
                            max={20}
                            step={1}
                            value={thresholds.hipMaxTrunkTiltDeg}
                            onChange={(e) =>
                              onChangeThresholds({
                                ...thresholds,
                                hipMaxTrunkTiltDeg: Number(e.target.value),
                              })
                            }
                            className="accent-teal-600"
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Step 2: Prominent Video Upload Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            02. Upload Exercise Video
          </h2>
          <p className="text-xs text-slate-500">
            Supported formats: MP4, MOV, WebM (max 200 MB) · Processed locally in your browser
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          onChange={handleFileInputChange}
          className="hidden"
          aria-label="Upload physiotherapy exercise video"
        />

        {!videoFile || !videoUrl ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isAnalyzing) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-colors ${
              isDragging
                ? "border-teal-600 bg-teal-50/60"
                : "border-slate-300 bg-white hover:border-slate-400"
            }`}
          >
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
                <Upload className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-slate-900">
                  Drag and drop your exercise video here
                </p>
                <p className="text-sm text-slate-600">
                  Or browse from your computer to select an MP4, MOV, or WebM recording.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileVideo className="w-4 h-4" />
                Browse Files
              </button>
              <p className="text-xs text-slate-500 pt-1">
                Privacy notice: The uploaded video stays inside your browser and is never uploaded or stored on any server.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Video Preview */}
              <div className="lg:col-span-7 bg-slate-950 rounded-xl overflow-hidden border border-slate-200 aspect-video flex items-center justify-center">
                <video
                  src={videoUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (!Number.isFinite(v.duration) || v.duration <= 0 || v.videoWidth <= 0) {
                      setVideoDecodeError(
                        "This video has invalid duration or dimensions and cannot be analyzed."
                      );
                      return;
                    }
                    setVideoDecodeError(null);
                    setVideoMeta({
                      duration: v.duration,
                      width: v.videoWidth,
                      height: v.videoHeight,
                    });
                  }}
                  onError={() => {
                    setVideoDecodeError(
                      "Your browser could not decode this video file. Please try an H.264 MP4 or WebM recording."
                    );
                  }}
                />
              </div>

              {/* File details & Analyze Action */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Selected Video</p>
                    <h3 className="text-base font-semibold text-slate-900 break-all mt-0.5">
                      {videoFile.name}
                    </h3>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Duration</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                        {videoMeta ? formatDuration(videoMeta.duration) : "Reading..."}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">File Size</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                        {formatBytes(videoFile.size)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Resolution</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                        {videoMeta ? `${videoMeta.width} × ${videoMeta.height}` : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Target Exercise</dt>
                      <dd className="font-medium text-slate-900 mt-0.5 truncate">
                        {selectedExercise.shortLabel}
                      </dd>
                    </div>
                  </dl>
                </div>

                {videoDecodeError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{videoDecodeError}</span>
                  </div>
                )}

                {isAnalyzing && progress && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-700">
                      <span>{progress.message}</span>
                      <span className="font-mono tabular-nums text-teal-700 shrink-0">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 transition-all duration-150"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={!canAnalyze}
                    onClick={onRunAnalysis}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white font-medium text-sm transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4" />
                    <span>{isAnalyzing ? "Analyzing Video..." : "Analyze Video"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleRemoveVideo}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {(uploadError || analysisError) && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Unable to process video</p>
              <p>{uploadError || analysisError}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
