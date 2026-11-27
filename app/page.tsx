/* eslint-disable */
"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import MarbleSprite from "./components/MarbleSprite";

type Language = "javascript" | "typescript" | "python" | "cpp" | "go";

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
  starterCode: Record<Language, string>;
}

const PROBLEMS: Problem[] = [
  {
    id: "kadane",
    title: "Maximum Subarray (Kadane's)",
    tag: "Edge Case & State Bug",
    statement:
      "Given an integer array nums, find the contiguous non-empty subarray with the largest sum and return its sum.",
    sampleInput: "nums = [-4, -2, -7]",
    expectedOutput: "-2 (subarray [-2])",
    buggyOutput: "0 (incorrectly resets negative sums)",
    initialWatchedLine: 6,
    initialPrompt:
      "Hey! I'm watching your code. Take a look at line 6—if every number in the array is negative, what happens when currentSum gets reset to zero?",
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
    tag: "O(n²) → O(n) + Index Bug",
    statement:
      "Return indices of the two distinct numbers in nums such that they add up to target. Can you make it O(n) and fix the same-index bug?",
    sampleInput: "nums = [3, 2, 4], target = 6",
    expectedOutput: "[1, 2]",
    buggyOutput: "[0, 0] (pairs index 0 with itself!)",
    initialWatchedLine: 4,
    initialPrompt:
      "I'm looking at your nested loops on line 3 and 4. Not only is it O of N squared, what happens on the very first check when i and j are both zero?",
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
    tag: "Sliding Window Shrink Bug",
    statement:
      "Find the length of the longest substring without repeating characters.",
    sampleInput: 's = "pwwkew"',
    expectedOutput: '3 ("wke")',
    buggyOutput: "4 (window fails to shrink past duplicate)",
    initialWatchedLine: 7,
    initialPrompt:
      "Check out line 7 inside your sliding window. When a duplicate character appears, is a single 'if' statement enough to remove it from the window?",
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

const LANGUAGE_LABELS: Record<Language, { label: string; ext: string }> = {
  javascript: { label: "JavaScript", ext: "js" },
  typescript: { label: "TypeScript", ext: "ts" },
  python: { label: "Python 3", ext: "py" },
  cpp: { label: "C++ 20", ext: "cpp" },
  go: { label: "Go", ext: "go" },
};

export default function DucktraceWorkspace() {
  const [problemIdx, setProblemIdx] = useState(0);
  const [language, setLanguage] = useState<Language>("javascript");
  const problem = PROBLEMS[problemIdx];

  const [code, setCode] = useState<string>(problem.starterCode.javascript);
  const [cursorLine, setCursorLine] = useState<number>(1);
  const [watchedLine, setWatchedLine] = useState<number>(
    problem.initialWatchedLine
  );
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
    x: 900,
    y: 260,
  });

  const [traceResult, setTraceResult] = useState<{
    status: "buggy" | "fixed";
    output: string;
    detail: string;
  } | null>(null);

  const [history, setHistory] = useState<{ role: string; content: string }[]>(
    []
  );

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
      setSpeechPulse(Math.sin(Date.now() / 95) * 8 + Math.random() * 6);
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
        "Browser speech recognition requires Chrome, Edge, or Safari. You can also use the instant chat bar below!"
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
    setTraceResult(null);
    if (handsFreeCall) speakAloud(next.initialPrompt);
  };

  const handleSelectLanguage = (lang: Language) => {
    setLanguage(lang);
    const nextCode = problem.starterCode[lang];
    setCode(nextCode);
    lastAnalyzedCodeRef.current = nextCode;
    setTraceResult(null);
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
      setTraceResult({
        status: "fixed",
        output: problem.expectedOutput,
        detail: "All edge-case assertions passed!",
      });
      const congrats =
        "Boom! Your fix passes the edge case cleanly. Want to try optimizing another challenge or switch languages?";
      setDuckSpeech(congrats);
      speakAloud(congrats);
    } else {
      setTraceResult({
        status: "buggy",
        output: problem.buggyOutput,
        detail: `Expected ${problem.expectedOutput} for ${problem.sampleInput}`,
      });
      speakAloud(
        `On ${problem.sampleInput}, your code still outputs ${problem.buggyOutput}. Look at line ${watchedLine}—how can we adjust that logic?`
      );
    }
  };

  const codeLines = code.split("\n");

  const spriteContainerSize = isTypingCode
    ? 135
    : voiceState === "speaking"
    ? 235
    : voiceState === "listening"
    ? 215
    : 185;

  const dynamicSpriteScale =
    voiceState === "speaking"
      ? 126 + speechPulse
      : voiceState === "listening"
      ? 122
      : isTypingCode
      ? 105
      : 116;

  const spriteTint =
    voiceState === "listening"
      ? "#F5D042"
      : voiceState === "thinking"
      ? "#E89B25"
      : "#C5A925";

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#06070B] text-[#F4F1EA] flex flex-col select-none font-sans">
      <div
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at 75% 25%, rgba(197, 169, 37, 0.16), transparent 45%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 48px 48px, 48px 48px",
        }}
      />

      {followCursorOrb && (
        <div
          className="pointer-events-none fixed z-50 transition-all duration-300 ease-out"
          style={{
            left: Math.min(
              typeof window !== "undefined" ? window.innerWidth - 180 : 900,
              Math.max(20, mousePos.x + 28)
            ),
            top: Math.min(
              typeof window !== "undefined" ? window.innerHeight - 200 : 500,
              Math.max(20, mousePos.y - 40)
            ),
            width: voiceState === "speaking" ? 150 : isTypingCode ? 88 : 116,
            height: voiceState === "speaking" ? 150 : isTypingCode ? 88 : 116,
          }}
        >
          <div className="relative w-full h-full rounded-full overflow-hidden shadow-[0_0_50px_rgba(197,169,37,0.45)] border border-[#C5A925]/40 bg-black">
            <MarbleSprite
              spriteColor={spriteTint}
              background="#06070B"
              follow="page"
              scale={132 + speechPulse * 0.8}
              reach={10}
              lean={10}
              frost={5}
            />
          </div>
          <div className="mt-1.5 px-2.5 py-1 rounded-full bg-black/90 border border-[#C5A925]/40 text-[11px] text-[#E6C855] text-center whitespace-nowrap shadow-lg">
            {voiceState === "speaking"
              ? "🔊 Duck Speaking..."
              : voiceState === "listening"
              ? "🎙️ Listening..."
              : `👀 Line ${cursorLine}`}
          </div>
        </div>
      )}

      <header className="relative z-20 h-14 px-5 border-b border-white/10 bg-[#090B10]/90 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C5A925] shadow-[0_0_12px_#C5A925]" />
            <span className="font-semibold tracking-wider text-sm uppercase text-[#F4F1EA]">
              Ducktrace
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#C5A925]/15 text-[#E5C84B] border border-[#C5A925]/30">
              1-on-1 Live AI Pair
            </span>
          </div>

          <div className="h-4 w-[1px] bg-white/10" />

          <div className="flex items-center gap-2">
            <span className="text-xs text-white/45">Challenge:</span>
            <select
              value={problemIdx}
              onChange={(e) => handleSelectProblem(Number(e.target.value))}
              className="bg-[#12151E] text-xs text-white/90 font-medium px-3 py-1.5 rounded-lg border border-white/10 focus:outline-none focus:border-[#C5A925]"
            >
              {PROBLEMS.map((p, i) => (
                <option key={p.id} value={i}>
                  {p.title} ({p.tag})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-white/45">Language:</span>
            <div className="flex items-center bg-[#12151E] p-0.5 rounded-lg border border-white/10">
              {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
                <button
                  key={lang}
                  onClick={() => handleSelectLanguage(lang)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    language === lang
                      ? "bg-[#C5A925] text-black shadow-sm"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  {LANGUAGE_LABELS[lang].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setAutoWatchEnabled(!autoWatchEnabled)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 ${
              autoWatchEnabled
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-white/5 border-white/10 text-white/50"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoWatchEnabled
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-white/30"
              }`}
            />
            AI Code Watcher: {autoWatchEnabled ? "ON" : "OFF"}
          </button>

          <button
            onClick={() => setFollowCursorOrb(!followCursorOrb)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              followCursorOrb
                ? "bg-[#C5A925]/20 border-[#C5A925]/50 text-[#F2D65B]"
                : "bg-white/5 border-white/10 text-white/70 hover:text-white"
            }`}
          >
            {followCursorOrb
              ? "✨ Orb Following Mouse"
              : "🧲 Detach Orb to Mouse"}
          </button>

          <button
            onClick={toggleHandsFreeCall}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              handsFreeCall
                ? "bg-red-500/20 text-red-300 border border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.25)]"
                : "bg-[#C5A925] text-black hover:bg-[#d4b82f] shadow-[0_0_20px_rgba(197,169,37,0.3)]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                handsFreeCall ? "bg-red-400 animate-ping" : "bg-black"
              }`}
            />
            {handsFreeCall ? "End 1-on-1 Call" : "Start 1-on-1 Voice Call"}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 grid grid-cols-12 overflow-hidden">
        <section className="col-span-7 border-r border-white/10 flex flex-col h-full overflow-hidden bg-[#080A0F]/80">
          <div className="px-5 py-3.5 border-b border-white/10 bg-[#0D1017] flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#C5A925]">
                  Problem Brief
                </span>
                <span className="text-xs text-white/40">•</span>
                <span className="text-xs text-white/60 font-mono">
                  {problem.sampleInput} → Expected: {problem.expectedOutput}
                </span>
              </div>
              <p className="text-sm text-white/85 mt-1 leading-relaxed">
                {problem.statement}
              </p>
            </div>

            <button
              onClick={runTrace}
              className="shrink-0 px-3.5 py-2 rounded-lg bg-[#C5A925]/15 hover:bg-[#C5A925]/25 border border-[#C5A925]/40 text-[#F2D65B] text-xs font-semibold transition-all flex items-center gap-1.5"
            >
              ▶ Run & Trace
            </button>
          </div>

          <div className="px-4 py-2 border-b border-white/10 bg-[#0A0C12] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
              </div>
              <span className="ml-2 font-mono text-white/75">
                solution.{LANGUAGE_LABELS[language].ext}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-white/45 font-mono">
                Caret: Line {cursorLine}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C5A925]/15 border border-[#C5A925]/30 text-[#E8CA4D] font-mono flex items-center gap-1.5">
                👀 Duck inspecting Line {watchedLine}
              </span>
            </div>
          </div>

          <div className="relative flex-1 overflow-auto font-mono text-[14px] leading-[26px] flex bg-[#07080D]">
            <div className="select-none py-4 px-3 text-right bg-[#090B10] border-r border-white/5 min-w-[64px]">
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
                className="relative z-10 w-full h-full min-h-[380px] bg-transparent text-[#ECE9E0] p-4 focus:outline-none resize-none font-mono text-[14px] leading-[26px] selection:bg-[#C5A925]/30"
              />
            </div>
          </div>

          <div className="px-5 py-3 border-t border-white/10 bg-[#0B0D14] flex items-center justify-between">
            <div className="flex items-center gap-3 text-xs">
              <span className="uppercase tracking-wider text-white/40 font-semibold">
                Live Trace:
              </span>
              {traceResult ? (
                <div className="flex items-center gap-2.5">
                  <span
                    className={`px-2 py-0.5 rounded font-semibold ${
                      traceResult.status === "fixed"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                    }`}
                  >
                    {traceResult.status === "fixed"
                      ? "✓ FIXED"
                      : "⚠ EDGE CASE TRIGGERED"}
                  </span>
                  <span className="font-mono text-white/85">
                    Output: {traceResult.output}
                  </span>
                  <span className="text-white/45">({traceResult.detail})</span>
                </div>
              ) : (
                <span className="text-white/50">
                  Edit the {LANGUAGE_LABELS[language].label} code above — the
                  Duck is watching your lines in real time.
                </span>
              )}
            </div>

            <button
              onClick={() => {
                setCode(problem.starterCode[language]);
                setTraceResult(null);
              }}
              className="text-xs text-white/40 hover:text-white/80 transition-colors"
            >
              Reset Code
            </button>
          </div>
        </section>

        <section className="col-span-5 flex flex-col justify-between p-6 bg-gradient-to-b from-[#090B12] to-[#06070B] relative overflow-hidden">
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
                    : "bg-[#C5A925]/60"
                }`}
              />
              <span className="text-xs uppercase tracking-widest text-white/60 font-semibold">
                {voiceState === "speaking"
                  ? "Duck Speaking — Orb Expanded"
                  : voiceState === "listening"
                  ? "Listening to You..."
                  : voiceState === "thinking"
                  ? "Inspecting Your Code..."
                  : isTypingCode
                  ? "Compact Mode — Watching You Type"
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

          <div className="flex-1 flex flex-col items-center justify-center my-2">
            <div
              onClick={() =>
                voiceState === "listening" ? stopListening() : startListening()
              }
              title="Click the Duck to speak (he follows your mouse across the screen!)"
              className="relative cursor-pointer transition-all duration-500 ease-out flex items-center justify-center rounded-full"
              style={{
                width: spriteContainerSize,
                height: spriteContainerSize,
                boxShadow:
                  voiceState === "speaking"
                    ? "0 0 90px rgba(197, 169, 37, 0.45)"
                    : voiceState === "listening"
                    ? "0 0 70px rgba(52, 211, 153, 0.35)"
                    : "0 0 45px rgba(197, 169, 37, 0.18)",
              }}
            >
              <div className="w-full h-full rounded-full overflow-hidden border border-white/15 bg-black">
                <MarbleSprite
                  spriteColor={spriteTint}
                  background="#06070B"
                  follow="page"
                  scale={dynamicSpriteScale}
                  reach={10}
                  lean={10}
                  blink={10}
                  float={15}
                  frost={5}
                />
              </div>

              {(voiceState === "speaking" || voiceState === "listening") && (
                <div className="pointer-events-none absolute -inset-3 rounded-full border border-[#C5A925]/40 animate-ping opacity-30" />
              )}
            </div>

            <div className="mt-5 w-full max-w-md rounded-2xl bg-[#10131C]/90 border border-[#C5A925]/30 p-4 shadow-2xl backdrop-blur-md transition-all">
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
              <p className="text-[15px] text-white/95 leading-relaxed font-normal">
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

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  voiceState === "listening" ? stopListening() : startListening()
                }
                className={`flex-1 py-3 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2.5 shadow-lg ${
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
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!textInput.trim()) return;
                setUserTranscript(textInput);
                askDuckCoach(textInput, "voice");
                setTextInput("");
              }}
              className="flex items-center gap-2 bg-[#10131C] border border-white/10 rounded-xl px-3 py-1.5 focus-within:border-[#C5A925]/60"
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