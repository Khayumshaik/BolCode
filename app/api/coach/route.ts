/* eslint-disable */
"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import MarbleSprite from "./components/MarbleSprite";

type Language = "javascript" | "typescript" | "python" | "cpp" | "go";

interface TraceStep {
  step: string;
  vars: string;
  isBug?: boolean;
}

interface Problem {
  id: string;
  title: string;
  tag: string;
  statement: string;
  sampleInput: string;
  expectedOutput: string;
  buggyOutput: string;
  initialWatchedLine: number;
  initialPrompt: string;
  buggySteps: TraceStep[];
  fixedSteps: TraceStep[];
  starterCode: Record<Language, string>;
}

const PROBLEMS: Problem[] = [
  {
    id: "kadane",
    title: "Maximum Subarray (Kadane's)",
    tag: "Edge Case Bug",
    statement:
      "Given an integer array nums, find the contiguous non-empty subarray with the largest sum and return its sum.",
    sampleInput: "nums = [-4, -2, -7]",
    expectedOutput: "-2",
    buggyOutput: "0 (resets negative sum to 0)",
    initialWatchedLine: 7,
    initialPrompt:
      "Look closely at line 2 and line 7. If every number in the input array is negative, what ends up happening to your running sum?",
    buggySteps: [
      { step: "init", vars: "maxSum = 0, currentSum = 0" },
      { step: "val = -4", vars: "currentSum = -4 → reset to 0! maxSum = 0", isBug: true },
      { step: "val = -2", vars: "currentSum = -2 → reset to 0! maxSum = 0", isBug: true },
      { step: "return", vars: "Returns 0 (Expected -2)", isBug: true },
    ],
    fixedSteps: [
      { step: "init", vars: "maxSum = -4, currentSum = -4" },
      { step: "val = -2", vars: "currentSum = max(-2, -6) = -2, maxSum = -2" },
      { step: "val = -7", vars: "currentSum = max(-7, -9) = -7, maxSum = -2" },
      { step: "return", vars: "Returns -2 ✓" },
    ],
    starterCode: {
      javascript: `function maxSubArray(nums) {
  let maxSum = 0;
  let currentSum = 0;

  for (const value of nums) {
    currentSum += value;
    if (currentSum < 0) currentSum = 0;
    maxSum = Math.max(maxSum, currentSum);
  }

  return maxSum;
}`,
      typescript: `function maxSubArray(nums: number[]): number {
  let maxSum = 0;
  let currentSum = 0;

  for (const value of nums) {
    currentSum += value;
    if (currentSum < 0) currentSum = 0;
    maxSum = Math.max(maxSum, currentSum);
  }

  return maxSum;
}`,
      python: `def max_sub_array(nums: list[int]) -> int:
    max_sum = 0
    current_sum = 0

    for value in nums:
        current_sum += value
        if current_sum < 0:
            current_sum = 0
        max_sum = max(max_sum, current_sum)

    return max_sum`,
      cpp: `int maxSubArray(vector<int>& nums) {
    int maxSum = 0;
    int currentSum = 0;

    for (int value : nums) {
        currentSum += value;
        if (currentSum < 0) currentSum = 0;
        maxSum = max(maxSum, currentSum);
    }

    return maxSum;
}`,
      go: `func maxSubArray(nums []int) int {
    maxSum := 0
    currentSum := 0

    for _, value := range nums {
        currentSum += value
        if currentSum < 0 {
            currentSum = 0
        }
        if currentSum > maxSum {
            maxSum = currentSum
        }
    }
    return maxSum
}`,
    },
  },
  {
    id: "twosum",
    title: "Two Sum Optimization",
    tag: "O(n²) & Same-Index Bug",
    statement:
      "Return indices of the two distinct numbers in nums that add up to target. Fix the same-index bug and optimize to O(n).",
    sampleInput: "nums = [3, 2, 4], target = 6",
    expectedOutput: "[1, 2]",
    buggyOutput: "[0, 0] (uses index 0 twice)",
    initialWatchedLine: 3,
    initialPrompt:
      "Check out line 3 and line 4. When both loops start at 0, what happens on the very first iteration when nums[0] is 3 and target is 6?",
    buggySteps: [
      { step: "i=0, j=0", vars: "nums[0] + nums[0] = 3 + 3 = 6", isBug: true },
      { step: "return", vars: "Returns [0, 0] (Paired index 0 with itself!)", isBug: true },
    ],
    fixedSteps: [
      { step: "i=0 (val=3)", vars: "need 3 → seen = {3: 0}" },
      { step: "i=1 (val=2)", vars: "need 4 → seen = {3: 0, 2: 1}" },
      { step: "i=2 (val=4)", vars: "need 2 → found in seen at index 1!" },
      { step: "return", vars: "Returns [1, 2] in O(n) ✓" },
    ],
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
      cpp: `vector<int> twoSum(vector<int>& nums, int target) {
    for (int i = 0; i < nums.size(); i++) {
        for (int j = 0; j < nums.size(); j++) {
            if (nums[i] + nums[j] == target) {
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
                return []int{i, j}
            }
        }
    }
    return nil
}`,
    },
  },
  {
    id: "sliding",
    title: "Longest Unique Substring",
    tag: "Sliding Window Bug",
    statement:
      "Find the length of the longest substring without repeating characters.",
    sampleInput: 's = "pwwkew"',
    expectedOutput: '3 ("wke")',
    buggyOutput: '4 (single "if" leaves duplicate "w")',
    initialWatchedLine: 7,
    initialPrompt:
      "Take a look at line 7 inside your loop. When s[right] is the second 'w' in 'pww', does a single 'if' shrink the left pointer far enough?",
    buggySteps: [
      { step: "right=0..1", vars: 'window = "pw", seen = {p, w}' },
      { step: "right=2 ('w')", vars: "if deletes 'p' (left=1), 'w' STILL in seen!", isBug: true },
      { step: "return", vars: "Returns 4 instead of 3", isBug: true },
    ],
    fixedSteps: [
      { step: "right=0..1", vars: 'window = "pw", maxLen = 2' },
      { step: "right=2 ('w')", vars: "while loop shrinks left to 2 → window = 'w'" },
      { step: "right=4 ('e')", vars: 'window = "wke", maxLen = 3 ✓' },
    ],
    starterCode: {
      javascript: `function lengthOfLongestSubstring(s) {
  const seen = new Set();
  let left = 0;
  let maxLen = 0;

  for (let right = 0; right < s.length; right++) {
    if (seen.has(s[right])) {
      seen.delete(s[left]);
      left++;
    }
    seen.add(s[right]);
    maxLen = Math.max(maxLen, right - left + 1);
  }
  return maxLen;
}`,
      typescript: `function lengthOfLongestSubstring(s: string): number {
  const seen = new Set<string>();
  let left = 0;
  let maxLen = 0;

  for (let right = 0; right < s.length; right++) {
    if (seen.has(s[right])) {
      seen.delete(s[left]);
      left++;
    }
    seen.add(s[right]);
    maxLen = Math.max(maxLen, right - left + 1);
  }
  return maxLen;
}`,
      python: `def length_of_longest_substring(s: str) -> int:
    seen = set()
    left = 0
    max_len = 0

    for right in range(len(s)):
        if s[right] in seen:
            seen.remove(s[left])
            left += 1
        seen.add(s[right])
        max_len = max(max_len, right - left + 1)

    return max_len`,
      cpp: `int lengthOfLongestSubstring(string s) {
    unordered_set<char> seen;
    int left = 0, maxLen = 0;

    for (int right = 0; right < s.size(); right++) {
        if (seen.count(s[right])) {
            seen.erase(s[left]);
            left++;
        }
        seen.insert(s[right]);
        maxLen = max(maxLen, right - left + 1);
    }
    return maxLen;
}`,
      go: `func lengthOfLongestSubstring(s string) int {
    seen := make(map[byte]bool)
    left, maxLen := 0, 0

    for right := 0; right < len(s); right++ {
        if seen[s[right]] {
            delete(seen, s[left])
            left++
        }
        seen[s[right]] = true
        if right-left+1 > maxLen {
            maxLen = right - left + 1
        }
    }
    return maxLen
}`,
    },
  },
];

const LANGUAGE_LABELS: Record<Language, { label: string; short: string; ext: string }> = {
  javascript: { label: "JavaScript", short: "JS", ext: "js" },
  typescript: { label: "TypeScript", short: "TS", ext: "ts" },
  python: { label: "Python", short: "Py", ext: "py" },
  cpp: { label: "C++", short: "C++", ext: "cpp" },
  go: { label: "Go", short: "Go", ext: "go" },
};

export default function DucktraceWorkspace() {
  const [problemIdx, setProblemIdx] = useState(0);
  const [language, setLanguage] = useState<Language>("javascript");
  const problem = PROBLEMS[problemIdx];

  const [code, setCode] = useState<string>(problem.starterCode.javascript);
  const [cursorLine, setCursorLine] = useState<number>(1);
  const [watchedLine, setWatchedLine] = useState<number>(problem.initialWatchedLine);
  const [isTypingCode, setIsTypingCode] = useState<boolean>(false);

  const [duckSpeech, setDuckSpeech] = useState<string>(problem.initialPrompt);
  const [userTranscript, setUserTranscript] = useState<string>("");
  const [textInput, setTextInput] = useState<string>("");
  const [voiceState, setVoiceState] = useState<
    "idle" | "listening" | "thinking" | "speaking"
  >("idle");
  const [handsFreeCall, setHandsFreeCall] = useState<boolean>(false);
  const [autoWatchEnabled, setAutoWatchEnabled] = useState<boolean>(true);
  const [followCursorOrb, setFollowCursorOrb] = useState<boolean>(false);

  const [speechPulse, setSpeechPulse] = useState<number>(0);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({
    x: 820,
    y: 280,
  });

  const [traceState, setTraceState] = useState<"idle" | "buggy" | "fixed">("buggy");
  const [history, setHistory] = useState<{ role: string; content: string }[]>([]);

  const recognitionRef = useRef<any>(null);
  const handsFreeRef = useRef<boolean>(false);
  const lastAnalyzedCodeRef = useRef<string>(problem.starterCode.javascript);
  const typingTimeoutRef = useRef<any>(null);
  const autoWatchTimeoutRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    handsFreeRef.current = handsFreeCall;
  }, [handsFreeCall]);

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  useEffect(() => {
    if (voiceState !== "speaking") {
      setSpeechPulse(0);
      return;
    }
    const interval = setInterval(() => {
      setSpeechPulse(Math.sin(Date.now() / 90) * 5 + Math.random() * 4);
    }, 50);
    return () => clearInterval(interval);
  }, [voiceState]);

  const speakAloud = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceState("idle");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) =>
        /Samantha|Natural|Google US English|Alex|Daniel|Moira/i.test(v.name) &&
        v.lang.startsWith("en")
    );
    if (preferred) utterance.voice = preferred;
    utterance.rate = 1.04;
    utterance.pitch = 1.02;

    utterance.onstart = () => setVoiceState("speaking");
    utterance.onend = () => {
      setVoiceState("idle");
      if (handsFreeRef.current) {
        setTimeout(() => startListening(), 250);
      }
    };
    utterance.onerror = () => setVoiceState("idle");

    window.speechSynthesis.speak(utterance);
  }, []);

  const askDuckCoach = useCallback(
    async (
      message: string,
      trigger: "voice" | "auto_watch" = "voice",
      overrideCode?: string
    ) => {
      setVoiceState("thinking");
      try {
        const res = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: overrideCode ?? code,
            language,
            problemTitle: problem.title,
            problemStatement: problem.statement,
            userMessage: message,
            trigger,
            cursorLine,
            history,
          }),
        });
        const data = await res.json();
        const reply =
          data.reply ||
          "Walk me through what happens on line " + cursorLine + ".";
        setDuckSpeech(reply);
        if (data.line) setWatchedLine(data.line);
        if (message) {
          setHistory((prev) => [
            ...prev,
            { role: "user", content: message },
            { role: "assistant", content: reply },
          ]);
        }
        speakAloud(reply);
      } catch {
        setVoiceState("idle");
      }
    },
    [code, language, problem, cursorLine, history, speakAloud]
  );

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    const SpeechRec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert(
        "Browser speech recognition requires Chrome, Edge, or Safari. You can also use the text bar below!"
      );
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      }
    } catch {}

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalHeard = "";

    recognition.onstart = () => {
      setVoiceState("listening");
      setUserTranscript("");
    };

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalHeard += chunk;
        } else {
          interim += chunk;
        }
      }
      setUserTranscript(finalHeard || interim);
    };

    recognition.onend = () => {
      const cleaned = finalHeard.trim();
      if (cleaned) {
        askDuckCoach(cleaned, "voice");
      } else if (handsFreeRef.current) {
        setTimeout(() => {
          if (handsFreeRef.current) startListening();
        }, 400);
      } else {
        setVoiceState("idle");
      }
    };

    recognition.onerror = () => {
      setVoiceState("idle");
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  }, [askDuckCoach]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceState("idle");
  }, []);

  const toggleHandsFreeCall = () => {
    if (handsFreeCall) {
      setHandsFreeCall(false);
      handsFreeRef.current = false;
      stopListening();
    } else {
      setHandsFreeCall(true);
      handsFreeRef.current = true;
      speakAloud(duckSpeech);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Alt" && !e.repeat && voiceState === "idle") {
        startListening();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.key === "Alt" &&
        voiceState === "listening" &&
        !handsFreeRef.current
      ) {
        try {
          recognitionRef.current?.stop();
        } catch {}
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [voiceState, startListening]);

  useEffect(() => {
    if (!autoWatchEnabled) return;
    if (code === lastAnalyzedCodeRef.current) return;

    if (autoWatchTimeoutRef.current) clearTimeout(autoWatchTimeoutRef.current);
    autoWatchTimeoutRef.current = setTimeout(() => {
      lastAnalyzedCodeRef.current = code;
      setIsTypingCode(false);
      if (voiceState === "idle") {
        askDuckCoach("", "auto_watch", code);
      }
    }, 3200);

    return () => {
      if (autoWatchTimeoutRef.current)
        clearTimeout(autoWatchTimeoutRef.current);
    };
  }, [code, autoWatchEnabled, voiceState, askDuckCoach]);

  const handleSelectProblem = (idx: number) => {
    const next = PROBLEMS[idx];
    setProblemIdx(idx);
    const nextCode = next.starterCode[language];
    setCode(nextCode);
    lastAnalyzedCodeRef.current = nextCode;
    setWatchedLine(next.initialWatchedLine);
    setDuckSpeech(next.initialPrompt);
    setTraceState("buggy");
    if (handsFreeCall) speakAloud(next.initialPrompt);
  };

  const handleSelectLanguage = (lang: Language) => {
    setLanguage(lang);
    const nextCode = problem.starterCode[lang];
    setCode(nextCode);
    lastAnalyzedCodeRef.current = nextCode;
    setTraceState("buggy");
  };

  const updateCursorLine = (e: any) => {
    const textarea = e.target as HTMLTextAreaElement;
    const selectionStart = textarea.selectionStart || 0;
    const currentLine = code.slice(0, selectionStart).split("\n").length;
    setCursorLine(currentLine);
  };

  const runTrace = () => {
    let fixed = false;
    if (problem.id === "kadane") {
      fixed =
        !/maxSum\s*=\s*0|max_sum\s*=\s*0|maxSum\s*:=\s*0/.test(code) ||
        /nums\[0\]|-Infinity|float\(['"]-inf['"]\)|INT_MIN/.test(code);
    } else if (problem.id === "twosum") {
      fixed =
        /Map|dict|\{\}|unordered_map|make\(map/.test(code) ||
        /j\s*=\s*i\s*\+\s*1|j\s*:=\s*i\s*\+\s*1|range\(i\s*\+\s*1/.test(code);
    } else if (problem.id === "sliding") {
      fixed = /while\s*.*seen|for\s+seen\[/.test(code);
    }

    if (fixed) {
      setTraceState("fixed");
      const congrats =
        "Boom! Your fix passes the edge case cleanly. Want to try optimizing the next challenge or switch languages?";
      setDuckSpeech(congrats);
      speakAloud(congrats);
    } else {
      setTraceState("buggy");
      speakAloud(
        `On ${problem.sampleInput}, your code still outputs ${problem.buggyOutput}. Look at line ${watchedLine}—how can we adjust that logic?`
      );
    }
  };

  const codeLines = code.split("\n");
  const activeSteps =
    traceState === "fixed" ? problem.fixedSteps : problem.buggySteps;

  // Smoothly resize the orb canvas without clipping the WebGL glass halo!
  const spriteBoxSize = isTypingCode
    ? 175
    : voiceState === "speaking"
    ? 275
    : voiceState === "listening"
    ? 250
    : 230;

  const dynamicSpriteScale =
    voiceState === "speaking"
      ? 92 + speechPulse
      : voiceState === "listening"
      ? 90
      : isTypingCode
      ? 78
      : 86;

  const spriteTint =
    voiceState === "listening"
      ? "#F5D042"
      : voiceState === "thinking"
      ? "#E89B25"
      : "#C5A925";

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#06070B] text-[#F4F1EA] flex flex-col select-none font-sans">
      {/* FLOATING CURSOR-FOLLOWING SPRITE (Single WebGL Instance when Detached) */}
      {followCursorOrb && (
        <div
          className="pointer-events-none fixed z-50 transition-all duration-200 ease-out flex flex-col items-center"
          style={{
            left: Math.min(
              typeof window !== "undefined" ? window.innerWidth - 190 : 900,
              Math.max(16, mousePos.x + 24)
            ),
            top: Math.min(
              typeof window !== "undefined" ? window.innerHeight - 210 : 500,
              Math.max(16, mousePos.y - 50)
            ),
            width: voiceState === "speaking" ? 165 : isTypingCode ? 115 : 140,
            height: voiceState === "speaking" ? 165 : isTypingCode ? 115 : 140,
          }}
        >
          <div className="w-full h-full rounded-full overflow-hidden shadow-[0_0_45px_rgba(197,169,37,0.35)]">
            <MarbleSprite
              spriteColor={spriteTint}
              background="#06070B"
              follow="page"
              scale={90 + speechPulse * 0.7}
              reach={10}
              lean={10}
              frost={5}
              advanced={{ restX: -16, restY: 8, roll: -6 }}
            />
          </div>
          <div className="-mt-2 px-2.5 py-0.5 rounded-full bg-[#0D1017]/95 border border-[#C5A925]/40 text-[11px] text-[#F2D65B] whitespace-nowrap shadow-lg">
            {voiceState === "speaking"
              ? "🔊 Duck Speaking..."
              : voiceState === "listening"
              ? "🎙️ Listening..."
              : `👀 Watching Line ${cursorLine}`}
          </div>
        </div>
      )}

      {/* TOP WORKSPACE HEADER — Clean, Uncrushed, Single-Line Pills */}
      <header className="relative z-20 h-14 px-5 border-b border-white/10 bg-[#090B10] flex items-center justify-between gap-4 shrink-0">
        {/* Left: Brand + Challenge Picker */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C5A925] shadow-[0_0_12px_#C5A925]" />
            <span className="font-bold tracking-wider text-sm uppercase text-[#F4F1EA] whitespace-nowrap">
              Ducktrace
            </span>
            <span className="hidden sm:inline-flex items-center text-[11px] px-2.5 py-0.5 rounded-full bg-[#C5A925]/15 text-[#E5C84B] border border-[#C5A925]/30 whitespace-nowrap font-medium">
              1-on-1 Live AI Pair
            </span>
          </div>

          <div className="h-4 w-[1px] bg-white/10 shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-white/45 whitespace-nowrap hidden md:inline">
              Challenge:
            </span>
            <select
              value={problemIdx}
              onChange={(e) => handleSelectProblem(Number(e.target.value))}
              className="bg-[#12151E] text-xs text-white/95 font-medium px-3 py-1.5 rounded-lg border border-white/10 focus:outline-none focus:border-[#C5A925] truncate max-w-[290px]"
            >
              {PROBLEMS.map((p, i) => (
                <option key={p.id} value={i}>
                  {p.title} — {p.tag}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Non-Wrapping Workspace Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setAutoWatchEnabled(!autoWatchEnabled)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-2 whitespace-nowrap ${
              autoWatchEnabled
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-white/5 border-white/10 text-white/50"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                autoWatchEnabled
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-white/30"
              }`}
            />
            <span>AI Watcher: {autoWatchEnabled ? "ON" : "OFF"}</span>
          </button>

          <button
            onClick={() => setFollowCursorOrb(!followCursorOrb)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all whitespace-nowrap ${
              followCursorOrb
                ? "bg-[#C5A925]/20 border-[#C5A925]/50 text-[#F2D65B]"
                : "bg-white/5 border-white/10 text-white/75 hover:text-white"
            }`}
          >
            {followCursorOrb ? "✨ Dock Orb Back" : "🧲 Float Orb on Cursor"}
          </button>

          <button
            onClick={toggleHandsFreeCall}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              handsFreeCall
                ? "bg-red-500/20 text-red-300 border border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.25)]"
                : "bg-[#C5A925] text-black hover:bg-[#d4b82f] shadow-[0_0_18px_rgba(197,169,37,0.28)]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                handsFreeCall ? "bg-red-400 animate-ping" : "bg-black"
              }`}
            />
            <span>{handsFreeCall ? "End 1-on-1 Call" : "1-on-1 Voice Call"}</span>
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="relative z-10 flex-1 grid grid-cols-12 overflow-hidden">
        {/* LEFT PANE: MULTI-LANGUAGE IDE + STEP-BY-STEP TRACE */}
        <section className="col-span-7 border-r border-white/10 flex flex-col h-full overflow-hidden bg-[#080A0F]">
          {/* Problem Brief Header */}
          <div className="px-5 py-3 border-b border-white/10 bg-[#0C0F17] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#C5A925]">
                  Problem Brief
                </span>
                <span className="text-white/30">•</span>
                <span className="text-white/65 font-mono truncate">
                  {problem.sampleInput} → Expected: {problem.expectedOutput}
                </span>
              </div>
              <p className="text-[13px] text-white/85 mt-0.5 leading-snug">
                {problem.statement}
              </p>
            </div>

            <button
              onClick={runTrace}
              className="shrink-0 px-3.5 py-2 rounded-lg bg-[#C5A925]/15 hover:bg-[#C5A925]/25 border border-[#C5A925]/40 text-[#F2D65B] text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              ▶ Run & Trace
            </button>
          </div>

          {/* IDE Tab Bar: Filename + Language Switcher + AI Line Status */}
          <div className="px-4 py-2 border-b border-white/10 bg-[#0A0C12] flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
              </div>
              <span className="font-mono text-white/85 font-medium">
                solution.{LANGUAGE_LABELS[language].ext}
              </span>

              {/* Clean Single-Line Language Tabs inside the Editor Bar */}
              <div className="flex items-center bg-[#12151E] p-0.5 rounded-lg border border-white/10 ml-1">
                {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => handleSelectLanguage(lang)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-all whitespace-nowrap ${
                      language === lang
                        ? "bg-[#C5A925] text-black font-semibold"
                        : "text-white/55 hover:text-white"
                    }`}
                  >
                    {LANGUAGE_LABELS[lang].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-white/40 font-mono text-[11px] whitespace-nowrap">
                Caret: Ln {cursorLine}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C5A925]/15 border border-[#C5A925]/30 text-[#E8CA4D] font-mono text-[11px] flex items-center gap-1.5 whitespace-nowrap">
                👀 Inspecting Line {watchedLine}
              </span>
            </div>
          </div>

          {/* Code Editor Surface */}
          <div className="relative flex-1 overflow-auto font-mono text-[14px] leading-[26px] flex bg-[#07080D]">
            <div className="select-none py-4 px-3 text-right bg-[#090B10] border-r border-white/5 min-w-[60px]">
              {codeLines.map((_, idx) => {
                const lineNum = idx + 1;
                const isWatched = lineNum === watchedLine;
                const isCursor = lineNum === cursorLine;
                return (
                  <div
                    key={lineNum}
                    onClick={() => setWatchedLine(lineNum)}
                    className={`px-1.5 rounded cursor-pointer transition-colors flex items-center justify-end gap-1 ${
                      isWatched
                        ? "bg-[#C5A925]/25 text-[#F4D75E] font-bold"
                        : isCursor
                        ? "text-white/90"
                        : "text-white/30 hover:text-white/60"
                    }`}
                  >
                    {isWatched && <span className="text-[10px]">🦆</span>}
                    <span>{lineNum}</span>
                  </div>
                );
              })}
            </div>

            <div className="relative flex-1 min-h-full">
              <div className="pointer-events-none absolute inset-0 py-4">
                {codeLines.map((_, idx) => {
                  const lineNum = idx + 1;
                  const isWatched = lineNum === watchedLine;
                  return (
                    <div
                      key={lineNum}
                      className={`h-[26px] w-full transition-colors ${
                        isWatched
                          ? "bg-gradient-to-r from-[#C5A925]/20 via-[#C5A925]/5 to-transparent border-l-2 border-[#C5A925]"
                          : ""
                      }`}
                    />
                  );
                })}
              </div>

              <textarea
                ref={textareaRef}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setIsTypingCode(true);
                  updateCursorLine(e);
                  if (typingTimeoutRef.current)
                    clearTimeout(typingTimeoutRef.current);
                  typingTimeoutRef.current = setTimeout(
                    () => setIsTypingCode(false),
                    1400
                  );
                }}
                onKeyUp={updateCursorLine}
                onClick={updateCursorLine}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                className="relative z-10 w-full h-full min-h-[340px] bg-transparent text-[#ECE9E0] p-4 focus:outline-none resize-none font-mono text-[14px] leading-[26px] selection:bg-[#C5A925]/30"
              />
            </div>
          </div>

          {/* Interactive Step-by-Step Live Trace Bar */}
          <div className="px-4 py-3 border-t border-white/10 bg-[#0A0D14] flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="uppercase tracking-wider text-white/45 font-semibold text-[11px]">
                  Live Execution Trace ({problem.sampleInput}):
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    traceState === "fixed"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  }`}
                >
                  {traceState === "fixed"
                    ? `✓ PASSES (${problem.expectedOutput})`
                    : `⚠ BUG TRIGGERED → ${problem.buggyOutput}`}
                </span>
              </div>

              <button
                onClick={() => {
                  setCode(problem.starterCode[language]);
                  setTraceState("buggy");
                }}
                className="text-xs text-white/45 hover:text-white/85 transition-colors"
              >
                Reset Code
              </button>
            </div>

            {/* Trace Step Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {activeSteps.map((t, i) => (
                <div
                  key={i}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono truncate ${
                    t.isBug
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                      : "bg-white/[0.03] border-white/10 text-white/75"
                  }`}
                  title={`${t.step}: ${t.vars}`}
                >
                  <span className="text-[#C5A925] font-semibold mr-1.5">
                    [{t.step}]
                  </span>
                  <span>{t.vars}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* RIGHT PANE: GOLDEN MARBLE SPRITE STUDIO + 1-ON-1 VOICE */}
        <section className="col-span-5 flex flex-col justify-between p-6 bg-[#07090F] relative overflow-hidden">
          {/* Status Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  voiceState === "speaking"
                    ? "bg-[#C5A925] animate-ping"
                    : voiceState === "listening"
                    ? "bg-emerald-400 animate-pulse"
                    : voiceState === "thinking"
                    ? "bg-amber-400 animate-bounce"
                    : "bg-[#C5A925]/70"
                }`}
              />
              <span className="text-xs uppercase tracking-widest text-white/60 font-semibold">
                {voiceState === "speaking"
                  ? "Duck Speaking — Orb Expanded"
                  : voiceState === "listening"
                  ? "Listening to You..."
                  : voiceState === "thinking"
                  ? "Analyzing Your Code..."
                  : isTypingCode
                  ? "Compact Mode — Watching Line " + cursorLine
                  : "1-on-1 Session Ready"}
              </span>
            </div>

            <span className="text-xs text-white/40 font-mono">
              Hold{" "}
              <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-white/80">
                Alt
              </kbd>{" "}
              to Talk
            </span>
          </div>

          {/* CENTERPIECE: SEAMLESS RAY-TRACED GOLDEN SPRITE (No ugly outer border clip!) */}
          <div className="flex-1 flex flex-col items-center justify-center my-1">
            {!followCursorOrb ? (
              <div
                onClick={() =>
                  voiceState === "listening"
                    ? stopListening()
                    : startListening()
                }
                title="Click the Duck to speak — move your mouse and watch him track your cursor!"
                className="relative cursor-pointer transition-all duration-500 ease-out flex items-center justify-center rounded-full"
                style={{
                  width: spriteBoxSize,
                  height: spriteBoxSize,
                }}
              >
                <MarbleSprite
                  spriteColor={spriteTint}
                  background="#07090F"
                  follow="page"
                  scale={dynamicSpriteScale}
                  reach={10}
                  lean={10}
                  blink={10}
                  float={15}
                  frost={5}
                  advanced={{ restX: -18, restY: 8, roll: -6 }}
                />
              </div>
            ) : (
              <div
                onClick={() => setFollowCursorOrb(false)}
                className="my-6 px-5 py-4 rounded-2xl border border-dashed border-[#C5A925]/35 bg-[#C5A925]/5 text-center cursor-pointer hover:bg-[#C5A925]/10 transition-all"
              >
                <p className="text-xs text-[#F2D65B] font-medium">
                  ✨ Golden Duck is floating with your mouse cursor
                </p>
                <p className="text-[11px] text-white/45 mt-1">
                  Click here to dock him back in the studio
                </p>
              </div>
            )}

            {/* Speech Card */}
            <div className="mt-2 w-full max-w-md rounded-2xl bg-[#0E111A] border border-[#C5A925]/30 p-4 shadow-2xl">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E5C747] flex items-center gap-1.5">
                  ✦ Duck Coach (Line {watchedLine})
                </span>
                <button
                  onClick={() => speakAloud(duckSpeech)}
                  className="text-[11px] text-white/45 hover:text-[#E5C747] transition-colors"
                >
                  🔊 Replay Voice
                </button>
              </div>
              <p className="text-[15px] text-white/95 leading-relaxed">
                “{duckSpeech}”
              </p>

              <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-1.5">
                <button
                  onClick={() =>
                    askDuckCoach(
                      "Can you check my code and tell me what bug or optimization you see?",
                      "voice"
                    )
                  }
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-[#C5A925]/20 border border-white/10 hover:border-[#C5A925]/40 text-white/75 transition-all"
                >
                  🔍 "Spot any mistakes?"
                </button>
                <button
                  onClick={() =>
                    askDuckCoach(
                      "Is there a smarter or faster way to write this?",
                      "voice"
                    )
                  }
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-[#C5A925]/20 border border-white/10 hover:border-[#C5A925]/40 text-white/75 transition-all"
                >
                  ⚡ "Smarter way to do this?"
                </button>
                <button
                  onClick={() =>
                    askDuckCoach(
                      "Explain the problem statement and edge case to me.",
                      "voice"
                    )
                  }
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-[#C5A925]/20 border border-white/10 hover:border-[#C5A925]/40 text-white/75 transition-all"
                >
                  📋 "Explain problem statement"
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Voice + Text Input */}
          <div className="space-y-2.5">
            {(userTranscript || voiceState === "listening") && (
              <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
                <span className="truncate">
                  🎙️{" "}
                  {userTranscript ||
                    "Listening... speak naturally to the Duck"}
                </span>
                <span className="ml-2 font-mono text-[10px] uppercase text-emerald-400">
                  LIVE MIC
                </span>
              </div>
            )}

            <button
              onClick={() =>
                voiceState === "listening" ? stopListening() : startListening()
              }
              className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2.5 shadow-lg cursor-pointer ${
                voiceState === "listening"
                  ? "bg-emerald-400 text-black shadow-[0_0_25px_rgba(52,211,153,0.4)]"
                  : "bg-gradient-to-r from-[#C5A925] to-[#DFC13A] text-black hover:brightness-110"
              }`}
            >
              <span>{voiceState === "listening" ? "⏹" : "🎙️"}</span>
              <span>
                {voiceState === "listening"
                  ? "Listening... Click to Send"
                  : "Talk to Duck (or Hold Alt)"}
              </span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!textInput.trim()) return;
                setUserTranscript(textInput);
                askDuckCoach(textInput, "voice");
                setTextInput("");
              }}
              className="flex items-center gap-2 bg-[#0E111A] border border-white/10 rounded-xl px-3 py-1.5 focus-within:border-[#C5A925]/60"
            >
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Or ask anything / explain your fix here..."
                className="flex-1 bg-transparent text-xs text-white placeholder-white/35 focus:outline-none py-1.5"
              />
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-[#C5A925] hover:text-black text-xs font-medium text-white/80 transition-all"
              >
                Send
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}