import { ArrowRight, CheckCircle2, ShieldCheck, Video } from "lucide-react";
import { EXERCISES } from "../data/exercises";
import type { ExerciseId } from "../types/physio";
import { ExerciseJointDiagram } from "./ExerciseJointDiagram";

interface HomePageProps {
  onStartAnalysis: (exerciseId?: ExerciseId) => void;
}

export function HomePage({ onStartAnalysis }: HomePageProps) {
  return (
    <div className="space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-2xl p-6 sm:p-10">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-teal-700 tracking-wide">
              Academic Demonstration Prototype · Computer Vision &amp; AI Feedback
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              Monitor home physiotherapy exercises with pose tracking
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Upload a short exercise recording to track 33 body landmarks directly in your browser using MediaPipe Pose, measure joint angles over time, inspect skeletal overlays, and receive clear AI-assisted movement feedback.
            </p>
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartAnalysis()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                <span>Start Analysis</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#supported-exercises"
                className="inline-flex items-center justify-center px-4 py-3 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium text-sm transition-colors whitespace-nowrap shrink-0"
              >
                View Supported Exercises
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                Local browser video processing
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Video className="w-4 h-4 text-sky-600 shrink-0" />
                No webcam or account required
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                4 supported exercises
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[360px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
          <img
            src="/src/assets/images/physio_home_hero_1796559034741.jpg"
            alt="Patient performing guided seated knee extension in a bright physiotherapy studio"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/80 via-slate-900/35 to-transparent p-5">
            <p className="text-xs font-medium text-slate-100">
              MediaPipe 33-landmark skeletal tracking · Frame-by-frame joint angle measurement
            </p>
          </div>
        </div>
      </section>

      {/* Supported Exercises Strip */}
      <section id="supported-exercises" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900">
              Supported Physiotherapy Exercises
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select any of the four research exercises to inspect monitored joints or start video analysis.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {EXERCISES.map((exercise) => (
            <button
              key={exercise.id}
              type="button"
              onClick={() => onStartAnalysis(exercise.id)}
              className="group text-left bg-white border border-slate-200 hover:border-teal-500 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <div className="space-y-3">
                <ExerciseJointDiagram exerciseId={exercise.id} className="w-14 h-14" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900 group-hover:text-teal-700 transition-colors">
                    {exercise.name}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed line-clamp-3">
                    {exercise.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 truncate">
                  {exercise.monitoredJoints.join(" · ")}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3-Step Workflow + Methodology Transparency */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="text-xl font-semibold text-slate-900">
            How the Demonstration Works
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono font-semibold text-sky-700">01. Upload Video</p>
              <h3 className="text-sm font-semibold text-slate-900">
                Choose exercise &amp; clip
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Select one of the four exercises and upload an MP4, MOV, or WebM recording. Original video files never leave your device.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-mono font-semibold text-teal-700">02. Pose Detection</p>
              <h3 className="text-sm font-semibold text-slate-900">
                Browser landmark tracking
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                MediaPipe Pose samples frames locally, filters low-visibility landmarks, and computes joint angles and movement patterns over time.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-mono font-semibold text-sky-700">03. Review Feedback</p>
              <h3 className="text-sm font-semibold text-slate-900">
                Visual &amp; AI explanation
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Inspect skeletal overlay frames, angle charts, and a Gemini summary grounded strictly in the measured movement data.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-slate-100/80 border border-slate-200 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Prototype Scope &amp; Research Note
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            This web prototype demonstrates real-time browser pose tracking with transparent, configurable movement checks and AI explanation.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            It does not run offline trained 1D CNN weights or issue clinical diagnoses, and low-visibility videos are flagged rather than guessed.
          </p>
        </div>
      </section>
    </div>
  );
}
