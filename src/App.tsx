import { useEffect, useState } from "react";
import { DEFAULT_THRESHOLDS } from "./data/exercises";
import { analyzeExerciseVideo } from "./services/poseAnalyzer";
import { AnalyzeView } from "./components/AnalyzeView";
import { HomePage } from "./components/HomePage";
import { ResultsDashboard } from "./components/ResultsDashboard";
import type {
  AiFeedbackReport,
  AnalysisProgress,
  ExerciseId,
  PoseAnalysisResult,
  PrototypeThresholds,
} from "./types/physio";

type AppView = "home" | "analyze" | "results";

export default function App() {
  const [view, setView] = useState<AppView>("home");
  const [selectedExerciseId, setSelectedExerciseId] =
    useState<ExerciseId>("quadriceps_sets");
  const [thresholds, setThresholds] =
    useState<PrototypeThresholds>(DEFAULT_THRESHOLDS);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [analysisResult, setAnalysisResult] = useState<PoseAnalysisResult | null>(
    null
  );
  const [aiFeedback, setAiFeedback] = useState<AiFeedbackReport | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // Clean up object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const handleVideoSelected = (file: File) => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(nextUrl);
    setAnalysisError(null);
    setAnalysisResult(null);
    setAiFeedback(null);
    setAiError(null);
  };

  const handleVideoRemoved = () => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    setVideoFile(null);
    setVideoUrl(null);
    setAnalysisError(null);
    setAnalysisResult(null);
    setAiFeedback(null);
    setAiError(null);
  };

  const fetchAiFeedback = async (result: PoseAnalysisResult) => {
    setIsGeneratingAi(true);
    setAiError(null);
    setAiFeedback(null);

    try {
      const payload = {
        exerciseId: result.exerciseId,
        exerciseName: result.exerciseName,
        videoDurationSec: result.videoDurationSec,
        sampledFramesCount: result.sampledFramesCount,
        validTrackedFramesCount: result.validTrackedFramesCount,
        trackingCoveragePct: result.trackingCoveragePct,
        averageVisibilityPct: result.averageVisibilityPct,
        trackingStatus: result.trackingStatus,
        activeSide: result.activeSide,
        primaryMetricName: result.primaryMetricName,
        primaryMetricUnit: result.primaryMetricUnit,
        metricSummary: result.metricSummary,
        secondaryMetricSummary: result.secondaryMetricSummary,
        movementChecks: result.movementChecks,
        missingLandmarks: result.missingLandmarks,
      };

      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Server responded with status ${res.status}.`);
      }

      if (!data?.feedback) {
        throw new Error("Server response did not contain a feedback report.");
      }

      setAiFeedback(data.feedback as AiFeedbackReport);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to connect to AI feedback service.";
      setAiError(msg);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (!videoFile || !videoUrl) return;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAiFeedback(null);
    setAiError(null);

    try {
      const result = await analyzeExerciseVideo(
        videoFile,
        videoUrl,
        selectedExerciseId,
        thresholds,
        (prog) => setProgress(prog)
      );

      setAnalysisResult(result);
      setView("results");

      // Trigger Gemini AI feedback generation from numerical measurements only
      setProgress({
        stage: "generating_feedback",
        currentFrame: result.sampledFramesCount,
        totalFrames: result.sampledFramesCount,
        timestampSec: result.videoDurationSec,
        message: "Generating AI movement feedback...",
      });

      await fetchAiFeedback(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while analyzing the video.";
      setAnalysisError(message);
    } finally {
      setIsAnalyzing(false);
      setProgress(null);
    }
  };

  const handleStartAnalysisFromHome = (exerciseId?: ExerciseId) => {
    if (exerciseId) {
      setSelectedExerciseId(exerciseId);
    }
    setView("analyze");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAnalyzeAnother = () => {
    handleVideoRemoved();
    setView("analyze");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isAnalyzeActive = view === "analyze" || view === "results";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar: 3-zone contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView("home")}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer text-left truncate max-w-[230px] sm:max-w-none"
          >
            AI Physiotherapy Exercise Monitor
          </button>

          <nav
            aria-label="Main navigation"
            className="flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setView("home")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === "home"
                  ? "border-teal-600 text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setView("analyze")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAnalyzeActive
                  ? "border-teal-600 text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Analyze Exercise
            </button>
          </nav>

          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (view === "results") {
                  handleAnalyzeAnother();
                } else {
                  setView("analyze");
                }
              }}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Analysis
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {view === "home" && (
          <HomePage onStartAnalysis={handleStartAnalysisFromHome} />
        )}

        {view === "analyze" && (
          <AnalyzeView
            selectedExerciseId={selectedExerciseId}
            onSelectExercise={setSelectedExerciseId}
            thresholds={thresholds}
            onChangeThresholds={setThresholds}
            videoFile={videoFile}
            videoUrl={videoUrl}
            onVideoSelected={handleVideoSelected}
            onVideoRemoved={handleVideoRemoved}
            onRunAnalysis={handleRunAnalysis}
            isAnalyzing={isAnalyzing}
            progress={progress}
            analysisError={analysisError}
          />
        )}

        {view === "results" && analysisResult && videoUrl && (
          <ResultsDashboard
            result={analysisResult}
            videoUrl={videoUrl}
            aiFeedback={aiFeedback}
            aiError={aiError}
            isGeneratingAi={isGeneratingAi}
            onRetryAiFeedback={() => fetchAiFeedback(analysisResult)}
            onAnalyzeAnother={handleAnalyzeAnother}
          />
        )}
      </main>

      {/* Quiet Footer with Required Academic Prototype Disclaimer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p className="leading-relaxed">
            This application is an academic demonstration prototype. Its movement analysis and feedback are not a substitute for professional physiotherapy assessment.
          </p>
          <p className="whitespace-nowrap shrink-0">
            AI Physiotherapy Exercise Monitor
          </p>
        </div>
      </footer>
    </div>
  );
}
