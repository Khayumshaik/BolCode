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

  const body = await request.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const language = body?.language || "Python";
  const problemTitle = body?.problemTitle || "Practice";
  const problemPrompt = body?.problemPrompt || "";
  const code = body?.code || "";
  const cursorLine = body?.cursorLine || 1;

  const ai = new GoogleGenAI({ apiKey });
  const modelsToTry = ["gemini-3.8-flash", "gemini-2.5-flash"];
  const errors: string[] = [];

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `You are DuckTrace, a patient beginner-first coding tutor for Python, C, Java, and C++.
Guide the student step-by-step in 2 to 4 short sentences without giving away the full answer. Avoid markdown symbols so text-to-speech reads cleanly.

Problem: ${problemTitle} (${problemPrompt})
Language: ${language} | Cursor Line: ${cursorLine}
Current Code:
${code}

Student Question: ${message}`,
      });

      const reply = (response.text || "").trim();
      if (reply) {
        return NextResponse.json({ reply, model });
      }
      errors.push(`${model}: returned empty reply`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${model}: ${msg}`);
    }
  }

  return NextResponse.json(
    { error: `Gemini coach failed -> ${errors.join(" | ")}` },
    { status: 502 },
  );
}