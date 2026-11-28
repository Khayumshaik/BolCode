import { NextResponse } from "next/server";

type ElevenLabsResponse = {
  signed_url?: string;
  detail?: string | { message?: string };
  message?: string;
};

export async function GET() {
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  const apiKey = process.env.ELEVENLABS_API_KEY;

  if (!agentId || !apiKey) {
    return NextResponse.json(
      { error: "ElevenLabs is not configured on the server." },
      { status: 500 },
    );
  }

  const url = new URL(
    "https://api.elevenlabs.io/v1/convai/conversation/get_signed_url",
  );
  url.searchParams.set("agent_id", agentId);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { "xi-api-key": apiKey },
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as
      | ElevenLabsResponse
      | null;

    if (!response.ok) {
      const detail = data?.detail;
      const message =
        typeof detail === "string"
          ? detail
          : typeof detail === "object" && detail !== null
            ? detail.message
            : data?.message;

      return NextResponse.json(
        { error: message || "ElevenLabs could not create a voice session." },
        { status: response.status },
      );
    }

    if (!data?.signed_url) {
      return NextResponse.json(
        { error: "ElevenLabs did not return a signed session URL." },
        { status: 502 },
      );
    }

    return NextResponse.json(
      { signedUrl: data.signed_url },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not reach ElevenLabs." },
      { status: 502 },
    );
  }
}