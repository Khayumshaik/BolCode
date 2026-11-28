"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import MarbleSprite from "./components/MarbleSprite";

type LanguageId = "javascript" | "typescript" | "python" | "cpp" | "go";
type MessageRole = "coach" | "user";
type TriggerType = "voice" | "diff" | "prompt" | "init";

interface Example {
  input: string;
  output: string;
}

interface Problem {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium";
  topic: string;
  statement: string;
  complexity: string;
  examples: Example[];
  starter: Record<LanguageId, string>;
}

interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  lineRef?: string;
  modelTag?: string;
  triggerType?: TriggerType;
  timestamp: string;
}

const LANGUAGES: Record<LanguageId, { label: string; file: string }> = {
  javascript: { label: "JavaScript", file: "solution.js" },
  typescript: { label: "TypeScript", file: "solution.ts" },
  python: { label: "Python", file: "solution.py" },
  cpp: { label: "C++", file: "solution.cpp" },
  go: { label: "Go", file: "solution.go" },
};

const PROBLEMS: Problem[] = [
  {
    id: "max-subarray",
    title: "Maximum Subarray",
    difficulty: "Medium",
    topic: "Dynamic programming",
    statement:
      "Given an integer array, find a contiguous, non-empty subarray with the largest sum and return that sum.",
    complexity: "Target: O(n) time · O(1) space",
    examples: [
      {
        input: "nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]",
        output: "6",
      },
      {
        input: "nums = [-4, -2, -7]",
        output: "-2",
      },
    ],
    starter: {
      javascript: `function maxSubArray(nums) {
  let best = 0;
  let current = 0;

  for (const n of nums) {
    current = Math.max(0, current + n);
    best = Math.max(best, current);
  }

  return best;
}`,
      typescript: `function maxSubArray(nums: number[]): number {
  let best = 0;
  let current = 0;

  for (const n of nums) {
    current = Math.max(0, current + n);
    best = Math.max(best, current);
  }

  return best;
}`,
      python: `def max_sub_array(nums: list[int]) -> int:
    best = 0
    current = 0

    for n in nums:
        current = max(0, current + n)
        best = max(best, current)

    return best`,
      cpp: `int maxSubArray(vector<int>& nums) {
    int best = 0;
    int current = 0;

    for (int n : nums) {
        current = max(0, current + n);
        best = max(best, current);
    }

    return best;
}`,
      go: `func maxSubArray(nums []int) int {
    best := 0
    current := 0

    for _, n := range nums {
        current += n
        if current < 0 {
            current = 0
        }
        if current > best {
            best = current
        }
    }

    return best
}`,
    },
  },
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    topic: "Arrays and hash maps",
    statement:
      "Given an integer array and a target, return the indices of two distinct elements whose values add up to the target.",
    complexity: "Target: O(n) time · O(n) space",
    examples: [
      { input: "nums = [2, 7, 11, 15], target = 9", output: "[0, 1]" },
      { input: "nums = [3, 2, 4], target = 6", output: "[1, 2]" },
    ],
    starter: {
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
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Easy",
    topic: "Stacks",
    statement:
      "Given a string containing only brackets, determine whether every opening bracket is correctly closed and nested.",
    complexity: "Target: O(n) time · O(n) space",
    examples: [
      { input: 's = "({[]})"', output: "true" },
      { input: 's = "((("', output: "false" },
    ],
    starter: {
      javascript: `function isValid(s) {
  const stack = [];
  const pairs = { ")": "(", "}": "{", "]": "[" };

  for (const ch of s) {
    if (!pairs[ch]) {
      stack.push(ch);
    } else if (stack.pop() !== pairs[ch]) {
      return false;
    }
  }

  return true;
}`,
      typescript: `function isValid(s: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = {
    ")": "(",
    "}": "{",
    "]": "[",
  };

  for (const ch of s) {
    if (!pairs[ch]) {
      stack.push(ch);
    } else if (stack.pop() !== pairs[ch]) {
      return false;
    }
  }

  return true;
}`,
      python: `def is_valid(s: str) -> bool:
    stack = []
    pairs = {")": "(", "}": "{", "]": "["}

    for ch in s:
        if ch not in pairs:
            stack.append(ch)
        elif not stack or stack.pop() != pairs[ch]:
            return False

    return True`,
      cpp: `bool isValid(string s) {
    vector<char> stack;

    for (char ch : s) {
        if (ch == '(' || ch == '{' || ch == '[') {
            stack.push_back(ch);
        } else if (!stack.empty()) {
            stack.pop_back();
        }
    }

    return true;
}`,
      go: `func isValid(s string) bool {
    stack := []rune{}

    for _, ch := range s {
        if ch == '(' || ch == '{' || ch == '[' {
            stack = append(stack, ch)
        }
    }

    return true
}`,
    },
  },
  {
    id: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "Medium",
    topic: "Sorting and intervals",
    statement:
      "Given a collection of intervals, merge all overlapping intervals and return the resulting non-overlapping intervals.",
    complexity: "Target: O(n log n) time · O(n) space",
    examples: [
      {
        input: "intervals = [[1,3], [2,6], [8,10]]",
        output: "[[1,6], [8,10]]",
      },
      { input: "intervals = [[1,10], [2,5]]", output: "[[1,10]]" },
    ],
    starter: {
      javascript: `function merge(intervals) {
  intervals.sort((a, b) => a[0] - b[0]);
  const result = [intervals[0]];

  for (let i = 1; i < intervals.length; i++) {
    const previous = result[result.length - 1];
    const current = intervals[i];

    if (current[0] <= previous[1]) {
      previous[1] = current[1];
    } else {
      result.push(current);
    }
  }

  return result;
}`,
      typescript: `function merge(intervals: number[][]): number[][] {
  intervals.sort((a, b) => a[0] - b[0]);
  const result = [intervals[0]];

  for (let i = 1; i < intervals.length; i++) {
    const previous = result[result.length - 1];
    const current = intervals[i];

    if (current[0] <= previous[1]) {
      previous[1] = current[1];
    } else {
      result.push(current);
    }
  }

  return result;
}`,
      python: `def merge(intervals: list[list[int]]) -> list[list[int]]:
    intervals.sort(key=lambda interval: interval[0])
    result = [intervals[0]]

    for current in intervals[1:]:
        previous = result[-1]

        if current[0] <= previous[1]:
            previous[1] = current[1]
        else:
            result.append(current)

    return result`,
      cpp: `vector<vector<int>> merge(vector<vector<int>>& intervals) {
    sort(intervals.begin(), intervals.end());
    vector<vector<int>> result = {intervals[0]};

    for (int i = 1; i < intervals.size(); i++) {
        auto& previous = result.back();
        auto& current = intervals[i];

        if (current[0] <= previous[1]) {
            previous[1] = current[1];
        } else {
            result.push_back(current);
        }
    }

    return result;
}`,
      go: `func merge(intervals [][]int) [][]int {
    sort.Slice(intervals, func(i, j int) bool {
        return intervals[i][0] < intervals[j][0]
    })

    result := [][]int{intervals[0]}

    for _, current := range intervals[1:] {
        previous := result[len(result)-1]

        if current[0] <= previous[1] {
            previous[1] = current[1]
        } else {
            result = append(result, current)
        }
    }

    return result
}`,
    },
  },
];

function makeWelcomeMessage(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: "coach",
    text: "Hey, I’m here. Tell me how you’re thinking about the problem, or ask me for one hint to get started.",
    timestamp: "Welcome",
    triggerType: "init",
  };
}

export default function DuckTraceStudioPage() {
  const [selectedProblemId, setSelectedProblemId] = useState(PROBLEMS[0].id);
  const [language, setLanguage] = useState<LanguageId>("javascript");
  const [code, setCode] = useState(PROBLEMS[0].starter.javascript);
  const [cursorLine, setCursorLine] = useState(1);
  const [lastEditLine, setLastEditLine] = useState<number | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    makeWelcomeMessage(),
  ]);
  const [textInput, setTextInput] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");

  const [inCall, setInCall] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [micStatus, setMicStatus] = useState<
    "ready" | "listening" | "blocked" | "unsupported"
  >("ready");
  const [lastCoachSource, setLastCoachSource] = useState("Server configured");

  const currentProblem =
    PROBLEMS.find((problem) => problem.id === selectedProblemId) ??
    PROBLEMS[0];

  const recognitionRef = useRef<any>(null);
  const recognitionStartingRef = useRef(false);
  const diffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousCodeRef = useRef(code);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pushToTalkHeldRef = useRef(false);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, liveTranscript, isThinking]);

  useEffect(() => {
    return () => {
      if (diffTimerRef.current) {
        clearTimeout(diffTimerRef.current);
      }

      try {
        recognitionRef.current?.stop();
      } catch {
        // Recognition may already be stopped.
      }

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopRobotSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (
        !voiceOutputEnabled ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        setIsSpeaking(false);
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(
        text.replace(/[`*_#]/g, "")
      );
      utterance.rate = 1.02;
      utterance.pitch = 1;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [voiceOutputEnabled]
  );

  const askCoach = useCallback(
    async (
      userUtterance: string,
      triggerType: "voice" | "diff" | "prompt" = "voice",
      overrideCode?: string,
      overrideLine?: number
    ) => {
      const message = userUtterance.trim();
      if (!message) return;

      const activeCode = overrideCode ?? code;
      const activeLine = overrideLine ?? cursorLine;
      const startedAt = performance.now();

      const history = messages.slice(-10).map((item) => ({
        role: item.role === "coach" ? ("assistant" as const) : ("user" as const),
        content: item.text,
      }));

      stopRobotSpeech();
      setIsThinking(true);

      if (triggerType !== "diff") {
        setMessages((previous) => [
          ...previous,
          {
            id: `user-${Date.now()}`,
            role: "user",
            text: message,
            lineRef: `Ln ${activeLine}`,
            triggerType,
            timestamp: "Just now",
          },
        ]);
      }

      let replyText = "";
      let modelLabel = "Unavailable";

      try {
        const response = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            history,
            code: activeCode,
            language,
            cursorLine: activeLine,
            problemTitle: currentProblem.title,
            problemPrompt: currentProblem.statement,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "The coach request failed.");
        }

        if (typeof data?.reply !== "string" || !data.reply.trim()) {
          throw new Error("The coach returned an empty response.");
        }

        replyText = data.reply.trim();
        modelLabel = data.fallback
          ? String(data.source || "Offline guidance")
          : String(data.model || data.source || "Configured model");
      } catch (error) {
        console.error("[DuckTrace coach]", error);
        replyText =
          "I couldn’t reach the coach just now. Please check the model connection and try again.";
      }

      const responseMs = Math.round(performance.now() - startedAt);
      setIsThinking(false);
      setLastCoachSource(modelLabel);

      setMessages((previous) => [
        ...previous,
        {
          id: `coach-${Date.now()}`,
          role: "coach",
          text: replyText,
          lineRef: `Ln ${activeLine}`,
          modelTag: modelLabel,
          triggerType,
          timestamp: `${responseMs} ms`,
        },
      ]);

      speakText(replyText);
    },
    [
      code,
      cursorLine,
      currentProblem,
      language,
      messages,
      speakText,
      stopRobotSpeech,
    ]
  );

  const loadProblem = (problemId: string) => {
    const nextProblem =
      PROBLEMS.find((problem) => problem.id === problemId) ?? PROBLEMS[0];
    const nextCode = nextProblem.starter[language];

    if (diffTimerRef.current) {
      clearTimeout(diffTimerRef.current);
    }

    setSelectedProblemId(nextProblem.id);
    setCode(nextCode);
    previousCodeRef.current = nextCode;
    setCursorLine(1);
    setLastEditLine(null);
    setMessages([makeWelcomeMessage()]);
    setLiveTranscript("");
  };

  const handleLanguageChange = (nextLanguage: LanguageId) => {
    const nextCode = currentProblem.starter[nextLanguage];

    if (diffTimerRef.current) {
      clearTimeout(diffTimerRef.current);
    }

    setLanguage(nextLanguage);
    setCode(nextCode);
    previousCodeRef.current = nextCode;
    setCursorLine(1);
    setLastEditLine(null);
    setMessages([makeWelcomeMessage()]);
  };

  const handleRandomChallenge = () => {
    const options = PROBLEMS.filter(
      (problem) => problem.id !== selectedProblemId
    );
    const choices = options.length > 0 ? options : PROBLEMS;
    const nextProblem = choices[Math.floor(Math.random() * choices.length)];
    loadProblem(nextProblem.id);
  };

  const updateCursorLine = (textarea: HTMLTextAreaElement) => {
    const line = textarea.value
      .slice(0, textarea.selectionStart)
      .split("\n").length;
    setCursorLine(line);
  };

  const handleCodeChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const nextCode = event.target.value;
    setCode(nextCode);
    updateCursorLine(event.target);

    const oldLines = previousCodeRef.current.split("\n");
    const newLines = nextCode.split("\n");
    let changedLine = 1;

    for (
      let index = 0;
      index < Math.max(oldLines.length, newLines.length);
      index += 1
    ) {
      if (oldLines[index] !== newLines[index]) {
        changedLine = index + 1;
        break;
      }
    }

    previousCodeRef.current = nextCode;
    setLastEditLine(changedLine);

    if (diffTimerRef.current) {
      clearTimeout(diffTimerRef.current);
    }

    // Wait for a pause in typing before asking the coach to review the edit.
    diffTimerRef.current = setTimeout(() => {
      if (!nextCode.trim()) return;

      void askCoach(
        `I edited line ${changedLine}. Please react to that specific change, using the current code, and give me one useful next step.`,
        "diff",
        nextCode,
        changedLine
      );
    }, 1400);
  };

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognitionConstructor =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionConstructor) {
      setMicStatus("unsupported");
      setInCall(false);
      return;
    }

    if (recognitionStartingRef.current || recognitionRef.current) {
      return;
    }

    stopRobotSpeech();

    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognitionStartingRef.current = true;

      recognition.onstart = () => {
        recognitionStartingRef.current = false;
        setIsListening(true);
        setMicStatus("listening");
      };

      recognition.onresult = (event: any) => {
        let interim = "";
        let finalText = "";

        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const transcript = result?.[0]?.transcript ?? "";

          if (result.isFinal) {
            finalText += transcript;
          } else {
            interim += transcript;
          }
        }

        setLiveTranscript(finalText || interim);

        if (finalText.trim()) {
          setLiveTranscript("");
          void askCoach(finalText.trim(), "voice");
        }
      };

      recognition.onerror = (event: any) => {
        if (
          event?.error === "not-allowed" ||
          event?.error === "service-not-allowed"
        ) {
          setMicStatus("blocked");
          setInCall(false);
        } else if (event?.error !== "aborted") {
          setMicStatus("ready");
        }
      };

      recognition.onend = () => {
        recognitionStartingRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        setMicStatus((current) =>
          current === "blocked" ? current : "ready"
        );
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (error) {
      recognitionStartingRef.current = false;
      recognitionRef.current = null;
      console.error("[DuckTrace microphone]", error);
      setMicStatus("ready");
    }
  }, [askCoach, stopRobotSpeech]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Recognition may already be stopped.
    }
  }, []);

  // In call mode, listen again after the coach finishes responding.
  useEffect(() => {
    if (
      !inCall ||
      isListening ||
      isThinking ||
      isSpeaking ||
      micStatus === "blocked" ||
      micStatus === "unsupported"
    ) {
      return;
    }

    const timer = setTimeout(() => startListening(), 350);
    return () => clearTimeout(timer);
  }, [
    inCall,
    isListening,
    isThinking,
    isSpeaking,
    micStatus,
    startListening,
  ]);

  const toggleCall = () => {
    if (inCall) {
      setInCall(false);
      stopListening();
      stopRobotSpeech();
      setLiveTranscript("");
    } else {
      setMicStatus("ready");
      setInCall(true);
    }
  };

  // Hold Space to talk when focus is not in an input or editor.
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      return Boolean(
        element?.closest(
          "input, textarea, select, button, [contenteditable='true']"
        )
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.code !== "Space" ||
        event.repeat ||
        isTypingTarget(event.target)
      ) {
        return;
      }

      event.preventDefault();
      pushToTalkHeldRef.current = true;
      startListening();
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !pushToTalkHeldRef.current) return;

      event.preventDefault();
      pushToTalkHeldRef.current = false;
      stopListening();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [startListening, stopListening]);

  const handleSendText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const message = textInput.trim();
    if (!message || isThinking) return;

    setTextInput("");
    void askCoach(message, "voice");
  };

  const codeLines = code.split("\n");
  const voiceStatus = isThinking
    ? "Thinking"
    : isSpeaking
      ? "Speaking"
      : isListening
        ? "Listening"
        : inCall
          ? "Voice session ready"
          : "Ready";

  return (
    <main className="min-h-screen bg-[#07090E] text-slate-100">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#090C12]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F1F054] shadow-[0_0_12px_#F1F054]" />
          <span className="font-semibold tracking-tight">DuckTrace</span>
          <span className="hidden rounded-full border border-white/10 px-2 py-1 text-[10px] text-slate-400 sm:inline">
            Socratic pair-programming
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="problem-select" className="sr-only">
            Choose a challenge
          </label>
          <select
            id="problem-select"
            value={selectedProblemId}
            onChange={(event) => loadProblem(event.target.value)}
            className="max-w-[230px] rounded-lg border border-white/10 bg-[#111622] px-3 py-2 text-xs text-slate-100 outline-none focus:border-[#F1F054]/60"
          >
            {PROBLEMS.map((problem) => (
              <option key={problem.id} value={problem.id}>
                {problem.title} · {problem.difficulty}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRandomChallenge}
            className="rounded-lg border border-[#F1F054]/30 bg-[#F1F054]/10 px-3 py-2 text-xs font-medium text-[#F1F054] transition hover:bg-[#F1F054]/15"
            title="Choose a random challenge from the included challenge set"
          >
            Surprise me
          </button>

          <label htmlFor="language-select" className="sr-only">
            Programming language
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(event) =>
              handleLanguageChange(event.target.value as LanguageId)
            }
            className="rounded-lg border border-white/10 bg-[#111622] px-3 py-2 text-xs text-slate-100 outline-none focus:border-[#F1F054]/60"
          >
            {Object.entries(LANGUAGES).map(([id, item]) => (
              <option key={id} value={id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-400 md:inline">
            Coach: {lastCoachSource}
          </span>
          <button
            type="button"
            onClick={() => {
              const nextValue = !voiceOutputEnabled;
              setVoiceOutputEnabled(nextValue);
              if (!nextValue) stopRobotSpeech();
            }}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/[0.08]"
          >
            Voice {voiceOutputEnabled ? "on" : "off"}
          </button>
        </div>
      </header>

      <div className="grid min-h-[calc(100vh-61px)] grid-cols-1 xl:grid-cols-2">
        {/* Problem and editor */}
        <section className="flex min-h-[700px] min-w-0 flex-col border-b border-white/10 xl:border-b-0 xl:border-r">
          <div className="border-b border-white/10 bg-[#0B0F17] p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-300">
                {currentProblem.topic}
              </span>
              <span className="rounded-md border border-white/10 px-2 py-1 text-[10px] text-slate-400">
                {currentProblem.difficulty}
              </span>
              <span className="text-xs text-slate-500">
                {currentProblem.complexity}
              </span>
            </div>

            <h1 className="mb-2 text-lg font-semibold text-white">
              {currentProblem.title}
            </h1>
            <p className="max-w-4xl text-sm leading-6 text-slate-300">
              {currentProblem.statement}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
                Cursor: Ln {cursorLine}
              </span>
              {lastEditLine !== null && (
                <span className="rounded-full border border-[#F1F054]/20 bg-[#F1F054]/[0.06] px-2.5 py-1 text-[#F1F054]">
                  Last edit: Ln {lastEditLine}
                </span>
              )}
              <span>Edits are reviewed after you pause typing.</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0D121C] px-4 py-2">
            <span className="font-mono text-xs text-slate-300">
              {LANGUAGES[language].file}
            </span>
            <span className="text-[11px] text-slate-500">
              Expected examples below are not compiler results.
            </span>
          </div>

          <div className="flex min-h-[360px] flex-1 overflow-hidden bg-[#080B11] font-mono">
            <div
              aria-hidden="true"
              className="w-12 shrink-0 select-none border-r border-white/10 bg-[#0A0E16] py-4 pr-3 text-right text-xs leading-6"
            >
              {codeLines.map((_, index) => {
                const line = index + 1;
                const isCursor = line === cursorLine;
                const isLastEdit = line === lastEditLine;

                return (
                  <div
                    key={line}
                    className={
                      isCursor
                        ? "font-bold text-[#F1F054]"
                        : isLastEdit
                          ? "text-amber-300"
                          : "text-slate-600"
                    }
                  >
                    {line}
                  </div>
                );
              })}
            </div>

            <textarea
              ref={textareaRef}
              aria-label="Code editor"
              value={code}
              onChange={handleCodeChange}
              onClick={(event) => updateCursorLine(event.currentTarget)}
              onKeyUp={(event) => updateCursorLine(event.currentTarget)}
              onSelect={(event) => updateCursorLine(event.currentTarget)}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              className="min-w-0 flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-6 text-slate-100 outline-none sm:text-sm"
            />
          </div>

          <section className="border-t border-white/10 bg-[#0B0F17] p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Example input and expected output
              </h2>
              <span className="text-[10px] text-slate-500">
                Reference only · not executed
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {currentProblem.examples.map((example, index) => (
                <div
                  key={`${currentProblem.id}-example-${index}`}
                  className="rounded-lg border border-white/10 bg-[#080B11] p-3"
                >
                  <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">
                    Example {index + 1}
                  </div>
                  <div className="break-words font-mono text-xs text-slate-300">
                    Input: {example.input}
                  </div>
                  <div className="mt-1 break-words font-mono text-xs text-[#F1F054]">
                    Expected: {example.output}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </section>

        {/* Robot, voice, and chat */}
        <section className="flex min-h-[700px] min-w-0 flex-col bg-[#090C12]">
          <div className="relative h-[300px] shrink-0 overflow-hidden border-b border-white/10 sm:h-[340px]">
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

            <div className="absolute left-3 top-3 rounded-full border border-white/15 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-200">
              <span
                className={`mr-2 inline-block h-2 w-2 rounded-full ${
                  isThinking
                    ? "bg-amber-300 animate-pulse"
                    : isSpeaking
                      ? "bg-[#F1F054] animate-pulse"
                      : isListening
                        ? "bg-emerald-400 animate-pulse"
                        : "bg-sky-400"
                }`}
              />
              {voiceStatus}
            </div>

            <div className="absolute right-3 top-3 rounded-full border border-white/15 bg-slate-950/80 px-3 py-1.5 text-[10px] text-slate-300">
              Move cursor to interact · Click robot to hop
            </div>
          </div>

          <div className="border-b border-white/10 bg-[#0C1018] p-3">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleCall}
                className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                  inCall
                    ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                    : "bg-[#F1F054] text-slate-950 hover:bg-[#f7f678]"
                }`}
              >
                {inCall ? "End voice session" : "Start voice session"}
              </button>

              <button
                type="button"
                onPointerDown={startListening}
                onPointerUp={stopListening}
                onPointerCancel={stopListening}
                onPointerLeave={stopListening}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-slate-300 transition hover:bg-white/[0.08]"
                title="You can also hold Space when you are not typing"
              >
                Hold to talk · Space
              </button>

              <span className="text-[11px] text-slate-400">
                {micStatus === "listening"
                  ? "Microphone listening"
                  : micStatus === "blocked"
                    ? "Microphone blocked · use the text box"
                    : micStatus === "unsupported"
                      ? "Browser speech input unavailable · use the text box"
                      : "Microphone ready"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: "Help me start",
                  prompt:
                    "Help me get started with this problem. Give me one small hint, not the full solution.",
                },
                {
                  label: "Explain the problem",
                  prompt:
                    "Explain the problem in plain language and tell me what the output should represent.",
                },
                {
                  label: `Review Ln ${cursorLine}`,
                  prompt: `Please review line ${cursorLine} in my current code and explain one thing I should check.`,
                },
                {
                  label: "Find an edge case",
                  prompt:
                    "Suggest one useful edge case for this problem and ask me to reason through it.",
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void askCoach(item.prompt, "prompt")}
                  disabled={isThinking}
                  className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={chatScrollRef}
            aria-live="polite"
            className="min-h-[240px] flex-1 space-y-3 overflow-y-auto p-4"
          >
            {messages.map((message) => (
              <article
                key={message.id}
                className={`rounded-xl border p-3 ${
                  message.role === "coach"
                    ? "border-white/10 bg-[#111726]"
                    : "ml-6 border-[#F1F054]/25 bg-[#F1F054]/[0.08]"
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="font-semibold uppercase tracking-wider text-slate-300">
                    {message.role === "coach" ? "DuckTrace coach" : "You"}
                    {message.modelTag && (
                      <span className="ml-2 normal-case text-slate-500">
                        · {message.modelTag}
                      </span>
                    )}
                  </span>

                  <span className="flex items-center gap-2">
                    {message.lineRef && (
                      <span className="rounded bg-[#F1F054]/10 px-1.5 py-0.5 text-[#F1F054]">
                        {message.lineRef}
                      </span>
                    )}
                    <span>{message.timestamp}</span>
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-6 text-slate-100">
                  {message.text}
                </p>
              </article>
            ))}

            {liveTranscript && (
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3 text-sm text-emerald-200">
                Heard: “{liveTranscript}”
              </div>
            )}

            {isThinking && (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-400">
                Thinking through your message and current code…
              </div>
            )}
          </div>

          <form
            onSubmit={handleSendText}
            className="flex gap-2 border-t border-white/10 bg-[#0B0F17] p-3"
          >
            <label htmlFor="message-input" className="sr-only">
              Message the coach
            </label>
            <input
              id="message-input"
              value={textInput}
              onChange={(event) => {
                setTextInput(event.target.value);
                if (isSpeaking) stopRobotSpeech();
              }}
              placeholder="Type a thought, or dictate with your voice-input tool…"
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#111622] px-3 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-[#F1F054]/60"
            />
            <button
              type="submit"
              disabled={!textInput.trim() || isThinking}
              className="rounded-lg bg-[#F1F054] px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-[#f7f678] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}