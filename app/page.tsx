"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import MarbleSprite from "./components/MarbleSprite";

type LanguageId = "javascript" | "typescript" | "python" | "cpp" | "go";

const FREE_LLM_BASE_URL = "http://127.0.0.1:31415/v1/chat/completions";
const FREE_LLM_API_KEY =
  "freellmapi-52763ce4dd27b652fb063e8c524dcd65924337bacb42df66";
const FREE_LLM_MODEL = "auto:fast";

interface Problem {
  id: string;
  title: string;
  difficulty: "Medium" | "Easy" | "Hard";
  statement: string;
  example: string;
  starterCode: Record<LanguageId, string>;
  buggyLine: Record<LanguageId, number>;
  testCases: {
    input: string;
    expected: string;
    buggyOutput: string;
    isEdgeCase?: boolean;
  }[];
  buggySteps: { step: string; detail: string; bad?: boolean }[];
  fixedSteps: { step: string; detail: string; bad?: boolean }[];
}

interface ChatTurn {
  id: string;
  role: "ai" | "user";
  text: string;
  lineNumber?: number | null;
  status?: "bug" | "optimization" | "question" | "praise" | "problem";
}

const LANGUAGES: { id: LanguageId; label: string; ext: string }[] = [
  { id: "javascript", label: "JavaScript", ext: "js" },
  { id: "typescript", label: "TypeScript", ext: "ts" },
  { id: "python", label: "Python 3", ext: "py" },
  { id: "cpp", label: "C++ 20", ext: "cpp" },
  { id: "go", label: "Go", ext: "go" },
];

const PROBLEMS: Problem[] = [
  {
    id: "kadane",
    title: "Maximum Subarray Sum (Kadane's)",
    difficulty: "Medium",
    statement:
      "Given an integer array nums, find the contiguous non-empty subarray with the largest sum and return its sum.",
    example: "Input: nums = [-4, -2, -7]  →  Expected Output: -2",
    buggyLine: {
      javascript: 6,
      typescript: 6,
      python: 6,
      cpp: 9,
      go: 5,
    },
    starterCode: {
      javascript: `function maxSubArray(nums) {
  let current = 0;
  let best = 0;

  for (const n of nums) {
    current = Math.max(0, current + n);
    best = Math.max(best, current);
  }

  return best;
}`,
      typescript: `function maxSubArray(nums: number[]): number {
  let current = 0;
  let best = 0;

  for (const n of nums) {
    current = Math.max(0, current + n);
    best = Math.max(best, current);
  }

  return best;
}`,
      python: `def max_sub_array(nums: list[int]) -> int:
    current = 0
    best = 0

    for n in nums:
        current = max(0, current + n)
        best = max(best, current)

    return best`,
      cpp: `#include <vector>
#include <algorithm>
using namespace std;

int maxSubArray(const vector<int>& nums) {
    int current = 0;
    int best = 0;
    for (int n : nums) {
        current = max(0, current + n);
        best = max(best, current);
    }
    return best;
}`,
      go: `func maxSubArray(nums []int) int {
    current := 0
    best := 0
    for _, n := range nums {
        if current + n > 0 {
            current = current + n
        } else {
            current = 0
        }
        if current > best {
            best = current
        }
    }
    return best
}`,
    },
    testCases: [
      {
        input: "nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]",
        expected: "6",
        buggyOutput: "6",
      },
      {
        input: "nums = [5, 4, -1, 7, 8]",
        expected: "23",
        buggyOutput: "23",
      },
      {
        input: "nums = [-4, -2, -7]",
        expected: "-2",
        buggyOutput: "0 ( empty subarray clamp )",
        isEdgeCase: true,
      },
    ],
    buggySteps: [
      { step: "init", detail: "current = 0, best = 0" },
      { step: "n = -4", detail: "max(0, -4) → 0, best = 0", bad: true },
      { step: "n = -2", detail: "max(0, -2) → 0, best = 0", bad: true },
      { step: "return", detail: "returns 0 (expected -2)", bad: true },
    ],
    fixedSteps: [
      { step: "init", detail: "current = -4, best = -4" },
      { step: "n = -2", detail: "max(-2, -6) → -2, best = -2" },
      { step: "n = -7", detail: "max(-7, -9) → -7, best = -2" },
      { step: "return", detail: "returns -2 ✓" },
    ],
  },
  {
    id: "twosum",
    title: "Two Sum Indices (O(n) Hash Map)",
    difficulty: "Easy",
    statement:
      "Given an array of integers nums and an integer target, return indices of the two distinct elements that add up to target.",
    example: "Input: nums = [3, 2, 4], target = 6  →  Expected Output: [1, 2]",
    buggyLine: {
      javascript: 3,
      typescript: 3,
      python: 3,
      cpp: 6,
      go: 3,
    },
    starterCode: {
      javascript: `function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
}`,
      typescript: `function twoSum(nums: number[], target: number): number[] {
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
}`,
      python: `def two_sum(nums: list[int], target: int) -> list[int]:
    for i in range(len(nums)):
        for j in range(len(nums)):
            if nums[i] + nums[j] == target:
                return [i, j]
    return []`,
      cpp: `#include <vector>
using namespace std;

vector<int> twoSum(const vector<int>& nums, int target) {
    for (int i = 0; i < nums.size(); i++) {
        for (int j = 0; j < nums.size(); j++) {
            if (nums[i] + nums[j] == target) return {i, j};
        }
    }
    return {};
}`,
      go: `func twoSum(nums []int, target int) []int {
    for i := 0; i < len(nums); i++ {
        for j := 0; j < len(nums); j++ {
            if nums[i]+nums[j] == target {
                return []int{i, j}
            }
        }
    }
    return nil
}`,
    },
    testCases: [
      {
        input: "nums = [2, 7, 11, 15], target = 9",
        expected: "[0, 1]",
        buggyOutput: "[0, 1]",
      },
      {
        input: "nums = [3, 2, 4], target = 6",
        expected: "[1, 2]",
        buggyOutput: "[0, 0] ( reuses index 0 twice! )",
        isEdgeCase: true,
      },
    ],
    buggySteps: [
      { step: "i = 0", detail: "nums[0] = 3" },
      { step: "j = 0", detail: "nums[0] + nums[0] == 6", bad: true },
      {
        step: "return",
        detail: "returns [0, 0] (invalid same index)",
        bad: true,
      },
    ],
    fixedSteps: [
      { step: "i = 0 (3)", detail: "need 3 → store {3: 0}" },
      { step: "i = 1 (2)", detail: "need 4 → store {3: 0, 2: 1}" },
      {
        step: "i = 2 (4)",
        detail: "need 2 → found in map at idx 1 → [1, 2] ✓",
      },
    ],
  },
  {
    id: "sliding-window",
    title: "Longest Substring Without Repeating Chars",
    difficulty: "Medium",
    statement:
      "Given a string s, find the length of the longest contiguous substring without duplicate characters.",
    example: 'Input: s = "abba"  →  Expected Output: 2',
    buggyLine: {
      javascript: 9,
      typescript: 9,
      python: 7,
      cpp: 11,
      go: 6,
    },
    starterCode: {
      javascript: `function lengthOfLongestSubstring(s) {
  const seen = new Map();
  let left = 0;
  let best = 0;

  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (seen.has(ch)) {
      left = seen.get(ch) + 1;
    }
    seen.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
      typescript: `function lengthOfLongestSubstring(s: string): number {
  const seen = new Map<string, number>();
  let left = 0;
  let best = 0;

  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (seen.has(ch)) {
      left = seen.get(ch)! + 1;
    }
    seen.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
      python: `def length_of_longest_substring(s: str) -> int:
    seen = {}
    left = 0
    best = 0
    for right, ch in enumerate(s):
        if ch in seen:
            left = seen[ch] + 1
        seen[ch] = right
        best = max(best, right - left + 1)
    return best`,
      cpp: `#include <string>
#include <unordered_map>
#include <algorithm>
using namespace std;

int lengthOfLongestSubstring(string s) {
    unordered_map<char, int> seen;
    int left = 0, best = 0;
    for (int right = 0; right < s.size(); right++) {
        if (seen.count(s[right])) {
            left = seen[s[right]] + 1;
        }
        seen[s[right]] = right;
        best = max(best, right - left + 1);
    }
    return best;
}`,
      go: `func lengthOfLongestSubstring(s string) int {
    seen := make(map[byte]int)
    left, best := 0, 0
    for right := 0; right < len(s); right++ {
        if prev, ok := seen[s[right]]; ok {
            left = prev + 1
        }
        seen[s[right]] = right
        if right-left+1 > best {
            best = right - left + 1
        }
    }
    return best
}`,
    },
    testCases: [
      {
        input: 's = "abcabcbb"',
        expected: "3",
        buggyOutput: "3",
      },
      {
        input: 's = "abba"',
        expected: "2",
        buggyOutput: "3 ( left pointer moves backward to 1 )",
        isEdgeCase: true,
      },
    ],
    buggySteps: [
      { step: "r=0..1 ('ab')", detail: "seen={a:0, b:1}, left=0, best=2" },
      { step: "r=2 ('b')", detail: "duplicate 'b' → left jumps to 2" },
      {
        step: "r=3 ('a')",
        detail: "seen['a']=0 → left rewinds to 1! best=3",
        bad: true,
      },
    ],
    fixedSteps: [
      { step: "r=0..1 ('ab')", detail: "seen={a:0, b:1}, left=0, best=2" },
      { step: "r=2 ('b')", detail: "left = max(0, 1+1) → 2" },
      {
        step: "r=3 ('a')",
        detail: "left = max(2, 0+1) → stays 2, best=2 ✓",
      },
    ],
  },
];

export default function DucktraceWorkspace() {
  const [selectedProblemId, setSelectedProblemId] = useState<string>("kadane");
  const [language, setLanguage] = useState<LanguageId>("javascript");

  const currentProblem =
    PROBLEMS.find((p) => p.id === selectedProblemId) || PROBLEMS[0];

  const [code, setCode] = useState<string>(
    currentProblem.starterCode["javascript"]
  );
  const [cursorLine, setCursorLine] = useState<number>(6);
  const [flaggedLine, setFlaggedLine] = useState<number | null>(6);
  const [aiStatus, setAiStatus] = useState<
    "bug" | "optimization" | "question" | "praise" | "problem"
  >("bug");

  const [aiHeadline, setAiHeadline] = useState<string>(
    "Line 6 Zero-Clamp Edge Case"
  );
  const [aiSpeech, setAiSpeech] = useState<string>(
    "Hey! I'm watching your code live. On line 6 you clamp current at 0 and start best at 0 — what happens if every number in nums is negative?"
  );
  const [history, setHistory] = useState<ChatTurn[]>([
    {
      id: "init-1",
      role: "ai",
      text: "Hey! I'm watching your code live. On line 6 you clamp current at 0 and start best at 0 — what happens if every number in nums is negative?",
      lineNumber: 6,
      status: "bug",
    },
  ]);

  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isTypingCode, setIsTypingCode] = useState<boolean>(false);
  const [voiceMuted, setVoiceMuted] = useState<boolean>(false);
  const [liveCallActive, setLiveCallActive] = useState<boolean>(false);
  const [followCursorOrb, setFollowCursorOrb] = useState<boolean>(false);
  const [llmSource, setLlmSource] = useState<"freellmapi" | "cloud">("freellmapi");
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({
    x: 900,
    y: 300,
  });

  const [userDraft, setUserDraft] = useState<string>("");
  const [speechPulse, setSpeechPulse] = useState<number>(0);
  const [testRunState, setTestRunState] = useState<
    "idle" | "failing" | "passing"
  >("idle");

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const autoWatchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastAnalyzedCodeRef = useRef<string>(code);
  const liveCallRef = useRef<boolean>(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    liveCallRef.current = liveCallActive;
  }, [liveCallActive]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  // Track mouse position for optional floating companion mode
  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  // Subtle scale pulse while the Robot is talking
  useEffect(() => {
    if (!isSpeaking) {
      setSpeechPulse(0);
      return;
    }
    const interval = setInterval(() => {
      setSpeechPulse(Math.floor(Math.random() * 5) + 2);
    }, 150);
    return () => clearInterval(interval);
  }, [isSpeaking]);

  // Forward declaration ref so TTS onend can auto-restart the mic in Live Call mode
  const startMicRef = useRef<() => void>(() => {});

  // Web Speech Synthesis (Text-to-Speech)
  const speakOutLoud = useCallback(
    (text: string) => {
      if (
        typeof window === "undefined" ||
        voiceMuted ||
        !("speechSynthesis" in window)
      ) {
        setIsSpeaking(true);
        const timer = setTimeout(() => {
          setIsSpeaking(false);
          if (liveCallRef.current) {
            startMicRef.current();
          }
        }, 2800);
        return () => clearTimeout(timer);
      }

      try {
        window.speechSynthesis.cancel();
        const cleanText = text.replace(/`/g, "");
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.rate = 1.05;
        utterance.pitch = 1.02;

        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(
          (v) =>
            v.name.includes("Samantha") ||
            v.name.includes("Google US English") ||
            v.name.includes("Natural") ||
            v.lang === "en-US"
        );
        if (preferred) utterance.voice = preferred;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
          setIsSpeaking(false);
          if (liveCallRef.current) {
            setTimeout(() => startMicRef.current(), 250);
          }
        };
        utterance.onerror = () => setIsSpeaking(false);

        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [voiceMuted]
  );

  // Check if current code passes the edge case
  const checkIsCodeFixed = useCallback(
    (source: string, probId: string): boolean => {
      if (probId === "kadane") {
        const hasZeroClamp =
          /max\s*\(\s*0\s*,/.test(source) ||
          /Math\.max\s*\(\s*0\s*,/.test(source) ||
          /current\s*\+\s*n\s*>\s*0/.test(source);
        const seedsFromFirst =
          /nums\s*\[\s*0\s*\]/.test(source) || /Infinity/.test(source);
        return !hasZeroClamp && seedsFromFirst;
      }
      if (probId === "twosum") {
        const hasHashMap =
          /Map|seen|dict|unordered_map|\{\}/.test(source) &&
          !/for[\s\S]*for/.test(source);
        const hasDistinctJ = /j\s*=\s*i\s*\+\s*1/.test(source);
        return hasHashMap || hasDistinctJ;
      }
      if (probId === "sliding-window") {
        return (
          /Math\.max\s*\(\s*left/.test(source) ||
          /max\s*\(\s*left/.test(source) ||
          /prev\s*\+\s*1\s*>\s*left/.test(source)
        );
      }
      return false;
    },
    []
  );

  // Direct call to local FreeLLMAPI (http://127.0.0.1:31415/v1/chat/completions) with model "auto:fast"
  const callDirectFreeLLM = async (payload: {
    code: string;
    language: string;
    problemTitle: string;
    problemStatement: string;
    userMessage: string;
    trigger: string;
    cursorLine: number;
    history: { role: "ai" | "user"; text: string }[];
  }) => {
    const numberedCode = payload.code
      .split("\n")
      .map((l, i) => `${i + 1}: ${l}`)
      .join("\n");

    const recentTurns = payload.history
      .slice(-8)
      .map((h) => `${h.role === "user" ? "User" : "Robot Coach"}: ${h.text}`)
      .join("\n");

    const systemPrompt = `You are Clay, a sharp, friendly 1-on-1 voice pair-programming partner inside Ducktrace.
You are on a live voice call watching the user write code in real time.
Rules:
1. Keep "speech" to 1-2 natural spoken sentences (max 38 words) suitable for text-to-speech. No markdown or backticks in "speech".
2. Answer what the user just said directly and reference specific line numbers in their code.
3. Guide them Socratically on edge cases or optimizations without spoiling the entire answer at once.
Return ONLY valid JSON:
{"speech":"...","headline":"3-6 word badge","lineNumber":6,"status":"bug"}`;

    const userPrompt = `Problem: ${payload.problemTitle} (${payload.problemStatement})
Language: ${payload.language} | Cursor Line: ${payload.cursorLine}
Code:
${numberedCode}

Conversation so far:
${recentTurns}

${
  payload.userMessage
    ? `User just said: "${payload.userMessage}"`
    : `Trigger: ${payload.trigger}. React to their code.`
}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    try {
      const res = await fetch(FREE_LLM_BASE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${FREE_LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model: FREE_LLM_MODEL,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      const raw = data?.choices?.[0]?.message?.content || "";
      const firstBrace = raw.indexOf("{");
      const lastBrace = raw.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        const parsed = JSON.parse(raw.slice(firstBrace, lastBrace + 1));
        if (parsed.speech) {
          setLlmSource("freellmapi");
          return {
            speech: String(parsed.speech).replace(/`/g, ""),
            headline: parsed.headline || "FreeLLM auto:fast",
            lineNumber:
              typeof parsed.lineNumber === "number"
                ? parsed.lineNumber
                : payload.cursorLine,
            status: parsed.status || "question",
          };
        }
      }
      // If plain text was returned instead of JSON, still speak it!
      if (raw.trim()) {
        setLlmSource("freellmapi");
        return {
          speech: raw.replace(/`/g, "").trim().slice(0, 240),
          headline: "Live 1-on-1 Reply",
          lineNumber: payload.cursorLine,
          status: "question",
        };
      }
      return null;
    } catch {
      clearTimeout(timer);
      return null;
    }
  };

  // Call the AI Coach (tries local FreeLLMAPI 127.0.0.1:31415 first, then /api/coach)
  const askCoach = useCallback(
    async (
      trigger: "code_change" | "voice" | "problem_brief" | "hint",
      userMsg?: string,
      overrideCode?: string,
      overrideLang?: LanguageId,
      overrideProblem?: Problem
    ) => {
      const activeCode = overrideCode ?? code;
      const activeLang = overrideLang ?? language;
      const activeProb = overrideProblem ?? currentProblem;

      const requestPayload = {
        code: activeCode,
        language: activeLang,
        problemTitle: activeProb.title,
        problemStatement: activeProb.statement,
        userMessage: userMsg || "",
        trigger,
        cursorLine,
        history: history.slice(-8).map((h) => ({
          role: h.role,
          text: h.text,
        })),
      };

      setIsAnalyzing(true);
      try {
        // 1. Try local FreeLLMAPI daemon (http://127.0.0.1:31415/v1/chat/completions with auto:fast)
        let data: any = await callDirectFreeLLM(requestPayload);

        // 2. Fallback to Next.js /api/coach route (works on Vercel & localhost)
        if (!data) {
          const res = await fetch("/api/coach", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestPayload),
          });
          data = await res.json();
          setLlmSource("cloud");
        }

        if (data && data.speech) {
          setAiSpeech(data.speech);
          setAiHeadline(data.headline || "Live Code Observation");
          setFlaggedLine(data.lineNumber ?? null);
          setAiStatus(data.status || "question");
          setHistory((prev) => [
            ...prev,
            {
              id: `${Date.now()}-ai`,
              role: "ai",
              text: data.speech,
              lineNumber: data.lineNumber,
              status: data.status,
            },
          ]);
          speakOutLoud(data.speech);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        setIsAnalyzing(false);
      }
    },
    [code, language, currentProblem, cursorLine, history, speakOutLoud]
  );

  // Switch problem
  const handleSelectProblem = (probId: string) => {
    const nextProb = PROBLEMS.find((p) => p.id === probId) || PROBLEMS[0];
    setSelectedProblemId(probId);
    const nextCode = nextProb.starterCode[language];
    setCode(nextCode);
    lastAnalyzedCodeRef.current = nextCode;
    setFlaggedLine(nextProb.buggyLine[language]);
    setTestRunState("idle");
    askCoach("problem_brief", "", nextCode, language, nextProb);
  };

  // Switch programming language
  const handleSelectLanguage = (nextLang: LanguageId) => {
    setLanguage(nextLang);
    const nextCode = currentProblem.starterCode[nextLang];
    setCode(nextCode);
    lastAnalyzedCodeRef.current = nextCode;
    setFlaggedLine(currentProblem.buggyLine[nextLang]);
    setTestRunState("idle");
  };

  // Auto-watch code edits with debounce so the AI reacts when user pauses typing
  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    setIsTypingCode(true);

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setIsTypingCode(false);
    }, 900);

    if (autoWatchTimeoutRef.current) clearTimeout(autoWatchTimeoutRef.current);
    autoWatchTimeoutRef.current = setTimeout(() => {
      if (nextCode.trim() !== lastAnalyzedCodeRef.current.trim()) {
        lastAnalyzedCodeRef.current = nextCode;
        const fixed = checkIsCodeFixed(nextCode, currentProblem.id);
        setTestRunState(fixed ? "passing" : "idle");
        askCoach("code_change", "", nextCode);
      }
    }, 2200);
  };

  // Track cursor line inside the code editor
  const updateCursorLine = () => {
    if (!textareaRef.current) return;
    const pos = textareaRef.current.selectionStart || 0;
    const line = code.slice(0, pos).split("\n").length;
    setCursorLine(line);
  };

  // Send user voice or text message to the AI
  const handleUserSubmit = useCallback(
    (textToSubmit?: string) => {
      const finalMsg = (textToSubmit ?? userDraft).trim();
      if (!finalMsg) return;

      setHistory((prev) => [
        ...prev,
        {
          id: `${Date.now()}-user`,
          role: "user",
          text: finalMsg,
        },
      ]);
      setUserDraft("");
      askCoach("voice", finalMsg);
    },
    [userDraft, askCoach]
  );

  // Start SpeechRecognition microphone session
  const startListeningSession = useCallback(() => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) return;

    try {
      recognitionRef.current?.stop();
    } catch {}

    window.speechSynthesis?.cancel();
    setIsSpeaking(false);

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }
      setUserDraft(finalTranscript || interim);
    };

    recognition.onend = () => {
      setIsListening(false);
      if (finalTranscript.trim()) {
        handleUserSubmit(finalTranscript.trim());
      } else if (liveCallRef.current && !window.speechSynthesis?.speaking) {
        // Keep listening in hands-free call mode if user paused
        setTimeout(() => {
          if (liveCallRef.current && !window.speechSynthesis?.speaking) {
            try {
              recognition.start();
            } catch {}
          }
        }, 400);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  }, [handleUserSubmit]);

  useEffect(() => {
    startMicRef.current = startListeningSession;
  }, [startListeningSession]);

  // Toggle single push-to-talk or continuous 1-on-1 Live Call
  const toggleMicListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    startListeningSession();
  };

  const toggleLiveCall = () => {
    if (liveCallActive) {
      setLiveCallActive(false);
      liveCallRef.current = false;
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
      setIsListening(false);
      setIsSpeaking(false);
    } else {
      setLiveCallActive(true);
      liveCallRef.current = true;
      speakOutLoud(
        "1 on 1 call connected! Talk to me anytime while you edit the code — what are you thinking about line 6?"
      );
    }
  };

  // Run test cases against user code
  const handleRunTests = () => {
    const fixed = checkIsCodeFixed(code, currentProblem.id);
    setTestRunState(fixed ? "passing" : "failing");
    askCoach("code_change");
  };

  const codeLines = code.split("\n");
  const currentLangMeta =
    LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];

  const dynamicRobotScale = isSpeaking
    ? 52 + speechPulse
    : isListening
    ? 54
    : isTypingCode
    ? 44
    : 48;

  const activeTraceSteps =
    testRunState === "passing"
      ? currentProblem.fixedSteps
      : currentProblem.buggySteps;

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#07090F] text-[#F3F5F8] flex flex-col select-none font-sans">
      {/* Optional Floating Cursor Companion Robot */}
      {followCursorOrb && (
        <div
          className="fixed z-50 pointer-events-none transition-transform duration-75 ease-out"
          style={{
            left: Math.min(
              typeof window !== "undefined" ? window.innerWidth - 190 : 800,
              Math.max(16, mousePos.x + 20)
            ),
            top: Math.min(
              typeof window !== "undefined" ? window.innerHeight - 160 : 500,
              Math.max(16, mousePos.y - 60)
            ),
            width: isSpeaking ? 185 : 155,
            height: isSpeaking ? 140 : 118,
          }}
        >
          <div className="w-full h-full rounded-2xl overflow-hidden border border-[#F1F054]/50 shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
            <MarbleSprite
              colors={{
                clay: "#F1F054",
                visor: "#22225E",
                eyes: isListening ? "#34D399" : "#FFFFFF",
              }}
              background={{
                top: "#909EA9",
                bottom: "#CCD0D3",
                shadow: "#2E4D6A",
                shadowDepth: 24,
              }}
              scale={52}
              walk={true}
              walkSpeed={3.3}
              wave={true}
              blink={true}
              glance={7}
              response={{
                track: "page",
                headTurn: 8,
                eyeTravel: 7,
                followSpeed: 7,
                hop: 6,
              }}
            />
          </div>
        </div>
      )}

      {/* TOP NAVIGATION BAR */}
      <header className="h-14 shrink-0 border-b border-white/10 bg-[#0A0D16]/90 backdrop-blur-md px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F1F054] shadow-[0_0_12px_#F1F054]" />
            <span className="font-semibold tracking-tight text-base text-white whitespace-nowrap">
              ducktrace
            </span>
          </div>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F1F054]/15 text-[#F1F054] border border-[#F1F054]/30 font-medium whitespace-nowrap shrink-0">
            1-on-1 Live AI Pair
          </span>

          {/* Problem Selector */}
          <div className="flex items-center gap-1.5 ml-2 bg-[#111624] p-1 rounded-lg border border-white/10 shrink-0">
            {PROBLEMS.map((prob) => (
              <button
                key={prob.id}
                onClick={() => handleSelectProblem(prob.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  selectedProblemId === prob.id
                    ? "bg-[#F1F054] text-black shadow-sm font-semibold"
                    : "text-white/65 hover:text-white hover:bg-white/5"
                }`}
              >
                {prob.title.split(" (")[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/70 font-mono whitespace-nowrap shrink-0">
            {llmSource === "freellmapi"
              ? "⚡ FreeLLM (auto:fast)"
              : "⚡ Live AI Coach"}
          </span>

          <button
            onClick={toggleLiveCall}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              liveCallActive
                ? "bg-emerald-500 text-black border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)]"
                : "bg-[#F1F054] text-black border-[#F1F054] hover:bg-[#faf873]"
            }`}
          >
            <span>{liveCallActive ? "🔴" : "📞"}</span>
            {liveCallActive ? "1-on-1 Call Active" : "Start 1-on-1 Voice Call"}
          </button>

          <button
            onClick={() => setFollowCursorOrb((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              followCursorOrb
                ? "bg-[#F1F054]/20 border-[#F1F054] text-[#F1F054]"
                : "bg-white/5 border-white/10 text-white/75 hover:text-white"
            }`}
          >
            <span>🤖</span>
            {followCursorOrb ? "Dock Robot" : "Float on Cursor"}
          </button>

          <button
            onClick={() => {
              if (!voiceMuted) window.speechSynthesis?.cancel();
              setVoiceMuted((m) => !m);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all whitespace-nowrap shrink-0 ${
              !voiceMuted
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-white/5 border-white/10 text-white/50"
            }`}
          >
            {voiceMuted ? "🔇 Muted" : "🔊 Voice On"}
          </button>
        </div>
      </header>

      {/* MAIN SPLIT WORKSPACE */}
      <div className="flex-1 grid grid-cols-12 min-h-0 overflow-hidden">
        {/* LEFT PANE: LIVE CODE IDE + PROBLEM BAR (7 COLUMNS) */}
        <div className="col-span-7 flex flex-col border-r border-white/10 min-h-0 bg-[#090C14]">
          {/* Problem Statement Banner */}
          <div className="p-4 border-b border-white/10 bg-[#0D121F]/70 flex items-start justify-between gap-4 shrink-0">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                  {currentProblem.difficulty}
                </span>
                <h2 className="text-sm font-semibold text-white truncate">
                  {currentProblem.title}
                </h2>
                <button
                  onClick={() => askCoach("problem_brief")}
                  className="text-xs text-[#F1F054] hover:underline ml-1 whitespace-nowrap"
                >
                  🔊 Have Robot explain problem
                </button>
              </div>
              <p className="text-xs text-white/75 leading-relaxed">
                {currentProblem.statement}
              </p>
              <p className="text-[11px] font-mono text-emerald-300/90 pt-0.5">
                {currentProblem.example}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  const reset = currentProblem.starterCode[language];
                  setCode(reset);
                  setFlaggedLine(currentProblem.buggyLine[language]);
                  setTestRunState("idle");
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs text-white/60 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition whitespace-nowrap"
              >
                Reset
              </button>
              <button
                onClick={handleRunTests}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F1F054] text-black hover:bg-[#faf873] transition shadow-[0_0_20px_rgba(241,240,84,0.3)] whitespace-nowrap"
              >
                ▶ Run & Trace
              </button>
            </div>
          </div>

          {/* Editor Tab Bar + Language Switcher */}
          <div className="h-10 px-4 border-b border-white/10 bg-[#080B12] flex items-center justify-between text-xs shrink-0 gap-2">
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-white/85 flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#F1F054]" />
                solution.{currentLangMeta.ext}
              </span>

              {/* Language Tabs */}
              <div className="flex items-center gap-1 bg-[#111624] p-0.5 rounded-md border border-white/10">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    onClick={() => handleSelectLanguage(lang.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all whitespace-nowrap ${
                      language === lang.id
                        ? "bg-white/15 text-white"
                        : "text-white/50 hover:text-white/85"
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] shrink-0">
              <span className="text-white/45 font-mono whitespace-nowrap">
                Ln {cursorLine}
              </span>
              {isAnalyzing ? (
                <span className="text-[#F1F054] flex items-center gap-1.5 animate-pulse whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F1F054]" />
                  Robot thinking...
                </span>
              ) : (
                <span className="text-emerald-400/80 flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  AI Watching Live
                </span>
              )}
            </div>
          </div>

          {/* Code Editor Area with Synchronized Line Highlights */}
          <div className="relative flex-1 min-h-0 overflow-auto font-mono text-sm leading-6 bg-[#070A10]">
            <div className="relative min-h-full flex">
              {/* Line Numbers + AI Flag Gutter */}
              <div className="w-14 py-4 select-none shrink-0 border-r border-white/5 bg-[#06080E] text-right pr-3">
                {codeLines.map((_, idx) => {
                  const ln = idx + 1;
                  const isFlagged = flaggedLine === ln;
                  const isCursor = cursorLine === ln;
                  return (
                    <div
                      key={ln}
                      className={`h-6 flex items-center justify-end gap-1.5 text-xs ${
                        isFlagged
                          ? "text-[#F1F054] font-bold"
                          : isCursor
                          ? "text-white"
                          : "text-white/30"
                      }`}
                    >
                      {isFlagged && (
                        <span
                          title="Robot is looking at this line"
                          className="inline-block h-2 w-2 rounded-full bg-[#F1F054] shadow-[0_0_8px_#F1F054]"
                        />
                      )}
                      <span>{ln}</span>
                    </div>
                  );
                })}
              </div>

              {/* Editor Backdrop Highlight Layer + Transparent Textarea */}
              <div className="relative flex-1 min-h-full">
                {/* Line Highlight Backdrop */}
                <div className="pointer-events-none absolute inset-0 py-4">
                  {codeLines.map((_, idx) => {
                    const ln = idx + 1;
                    const isFlagged = flaggedLine === ln;
                    const isCursor = cursorLine === ln;
                    return (
                      <div
                        key={ln}
                        className={`h-6 w-full transition-colors ${
                          isFlagged
                            ? aiStatus === "praise"
                              ? "bg-emerald-500/15 border-l-2 border-emerald-400"
                              : "bg-[#F1F054]/15 border-l-2 border-[#F1F054]"
                            : isCursor
                            ? "bg-white/[0.03]"
                            : ""
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Editable Code Textarea */}
                <textarea
                  ref={textareaRef}
                  value={code}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  onKeyUp={updateCursorLine}
                  onClick={updateCursorLine}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  className="relative z-10 w-full h-full min-h-[320px] bg-transparent py-4 px-4 text-[#E5E9F0] caret-[#F1F054] focus:outline-none resize-none font-mono text-sm leading-6 selection:bg-[#F1F054]/30"
                />
              </div>
            </div>
          </div>

          {/* Bottom Execution Trace & Edge-Case Bar */}
          <div className="border-t border-white/10 bg-[#0B0F1A] px-4 py-3 shrink-0 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Live Execution Trace
              </span>
              <span
                className={`text-xs font-medium ${
                  testRunState === "passing"
                    ? "text-emerald-400"
                    : testRunState === "failing"
                    ? "text-amber-300"
                    : "text-white/50"
                }`}
              >
                {testRunState === "passing"
                  ? "✓ All Edge Cases Passing"
                  : testRunState === "failing"
                  ? "⚠ Edge Case Triggered — Talk through it with your Robot"
                  : "Edit code or click Run & Trace"}
              </span>
            </div>

            {/* Step-by-step variable trace pills */}
            <div className="grid grid-cols-4 gap-2">
              {activeTraceSteps.map((st, i) => (
                <div
                  key={i}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono ${
                    st.bad && testRunState !== "passing"
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-200"
                      : "bg-white/[0.03] border-white/10 text-white/80"
                  }`}
                >
                  <div className="text-[10px] text-white/45 uppercase">
                    {st.step}
                  </div>
                  <div className="truncate font-medium mt-0.5">{st.detail}</div>
                </div>
              ))}
            </div>

            {/* Test case summary */}
            <div className="grid grid-cols-3 gap-2">
              {currentProblem.testCases.map((tc, i) => {
                const isPassing =
                  testRunState === "passing" || !tc.isEdgeCase;
                return (
                  <div
                    key={i}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-mono flex flex-col gap-0.5 ${
                      isPassing
                        ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-200"
                        : "bg-amber-500/10 border-amber-500/35 text-amber-200"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate opacity-80">{tc.input}</span>
                      <span>{isPassing ? "PASS" : "EDGE BUG"}</span>
                    </div>
                    <div className="text-[11px] opacity-75 truncate">
                      {isPassing
                        ? `Output: ${tc.expected}`
                        : `Got: ${tc.buggyOutput}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT PANE: 1-ON-1 CLAY ROBOT VOICE STUDIO (5 COLUMNS) */}
        <div className="col-span-5 flex flex-col min-h-0 bg-[#07090F] relative overflow-hidden">
          {/* Top Robot Stage */}
          <div className="relative flex flex-col items-center justify-between px-5 pt-4 pb-3 border-b border-white/10 shrink-0">
            {/* Status Pill */}
            <div className="flex items-center justify-between w-full mb-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isListening
                      ? "bg-emerald-400 animate-ping"
                      : isSpeaking
                      ? "bg-[#F1F054] animate-pulse"
                      : "bg-[#F1F054]"
                  }`}
                />
                <span className="text-white/80 font-medium">
                  {isListening
                    ? "Listening to you — speak naturally..."
                    : isSpeaking
                    ? "Clay Robot is speaking..."
                    : liveCallActive
                    ? "1-on-1 Call Active — Hands-Free"
                    : "Click Robot to hop • Move cursor to walk"}
                </span>
              </div>

              {flaggedLine && (
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-md bg-[#F1F054]/15 text-[#F1F054] border border-[#F1F054]/30">
                  Inspecting Line {flaggedLine}
                </span>
              )}
            </div>

            {/* Clay Robot Studio Cyclorama Frame */}
            {!followCursorOrb ? (
              <div className="w-full max-w-[430px] aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.55)] relative">
                <MarbleSprite
                  colors={{
                    clay: "#F1F054",
                    visor: "#22225E",
                    eyes: isListening ? "#34D399" : "#FFFFFF",
                  }}
                  background={{
                    top: "#909EA9",
                    bottom: "#CCD0D3",
                    shadow: "#2E4D6A",
                    shadowDepth: 24,
                  }}
                  scale={dynamicRobotScale}
                  walk={true}
                  walkSpeed={3.3}
                  wave={true}
                  blink={true}
                  glance={7}
                  animate={true}
                  response={{
                    track: "page",
                    headTurn: 7,
                    eyeTravel: 6,
                    followSpeed: 6,
                    hop: 6,
                  }}
                  advanced={{
                    eyeGlow: isSpeaking ? 1.15 : 0.6,
                    sunAngle: 90,
                    sunElevation: 25,
                    sunStrength: 1,
                    skyStrength: 1,
                    shadowSoftness: 6,
                    occlusion: 1,
                    gradientCurve: 1.3,
                    cameraDistance: 30,
                  }}
                />
              </div>
            ) : (
              <div
                onClick={() => setFollowCursorOrb(false)}
                className="my-6 px-5 py-4 rounded-2xl border border-dashed border-[#F1F054]/40 bg-[#F1F054]/5 text-center cursor-pointer hover:bg-[#F1F054]/10 transition"
              >
                <p className="text-xs text-[#F1F054] font-medium">
                  🤖 Clay Robot is floating with your mouse cursor
                </p>
                <p className="text-[11px] text-white/50 mt-1">
                  Click here to dock it back into the studio
                </p>
              </div>
            )}

            {/* Live Spoken Subtitle Bubble */}
            <div className="w-full mt-3 rounded-2xl bg-[#101626]/95 border border-white/10 p-3.5 shadow-xl">
              <div className="flex items-center justify-between text-[11px] text-[#F1F054] font-semibold uppercase tracking-wider mb-1">
                <span>{aiHeadline}</span>
                <button
                  onClick={() => speakOutLoud(aiSpeech)}
                  className="text-white/50 hover:text-white text-xs font-normal normal-case"
                >
                  🔊 Replay voice
                </button>
              </div>
              <p className="text-xs text-white/95 leading-relaxed">
                “{aiSpeech}”
              </p>
            </div>
          </div>

          {/* Middle Quick Voice/Thought Starters + Transcript */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold">
                1-on-1 Session Flow
              </span>
              <div className="flex gap-1.5 flex-wrap">
                <button
                  onClick={() =>
                    handleUserSubmit(
                      "What happens when all numbers in the array are negative?"
                    )
                  }
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-white/75 border border-white/10 transition"
                >
                  💭 All negatives?
                </button>
                <button
                  onClick={() =>
                    handleUserSubmit(
                      "Is there a smarter or faster way to write this?"
                    )
                  }
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-white/75 border border-white/10 transition"
                >
                  ⚡ Smarter way?
                </button>
                <button
                  onClick={() => askCoach("hint")}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-[#F1F054]/15 hover:bg-[#F1F054]/25 text-[#F1F054] border border-[#F1F054]/30 transition"
                >
                  💡 Give me a question
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {history.slice(-8).map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    item.role === "user"
                      ? "bg-[#F1F054]/15 border border-[#F1F054]/30 text-white ml-6"
                      : "bg-white/[0.04] border border-white/10 text-white/80 mr-6"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider opacity-50 mb-1">
                    <span>
                      {item.role === "user"
                        ? "You (Voice / Chat)"
                        : "Clay Robot Coach"}
                    </span>
                    {item.lineNumber && <span>Line {item.lineNumber}</span>}
                  </div>
                  {item.text}
                </div>
              ))}
              <div ref={transcriptEndRef} />
            </div>
          </div>

          {/* Bottom Wispr Voice Bar + Text Input */}
          <div className="p-3.5 border-t border-white/10 bg-[#0A0E18] shrink-0">
            <div className="flex items-center gap-2">
              {/* Mic Talk Button */}
              <button
                onClick={toggleMicListening}
                className={`h-10 px-4 rounded-xl font-semibold text-xs flex items-center gap-2 transition-all shrink-0 ${
                  isListening
                    ? "bg-emerald-500 text-black shadow-[0_0_25px_rgba(16,185,129,0.6)] animate-pulse"
                    : "bg-[#F1F054] text-black hover:bg-[#faf873] shadow-[0_0_20px_rgba(241,240,84,0.25)]"
                }`}
              >
                <span>{isListening ? "⏹" : "🎙️"}</span>
                <span>{isListening ? "Listening..." : "Talk to Robot"}</span>
              </button>

              {/* Text Input Fallback */}
              <input
                type="text"
                value={userDraft}
                onChange={(e) => setUserDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleUserSubmit();
                }}
                placeholder="Speak via mic or type anything to your Robot..."
                className="flex-1 h-10 px-3.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#F1F054]"
              />

              <button
                onClick={() => handleUserSubmit()}
                className="h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition shrink-0"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}