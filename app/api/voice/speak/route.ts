import { NextResponse } from "next/server";

const DEFAULT_TTS_MODEL = "@cf/deepgram/aura-1";
const MAX_TEXT_LENGTH = 3000;

function getAudioValue(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }

  const root = payload as Record<string, unknown>;
  const result = root.result;

  if (typeof result === "object" && result !== null) {
    const resultObject = result as Record<string, unknown>;
    return resultObject.audio ?? resultObject.audio_base64 ?? resultObject.data;
  }

  return root.audio ?? root.audio_base64;
}

function decodeAudio(value: unknown): ArrayBuffer | null {
  if (typeof value === "string") {
    const base64 = value.replace(/^data:[^;]+;base64,/i, "");

    try {
      const bytes = Buffer.from(base64, "base64");
      if (bytes.byteLength === 0) return null;

      const output = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(output).set(bytes);
      return output;
    } catch {
      return null;
    }
  }

  if (
    Array.isArray(value) &&
    value.every(
      (byte) =>
        typeof byte === "number" &&
        Number.isInteger(byte) &&
        byte >= 0 &&
        byte <= 255,
    )
  ) {
    const output = new ArrayBuffer(value.length);
    new Uint8Array(output).set(value as number[]);
    return output;
  }

  return null;
}

export async function POST(request: Request) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const apiToken =
    process.env.CLOUDFLARE_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_API_KEY?.trim() ||
    "";

  if (!accountId || !apiToken) {
    return NextResponse.json(
      { error: "Cloudflare Workers AI is not configured on the server." },
      { status: 503 },
    );
  }

  if (!/^[a-f0-9]{32}$/i.test(accountId)) {
    return NextResponse.json(
      { error: "The Cloudflare account ID is not valid." },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send the text as a JSON request body." },
      { status: 400 },
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "The request body is invalid." }, { status: 400 });
  }

  const rawText = (body as { text?: unknown }).text;
  const text =
    typeof rawText === "string" ? rawText.trim().slice(0, MAX_TEXT_LENGTH) : "";

  if (!text) {
    return NextResponse.json({ error: "Text to speak is required." }, { status: 400 });
  }

  const model =
    process.env.CLOUDFLARE_TTS_MODEL?.trim() || DEFAULT_TTS_MODEL;
  const speaker =
    process.env.CLOUDFLARE_TTS_SPEAKER?.trim() || "luna";

  let response: Response;

  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text, speaker }),
        signal: AbortSignal.timeout(30_000),
      },
    );
  } catch (error) {
    console.error("[voice/speak] Cloudflare request failed:", error);
    return NextResponse.json(
      { error: "Could not reach Cloudflare speech generation." },
      { status: 502 },
    );
  }

  if (!response.ok) {
    console.error("[voice/speak] Cloudflare returned status:", response.status);
    return NextResponse.json(
      { error: `Cloudflare speech generation failed (${response.status}).` },
      { status: 502 },
    );
  }

  let audio: ArrayBuffer | null = null;
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.startsWith("audio/") || contentType.includes("octet-stream")) {
    audio = await response.arrayBuffer();
  } else {
    const payload: unknown = await response.json().catch(() => null);
    audio = decodeAudio(getAudioValue(payload));
  }

  if (!audio || audio.byteLength === 0) {
    return NextResponse.json(
      { error: "Cloudflare did not return usable audio." },
      { status: 502 },
    );
  }

  return new Response(audio, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}