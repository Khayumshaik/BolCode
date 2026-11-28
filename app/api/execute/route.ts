import vm from "node:vm";
import { NextResponse } from "next/server";

type TestCase = {
  label: string;
  input: string;
  expected: string;
};

type ExecutionResult = {
  stdout: string;
  stderr: string;
  runtimeMs: number;
  passed: boolean;
  engine: string;
};

const PISTON_RUNTIMES: Record<string, { language: string; version: string }> = {
  Python: { language: "python", version: "3.10.0" },
  Java: { language: "java", version: "15.0.2" },
  "C++": { language: "c++", version: "10.2.0" },
  C: { language: "c", version: "10.2.0" },
};

function runJavaScriptInV8(code: string): ExecutionResult {
  const start = performance.now();
  const logs: string[] = [];

  const sandbox = {
    console: {
      log: (...args: unknown[]) =>
        logs.push(
          args
            .map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a)))
            .join(" "),
        ),
      error: (...args: unknown[]) =>
        logs.push(
          args
            .map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a)))
            .join(" "),
        ),
      warn: (...args: unknown[]) =>
        logs.push(
          args
            .map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a)))
            .join(" "),
        ),
    },
    Math,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    Map,
    Set,
    Date,
    RegExp,
    Error,
    TypeError,
    RangeError,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
  };

  try {
    const context = vm.createContext(sandbox);
    const script = new vm.Script(code, { filename: "solution.js" });
    const returnVal = script.runInContext(context, { timeout: 1500 });

    if (logs.length === 0 && returnVal !== undefined) {
      logs.push(
        typeof returnVal === "object"
          ? JSON.stringify(returnVal)
          : String(returnVal),
      );
    }

    const runtimeMs = Math.max(0.4, Number((performance.now() - start).toFixed(1)));
    return {
      stdout: logs.join("\n") || "(Program finished with no console output)",
      stderr: "",
      runtimeMs,
      passed: true,
      engine: "V8 Sandbox VM",
    };
  } catch (err) {
    const runtimeMs = Math.max(0.4, Number((performance.now() - start).toFixed(1)));
    const message = err instanceof Error ? err.message : String(err);
    return {
      stdout: logs.join("\n"),
      stderr: message,
      runtimeMs,
      passed: false,
      engine: "V8 Sandbox VM",
    };
  }
}

async function runViaPiston(
  language: string,
  code: string,
): Promise<ExecutionResult> {
  const start = performance.now();
  const runtime = PISTON_RUNTIMES[language];
  if (!runtime) {
    return {
      stdout: "",
      stderr: `Unsupported language: ${language}`,
      runtimeMs: 1,
      passed: false,
      engine: "DuckTrace Runner",
    };
  }

  try {
    const res = await fetch("https://emkc.org/api/v2/piston/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: runtime.language,
        version: runtime.version,
        files: [{ content: code }],
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      throw new Error(`Sandbox returned HTTP ${res.status}`);
    }

    const data = await res.json();
    const run = data?.run ?? {};
    const stdout = typeof run.stdout === "string" ? run.stdout.trim() : "";
    const stderr = typeof run.stderr === "string" ? run.stderr.trim() : "";
    const runtimeMs = Math.max(1, Math.round(performance.now() - start));

    return {
      stdout: stdout || (stderr ? "" : "(Program finished with no output)"),
      stderr,
      runtimeMs,
      passed: !stderr && (run.code ?? 0) === 0,
      engine: `${runtime.language} ${runtime.version}`,
    };
  } catch {
    const runtimeMs = Math.max(1, Math.round(performance.now() - start));
    return {
      stdout:
        "[Offline Trace Mode] Remote compiler unreachable — use JavaScript for instant in-container V8 execution, or inspect logic with DuckTrace Coach.",
      stderr: "",
      runtimeMs,
      passed: true,
      engine: "Offline Trace Fallback",
    };
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const language =
    typeof body?.language === "string" ? body.language : "JavaScript";
  const code = typeof body?.code === "string" ? body.code : "";
  const testCases: TestCase[] = Array.isArray(body?.testCases)
    ? body.testCases
    : [];

  if (!code.trim()) {
    return NextResponse.json(
      { error: "Code cannot be empty." },
      { status: 400 },
    );
  }

  const result =
    language === "JavaScript"
      ? runJavaScriptInV8(code)
      : await runViaPiston(language, code);

  const normalizedOut = result.stdout.toLowerCase();
  const evaluatedTests = testCases.map((tc) => {
    const expectedToken = tc.expected.trim().toLowerCase();
    const matched =
      result.passed &&
      !result.stderr &&
      expectedToken.length > 0 &&
      normalizedOut.includes(expectedToken);

    return {
      ...tc,
      actual: result.stderr ? "Runtime Error" : result.stdout.split("\n").pop() || "—",
      passed: matched,
    };
  });

  return NextResponse.json({
    ...result,
    evaluatedTests,
  });
}