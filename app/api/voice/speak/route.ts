import { NextResponse } from "next/server";

const DEFAULT_TTS_MODEL = "@cf/deepgram/aura-1";
const MAX_TEXT_CHARS = 1200;

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " Look at the code snippet in the chat. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*#_~]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

export async function POST(request: Request) {
  let body: { text?: unknown; speaker?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const rawText = typeof body.text === "string" ? body.text.trim() : "";
  if (!rawText) {
    return NextResponse.json(
      { error: "Text is required for speech synthesis." },
      { status: 400 },
    );
  }

  const text = cleanTextForSpeech(rawText);
  const speaker =
    typeof body.speaker === "string" && body.speaker.trim()
      ? body.speaker.trim()
      : "asteria";

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const apiToken =
    process.env.CLOUDFLARE_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_API_KEY?.trim() ||
    "";
  const model = process.env.CLOUDFLARE_TTS_MODEL?.trim() || DEFAULT_TTS_MODEL;

  if (!accountId || !apiToken) {
    return NextResponse.json(
      { error: "Cloudflare Workers AI is not configured on the server." },
      { status: 503 },
    );
  }

  try {
    const cfRes = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text, speaker }),
        signal: AbortSignal.timeout(25_000),
      },
    );

    if (!cfRes.ok) {
      const errJson = await cfRes.json().catch(() => null);
      const detail =
        errJson?.errors?.[0]?.message || `Cloudflare TTS error (${cfRes.status})`;
      console.error("[voice/speak] Cloudflare failed:", cfRes.status, detail);
      return NextResponse.json({ error: detail }, { status: 502 });
    }

    const audioBuffer = await cfRes.arrayBuffer();
    if (!audioBuffer.byteLength) {
      return NextResponse.json(
        { error: "Cloudflare returned empty audio." },
        { status: 502 },
      );
    }

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": cfRes.headers.get("content-type") || "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[voice/speak] Request error:", error);
    return NextResponse.json(
      { error: "Could not reach Cloudflare speech synthesis." },
      { status: 502 },
    );
  }
}