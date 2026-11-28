import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function POST(request: Request) {
  const rawKey = process.env.GEMINI_API_KEY ?? "";
  const apiKey = rawKey.replace(/^["']|["']$/g, "").trim();

  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is missing in .env.local." },
      { status: 503 },
    );
  }

  const formData = await request.formData().catch(() => null);
  const audio = formData?.get("audio");

  if (!(audio instanceof File) || audio.size === 0) {
    return NextResponse.json(
      { error: "The audio recording is missing or empty." },
      { status: 400 },
    );
  }

  const cleanMimeType = (audio.type || "audio/webm").split(";")[0].trim();
  const base64Audio = Buffer.from(await audio.arrayBuffer()).toString("base64");

  const ai = new GoogleGenAI({ apiKey });
  const modelsToTry = ["gemini-3.8-flash", "gemini-2.5-flash"];
  const errors: string[] = [];

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            inlineData: {
              mimeType: cleanMimeType,
              data: base64Audio,
            },
          },
          "Transcribe this audio recording verbatim. Output only the spoken words, nothing else.",
        ],
      });

      const text = (response.text || "").trim();
      if (text) {
        return NextResponse.json({ text, model });
      }
      errors.push(`${model}: returned empty text`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${model}: ${msg}`);
      console.error(`[voice/transcribe] ${model} failed:`, msg);
    }
  }

  return NextResponse.json(
    { error: `Gemini transcription failed (${cleanMimeType}) -> ${errors.join(" | ")}` },
    { status: 502 },
  );
}