import { NextResponse } from "next/server";

const DEFAULT_STT_MODEL = "@cf/openai/whisper-large-v3-turbo";
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

function readTranscript(payload: unknown): string {
  if (typeof payload !== "object" || payload === null) {
    return "";
  }

  const result = (payload as { result?: unknown }).result;

  if (typeof result !== "object" || result === null) {
    return "";
  }

  const resultObject = result as {
    text?: unknown;
    transcription?: unknown;
  };

  if (typeof resultObject.text === "string") {
    return resultObject.text.trim();
  }

  if (typeof resultObject.transcription === "string") {
    return resultObject.transcription.trim();
  }

  return "";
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

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Send the recording as multipart form data." },
      { status: 400 },
    );
  }

  const audio = formData.get("audio");

  if (!(audio instanceof File)) {
    return NextResponse.json(
      { error: "The audio recording is missing." },
      { status: 400 },
    );
  }

  if (audio.size === 0) {
    return NextResponse.json(
      { error: "The audio recording is empty." },
      { status: 400 },
    );
  }

  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "The recording is too large. Please record a shorter turn." },
      { status: 413 },
    );
  }

  const model =
    process.env.CLOUDFLARE_STT_MODEL?.trim() || DEFAULT_STT_MODEL;

  let response: Response;

  try {const audioBytes = new Uint8Array(await audio.arrayBuffer());
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
            audio: Array.from(audioBytes),
            task: "transcribe",
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
  } catch (error) {
    console.error("[voice/transcribe] Cloudflare request failed:", error);
    return NextResponse.json(
      { error: "Could not reach Cloudflare transcription." },
      { status: 502 },
    );
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    // Log the status only; do not log the audio or API token.
    console.error(
      "[voice/transcribe] Cloudflare returned status:",
      response.status,
    );
    return NextResponse.json(
      { error: `Cloudflare transcription failed (${response.status}).` },
      { status: 502 },
    );
  }

  const text = readTranscript(payload).slice(0, 3000);

  if (!text) {
    return NextResponse.json(
      { error: "Cloudflare did not return any transcribed text." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    text,
    model,
    source: "cloudflare-workers-ai",
  });
}