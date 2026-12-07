import express, { type Request, type Response } from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

interface MovementCheckPayload {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  measuredValue?: string;
  thresholdUsed?: string;
}

interface FeedbackRequestPayload {
  exerciseId: string;
  exerciseName: string;
  videoDurationSec: number;
  sampledFramesCount: number;
  validTrackedFramesCount: number;
  trackingCoveragePct: number;
  averageVisibilityPct: number;
  trackingStatus: "sufficient" | "insufficient";
  activeSide: "left" | "right" | "bilateral" | "unknown";
  primaryMetricName: string;
  primaryMetricUnit: string;
  metricSummary: {
    min: number | null;
    max: number | null;
    rangeOfMotion: number | null;
    start: number | null;
    end: number | null;
    peakTimestampSec: number | null;
  };
  secondaryMetricSummary?: {
    name: string;
    unit: string;
    min: number | null;
    max: number | null;
    delta: number | null;
  };
  movementChecks: MovementCheckPayload[];
  missingLandmarks: string[];
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  app.post("/api/feedback", async (req: Request, res: Response) => {
    const payload = req.body as FeedbackRequestPayload | undefined;

    if (
      !payload ||
      typeof payload.exerciseName !== "string" ||
      typeof payload.trackingStatus !== "string" ||
      !Array.isArray(payload.movementChecks)
    ) {
      res.status(400).json({
        error: "Invalid analysis summary payload. Expected structured pose measurements.",
      });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Gemini AI feedback is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.",
      });
      return;
    }

    const systemInstruction = [
      "You are an academic physiotherapy movement-feedback assistant for a home exercise demonstration prototype.",
      "You receive ONLY numerical pose measurements, landmark visibility statistics, and prototype movement check outcomes derived locally by MediaPipe Pose Landmarker in the user's browser.",
      "Strict Rules:",
      "1. Base every observation and suggestion strictly on the numerical measurements and movement checks provided in the JSON input.",
      "2. NEVER pretend to have seen raw video or movements that were not measured or detected in the provided data.",
      "3. NEVER invent accuracy percentages, clinical diagnoses, or unmeasured joint angles.",
      "4. NEVER claim this prototype uses a trained 1D CNN model or achieves 87.4% accuracy.",
      "5. If trackingStatus is 'insufficient', overallAssessment MUST be 'Insufficient Tracking'. Clearly explain that the video could not be assessed reliably due to missing or low-visibility body landmarks, name the missing landmarks if listed, and suggest practical framing adjustments (camera angle, lighting, keeping target limb in view).",
      "6. If trackingStatus is 'sufficient' and any movementCheck has passed=false, set overallAssessment to 'Possible Technique Issue' and explain the specific detected issue clearly and calmly.",
      "7. If trackingStatus is 'sufficient' and all movementChecks have passed=true, set overallAssessment to 'Appears Correct' while noting it is based on prototype movement heuristics rather than clinical assessment.",
      "8. Keep all prose concise, supportive, and easy for a patient to understand.",
    ].join("\n");

    const prompt = `Analyze the following derived physiotherapy pose-tracking measurements and generate a structured feedback report:\n\n${JSON.stringify(
      payload,
      null,
      2
    )}`;

    try {
      const maxAttempts = 3;
      let responseText = "";
      let lastError: unknown = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  overallAssessment: {
                    type: Type.STRING,
                    description:
                      "Must be exactly one of: 'Appears Correct', 'Possible Technique Issue', or 'Insufficient Tracking'.",
                  },
                  detectedObservations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "2 to 4 factual observations grounded strictly in the provided measurements.",
                  },
                  possibleTechniqueErrors: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "List of possible technique issues or tracking limitations found in the measurements. Empty array if none detected.",
                  },
                  jointAttention: {
                    type: Type.STRING,
                    description:
                      "Which body movement or joint needs attention based on the checks, or a brief note that tracked joints appeared consistent.",
                  },
                  suggestions: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "2 to 3 simple, practical suggestions for improving exercise execution or camera framing.",
                  },
                  overallSummary: {
                    type: Type.STRING,
                    description:
                      "Brief 2 to 3 sentence plain-language summary of the prototype movement analysis.",
                  },
                },
                required: [
                  "overallAssessment",
                  "detectedObservations",
                  "possibleTechniqueErrors",
                  "jointAttention",
                  "suggestions",
                  "overallSummary",
                ],
              },
            },
          });
          responseText = (response.text ?? "").trim();
          lastError = null;
          break;
        } catch (attemptErr) {
          lastError = attemptErr;
          const errStr =
            attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
          const isTransient =
            errStr.includes("503") ||
            errStr.includes("UNAVAILABLE") ||
            errStr.includes("429") ||
            errStr.includes("RESOURCE_EXHAUSTED");
          if (!isTransient || attempt === maxAttempts) {
            break;
          }
          await new Promise((r) => setTimeout(r, 800 * attempt));
        }
      }

      if (lastError) {
        throw lastError;
      }

      if (!responseText) {
        res.status(502).json({
          error: "Gemini returned an empty response while generating movement feedback.",
        });
        return;
      }

      const parsed = JSON.parse(responseText);
      res.json({
        feedback: parsed,
        model: "gemini-4-hydrogen",
      });
    } catch (error) {
      let message =
        error instanceof Error ? error.message : "Unknown error while calling Gemini API.";
      try {
        const parsedErr = JSON.parse(message);
        if (parsedErr?.error?.message) {
          message = parsedErr.error.message;
        }
      } catch {
        // Keep raw message if not JSON
      }
      res.status(502).json({
        error: `Could not generate AI feedback: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/{*path}", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
