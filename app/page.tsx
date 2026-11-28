"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import ElevenLabsVoice, {
  type ElevenLabsTranscript,
  type ElevenLabsVoiceStatus,
} from "./components/ElevenLabsVoice";
import MarbleSprite from "./components/MarbleSprite";

type LanguageId = "python" | "c" | "java" | "cpp";
type Difficulty = "Easy" | "Medium" | "Hard";
type MessageRole = "coach" | "user";
type TriggerType = "voice" | "diff" | "prompt" | "init";

interface Example {
  input: string;
  output: string;
}

interface Problem {
  id: string;
  title: string;
  difficulty: Difficulty;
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

interface RunResult {
  success: boolean;
  stage?: "compile" | "run";
  stdout: string;
  stderr: string;
  durationMs?: number;
}

const LANGUAGES: Record<LanguageId, { label: string; file: string }> = {
  python: { label: "Python", file: "main.py" },
  c: { label: "C", file: "main.c" },
  java: { label: "Java", file: "Main.java" },
  cpp: { label: "C++", file: "main.cpp" },
};

const PROBLEMS: Problem[] = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    topic: "Arrays & Loops",
    statement:
      "Given an array of integers and a target, find the indices of the two distinct numbers that add up to the target.",
    complexity: "Target: O(n) time · O(n) space",
    examples: [
      { input: "nums = [2, 7, 11, 15], target = 9", output: "0 1" },
      { input: "nums = [3, 2, 4], target = 6", output: "1 2" },
    ],
    starter: {
      python: `def two_sum(nums, target):
    for i in range(len(nums)):
        for j in range(len(nums)):
            if nums[i] + nums[j] == target:
                return [i, j]
    return []

print(two_sum([2, 7, 11, 15], 9))
print(two_sum([3, 2, 4], 6))`,
      c: `#include <stdio.h>

void twoSum(int nums[], int n, int target) {
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < n; j++) {
            if (nums[i] + nums[j] == target) {
                printf("%d %d\\n", i, j);
                return;
            }
        }
    }
}

int main() {
    int nums[] = {3, 2, 4};
    twoSum(nums, 3, 6);
    return 0;
}`,
      java: `public class Main {
    public static int[] twoSum(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = 0; j < nums.length; j++) {
                if (nums[i] + nums[j] == target) {
                    return new int[]{i, j};
                }
            }
        }
        return new int[]{};
    }

    public static void main(String[] args) {
        int[] ans = twoSum(new int[]{3, 2, 4}, 6);
        System.out.println(ans[0] + " " + ans[1]);
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

vector<int> twoSum(vector<int>& nums, int target) {
    for (int i = 0; i < (int)nums.size(); i++) {
        for (int j = 0; j < (int)nums.size(); j++) {
            if (nums[i] + nums[j] == target) {
                return {i, j};
            }
        }
    }
    return {};
}

int main() {
    vector<int> nums = {3, 2, 4};
    vector<int> ans = twoSum(nums, 6);
    if (ans.size() == 2) cout << ans[0] << " " << ans[1] << endl;
    return 0;
}`,
    },
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Easy",
    topic: "Stacks",
    statement:
      "Given a string containing only '(', ')', '{', '}', '[' and ']', determine whether every opening bracket is closed in the correct order.",
    complexity: "Target: O(n) time · O(n) space",
    examples: [
      { input: 's = "({[]})"', output: "true" },
      { input: 's = "((("', output: "false" },
    ],
    starter: {
      python: `def is_valid(s: str) -> bool:
    stack = []
    pairs = {")": "(", "}": "{", "]": "["}

    for ch in s:
        if ch not in pairs:
            stack.append(ch)
        elif not stack or stack.pop() != pairs[ch]:
            return False

    return True

print(is_valid("({[]})"))
print(is_valid("((("))`,
      c: `#include <stdio.h>
#include <stdbool.h>
#include <string.h>

bool isValid(const char* s) {
    char stack[1000];
    int top = -1;

    for (int i = 0; s[i] != '\\0'; i++) {
        char ch = s[i];
        if (ch == '(' || ch == '{' || ch == '[') {
            stack[++top] = ch;
        } else {
            if (top == -1) return false;
            char open = stack[top--];
            if ((ch == ')' && open != '(') ||
                (ch == '}' && open != '{') ||
                (ch == ']' && open != '[')) return false;
        }
    }
    return true;
}

int main() {
    printf("%s\\n", isValid("({[]})") ? "true" : "false");
    printf("%s\\n", isValid("(((") ? "true" : "false");
    return 0;
}`,
      java: `import java.util.Stack;

public class Main {
    public static boolean isValid(String s) {
        Stack<Character> stack = new Stack<>();
        for (char ch : s.toCharArray()) {
            if (ch == '(' || ch == '{' || ch == '[') {
                stack.push(ch);
            } else {
                if (stack.isEmpty()) return false;
                char open = stack.pop();
                if ((ch == ')' && open != '(') ||
                    (ch == '}' && open != '{') ||
                    (ch == ']' && open != '[')) return false;
            }
        }
        return true;
    }

    public static void main(String[] args) {
        System.out.println(isValid("({[]})"));
        System.out.println(isValid("((("));
    }
}`,
      cpp: `#include <iostream>
#include <stack>
#include <string>
using namespace std;

bool isValid(string s) {
    stack<char> st;
    for (char ch : s) {
        if (ch == '(' || ch == '{' || ch == '[') {
            st.push(ch);
        } else {
            if (st.empty()) return false;
            char open = st.top();
            st.pop();
            if ((ch == ')' && open != '(') ||
                (ch == '}' && open != '{') ||
                (ch == ']' && open != '[')) return false;
        }
    }
    return true;
}

int main() {
    cout << boolalpha << isValid("({[]})") << endl;
    cout << boolalpha << isValid("(((") << endl;
    return 0;
}`,
    },
  },
  {
    id: "max-subarray",
    title: "Maximum Subarray",
    difficulty: "Medium",
    topic: "Dynamic Programming",
    statement:
      "Given an integer array, find a contiguous, non-empty subarray with the largest sum and return that sum (watch out for all-negative arrays!).",
    complexity: "Target: O(n) time · O(1) space",
    examples: [
      { input: "nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]", output: "6" },
      { input: "nums = [-4, -2, -7]", output: "-2" },
    ],
    starter: {
      python: `def max_sub_array(nums):
    best = 0
    current = 0

    for n in nums:
        current = max(0, current + n)
        best = max(best, current)

    return best

print(max_sub_array([-2, 1, -3, 4, -1, 2, 1, -5, 4]))
print(max_sub_array([-4, -2, -7]))`,
      c: `#include <stdio.h>

int maxSubArray(int nums[], int n) {
    int best = 0;
    int current = 0;

    for (int i = 0; i < n; i++) {
        current = current + nums[i];
        if (current < 0) current = 0;
        if (current > best) best = current;
    }
    return best;
}

int main() {
    int a[] = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
    int b[] = {-4, -2, -7};
    printf("%d\\n", maxSubArray(a, 9));
    printf("%d\\n", maxSubArray(b, 3));
    return 0;
}`,
      java: `public class Main {
    public static int maxSubArray(int[] nums) {
        int best = 0;
        int current = 0;

        for (int n : nums) {
            current = Math.max(0, current + n);
            best = Math.max(best, current);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(maxSubArray(new int[]{-2, 1, -3, 4, -1, 2, 1, -5, 4}));
        System.out.println(maxSubArray(new int[]{-4, -2, -7}));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int maxSubArray(vector<int>& nums) {
    int best = 0;
    int current = 0;

    for (int n : nums) {
        current = max(0, current + n);
        best = max(best, current);
    }
    return best;
}

int main() {
    vector<int> a = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
    vector<int> b = {-4, -2, -7};
    cout << maxSubArray(a) << endl;
    cout << maxSubArray(b) << endl;
    return 0;
}`,
    },
  },
  {
    id: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "Medium",
    topic: "Sorting & Intervals",
    statement:
      "Given a collection of intervals, merge all overlapping intervals and print the resulting non-overlapping intervals.",
    complexity: "Target: O(n log n) time · O(n) space",
    examples: [
      { input: "[[1,3], [2,6], [8,10]]", output: "[[1, 6], [8, 10]]" },
      { input: "[[1,10], [2,5]]", output: "[[1, 10]]" },
    ],
    starter: {
      python: `def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    result = [intervals[0]]

    for current in intervals[1:]:
        previous = result[-1]
        if current[0] <= previous[1]:
            previous[1] = current[1]
        else:
            result.append(current)

    return result

print(merge([[1, 3], [2, 6], [8, 10]]))
print(merge([[1, 10], [2, 5]]))`,
      c: `#include <stdio.h>

typedef struct { int start, end; } Interval;

int main() {
    Interval arr[] = {{1, 10}, {2, 5}, {12, 15}};
    int n = 3;
    Interval res[3];
    int count = 0;
    res[0] = arr[0];

    for (int i = 1; i < n; i++) {
        if (arr[i].start <= res[count].end) {
            res[count].end = arr[i].end;
        } else {
            res[++count] = arr[i];
        }
    }

    for (int i = 0; i <= count; i++) {
        printf("[%d, %d] ", res[i].start, res[i].end);
    }
    return 0;
}`,
      java: `import java.util.*;

public class Main {
    public static int[][] merge(int[][] intervals) {
        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));
        List<int[]> result = new ArrayList<>();
        result.add(intervals[0]);

        for (int i = 1; i < intervals.length; i++) {
            int[] prev = result.get(result.size() - 1);
            int[] curr = intervals[i];
            if (curr[0] <= prev[1]) {
                prev[1] = curr[1];
            } else {
                result.add(curr);
            }
        }
        return result.toArray(new int[0][]);
    }

    public static void main(String[] args) {
        System.out.println(Arrays.deepToString(merge(new int[][]{{1, 10}, {2, 5}})));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

vector<vector<int>> mergeIntervals(vector<vector<int>>& intervals) {
    sort(intervals.begin(), intervals.end());
    vector<vector<int>> result = {intervals[0]};

    for (int i = 1; i < (int)intervals.size(); i++) {
        if (intervals[i][0] <= result.back()[1]) {
            result.back()[1] = intervals[i][1];
        } else {
            result.push_back(intervals[i]);
        }
    }
    return result;
}

int main() {
    vector<vector<int>> intervals = {{1, 10}, {2, 5}};
    for (auto& iv : mergeIntervals(intervals)) {
        cout << "[" << iv[0] << "," << iv[1] << "] ";
    }
    return 0;
}`,
    },
  },
  {
    id: "trapping-rain-water",
    title: "Trapping Rain Water",
    difficulty: "Hard",
    topic: "Two Pointers",
    statement:
      "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
    complexity: "Target: O(n) time · O(1) space",
    examples: [
      { input: "height = [0,1,0,2,1,0,1,3,2,1,2,1]", output: "6" },
      { input: "height = [4,2,0,3,2,5]", output: "9" },
    ],
    starter: {
      python: `def trap(height: list[int]) -> int:
    left, right = 0, len(height) - 1
    left_max, right_max = 0, 0
    water = 0

    while left < right:
        # Hint: move the pointer with the smaller bar
        left += 1

    return water

print(trap([0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]))`,
      c: `#include <stdio.h>

int trap(int* height, int n) {
    int left = 0, right = n - 1;
    int leftMax = 0, rightMax = 0, water = 0;

    while (left < right) {
        // Hint: compare height[left] and height[right]
        left++;
    }
    return water;
}

int main() {
    int h[] = {0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1};
    printf("%d\\n", trap(h, 12));
    return 0;
}`,
      java: `public class Main {
    public static int trap(int[] height) {
        int left = 0, right = height.length - 1;
        int leftMax = 0, rightMax = 0, water = 0;

        while (left < right) {
            // Hint: compare height[left] and height[right]
            left++;
        }
        return water;
    }

    public static void main(String[] args) {
        System.out.println(trap(new int[]{0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1}));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

int trap(vector<int>& height) {
    int left = 0, right = (int)height.size() - 1;
    int leftMax = 0, rightMax = 0, water = 0;

    while (left < right) {
        // Hint: compare height[left] and height[right]
        left++;
    }
    return water;
}

int main() {
    vector<int> h = {0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1};
    cout << trap(h) << endl;
    return 0;
}`,
    },
  },
];

function makeWelcomeMessage(suffix: string | number = "init"): ChatMessage {
  return {
    id: `welcome-${suffix}`,
    role: "coach",
    text: "Hey, I’m here. Run the starter code, ask me a beginner question like “What’s a variable?”, or ask for one hint to get started.",
    timestamp: "Welcome",
    triggerType: "init",
  };
}

export default function DuckTraceStudioPage() {
  const [selectedProblemId, setSelectedProblemId] = useState(PROBLEMS[0].id);
  const [language, setLanguage] = useState<LanguageId>("python");
  const [code, setCode] = useState(PROBLEMS[0].starter.python);
  const [cursorLine, setCursorLine] = useState(1);
  const [lastEditLine, setLastEditLine] = useState<number | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    makeWelcomeMessage(),
  ]);
  const [textInput, setTextInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [voiceStatus, setVoiceStatus] =
    useState<ElevenLabsVoiceStatus>("idle");
  const [lastCoachSource, setLastCoachSource] = useState("Cloudflare AI");

  const currentProblem =
    PROBLEMS.find((problem) => problem.id === selectedProblemId) ??
    PROBLEMS[0];

  const diffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousCodeRef = useRef(code);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const welcomeCounterRef = useRef(0);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  useEffect(() => {
    return () => {
      if (diffTimerRef.current) clearTimeout(diffTimerRef.current);
    };
  }, []);

  const askCoach = useCallback(
    async (
      userUtterance: string,
      triggerType: "voice" | "diff" | "prompt" = "prompt",
      overrideCode?: string,
      overrideLine?: number,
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
            language: LANGUAGES[language].label,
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
        modelLabel = String(data.model || "Cloudflare AI");
      } catch (error) {
        console.error("[DuckTrace text coach]", error);
        replyText =
          "I couldn’t reach the coach right now. Check your Cloudflare API credentials in .env.local and try again.";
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
    },
    [code, cursorLine, currentProblem, language, messages],
  );

  const handleRunCode = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setRunResult(null);

    try {
      const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code }),
      });

      const data = await res.json();

      if (!res.ok) {
        setRunResult({
          success: false,
          stdout: "",
          stderr: data?.error || "Execution failed.",
        });
      } else {
        setRunResult({
          success: Boolean(data.success),
          stage: data.stage,
          stdout: data.stdout || "",
          stderr: data.stderr || "",
          durationMs: data.durationMs,
        });
      }
    } catch {
      setRunResult({
        success: false,
        stdout: "",
        stderr: "Network error while executing code.",
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleVoiceTranscript = useCallback(
    (transcript: ElevenLabsTranscript) => {
      const text = transcript.text.trim();
      if (!text) return;

      setMessages((previous) => [
        ...previous,
        {
          id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          role: transcript.role,
          text,
          lineRef: transcript.role === "user" ? `Ln ${cursorLine}` : undefined,
          modelTag: transcript.role === "coach" ? "Voice coach" : undefined,
          triggerType: "voice",
          timestamp: "Voice",
        },
      ]);
    },
    [cursorLine],
  );

  const loadProblem = (problemId: string) => {
    const nextProblem =
      PROBLEMS.find((problem) => problem.id === problemId) ?? PROBLEMS[0];
    const nextCode = nextProblem.starter[language];

    if (diffTimerRef.current) clearTimeout(diffTimerRef.current);

    welcomeCounterRef.current += 1;
    setSelectedProblemId(nextProblem.id);
    setCode(nextCode);
    previousCodeRef.current = nextCode;
    setCursorLine(1);
    setLastEditLine(null);
    setRunResult(null);
    setMessages([makeWelcomeMessage(welcomeCounterRef.current)]);
  };

  const handleLanguageChange = (nextLanguage: LanguageId) => {
    const nextCode = currentProblem.starter[nextLanguage];

    if (diffTimerRef.current) clearTimeout(diffTimerRef.current);

    welcomeCounterRef.current += 1;
    setLanguage(nextLanguage);
    setCode(nextCode);
    previousCodeRef.current = nextCode;
    setCursorLine(1);
    setLastEditLine(null);
    setRunResult(null);
    setMessages([makeWelcomeMessage(welcomeCounterRef.current)]);
  };

  const handleRandomChallenge = () => {
    const options = PROBLEMS.filter(
      (problem) => problem.id !== selectedProblemId,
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

    if (diffTimerRef.current) clearTimeout(diffTimerRef.current);

    diffTimerRef.current = setTimeout(() => {
      if (!nextCode.trim()) return;

      void askCoach(
        `I edited line ${changedLine}. Please react to that specific change, using the current code, and give me one useful next step.`,
        "diff",
        nextCode,
        changedLine,
      );
    }, 1800);
  };

  const handleSendText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = textInput.trim();
    if (!message || isThinking) return;

    setTextInput("");
    void askCoach(message, "prompt");
  };

  const codeLines = code.split("\n");

  const difficultyBadgeClass =
    currentProblem.difficulty === "Easy"
      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
      : currentProblem.difficulty === "Medium"
        ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
        : "border-rose-400/30 bg-rose-400/10 text-rose-300";

  const voiceStatusLabel = isThinking
    ? "Text coach thinking"
    : voiceStatus === "connecting"
      ? "Starting microphone"
      : voiceStatus === "live"
        ? "Recording voice question"
        : voiceStatus === "ending"
          ? "Processing voice turn"
          : voiceStatus === "error"
            ? "Voice turn needs attention"
            : "Ready";

  const statusDotClass =
    isThinking || voiceStatus === "connecting"
      ? "bg-amber-300 animate-pulse"
      : voiceStatus === "live"
        ? "bg-emerald-400 animate-pulse"
        : voiceStatus === "error"
          ? "bg-red-400"
          : "bg-sky-400";

  return (
    <main className="min-h-screen bg-[#07090E] text-slate-100">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#090C12]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F1F054] shadow-[0_0_12px_#F1F054]" />
          <span className="font-semibold tracking-tight">DuckTrace</span>
          <span className="hidden rounded-full border border-white/10 px-2 py-1 text-[10px] text-slate-400 sm:inline">
            Beginner-first coding studio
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
            className="max-w-[240px] rounded-lg border border-white/10 bg-[#111622] px-3 py-2 text-xs text-slate-100 outline-none focus:border-[#F1F054]/60"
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

        <span className="hidden text-xs text-slate-400 md:inline">
          Coach: {lastCoachSource}
        </span>
      </header>

      <div className="grid min-h-[calc(100vh-61px)] grid-cols-1 xl:grid-cols-2">
        {/* Problem, editor, and live output */}
        <section className="flex min-h-[700px] min-w-0 flex-col border-b border-white/10 xl:border-b-0 xl:border-r">
          <div className="border-b border-white/10 bg-[#0B0F17] p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-300">
                {currentProblem.topic}
              </span>
              <span
                className={`rounded-md border px-2 py-1 text-[10px] font-medium ${difficultyBadgeClass}`}
              >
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
            </div>
          </div>

          {/* Editor Toolbar with Run Button */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0D121C] px-4 py-2">
            <span className="font-mono text-xs text-slate-300">
              {LANGUAGES[language].file}
            </span>

            <button
              type="button"
              onClick={() => void handleRunCode()}
              disabled={isRunning}
              className="rounded-md bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRunning ? "Running…" : `▶ Run ${LANGUAGES[language].label}`}
            </button>
          </div>

          <div className="flex min-h-[300px] flex-1 overflow-hidden bg-[#080B11] font-mono">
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

          {/* Live Program Output Console */}
          <section className="border-t border-white/10 bg-[#090D14] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Program Output
              </h2>
              {runResult?.durationMs !== undefined && (
                <span className="text-[11px] text-slate-500">
                  Finished in {runResult.durationMs} ms
                </span>
              )}
            </div>

            <div className="min-h-[84px] rounded-lg border border-white/10 bg-[#06080D] p-3 font-mono text-xs">
              {isRunning ? (
                <span className="text-slate-400">
                  Compiling and running {LANGUAGES[language].file}…
                </span>
              ) : runResult ? (
                <>
                  {runResult.stdout && (
                    <pre className="whitespace-pre-wrap text-emerald-300">
                      {runResult.stdout}
                    </pre>
                  )}
                  {runResult.stderr && (
                    <pre className="mt-1 whitespace-pre-wrap text-rose-300">
                      {runResult.stderr}
                    </pre>
                  )}
                  {!runResult.stdout && !runResult.stderr && (
                    <span className="text-slate-500">
                      (Program exited with no output)
                    </span>
                  )}
                </>
              ) : (
                <span className="text-slate-500">
                  Click &ldquo;Run {LANGUAGES[language].label}&rdquo; above to execute your code.
                </span>
              )}
            </div>
          </section>

          {/* Reference Examples */}
          <section className="border-t border-white/10 bg-[#0B0F17] p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Expected Test Cases
              </h2>
              <span className="text-[10px] text-slate-500">
                Compare against your output above
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {currentProblem.examples.map((example, index) => (
                <div
                  key={`${currentProblem.id}-example-${index}`}
                  className="rounded-lg border border-white/10 bg-[#080B11] p-3"
                >
                  <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">
                    Case {index + 1}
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

        {/* Robot, Voice Coach, and Chat */}
        <section className="flex min-h-[700px] min-w-0 flex-col bg-[#090C12]">
          <div className="relative h-[280px] shrink-0 overflow-hidden border-b border-white/10 sm:h-[320px]">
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
                className={`mr-2 inline-block h-2 w-2 rounded-full ${statusDotClass}`}
              />
              {voiceStatusLabel}
            </div>

            <div className="absolute right-3 top-3 rounded-full border border-white/15 bg-slate-950/80 px-3 py-1.5 text-[10px] text-slate-300">
              Move cursor to interact · Click robot to hop
            </div>
          </div>

          <div className="border-b border-white/10 bg-[#0C1018] p-3">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <ElevenLabsVoice
                problemTitle={currentProblem.title}
                problemPrompt={currentProblem.statement}
                language={LANGUAGES[language].label}
                code={code}
                cursorLine={cursorLine}
                onStatusChange={setVoiceStatus}
                onTranscript={handleVoiceTranscript}
              />

              <p className="max-w-xl text-[11px] leading-5 text-slate-400">
                Ask out loud or type below. Your current{" "}
                {LANGUAGES[language].label} code and cursor line are sent
                automatically so the tutor knows where you are stuck.
              </p>
            </div>

            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Quick tutor prompts
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: "Help me start",
                  prompt:
                    "Help me get started with this problem. Give me one small hint, not the full solution.",
                },
                {
                  label: "Why is the starter buggy?",
                  prompt:
                    "There is a subtle bug in the starter code. Give me a hint about what input breaks it without rewriting the whole function.",
                },
                {
                  label: `Review Ln ${cursorLine}`,
                  prompt: `Please review line ${cursorLine} in my current code and explain one thing I should check.`,
                },
                {
                  label: "Explain the basics",
                  prompt: `Explain the core ${LANGUAGES[language].label} syntax used in this file as if I am a complete beginner.`,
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

            {isThinking && (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-400">
                DuckTrace is reviewing your code and question…
              </div>
            )}
          </div>

          <form
            onSubmit={handleSendText}
            className="flex gap-2 border-t border-white/10 bg-[#0B0F17] p-3"
          >
            <label htmlFor="message-input" className="sr-only">
              Message the text coach
            </label>
            <input
              id="message-input"
              value={textInput}
              onChange={(event) => setTextInput(event.target.value)}
              placeholder="Ask anything — e.g. 'What is a variable?' or 'Why did my loop fail?'"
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