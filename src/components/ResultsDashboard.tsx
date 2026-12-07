import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  Info,
  RefreshCw,
} from "lucide-react";
import type {
  AiFeedbackReport,
  AssessmentStatus,
  PoseAnalysisResult,
} from "../types/physio";
import { MovementChart } from "./MovementChart";

interface ResultsDashboardProps {
  result: PoseAnalysisResult;
  videoUrl: string;
  aiFeedback: AiFeedbackReport | null;
  aiError: string | null;
  isGeneratingAi: boolean;
  onRetryAiFeedback: () => void;
  onAnalyzeAnother: () => void;
}

function AssessmentBadge({ status }: { status: AssessmentStatus }) {
  if (status === "Appears Correct") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
        Appears Correct
      </span>
    );
  }
  if (status === "Possible Technique Issue") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 whitespace-nowrap shrink-0">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        Possible Technique Issue
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5 whitespace-nowrap shrink-0">
      <EyeOff className="w-4 h-4 text-rose-600 shrink-0" />
      Insufficient Tracking
    </span>
  );
}

export function ResultsDashboard({
  result,
  videoUrl,
  aiFeedback,
  aiError,
  isGeneratingAi,
  onRetryAiFeedback,
  onAnalyzeAnother,
}: ResultsDashboardProps) {
  const [selectedFrameIdx, setSelectedFrameIdx] = useState(0);
  const activeFrame =
    result.capturedFrames[selectedFrameIdx] ?? result.capturedFrames[0] ?? null;

  const displayedAssessment =
    aiFeedback?.overallAssessment ?? result.prototypeAssessment;

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Analysis Results
            </h1>
            <AssessmentBadge status={displayedAssessment} />
          </div>
          <p className="text-sm text-slate-600">
            {result.exerciseName}
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{result.videoDurationSec.toFixed(1)}s</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{result.sampledFramesCount} sampled frames</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onAnalyzeAnother}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Analyze Another Video</span>
        </button>
      </div>

      {/* A. Video Analysis & B. Pose Detection */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* A. Video Analysis */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              A. Video Analysis
            </h2>
            <span className="text-xs font-mono text-slate-500 truncate max-w-[180px]">
              {result.videoFileName}
            </span>
          </div>

          <div className="bg-slate-950 rounded-xl overflow-hidden aspect-video flex items-center justify-center border border-slate-200">
            <video
              src={videoUrl}
              controls
              playsInline
              className="w-full h-full object-contain"
            />
          </div>

          <dl className="grid grid-cols-2 gap-4 pt-2 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Exercise</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{result.exerciseName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Analysis Status</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{displayedAssessment}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Duration</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {result.videoDurationSec.toFixed(2)} s
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tracked Side</dt>
              <dd className="font-medium text-slate-900 capitalize mt-0.5">
                {result.activeSide}
              </dd>
            </div>
          </dl>
        </div>

        {/* B. Pose Detection */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                B. Pose Detection (MediaPipe 33 Landmarks)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tracking Quality:{" "}
                <strong className="font-mono tabular-nums text-slate-800">
                  {result.validTrackedFramesCount}/{result.sampledFramesCount} valid frames ({result.trackingCoveragePct}%)
                </strong>
                <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                Avg landmark visibility:{" "}
                <strong className="font-mono tabular-nums text-slate-800">
                  {result.averageVisibilityPct}%
                </strong>
              </p>
            </div>
          </div>

          {activeFrame ? (
            <div className="space-y-3">
              <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-200 aspect-video flex items-center justify-center">
                <img
                  src={activeFrame.imageDataUrl}
                  alt={`Pose overlay frame at ${activeFrame.timestampSec}s`}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  <strong className="text-slate-900">{activeFrame.label}</strong>
                  <span className="mx-1.5 text-slate-300">·</span>
                  Timestamp:{" "}
                  <span className="font-mono tabular-nums">{activeFrame.timestampSec.toFixed(2)}s</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  Visibility:{" "}
                  <span className="font-mono tabular-nums">{activeFrame.avgVisibilityPct}%</span>
                </span>
                <span className="font-mono tabular-nums text-slate-800">
                  {result.primaryMetricName}: {activeFrame.primaryMetricText}
                </span>
              </div>

              {/* Captured Frame Selector Strip */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                {result.capturedFrames.map((frame, idx) => {
                  const isActive = idx === selectedFrameIdx;
                  return (
                    <button
                      key={`${frame.timestampSec}-${idx}`}
                      type="button"
                      onClick={() => setSelectedFrameIdx(idx)}
                      className={`text-left rounded-lg overflow-hidden border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600 ${
                        isActive
                          ? "border-teal-600 ring-1 ring-teal-600"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="aspect-video bg-slate-900 overflow-hidden">
                        <img
                          src={frame.imageDataUrl}
                          alt={frame.label}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-1.5 bg-white">
                        <p className="text-[11px] font-medium text-slate-800 truncate">
                          {frame.label}
                        </p>
                        <p className="text-[10px] font-mono tabular-nums text-slate-500">
                          {frame.timestampSec.toFixed(1)}s
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-sm text-slate-600">
              No pose frames were captured from this video.
            </div>
          )}

          {result.trackingStatus === "insufficient" && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-start gap-2.5">
              <EyeOff className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Insufficient Landmark Tracking</p>
                <p className="mt-0.5 leading-relaxed">
                  Target body landmarks were not reliably visible across enough frames to evaluate form.
                  {result.missingLandmarks.length > 0 &&
                    ` Low-visibility landmarks: ${result.missingLandmarks.join(", ")}.`}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* C. Movement Measurements */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              C. Movement Measurements
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Derived from aspect-corrected 2D MediaPipe landmark coordinates over time.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <p className="text-xs text-slate-500">Min {result.primaryMetricName}</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
              {result.metricSummary.min !== null
                ? `${result.metricSummary.min}${result.primaryMetricUnit}`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <p className="text-xs text-slate-500">Max {result.primaryMetricName}</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
              {result.metricSummary.max !== null
                ? `${result.metricSummary.max}${result.primaryMetricUnit}`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <p className="text-xs text-slate-500">Range of Motion</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-teal-700 mt-1">
              {result.metricSummary.rangeOfMotion !== null
                ? `${result.metricSummary.rangeOfMotion}${result.primaryMetricUnit}`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <p className="text-xs text-slate-500">Start → End</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
              {result.metricSummary.start !== null && result.metricSummary.end !== null
                ? `${result.metricSummary.start}→${result.metricSummary.end}${result.primaryMetricUnit}`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 col-span-2 sm:col-span-1">
            <p className="text-xs text-slate-500">Peak {result.secondaryMetricName}</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-sky-700 mt-1">
              {result.secondaryMetricSummary.max !== null
                ? `${result.secondaryMetricSummary.max}${
                    result.secondaryMetricUnit === "°" ? "°" : "%"
                  }`
                : "—"}
            </p>
          </div>
        </div>

        <MovementChart
          timeSeries={result.timeSeries}
          primaryLabel={result.primaryMetricName}
          primaryUnit={result.primaryMetricUnit}
          secondaryLabel={result.secondaryMetricName}
          secondaryUnit={result.secondaryMetricUnit}
          showCircularPlot={result.exerciseId === "ankle_dorsiflexion_circles"}
        />
      </section>

      {/* D. Feedback & Prototype Movement Checks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Prototype Movement Checks */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Prototype Movement Checks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configurable heuristic rules evaluated on tracked landmarks (not clinical thresholds).
            </p>
          </div>

          <div className="space-y-3">
            {result.movementChecks.map((check) => (
              <div
                key={check.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{check.label}</h3>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                      check.passed ? "text-teal-700" : "text-amber-700"
                    }`}
                  >
                    {check.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    {check.passed ? "Pass" : "Flagged"}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{check.detail}</p>
                {(check.measuredValue || check.thresholdUsed) && (
                  <p className="text-[11px] font-mono text-slate-500 pt-1">
                    Measured: {check.measuredValue ?? "—"} · Check: {check.thresholdUsed ?? "—"}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* D. AI-Assisted Feedback & E. Summary */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  D. AI-Assisted Movement Feedback
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generated by Gemini from derived numerical pose measurements only.
                </p>
              </div>
              <AssessmentBadge status={displayedAssessment} />
            </div>

            {isGeneratingAi && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600 flex items-center gap-3">
                <RefreshCw className="w-4 h-4 text-teal-600 animate-spin shrink-0" />
                <span>Generating movement feedback from pose measurements...</span>
              </div>
            )}

            {!isGeneratingAi && aiError && (
              <div
                role="alert"
                className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5 text-sm text-amber-900">
                  <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">AI feedback could not be generated</p>
                    <p className="text-xs text-amber-800 leading-relaxed">{aiError}</p>
                    <p className="text-xs text-amber-800">
                      All local MediaPipe pose measurements, skeletal frames, and prototype checks above remain available.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetryAiFeedback}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-medium text-amber-900 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry AI Feedback
                </button>
              </div>
            )}

            {!isGeneratingAi && aiFeedback && (
              <div className="space-y-5 text-sm">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Detected Movement Observations
                  </h3>
                  <ul className="space-y-1.5 text-slate-700">
                    {aiFeedback.detectedObservations.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-teal-600 font-semibold mt-0.5">·</span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {aiFeedback.possibleTechniqueErrors.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Possible Technique Issues / Tracking Limits
                    </h3>
                    <ul className="space-y-1.5 text-slate-700">
                      {aiFeedback.possibleTechniqueErrors.map((err, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-amber-600 font-semibold mt-0.5">·</span>
                          <span className="leading-relaxed">{err}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Joint / Movement Focus
                  </h3>
                  <p className="text-slate-800 leading-relaxed">{aiFeedback.jointAttention}</p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Suggestions for Improvement
                  </h3>
                  <ul className="space-y-1.5 text-slate-700">
                    {aiFeedback.suggestions.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-xs text-sky-700 mt-0.5">0{idx + 1}.</span>
                        <span className="leading-relaxed">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* E. Summary */}
          <div className="bg-slate-100/80 border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-2.5">
            <h2 className="text-base font-semibold text-slate-900">
              E. Summary
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {aiFeedback?.overallSummary ??
                (result.trackingStatus === "insufficient"
                  ? `MediaPipe Pose sampled ${result.sampledFramesCount} frames of ${result.exerciseName}, but only ${result.validTrackedFramesCount} frames (${result.trackingCoveragePct}%) had reliable landmark visibility. Re-recording with clearer camera framing is recommended.`
                  : `MediaPipe Pose sampled ${result.sampledFramesCount} frames of ${result.exerciseName} (${result.trackingCoveragePct}% valid frame coverage). Primary measurement (${result.primaryMetricName}) spanned ${result.metricSummary.rangeOfMotion ?? 0}${result.primaryMetricUnit}.`)}
            </p>
            <p className="text-xs text-slate-500 pt-1">
              Note: Observations above come from browser pose tracking and prototype movement heuristics, not from a clinically validated diagnostic model.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Repeat Action */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onAnalyzeAnother}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Analyze Another Video</span>
        </button>
      </div>
    </div>
  );
}
