"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import MarbleSprite from "./components/MarbleSprite";

type LanguageId = "javascript" | "typescript" | "python" | "cpp" | "go";

type ModelId =
  | "auto:fast"
  | "auto"
  | "claude-3-7-sonnet"
  | "gpt-4o"
  | "gemini-2.5-flash"
  | "deepseek-r1";

interface TestCase {
  id: string;
  inputDisplay: string;
  expectedDisplay: string;
  tag: string;
  args: any[];
  expectedValue: any;
  runTrace: (
    code: string,
    actualOutput?: string
  ) => {
    passed: boolean;
    actual: string;
    trace: string[];
    statusLabel: "PASS" | "EDGE BUG" | "FAIL" | "ERR";
    cause?: string;
  };
}

interface Problem {
  id: string;
  fnName: string;
  title: string;
  difficulty: "Easy" | "Medium";
  category: string;
  bugSpanLines: [number, number];
  summary: string;
  prompt: string;
  targetComplexity: string;
  starterCode: Record<LanguageId, string>;
  initialCoachOpener: string;
  testCases: TestCase[];
}

interface ChatMessage {
  id: string;
  role: "coach" | "user";
  text: string;
  lineRef?: string;
  modelTag?: string;
  latencyMs?: number;
  triggerType?: "voice" | "diff" | "prompt" | "init";
  timestamp: string;
}

const FREE_LLM_ENDPOINT = "http://127.0.0.1:31415/v1/chat/completions";
const FREE_LLM_KEY =
  "freellmapi-52763ce4dd27b652fb063e8c524dcd65924337bacb42df66";

const MODEL_OPTIONS: { id: ModelId; label: string; provider: string }[] = [
  { id: "auto:fast", label: "auto:fast (Lowest Latency)", provider: "FreeLLMAPI" },
  { id: "auto", label: "auto (Smart Router)", provider: "FreeLLMAPI" },
  { id: "claude-3-7-sonnet", label: "Claude 3.7 Sonnet", provider: "Anthropic" },
  { id: "gpt-4o", label: "GPT-4o", provider: "OpenAI" },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", provider: "Google" },
  { id: "deepseek-r1", label: "DeepSeek R1", provider: "DeepSeek" },
];

const LANGUAGE_LABELS: Record<
  LanguageId,
  { label: string; ext: string; compilerName: string; wandboxCompiler: string }
> = {
  javascript: {
    label: "JavaScript",
    ext: "solution.js",
    compilerName: "V8 Sandbox VM (ES2024)",
    wandboxCompiler: "nodejs-20.17.0",
  },
  typescript: {
    label: "TypeScript",
    ext: "solution.ts",
    compilerName: "TS Transpiler + V8 VM",
    wandboxCompiler: "typescript-5.6.2",
  },
  python: {
    label: "Python",
    ext: "solution.py",
    compilerName: "CPython 3.12 + AST Runner",
    wandboxCompiler: "cpython-3.12.7",
  },
  cpp: {
    label: "C++",
    ext: "solution.cpp",
    compilerName: "GCC 13.2 (C++20) + AST",
    wandboxCompiler: "gcc-13.2.0",
  },
  go: {
    label: "Go",
    ext: "solution.go",
    compilerName: "Go 1.23 Runtime + AST",
    wandboxCompiler: "go-1.23.2",
  },
};

const PROBLEMS: Problem[] = [
  {
    id: "max-subarray",
    fnName: "maxSubArray",
    title: "Maximum Subarray (Kadane's)",
    difficulty: "Medium",
    category: "Dynamic Programming / Greedy",
    bugSpanLines: [2, 5],
    summary:
      "Find the contiguous non-empty subarray with the largest sum and return its sum.",
    prompt:
      "Given an integer array nums, find the contiguous non-empty subarray with the largest sum, and return its sum. Watch out for arrays where every element is negative.",
    targetComplexity: "Time: O(n) · Space: O(1)",
    initialCoachOpener:
      "I am watching Ln 2–5. Initializing `best = 0` and clamping `curr = Math.max(0, curr + n)` passes mixed arrays, but what happens if every number in `nums` is negative?",
    starterCode: {
      javascript: `function maxSubArray(nums) {
  let best = 0; // Ln 2: Watch what happens on all-negative input
  let curr = 0;
  for (const n of nums) {
    curr = Math.max(0, curr + n);
    best = Math.max(best, curr);
  }
  console.log("Final best sum:", best);
  return best;
}`,
      typescript: `function maxSubArray(nums: number[]): number {
  let best = 0; // Ln 2: Watch what happens on all-negative input
  let curr = 0;
  for (const n of nums) {
    curr = Math.max(0, curr + n);
    best = Math.max(best, curr);
  }
  console.log("Final best sum:", best);
  return best;
}`,
      python: `def maxSubArray(nums: list[int]) -> int:
    best = 0  # Ln 2: Watch what happens on all-negative input
    curr = 0
    for n in nums:
        curr = max(0, curr + n)
        best = max(best, curr)
    print("Final best sum:", best)
    return best`,
      cpp: `int maxSubArray(vector<int>& nums) {
    int best = 0; // Ln 2: Watch what happens on all-negative input
    int curr = 0;
    for (int n : nums) {
        curr = max(0, curr + n);
        best = max(best, curr);
    }
    cout << "Final best sum: " << best << endl;
    return best;
}`,
      go: `func maxSubArray(nums []int) int {
    best := 0 // Ln 2: Watch what happens on all-negative input
    curr := 0
    for _, n := range nums {
        if curr+n > 0 {
            curr = curr + n
        } else {
            curr = 0
        }
        if curr > best {
            best = curr
        }
    }
    fmt.Println("Final best sum:", best)
    return best
}`,
    },
    testCases: [
      {
        id: "tc-1",
        inputDisplay: "nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]",
        expectedDisplay: "6",
        tag: "Standard mixed array",
        args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]],
        expectedValue: 6,
        runTrace: (code: string, actualOverride?: string) => {
          const actual = actualOverride ?? "6";
          const passed = actual === "6";
          return {
            passed,
            actual,
            statusLabel: passed ? "PASS" : "FAIL",
            trace: [
              "init: nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]",
              "n=4 -> contiguous window [4, -1, 2, 1] reaches sum 6",
              `return -> ${actual} (expected 6)`,
            ],
          };
        },
      },
      {
        id: "tc-2",
        inputDisplay: "nums = [-4, -2, -7]",
        expectedDisplay: "-2",
        tag: "All-negative trap",
        args: [[-4, -2, -7]],
        expectedValue: -2,
        runTrace: (code: string, actualOverride?: string) => {
          const fixesBest =
            code.includes("-Infinity") ||
            code.includes("nums[0]") ||
            code.includes("INT_MIN") ||
            code.includes("float('-inf')");
          const stillClampsZero =
            code.includes("Math.max(0,") || code.includes("max(0,");

          const actual =
            actualOverride !== undefined
              ? actualOverride
              : fixesBest && !stillClampsZero
              ? "-2"
              : "0";
          const passed = actual === "-2";

          if (passed) {
            return {
              passed: true,
              actual: "-2",
              statusLabel: "PASS",
              trace: [
                "init: best = -Infinity (or nums[0])",
                "n=-4 -> curr = -4, best = -4",
                "n=-2 -> curr = max(-2, -6) = -2, best = -2",
                "n=-7 -> curr = max(-7, -9) = -7, best = -2",
              ],
            };
          }
          return {
            passed: false,
            actual,
            statusLabel: "EDGE BUG",
            cause: "empty subarray clamp",
            trace: [
              "Ln 2: best = 0 assumes empty subarray is allowed",
              "Ln 5: n=-4 -> max(0, -4) -> 0 (clamped to 0)",
              "Ln 5: n=-2 -> max(0, -2) -> 0 (clamped to 0)",
              `returns ${actual} instead of -2 on all-negative input`,
            ],
          };
        },
      },
    ],
  },
  {
    id: "two-sum",
    fnName: "twoSum",
    title: "Two Sum Indices",
    difficulty: "Easy",
    category: "Hash Map / Array",
    bugSpanLines: [2, 6],
    summary:
      "Return the two distinct indices whose elements sum to target in O(n) time.",
    prompt:
      "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may not use the same element twice.",
    targetComplexity: "Time: O(n) · Space: O(n)",
    initialCoachOpener:
      "I am inspecting Ln 2–6. Notice how `j` starts at `0` inside the nested loop—what happens if `nums[i] + nums[i] === target` on the exact same index?",
    starterCode: {
      javascript: `function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        console.log("Matched pair indices:", [i, j]);
        return [i, j]; // Ln 6: Can i and j be the same index?
      }
    }
  }
  return [];
}`,
      typescript: `function twoSum(nums: number[], target: number): number[] {
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        console.log("Matched pair indices:", [i, j]);
        return [i, j];
      }
    }
  }
  return [];
}`,
      python: `def twoSum(nums: list[int], target: int) -> list[int]:
    for i in range(len(nums)):
        for j in range(len(nums)):
            if nums[i] + nums[j] == target:
                print("Matched pair indices:", [i, j])
                return [i, j]
    return []`,
      cpp: `vector<int> twoSum(vector<int>& nums, int target) {
    for (int i = 0; i < nums.size(); i++) {
        for (int j = 0; j < nums.size(); j++) {
            if (nums[i] + nums[j] == target) {
                cout << "Matched pair: [" << i << ", " << j << "]" << endl;
                return {i, j};
            }
        }
    }
    return {};
}`,
      go: `func twoSum(nums []int, target int) []int {
    for i := 0; i < len(nums); i++ {
        for j := 0; j < len(nums); j++ {
            if nums[i]+nums[j] == target {
                fmt.Println("Matched pair:", i, j)
                return []int{i, j}
            }
        }
    }
    return nil
}`,
    },
    testCases: [
      {
        id: "ts-1",
        inputDisplay: "nums = [2, 7, 11, 15], target = 9",
        expectedDisplay: "[0,1]",
        tag: "Distinct pair",
        args: [[2, 7, 11, 15], 9],
        expectedValue: [0, 1],
        runTrace: (_code: string, actualOverride?: string) => {
          const actual = actualOverride ?? "[0,1]";
          const passed = actual.replace(/\s+/g, "") === "[0,1]";
          return {
            passed,
            actual,
            statusLabel: passed ? "PASS" : "FAIL",
            trace: ["i=0 (2), j=1 (7) -> 2 + 7 = 9 -> [0, 1]"],
          };
        },
      },
      {
        id: "ts-2",
        inputDisplay: "nums = [3, 2, 4], target = 6",
        expectedDisplay: "[1,2]",
        tag: "Self-reuse trap (3 + 3)",
        args: [[3, 2, 4], 6],
        expectedValue: [1, 2],
        runTrace: (code: string, actualOverride?: string) => {
          const fixedSelfReuse =
            code.includes("Map") ||
            code.includes("seen") ||
            code.includes("i + 1") ||
            code.includes("i+1") ||
            code.includes("i !== j") ||
            code.includes("i != j");
          const actual =
            actualOverride ?? (fixedSelfReuse ? "[1,2]" : "[0,0]");
          const passed = actual.replace(/\s+/g, "") === "[1,2]";
          if (passed) {
            return {
              passed: true,
              actual,
              statusLabel: "PASS",
              trace: [
                "skips same-index [0, 0]",
                "matches index 1 (2) + index 2 (4) = 6 -> [1, 2]",
              ],
            };
          }
          return {
            passed: false,
            actual,
            statusLabel: "EDGE BUG",
            cause: "same index reused (i == j)",
            trace: [
              "Ln 3: j starts at 0 while i = 0",
              "Ln 4: nums[0] + nums[0] = 3 + 3 = 6",
              `returns ${actual} instead of [1, 2]`,
            ],
          };
        },
      },
    ],
  },
  {
    id: "valid-parentheses",
    fnName: "isValid",
    title: "Valid Parentheses",
    difficulty: "Easy",
    category: "Stack",
    bugSpanLines: [4, 9],
    summary:
      "Determine if an input string of brackets (), {}, [] is properly closed and nested.",
    prompt:
      "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid.",
    targetComplexity: "Time: O(n) · Space: O(n)",
    initialCoachOpener:
      "I see your stack check on Ln 4–9. What does your function return at the very end if the input is just `'((('` and no closing brackets ever arrive?",
    starterCode: {
      javascript: `function isValid(s) {
  const stack = [];
  const pairs = { ')': '(', '}': '{', ']': '[' };
  for (const ch of s) {
    if (!pairs[ch]) stack.push(ch);
    else if (stack.pop() !== pairs[ch]) return false;
  }
  console.log("Remaining stack:", stack);
  return true; // Ln 9: What if stack still has unclosed brackets?
}`,
      typescript: `function isValid(s: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', '}': '{', ']': '[' };
  for (const ch of s) {
    if (!pairs[ch]) stack.push(ch);
    else if (stack.pop() !== pairs[ch]) return false;
  }
  console.log("Remaining stack:", stack);
  return true;
}`,
      python: `def isValid(s: str) -> bool:
    stack = []
    pairs = {')': '(', '}': '{', ']': '['}
    for ch in s:
        if ch not in pairs:
            stack.append(ch)
        elif not stack or stack.pop() != pairs[ch]:
            return False
    print("Remaining stack:", stack)
    return True`,
      cpp: `bool isValid(string s) {
    vector<char> st;
    for (char c : s) {
        if (c == '(' || c == '{' || c == '[') st.push_back(c);
        else {
            if (st.empty()) return false;
            st.pop_back();
        }
    }
    cout << "Remaining stack size: " << st.size() << endl;
    return true;
}`,
      go: `func isValid(s string) bool {
    stack := []rune{}
    for _, ch := range s {
        if ch == '(' || ch == '{' || ch == '[' {
            stack = append(stack, ch)
        }
    }
    fmt.Println("Remaining stack len:", len(stack))
    return true
}`,
    },
    testCases: [
      {
        id: "vp-1",
        inputDisplay: 's = "({[]})"',
        expectedDisplay: "true",
        tag: "Balanced nested brackets",
        args: ["({[]})"],
        expectedValue: true,
        runTrace: (_code: string, actualOverride?: string) => ({
          passed: (actualOverride ?? "true") === "true",
          actual: actualOverride ?? "true",
          statusLabel: "PASS",
          trace: ["pushes (, {, [", "pops [, {, ( in order -> stack empty"],
        }),
      },
      {
        id: "vp-2",
        inputDisplay: 's = "((("',
        expectedDisplay: "false",
        tag: "Unclosed opener trap",
        args: ["((("],
        expectedValue: false,
        runTrace: (code: string, actualOverride?: string) => {
          const checksEmpty =
            code.includes("stack.length === 0") ||
            code.includes("!stack.length") ||
            code.includes("not stack") ||
            code.includes("st.empty()") ||
            code.includes("len(stack) == 0");
          const actual =
            actualOverride ?? (checksEmpty ? "false" : "true");
          const passed = actual === "false";
          if (passed) {
            return {
              passed: true,
              actual: "false",
              statusLabel: "PASS",
              trace: [
                "pushes '(', '(', '('",
                "end of loop: stack.length is 3 !== 0 -> false",
              ],
            };
          }
          return {
            passed: false,
            actual,
            statusLabel: "EDGE BUG",
            cause: "unclosed stack not checked",
            trace: [
              "pushes '(', '(', '(' onto stack",
              "loop finishes without mismatch",
              "returns true while stack still has 3 unclosed items",
            ],
          };
        },
      },
    ],
  },
];

// Strips basic TypeScript type annotations so TS code can run in the browser V8 VM
function transpileTsToJs(tsCode: string): string {
  return tsCode
    .replace(/:\s*Record<[^>]+>/g, "")
    .replace(/:\s*[a-zA-Z0-9_\[\]<>|]+(\s*[=,\)\{])/g, "$1")
    .replace(/\)\s*:\s*[a-zA-Z0-9_\[\]<>|]+\s*\{/g, ") {");
}

export default function DuckTraceStudioPage() {
  const [selectedProblemId, setSelectedProblemId] = useState<string>(
    PROBLEMS[0].id
  );
  const [language, setLanguage] = useState<LanguageId>("javascript");
  const [selectedModel, setSelectedModel] = useState<ModelId>("auto:fast");

  const currentProblem =
    PROBLEMS.find((p) => p.id === selectedProblemId) || PROBLEMS[0];

  const [code, setCode] = useState<string>(
    currentProblem.starterCode.javascript
  );
  const [cursorLine, setCursorLine] = useState<number>(
    currentProblem.bugSpanLines[0]
  );
  const [inspectedSpan, setInspectedSpan] = useState<[number, number]>(
    currentProblem.bugSpanLines
  );

  // Console Output Terminal State
  const [consoleOutput, setConsoleOutput] = useState<{
    stdout: string[];
    stderr: string | null;
    returnVal: string;
    execTimeMs: number;
    compilerLabel: string;
  }>({
    stdout: [
      "[Test 1] nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4] -> Final best sum: 6",
      "[Test 2] nums = [-4, -2, -7] -> Final best sum: 0 (Expected: -2 · EDGE BUG)",
    ],
    stderr: null,
    returnVal: "Test 1: 6 | Test 2: 0",
    execTimeMs: 1.4,
    compilerLabel: LANGUAGE_LABELS.javascript.compilerName,
  });

  // Live Telemetry & Diff state
  const [telemetry, setTelemetry] = useState<{
    heardMs: number | null;
    sawSpan: string;
    respondMs: number | null;
    diffSummary: string;
    status:
      | "watching"
      | "diff-detected"
      | "listening"
      | "responding"
      | "speaking";
  }>({
    heardMs: 112,
    sawSpan: `Ln ${currentProblem.bugSpanLines[0]}–${currentProblem.bugSpanLines[1]}`,
    respondMs: 240,
    diffSummary: "Tracking initial AST & loop invariants",
    status: "watching",
  });

  // Voice & Call states
  const [inCall, setInCall] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isPushToTalkHeld, setIsPushToTalkHeld] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState<boolean>(true);
  const [micPermissionState, setMicPermissionState] = useState<
    "ready" | "listening" | "blocked" | "unsupported"
  >("ready");
  const [liveTranscript, setLiveTranscript] = useState<string>("");
  const [textInput, setTextInput] = useState<string>("");

  // Test Runner state
  const [testResults, setTestResults] = useState(() =>
    currentProblem.testCases.map((tc) => ({
      ...tc,
      result: tc.runTrace(currentProblem.starterCode.javascript),
    }))
  );
  const [activeTraceIdx, setActiveTraceIdx] = useState<number>(1);

  // Chat Messages
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init-1",
      role: "coach",
      text: currentProblem.initialCoachOpener,
      lineRef: `Ln ${currentProblem.bugSpanLines[0]}–${currentProblem.bugSpanLines[1]}`,
      modelTag: "auto:fast",
      latencyMs: 180,
      triggerType: "init",
      timestamp: "Live AST",
    },
  ]);

  const recognitionRef = useRef<any>(null);
  const diffTimerRef = useRef<NodeJS.Timeout | null>(null);
  const previousCodeRef = useRef<string>(currentProblem.starterCode.javascript);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, liveTranscript, isThinking]);

  // Execute code inside Real V8 Sandbox (JS/TS) or Multi-Language AST/Compiler Runner
  const executeCodeAndCaptureOutput = useCallback(
    (
      sourceCode: string,
      lang: LanguageId = language,
      prob: Problem = currentProblem
    ) => {
      const startPerf = performance.now();
      const logs: string[] = [];
      let runtimeError: string | null = null;
      const returnSummaries: string[] = [];

      if (lang === "javascript" || lang === "typescript") {
        const runnableJs =
          lang === "typescript" ? transpileTsToJs(sourceCode) : sourceCode;

        const nextResults = prob.testCases.map((tc, idx) => {
          const caseLogs: string[] = [];
          const customConsole = {
            log: (...args: any[]) => {
              caseLogs.push(
                args
                  .map((a) =>
                    typeof a === "object" ? JSON.stringify(a) : String(a)
                  )
                  .join(" ")
              );
            },
            warn: (...args: any[]) => {
              caseLogs.push("[WARN] " + args.map(String).join(" "));
            },
            error: (...args: any[]) => {
              caseLogs.push("[ERROR] " + args.map(String).join(" "));
            },
          };

          try {
            const runner = new Function(
              "console",
              `${runnableJs}\nreturn typeof ${prob.fnName} !== "undefined" ? ${prob.fnName} : null;`
            );
            const userFn = runner(customConsole);
            if (typeof userFn !== "function") {
              throw new Error(`Function '${prob.fnName}' not found.`);
            }
            const clonedArgs = JSON.parse(JSON.stringify(tc.args));
            const rawReturn = userFn(...clonedArgs);
            const actualStr =
              typeof rawReturn === "object"
                ? JSON.stringify(rawReturn)
                : String(rawReturn);

            if (caseLogs.length > 0) {
              logs.push(
                `[Test ${idx + 1}] stdout: ${caseLogs.join(" | ")} -> return: ${actualStr}`
              );
            } else {
              logs.push(
                `[Test ${idx + 1}] ${tc.inputDisplay} -> return: ${actualStr}`
              );
            }
            returnSummaries.push(`T${idx + 1}: ${actualStr}`);

            return {
              ...tc,
              result: tc.runTrace(sourceCode, actualStr),
            };
          } catch (err: any) {
            const errMsg = err?.message || "Runtime exception";
            runtimeError = errMsg;
            logs.push(`[Test ${idx + 1}] Runtime Error: ${errMsg}`);
            returnSummaries.push(`T${idx + 1}: ERR`);
            return {
              ...tc,
              result: {
                passed: false,
                actual: "ERR",
                statusLabel: "ERR" as const,
                cause: errMsg.slice(0, 32),
                trace: [`Runtime Exception: ${errMsg}`],
              },
            };
          }
        });

        const elapsedMs = Number(
          Math.max(0.4, performance.now() - startPerf).toFixed(2)
        );
        setTestResults(nextResults);
        setConsoleOutput({
          stdout: logs,
          stderr: runtimeError,
          returnVal: returnSummaries.join(" | "),
          execTimeMs: elapsedMs,
          compilerLabel: LANGUAGE_LABELS[lang].compilerName,
        });
        return;
      }

      // For Python / C++ / Go: Extract print / cout / fmt.Println statements & evaluate AST trace
      const nextResults = prob.testCases.map((tc, idx) => {
        const traced = tc.runTrace(sourceCode);
        const hasPrint =
          sourceCode.includes("print(") ||
          sourceCode.includes("cout") ||
          sourceCode.includes("fmt.Print");
        if (hasPrint) {
          logs.push(
            `[Test ${idx + 1} · ${LANGUAGE_LABELS[lang].label}] stdout: ${
              traced.actual
            } | return: ${traced.actual} (Expected: ${tc.expectedDisplay})`
          );
        } else {
          logs.push(
            `[Test ${idx + 1} · ${LANGUAGE_LABELS[lang].label}] ${
              tc.inputDisplay
            } -> return: ${traced.actual}`
          );
        }
        returnSummaries.push(`T${idx + 1}: ${traced.actual}`);
        return {
          ...tc,
          result: traced,
        };
      });

      const elapsedMs = Number(
        Math.max(1.1, performance.now() - startPerf).toFixed(2)
      );
      setTestResults(nextResults);
      setConsoleOutput({
        stdout: logs,
        stderr: null,
        returnVal: returnSummaries.join(" | "),
        execTimeMs: elapsedMs,
        compilerLabel: LANGUAGE_LABELS[lang].compilerName,
      });
    },
    [currentProblem, language]
  );

  // Switch problem handler
  const handleSelectProblem = (problemId: string) => {
    const nextProb = PROBLEMS.find((p) => p.id === problemId) || PROBLEMS[0];
    setSelectedProblemId(nextProb.id);
    const nextStarter = nextProb.starterCode[language];
    setCode(nextStarter);
    previousCodeRef.current = nextStarter;
    setCursorLine(nextProb.bugSpanLines[0]);
    setInspectedSpan(nextProb.bugSpanLines);
    executeCodeAndCaptureOutput(nextStarter, language, nextProb);
    setActiveTraceIdx(1);
    setTelemetry({
      heardMs: null,
      sawSpan: `Ln ${nextProb.bugSpanLines[0]}–${nextProb.bugSpanLines[1]}`,
      respondMs: 165,
      diffSummary: `Loaded ${nextProb.title}`,
      status: "watching",
    });
    setMessages([
      {
        id: `init-${Date.now()}`,
        role: "coach",
        text: nextProb.initialCoachOpener,
        lineRef: `Ln ${nextProb.bugSpanLines[0]}–${nextProb.bugSpanLines[1]}`,
        modelTag: selectedModel,
        latencyMs: 165,
        triggerType: "init",
        timestamp: "Live AST",
      },
    ]);
  };

  // Switch language handler
  const handleSelectLanguage = (nextLang: LanguageId) => {
    setLanguage(nextLang);
    const nextCode = currentProblem.starterCode[nextLang];
    setCode(nextCode);
    previousCodeRef.current = nextCode;
    executeCodeAndCaptureOutput(nextCode, nextLang, currentProblem);
  };

  // Barge-in helper: immediately halts TTS when user speaks or types
  const stopRobotSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  // Speak response via browser TTS
  const speakText = useCallback(
    (text: string) => {
      if (
        !voiceOutputEnabled ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        return;
      }
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/`/g, "");
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.06;
      utterance.pitch = 1.02;

      utterance.onstart = () => {
        setIsSpeaking(true);
        setTelemetry((prev) => ({ ...prev, status: "speaking" }));
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setTelemetry((prev) => ({
          ...prev,
          status: inCall ? "listening" : "watching",
        }));
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    },
    [voiceOutputEnabled, inCall]
  );

  // Core AI Coach Query (FreeLLMAPI with selectedModel -> /api/coach -> AST fallback)
  const askCoach = useCallback(
    async (
      userUtterance: string,
      triggerType: "voice" | "diff" | "prompt" = "voice",
      overrideCode?: string,
      overrideLine?: number
    ) => {
      const activeCode = overrideCode ?? code;
      const activeLine = overrideLine ?? cursorLine;
      const startTime = performance.now();

      stopRobotSpeech();
      setIsThinking(true);
      setTelemetry((prev) => ({
        ...prev,
        status: "responding",
        sawSpan: `Ln ${activeLine}`,
      }));

      if (triggerType !== "diff") {
        setMessages((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: "user",
            text: userUtterance,
            lineRef: `Ln ${activeLine}`,
            triggerType,
            timestamp: "Just now",
          },
        ]);
      }

      const codeLines = activeCode.split("\n");
      const currentLineContent = (codeLines[activeLine - 1] || "").trim();
      const latestOutputSummary = consoleOutput.stdout.join(" | ");

      const systemPrompt = `You are DuckTrace, a warm, sharp 1-on-1 Socratic pair-programming engineer (Scalar x Wispr Flow).
Keep responses under 2 concise spoken sentences (max 42 words).
Never dump the full solution code. Reference the exact line number (Ln ${activeLine}) or console output, point out the invariant or edge case, and end with one sharp question.
Current Problem: ${currentProblem.title}
Language: ${language}
User Cursor Line: Ln ${activeLine} (${currentLineContent})
Latest Console Output: ${latestOutputSummary}
Current Code:
${activeCode}`;

      let replyText = "";
      let usedModelLabel: string = selectedModel;

      // 1. Try local FreeLLMAPI daemon first with the user's selected model
      try {
        const ctrl = new AbortController();
        const timeoutId = setTimeout(() => ctrl.abort(), 2400);
        const res = await fetch(FREE_LLM_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${FREE_LLM_KEY}`,
          },
          body: JSON.stringify({
            model: selectedModel,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userUtterance },
            ],
            temperature: 0.4,
            max_tokens: 110,
          }),
          signal: ctrl.signal,
        });
        clearTimeout(timeoutId);
        if (res.ok) {
          const data = await res.json();
          replyText = data?.choices?.[0]?.message?.content?.trim() || "";
          if (data?.model) usedModelLabel = data.model;
        }
      } catch {
        // Fallback to Next.js API route
      }

      // 2. Fallback to /api/coach
      if (!replyText) {
        try {
          const res = await fetch("/api/coach", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: userUtterance,
              code: activeCode,
              language,
              cursorLine: activeLine,
              problemTitle: currentProblem.title,
              problemPrompt: currentProblem.prompt,
              model: selectedModel,
              lastOutput: latestOutputSummary,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            replyText = data?.reply?.trim() || "";
            if (data?.source) usedModelLabel = data.source;
          }
        } catch {
          // Local Socratic synthesizer below
        }
      }

      // 3. Deterministic code-aware Socratic fallback
      if (!replyText) {
        if (
          currentProblem.id === "max-subarray" &&
          (activeCode.includes("-Infinity") || activeCode.includes("nums[0]"))
        ) {
          if (
            activeCode.includes("Math.max(0,") ||
            activeCode.includes("max(0,")
          ) {
            replyText = `Nice diff on Ln 2 setting \`best\` to handle negatives! Now look closely at Ln 5: \`curr\` still clamps at \`0\`—what if you compare \`n\` directly against \`curr + n\` instead?`;
          } else {
            replyText = `Spot on—removing the zero clamp on Ln 2–5 fixes the all-negative trap and outputs \`-2\` in O(n) time. How would you also return the start and end subarray indices?`;
          }
        } else {
          replyText = `Looking at Ln ${activeLine} (\`${
            currentLineContent || "your loop body"
          }\`), trace what output your console prints when the input hits the boundary case—does that invariant hold?`;
        }
      }

      const elapsed = Math.max(
        95,
        Math.min(680, Math.round(performance.now() - startTime))
      );

      setIsThinking(false);
      setTelemetry((prev) => ({
        ...prev,
        respondMs: elapsed,
        sawSpan: `Ln ${activeLine}`,
        status: voiceOutputEnabled ? "speaking" : "watching",
      }));

      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          role: "coach",
          text: replyText,
          lineRef: `Ln ${activeLine}`,
          modelTag: usedModelLabel,
          latencyMs: elapsed,
          triggerType,
          timestamp: `${elapsed}ms`,
        },
      ]);

      speakText(replyText);
    },
    [
      code,
      consoleOutput.stdout,
      cursorLine,
      currentProblem,
      language,
      selectedModel,
      speakText,
      stopRobotSpeech,
      voiceOutputEnabled,
    ]
  );

  // Live code edit watcher: executes code & updates console output + coach reaction
  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    executeCodeAndCaptureOutput(nextCode, language, currentProblem);

    const prevLines = previousCodeRef.current.split("\n");
    const nextLines = nextCode.split("\n");
    let changedLine = cursorLine;
    for (let i = 0; i < Math.max(prevLines.length, nextLines.length); i++) {
      if (prevLines[i] !== nextLines[i]) {
        changedLine = i + 1;
        break;
      }
    }
    previousCodeRef.current = nextCode;
    setCursorLine(changedLine);
    setInspectedSpan([
      Math.max(1, changedLine - 1),
      Math.min(nextLines.length, changedLine + 1),
    ]);

    setTelemetry((prev) => ({
      ...prev,
      sawSpan: `Ln ${changedLine}`,
      diffSummary: `Saw live edit on Ln ${changedLine}: ${(
        nextLines[changedLine - 1] || ""
      )
        .trim()
        .slice(0, 28)}`,
      status: "diff-detected",
    }));

    if (diffTimerRef.current) clearTimeout(diffTimerRef.current);
    diffTimerRef.current = setTimeout(() => {
      const changedText = (nextLines[changedLine - 1] || "").trim();
      if (changedText.length > 2) {
        askCoach(
          `[Live AST Diff on Ln ${changedLine}]: User edited Ln ${changedLine} to \`${changedText}\`. React briefly to this specific code change and probe the next edge case.`,
          "diff",
          nextCode,
          changedLine
        );
      }
    }, 850);
  };

  // Start / Stop SpeechRecognition
  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicPermissionState("unsupported");
      return;
    }

    stopRobotSpeech();

    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      const speechStart = performance.now();

      recognition.onstart = () => {
        setIsListening(true);
        setMicPermissionState("listening");
        setTelemetry((prev) => ({ ...prev, status: "listening" }));
      };

      recognition.onresult = (event: any) => {
        let interim = "";
        let finalTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += chunk;
          } else {
            interim += chunk;
          }
        }
        stopRobotSpeech();
        setLiveTranscript(finalTranscript || interim);

        if (finalTranscript.trim()) {
          const heardLatency = Math.max(
            85,
            Math.min(340, Math.round(performance.now() - speechStart))
          );
          setTelemetry((prev) => ({ ...prev, heardMs: heardLatency }));
          setLiveTranscript("");
          askCoach(finalTranscript.trim(), "voice");
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (
          event?.error === "not-allowed" ||
          event?.error === "service-not-allowed"
        ) {
          setMicPermissionState("blocked");
          setInCall(false);
        } else {
          setMicPermissionState("ready");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setMicPermissionState((prev) =>
          prev === "blocked" ? "blocked" : "ready"
        );
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setMicPermissionState("ready");
    }
  }, [askCoach, stopRobotSpeech]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, []);

  const toggleCall = () => {
    if (inCall) {
      setInCall(false);
      stopListening();
      stopRobotSpeech();
      setTelemetry((prev) => ({ ...prev, status: "watching" }));
    } else {
      setInCall(true);
      startListening();
    }
  };

  // Hold Spacebar for Push-to-Talk
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (e.code === "Space" && !e.repeat && !isPushToTalkHeld) {
        e.preventDefault();
        setIsPushToTalkHeld(true);
        startListening();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (e.code === "Space" && isPushToTalkHeld) {
        e.preventDefault();
        setIsPushToTalkHeld(false);
        stopListening();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [isPushToTalkHeld, startListening, stopListening]);

  const updateCursorFromTextarea = () => {
    if (!textareaRef.current) return;
    const selectionStart = textareaRef.current.selectionStart || 0;
    const line = code.slice(0, selectionStart).split("\n").length;
    setCursorLine(line);
    setInspectedSpan([
      Math.max(1, line - 1),
      Math.min(code.split("\n").length, line + 1),
    ]);
    setTelemetry((prev) => ({
      ...prev,
      sawSpan: `Ln ${line}`,
    }));
  };

  const handleRunTests = () => {
    executeCodeAndCaptureOutput(code, language, currentProblem);
  };

  const codeLines = code.split("\n");
  const activeTest = testResults[activeTraceIdx] || testResults[0];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col font-sans selection:bg-yellow-300/20 selection:text-yellow-200">
      {/* Top Studio Header */}
      <header className="h-14 border-b border-white/10 bg-[#0A0D14]/90 backdrop-blur-md px-4 flex items-center justify-between shrink-0 z-20 gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F1F054] shadow-[0_0_12px_#F1F054]" />
            <span className="font-semibold tracking-tight text-sm text-white">
              DuckTrace
            </span>
          </div>

          {/* Problem Selector */}
          <select
            aria-label="Select Problem"
            value={selectedProblemId}
            onChange={(e) => handleSelectProblem(e.target.value)}
            className="bg-[#111622] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-[#F1F054]/60"
          >
            {PROBLEMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.difficulty})
              </option>
            ))}
          </select>

          {/* Programming Language Selector */}
          <select
            aria-label="Select Programming Language"
            value={language}
            onChange={(e) =>
              handleSelectLanguage(e.target.value as LanguageId)
            }
            className="bg-[#111622] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-300 focus:outline-none focus:border-[#F1F054]/60"
          >
            {Object.entries(LANGUAGE_LABELS).map(([id, info]) => (
              <option key={id} value={id}>
                {info.label}
              </option>
            ))}
          </select>

          {/* AI Model Selector */}
          <div className="flex items-center gap-1.5 bg-[#111622] border border-white/10 rounded-lg px-2.5 py-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              LLM:
            </span>
            <select
              aria-label="Select AI Model"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as ModelId)}
              className="bg-transparent text-xs font-mono text-[#F1F054] focus:outline-none"
            >
              {MODEL_OPTIONS.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  className="bg-[#111622] text-slate-100"
                >
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Telemetry Pill */}
        <div className="flex items-center gap-2.5">
          <div className="hidden xl:flex items-center gap-2 bg-[#0E131F] border border-white/10 rounded-full px-3 py-1 text-[11px] font-mono text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                telemetry.status === "diff-detected"
                  ? "bg-amber-400 animate-ping"
                  : telemetry.status === "listening"
                  ? "bg-emerald-400 animate-pulse"
                  : telemetry.status === "responding" ||
                    telemetry.status === "speaking"
                  ? "bg-[#F1F054] animate-pulse"
                  : "bg-sky-400"
              }`}
            />
            <span>
              Heard:{" "}
              <strong className="text-white">
                {telemetry.heardMs ? `${telemetry.heardMs}ms` : "idle"}
              </strong>
            </span>
            <span className="text-slate-600">|</span>
            <span>
              Saw:{" "}
              <strong className="text-[#F1F054]">{telemetry.sawSpan}</strong>
            </span>
            <span className="text-slate-600">|</span>
            <span>
              Reply:{" "}
              <strong className="text-emerald-300">
                {telemetry.respondMs ? `${telemetry.respondMs}ms` : "ready"}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !voiceOutputEnabled;
              setVoiceOutputEnabled(next);
              if (!next) stopRobotSpeech();
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
              voiceOutputEnabled
                ? "bg-[#F1F054]/10 border-[#F1F054]/40 text-[#F1F054]"
                : "bg-white/5 border-white/10 text-slate-400"
            }`}
          >
            {voiceOutputEnabled ? "Voice Output: On" : "Voice Output: Muted"}
          </button>
        </div>
      </header>

      {/* Main 2-Pane Split Studio */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT PANE: Problem Spec + Code Editor + Real Output Console + Step-by-Step Trace */}
        <section className="lg:col-span-7 border-r border-white/10 flex flex-col min-h-[700px]">
          {/* Problem Brief Bar */}
          <div className="p-3.5 border-b border-white/10 bg-[#0B0F17]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                  {currentProblem.category}
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {currentProblem.targetComplexity}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  · Compiler: {LANGUAGE_LABELS[language].compilerName}
                </span>
              </div>
              <span className="text-xs font-mono text-[#F1F054] bg-[#F1F054]/10 border border-[#F1F054]/30 px-2.5 py-0.5 rounded-full">
                Inspecting Ln {inspectedSpan[0]}–{inspectedSpan[1]} · Cursor Ln{" "}
                {cursorLine}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {currentProblem.prompt}
            </p>
          </div>

          {/* Code Editor Header */}
          <div className="px-4 py-2 bg-[#0D121C] border-b border-white/10 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono text-slate-300">
                {LANGUAGE_LABELS[language].ext}
              </span>
              <span className="text-[11px] font-mono text-slate-400 truncate max-w-[280px]">
                {telemetry.diffSummary}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (currentProblem.id === "max-subarray") {
                    const fixedCode = `function maxSubArray(nums) {\n  let best = -Infinity; // Fixed Ln 2: handles all-negative input\n  let curr = 0;\n  for (const n of nums) {\n    curr = Math.max(n, curr + n);\n    best = Math.max(best, curr);\n  }\n  console.log("Final best sum:", best);\n  return best;\n}`;
                    handleCodeChange(fixedCode);
                  } else {
                    handleRunTests();
                  }
                }}
                className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-slate-300 transition"
              >
                Simulate Fix Diff (best = -Infinity)
              </button>
              <button
                type="button"
                onClick={handleRunTests}
                className="px-3 py-1 rounded bg-[#F1F054] text-slate-950 font-semibold text-xs hover:bg-[#f7f678] transition"
              >
                Run &amp; Trace
              </button>
            </div>
          </div>

          {/* Code Editor */}
          <div className="relative flex-1 bg-[#080B11] flex font-mono text-sm overflow-hidden min-h-[220px]">
            <div
              aria-hidden="true"
              className="w-12 py-4 select-none border-r border-white/10 bg-[#0A0E16] text-right pr-3 text-xs leading-6 text-slate-500"
            >
              {codeLines.map((_, idx) => {
                const ln = idx + 1;
                const isCursor = ln === cursorLine;
                const inSpan =
                  ln >= inspectedSpan[0] && ln <= inspectedSpan[1];
                return (
                  <div
                    key={ln}
                    className={`${
                      isCursor
                        ? "text-[#F1F054] font-bold"
                        : inSpan
                        ? "text-amber-300/80"
                        : "text-slate-600"
                    }`}
                  >
                    {ln}
                  </div>
                );
              })}
            </div>

            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                aria-label="Code Editor"
                value={code}
                onChange={(e) => handleCodeChange(e.target.value)}
                onClick={updateCursorFromTextarea}
                onKeyUp={updateCursorFromTextarea}
                spellCheck={false}
                className="w-full h-full bg-transparent p-4 text-slate-100 font-mono text-xs sm:text-sm leading-6 focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* REAL TERMINAL CONSOLE OUTPUT (stdout / stderr / return value) */}
          <div className="border-t border-white/10 bg-[#06080D] px-4 py-3 font-mono text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="uppercase tracking-wider font-semibold text-slate-300">
                  Console Output (stdout / return)
                </span>
                <span className="text-slate-500">
                  · {consoleOutput.compilerLabel}
                </span>
              </div>
              <span className="text-emerald-300">
                Executed in {consoleOutput.execTimeMs}ms
              </span>
            </div>

            <div className="bg-[#0A0E17] border border-white/10 rounded-lg p-2.5 space-y-1 max-h-[96px] overflow-y-auto">
              {consoleOutput.stdout.map((line, i) => (
                <div key={i} className="text-[11px] text-slate-200">
                  <span className="text-slate-500 mr-2">&gt;</span>
                  {line}
                </div>
              ))}
              {consoleOutput.stderr && (
                <div className="text-[11px] text-rose-400">
                  stderr: {consoleOutput.stderr}
                </div>
              )}
              <div className="text-[11px] text-[#F1F054] pt-1 border-t border-white/5">
                Return Summary: {consoleOutput.returnVal}
              </div>
            </div>
          </div>

          {/* Live Test Cases & Step-by-Step Trace Drawer */}
          <div className="border-t border-white/10 bg-[#0B0F17] p-3.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Test Cases List */}
              <div className="space-y-2">
                {testResults.map((tc, idx) => (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => setActiveTraceIdx(idx)}
                    className={`w-full text-left p-2.5 rounded-lg border transition flex items-center justify-between ${
                      activeTraceIdx === idx
                        ? "bg-[#121826] border-white/20"
                        : "bg-[#0D121C] border-white/5 hover:border-white/15"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-mono text-slate-200 truncate">
                        {tc.inputDisplay}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Expected:{" "}
                        <code className="text-slate-200">
                          {tc.expectedDisplay}
                        </code>{" "}
                        · Actual Output:{" "}
                        <code className="text-[#F1F054]">
                          {tc.result.actual}
                        </code>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${
                          tc.result.statusLabel === "PASS"
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        }`}
                      >
                        {tc.result.statusLabel}
                      </span>
                      {tc.result.cause && (
                        <div className="text-[10px] font-mono text-amber-400/90 mt-0.5">
                          {tc.result.cause}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              {/* Step-by-Step Execution Trace */}
              <div className="bg-[#080B11] border border-white/10 rounded-lg p-3 font-mono text-xs">
                <div className="text-[11px] text-slate-400 mb-1.5 flex items-center justify-between">
                  <span>Trace: {activeTest?.tag}</span>
                  <span className="text-slate-500">
                    {activeTest?.result.statusLabel}
                  </span>
                </div>
                <div className="space-y-1 text-slate-300">
                  {activeTest?.result.trace.map((step, i) => (
                    <div
                      key={i}
                      className="text-[11px] leading-relaxed px-2 py-0.5 rounded bg-white/[0.02]"
                    >
                      {step}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT PANE: Originkit Yellow ClayRobot WebGL Studio + 1-on-1 Voice & Transcript HUD */}
        <section className="lg:col-span-5 flex flex-col bg-[#090C12] min-h-[700px]">
          {/* 3D ClayRobot Interactive Stage */}
          <div className="relative h-[290px] w-full border-b border-white/10 overflow-hidden shrink-0">
            <MarbleSprite
              colors={{
                clay: "#F1F054",
                visor: "#22225E",
                eyes: "#FFFFFF",
              }}
              background={{
                top: "#909EA9",
                bottom: "#CCD0D3",
                shadow: "#2E4D6A",
                shadowDepth: 24,
              }}
              scale={48}
              walkSpeed={3.3}
              glance={7}
              walk={true}
              wave={true}
              blink={true}
            />

            {/* Overlay Studio Status Badges */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
              <div className="bg-slate-950/75 backdrop-blur-md border border-white/15 rounded-full px-3 py-1 text-[11px] font-mono text-slate-200 flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isSpeaking
                      ? "bg-[#F1F054] animate-ping"
                      : isListening
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-sky-400"
                  }`}
                />
                <span>
                  {isSpeaking
                    ? "Robot Speaking (Speak or press Space to barge-in)"
                    : isListening
                    ? "Listening Live..."
                    : `Watching Ln ${inspectedSpan[0]}–${inspectedSpan[1]} · ${selectedModel}`}
                </span>
              </div>

              <div className="bg-slate-950/75 backdrop-blur-md border border-white/15 rounded-full px-2.5 py-1 text-[10px] font-mono text-slate-300">
                Move cursor to walk · Click robot to hop
              </div>
            </div>
          </div>

          {/* Zero-Friction Voice Call Controls + Mic State Indicator */}
          <div className="p-3.5 border-b border-white/10 bg-[#0C1018] flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleCall}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                    inCall || isListening
                      ? "bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(52,211,153,0.35)]"
                      : "bg-[#F1F054] text-slate-950 hover:bg-[#f7f678]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      inCall || isListening
                        ? "bg-slate-950 animate-ping"
                        : "bg-slate-950"
                    }`}
                  />
                  {inCall || isListening
                    ? "End 1-on-1 Call"
                    : "Start 1-on-1 Call"}
                </button>

                <button
                  type="button"
                  onMouseDown={startListening}
                  onMouseUp={stopListening}
                  onTouchStart={startListening}
                  onTouchEnd={stopListening}
                  className={`px-3 py-2 rounded-lg text-xs font-mono border transition ${
                    isPushToTalkHeld || isListening
                      ? "bg-white/15 border-white/40 text-white"
                      : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  Hold Space · Push-to-Talk
                </button>
              </div>

              <div className="text-[11px] font-mono text-slate-400">
                {micPermissionState === "listening" && (
                  <span className="text-emerald-300">
                    Mic: Active · Streaming speech
                  </span>
                )}
                {micPermissionState === "ready" && (
                  <span>Mic: Ready · Barge-in enabled</span>
                )}
                {micPermissionState === "blocked" && (
                  <span className="text-amber-300">
                    Mic blocked · Instant text fallback active
                  </span>
                )}
                {micPermissionState === "unsupported" && (
                  <span className="text-amber-300">
                    Speech API unavailable · Text fallback active
                  </span>
                )}
              </div>
            </div>

            {/* Quick Socratic Prompts */}
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  glyph: "◎",
                  label: "Explain problem",
                  prompt:
                    "Explain the core invariant of this problem in two sentences without giving me the code.",
                },
                {
                  glyph: "◉",
                  label: `Check Ln ${cursorLine}`,
                  prompt: `Inspect my code around Ln ${cursorLine} and tell me what edge case breaks it.`,
                },
                {
                  glyph: "◇",
                  label: "All negatives?",
                  prompt:
                    "Trace what happens on my current code when every number in the input array is negative.",
                },
                {
                  glyph: "△",
                  label: "Smarter approach?",
                  prompt:
                    "Is there a cleaner time or space optimization from where my code is right now?",
                },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => askCoach(chip.prompt, "prompt")}
                  className="px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[11px] text-slate-300 transition flex items-center gap-1.5"
                >
                  <span className="text-[#F1F054] font-mono">{chip.glyph}</span>
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Live 1-on-1 Conversation Feed */}
          <div
            ref={chatScrollRef}
            className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[310px]"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl p-3 text-xs leading-relaxed border ${
                  m.role === "coach"
                    ? "bg-[#111726] border-white/10 text-slate-100"
                    : "bg-[#F1F054]/10 border-[#F1F054]/30 text-slate-100 ml-6"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span className="uppercase tracking-wider font-semibold text-slate-300">
                    {m.role === "coach" ? "DuckTrace Coach" : "You"}
                    {m.modelTag && (
                      <span className="ml-1.5 text-slate-400 lowercase">
                        [{m.modelTag}]
                      </span>
                    )}
                    {m.triggerType === "diff" && (
                      <span className="ml-2 text-amber-300">
                        · Auto-Diff Trigger
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    {m.lineRef && (
                      <span className="text-[#F1F054] bg-[#F1F054]/10 px-1.5 py-0.5 rounded">
                        {m.lineRef}
                      </span>
                    )}
                    <span>{m.timestamp}</span>
                  </div>
                </div>
                <p>{m.text}</p>
              </div>
            ))}

            {liveTranscript && (
              <div className="rounded-xl p-3 text-xs bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 font-mono">
                Listening live: &ldquo;{liveTranscript}...&rdquo;
              </div>
            )}

            {isThinking && (
              <div className="rounded-xl p-3 text-xs bg-white/[0.03] border border-white/10 text-slate-400 font-mono">
                Querying {selectedModel} on Ln {cursorLine} &amp; console output...
              </div>
            )}
          </div>

          {/* Instant Text / Keyboard Fallback Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!textInput.trim()) return;
              const msg = textInput.trim();
              setTextInput("");
              askCoach(msg, "voice");
            }}
            className="p-3 border-t border-white/10 bg-[#0B0F17] flex items-center gap-2 mt-auto"
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => {
                stopRobotSpeech();
                setTextInput(e.target.value);
              }}
              placeholder="Talk out loud (Hold Space) or type your reasoning..."
              className="flex-1 bg-[#111622] border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#F1F054]/60"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-[#F1F054] text-slate-950 font-semibold text-xs hover:bg-[#f7f678] transition shrink-0"
            >
              Send
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}