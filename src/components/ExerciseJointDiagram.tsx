import type { ExerciseId } from "../types/physio";

interface JointIllustrationProps {
  exerciseId: ExerciseId;
  className?: string;
}

export function ExerciseJointDiagram({ exerciseId, className = "w-14 h-14" }: JointIllustrationProps) {
  switch (exerciseId) {
    case "quadriceps_sets":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="12" fill="#F0FDFA" />
          {/* Seated torso + extended leg */}
          <path d="M20 16 L20 36 L38 36 L52 34" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Active hip-knee-ankle highlight */}
          <path d="M20 36 L38 36 L52 34" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="20" cy="14" r="3.5" fill="#CBD5E1" />
          <circle cx="20" cy="36" r="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="38" cy="36" r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="52" cy="34" r="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
          {/* Angle arc */}
          <path d="M31 36 A7 7 0 0 1 44 35" stroke="#0284C7" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      );
    case "shoulder_external_rotation":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="12" fill="#F0F9FF" />
          {/* Torso & shoulder line */}
          <path d="M20 20 L38 20 M29 20 L29 48" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          {/* Upper arm + rotated forearm */}
          <path d="M38 20 L38 36 L52 34" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 36 L44 46" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="2.5 2.5" strokeLinecap="round" />
          <circle cx="38" cy="20" r="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="38" cy="36" r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="52" cy="34" r="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );
    case "ankle_dorsiflexion_circles":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="12" fill="#F0FDFA" />
          {/* Shin -> Ankle -> Foot */}
          <path d="M26 14 L26 38 L42 42" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 38 L22 44" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
          {/* Circular trajectory */}
          <ellipse cx="42" cy="40" rx="8" ry="6" stroke="#0284C7" strokeWidth="1.75" strokeDasharray="3 2" />
          <circle cx="26" cy="14" r="3.5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="26" cy="38" r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="42" cy="42" r="3.5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );
    case "seated_hip_abduction":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="12" fill="#F0F9FF" />
          {/* Midline */}
          <line x1="32" y1="12" x2="32" y2="54" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />
          {/* Shoulders & hips */}
          <path d="M22 18 L42 18 M24 34 L40 34" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
          {/* Left neutral leg + right abducted leg */}
          <path d="M24 34 L24 50" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M40 34 L51 48" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" />
          <circle cx="22" cy="18" r="3" fill="#64748B" />
          <circle cx="42" cy="18" r="3" fill="#64748B" />
          <circle cx="40" cy="34" r="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="51" cy="48" r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );
  }
}
