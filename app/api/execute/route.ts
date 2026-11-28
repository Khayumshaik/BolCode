import { NextResponse } from "next/server";

type SupportedLanguage = "python" | "c" | "java" | "cpp";

const LANGUAGE_CONFIG: Record<
  SupportedLanguage,
  { runtime: string; fileName: string }
> = {
  python: { runtime: "python", fileName: "main.py" },
  c: { runtime: "c", fileName: "main.c" },
  java: { runtime: "java", fileName: "Main.java" },
  cpp: { runtime: "cpp", fileName: "main.cpp" },
};

export async function POST(request: Request) {
  let body: { language?: unknown; code?: unknown; stdin?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const language = body.language as SupportedLanguage;
  const code = typeof body.code === "string" ? body.code : "";
  const stdin = typeof body.stdin === "string" ? body.stdin : "";

  if (!language || !(language in LANGUAGE_CONFIG)) {
    return NextResponse.json(
      { error: "Unsupported language. Choose Python, C, Java, or C++." },
      { status: 400 },
    );
  }

  if (!code.trim()) {
    return NextResponse.json(
      { error: "Write some code before running." },
      { status: 400 },
    );
  }

  const config = LANGUAGE_CONFIG[language];
  const startedAt = performance.now();

  try {
    const res = await fetch("https://emkc.org/api/v2/piston/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: config.runtime,
        version: "*",
        files: [{ name: config.fileName, content: code }],
        stdin,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data) {
      return NextResponse.json(
        { error: data?.message || "Code execution service returned an error." },
        { status: 502 },
      );
    }

    const compileStderr =
      typeof data.compile?.stderr === "string" ? data.compile.stderr : "";
    const compileCode =
      typeof data.compile?.code === "number" ? data.compile.code : 0;

    if (compileCode !== 0) {
      return NextResponse.json({
        success: false,
        stage: "compile",
        stdout: "",
        stderr: compileStderr || "Compilation failed.",
        durationMs: Math.round(performance.now() - startedAt),
      });
    }

    const stdout = typeof data.run?.stdout === "string" ? data.run.stdout : "";
    const stderr = typeof data.run?.stderr === "string" ? data.run.stderr : "";
    const exitCode = typeof data.run?.code === "number" ? data.run.code : 0;

    return NextResponse.json({
      success: exitCode === 0,
      stage: "run",
      stdout,
      stderr,
      exitCode,
      durationMs: Math.round(performance.now() - startedAt),
    });
  } catch (error) {
    console.error("[execute] Error:", error);
    return NextResponse.json(
      { error: "Could not reach the code execution sandbox." },
      { status: 502 },
    );
  }
}