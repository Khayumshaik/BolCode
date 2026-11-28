import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function POST(request: Request) {
  const apiKey = (process.env.GEMINI_API_KEY ?? "")
    .replace(/^["']|["']$/g, "")
    .trim();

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

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: cleanMimeType,
            data: base64Audio,
          },
        },
        "Transcribe this audio verbatim. Return only the spoken words.",
      ],
      config: {
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const text = (response.text || "").trim();
    if (!text) {
      return NextResponse.json(
        { error: "No speech was detected in the recording." },
        { status: 502 },
      );
    }

    return NextResponse.json({ text, model: "gemini-2.5-flash" });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[voice/transcribe] Error:", msg);
    return NextResponse.json(
      { error: `Transcription failed: ${msg}` },
      { status: 502 },
    );
  }
}