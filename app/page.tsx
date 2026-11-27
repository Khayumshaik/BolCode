"use client"

import { useEffect, useRef, useState } from "react"
import type { FormEvent } from "react"
import GenerateButton from "./components/GenerateButton"

type RecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<ArrayLike<{ transcript?: string }>>
}

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionEventLike) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort?: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

type Stage = "predict" | "explain" | "repair" | "complete"

type TraceRow = {
  index: number
  value: number
  before: number
  afterAdd: number
  afterReset: number
  maxSum: number
  reset: boolean
}

type TestCase = {
  label: string
  values: readonly number[]
  expected: number
}

type Walker = {
  i: number
  j: number
  dir: number
  t: number
  trail: Array<[number, number]>
}

type SparkLatticeProps = {
  background?: string
  lineColor?: string
  accent?: string
  size?: number
  lights?: number
  speed?: number
  trail?: number
  glow?: number
  hover?: number
}

const SQRT3_2 = 0.8660254037844386

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
]

const INPUT_VALUES = [-4, -2, -7]

const CODE_SAMPLE = `function buggyKadane(nums) {
  let maxSum = 0;
  let currentSum = 0;

  for (const value of nums) {
    currentSum += value;
    if (currentSum < 0) currentSum = 0;
    maxSum = Math.max(maxSum, currentSum);
  }

  return maxSum;
}

buggyKadane([-4, -2, -7]); // returns 0`

const PROMPTS: Record<Stage, string> = {
  predict:
    "For the input negative four, negative two, negative seven, what number does this buggy function return?",
  explain:
    "Why is zero the wrong answer for this all-negative input?",
  repair:
    "What should the two sums start from, and what should the algorithm compare at each step?",
  complete:
    "You completed the exercise. The test results are below. Restart whenever you want to try again.",
}

const STEPS: Array<{ key: Stage; label: string }> = [
  { key: "predict", label: "Predict" },
  { key: "explain", label: "Explain" },
  { key: "repair", label: "Repair" },
  { key: "complete", label: "Test" },
]

function makeBuggyTrace(): TraceRow[] {
  let currentSum = 0
  let maxSum = 0

  return INPUT_VALUES.map((value, index) => {
    const before = currentSum
    const afterAdd = before + value
    currentSum = afterAdd

    const reset = currentSum < 0
    if (reset) currentSum = 0

    maxSum = Math.max(maxSum, currentSum)

    return {
      index: index + 1,
      value,
      before,
      afterAdd,
      afterReset: currentSum,
      maxSum,
      reset,
    }
  })
}

function buggyKadane(values: readonly number[]): number {
  let maxSum = 0
  let currentSum = 0

  for (const value of values) {
    currentSum += value
    if (currentSum < 0) currentSum = 0
    maxSum = Math.max(maxSum, currentSum)
  }

  return maxSum
}

function fixedKadane(values: readonly number[]): number {
  const first = values[0]
  if (first === undefined) return 0

  let currentSum = first
  let maxSum = first

  for (let index = 1; index < values.length; index += 1) {
    const value = values[index] ?? 0
    currentSum = Math.max(value, currentSum + value)
    maxSum = Math.max(maxSum, currentSum)
  }

  return maxSum
}

const BUGGY_TRACE = makeBuggyTrace()

const TEST_CASES: TestCase[] = [
  {
    label: "All negative",
    values: [-4, -2, -7],
    expected: -2,
  },
  {
    label: "Mixed values",
    values: [-2, 1, -3, 4, -1, 2, 1, -5, 4],
    expected: 6,
  },
  {
    label: "Single value",
    values: [5],
    expected: 5,
  },
  {
    label: "All positive",
    values: [3, 5, 2],
    expected: 10,
  },
]

const TEST_RESULTS = TEST_CASES.map((test) => {
  const buggy = buggyKadane(test.values)
  const fixed = fixedKadane(test.values)

  return {
    ...test,
    buggy,
    fixed,
    buggyPasses: buggy === test.expected,
    fixedPasses: fixed === test.expected,
  }
})

const BUGGY_PASS_COUNT = TEST_RESULTS.filter((test) => test.buggyPasses).length
const FIXED_PASS_COUNT = TEST_RESULTS.filter((test) => test.fixedPasses).length

function normalizeSpeech(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function SparkLattice({
  background = "#080A0F",
  lineColor = "#1A2230",
  accent = "#E5AE5C",
  size = 132,
  lights = 3,
  speed = 35,
  trail = 2,
  glow = 65,
  hover = 55,
}: SparkLatticeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const context = canvas.getContext("2d", { alpha: false })
    if (!context) return

    let width = 1
    let height = 1
    let dpr = 1
    let animationFrame = 0
    let lastTime = performance.now()
    let pointerPresence = 0

    const spacing = Math.max(40, size)
    const rowHeight = spacing * SQRT3_2
    const lightCount = Math.min(8, Math.max(1, Math.round(lights)))
    const maxTrail = Math.min(8, Math.max(1, Math.round(trail)))
    const speedRate = (Math.min(100, Math.max(0, speed)) / 50) * 1.7
    const glowRadius = 5 + Math.min(100, Math.max(0, glow)) * 0.15
    const hoverStrength = Math.min(100, Math.max(0, hover)) / 100

    const pointer = {
      x: 0,
      y: 0,
      active: false,
    }

    const walkers: Walker[] = []

    const latticePoint = (i: number, j: number): [number, number] => [
      width / 2 + (i + j / 2) * spacing,
      height / 2 + j * rowHeight,
    ]

    const makeWalker = (): Walker => {
      const j = Math.round((Math.random() * height - height / 2) / rowHeight)
      const i = Math.round(
        (Math.random() * width - width / 2) / spacing - j / 2,
      )

      return {
        i,
        j,
        dir: Math.floor(Math.random() * DIRECTIONS.length),
        t: Math.random(),
        trail: [],
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(1, rect.width || window.innerWidth)
      height = Math.max(1, rect.height || window.innerHeight)
      dpr = Math.min(window.devicePixelRatio || 1, 2)

      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const drawGrid = () => {
      context.save()
      context.globalCompositeOperation = "source-over"
      context.globalAlpha = 0.75
      context.strokeStyle = lineColor
      context.lineWidth = 0.8
      context.shadowBlur = 0
      context.beginPath()

      const firstRow = Math.floor((-height / 2 - spacing) / rowHeight)
      const lastRow = Math.ceil((height / 2 + spacing) / rowHeight)

      for (let j = firstRow; j <= lastRow; j += 1) {
        const firstColumn = Math.floor(
          (-width / 2 - spacing) / spacing - j / 2,
        )
        const lastColumn = Math.ceil(
          (width / 2 + spacing) / spacing - j / 2,
        )

        for (let i = firstColumn; i <= lastColumn; i += 1) {
          const [x, y] = latticePoint(i, j)

          context.moveTo(x, y)
          context.lineTo(x + spacing, y)

          context.moveTo(x, y)
          context.lineTo(x + spacing / 2, y + rowHeight)

          context.moveTo(x, y)
          context.lineTo(x - spacing / 2, y + rowHeight)
        }
      }

      context.stroke()
      context.restore()
    }

    const drawLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      alpha: number,
      lineWidth: number,
    ) => {
      context.globalAlpha = alpha
      context.lineWidth = lineWidth
      context.beginPath()
      context.moveTo(x1, y1)
      context.lineTo(x2, y2)
      context.stroke()
    }

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    const render = (now: number) => {
      const delta = Math.min(0.05, Math.max(0, (now - lastTime) / 1000))
      lastTime = now

      context.globalCompositeOperation = "source-over"
      context.globalAlpha = 1
      context.shadowBlur = 0
      context.fillStyle = background
      context.fillRect(0, 0, width, height)

      drawGrid()

      pointerPresence = pointer.active
        ? Math.min(1, pointerPresence + delta * 10)
        : Math.max(0, pointerPresence - delta / 0.28)

      context.save()
      context.globalCompositeOperation = "lighter"
      context.strokeStyle = accent
      context.fillStyle = accent
      context.shadowColor = accent
      context.shadowBlur = glowRadius
      context.lineCap = "round"
      context.lineJoin = "round"

      for (const walker of walkers) {
        walker.t += delta * speedRate

        while (walker.t >= 1) {
          walker.t -= 1
          walker.trail.unshift([walker.i, walker.j])

          const [stepI, stepJ] = DIRECTIONS[walker.dir]
          walker.i += stepI
          walker.j += stepJ

          const reverseDirection = (walker.dir + 3) % 6
          let nextDirection = Math.floor(Math.random() * 5)

          if (nextDirection >= reverseDirection) {
            nextDirection += 1
          }

          walker.dir = nextDirection
        }

        if (walker.trail.length > maxTrail) {
          walker.trail.length = maxTrail
        }

        const [currentX, currentY] = latticePoint(walker.i, walker.j)
        const [stepI, stepJ] = DIRECTIONS[walker.dir]
        const [nextX, nextY] = latticePoint(
          walker.i + stepI,
          walker.j + stepJ,
        )
        const headX = currentX + (nextX - currentX) * walker.t
        const headY = currentY + (nextY - currentY) * walker.t

        const outside =
          currentX < -spacing * 2 ||
          currentX > width + spacing * 2 ||
          currentY < -spacing * 2 ||
          currentY > height + spacing * 2

        if (outside) {
          Object.assign(walker, makeWalker())
          continue
        }

        drawLine(currentX, currentY, headX, headY, 0.9, 2)

        let previousX = currentX
        let previousY = currentY

        for (let index = 0; index < walker.trail.length; index += 1) {
          const [trailI, trailJ] = walker.trail[index]
          const [trailX, trailY] = latticePoint(trailI, trailJ)
          const alpha = Math.pow(0.62, index + 1) * 0.55

          drawLine(trailX, trailY, previousX, previousY, alpha, 1.4)
          previousX = trailX
          previousY = trailY
        }

        context.globalAlpha = 1
        context.fillStyle = "#FFF7E7"
        context.beginPath()
        context.arc(headX, headY, 2.2, 0, Math.PI * 2)
        context.fill()
      }

      if (hoverStrength > 0 && pointerPresence > 0) {
        const j = Math.round((pointer.y - height / 2) / rowHeight)
        const i = Math.round(
          (pointer.x - width / 2) / spacing - j / 2,
        )
        const [pointerX, pointerY] = latticePoint(i, j)

        context.globalAlpha = hoverStrength * pointerPresence * 0.6
        context.fillStyle = accent
        context.shadowBlur = glowRadius * 1.2
        context.beginPath()
        context.arc(pointerX, pointerY, 2.4, 0, Math.PI * 2)
        context.fill()
      }

      context.restore()
      animationFrame = window.requestAnimationFrame(render)
    }

    resize()

    for (let index = 0; index < lightCount; index += 1) {
      walkers.push(makeWalker())
    }

    window.addEventListener("resize", resize)
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    window.addEventListener("pointerleave", onPointerLeave)

    animationFrame = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(animationFrame)
      window.removeEventListener("resize", resize)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerleave", onPointerLeave)
    }
  }, [accent, background, glow, hover, lights, lineColor, size, speed, trail])

  return <canvas ref={canvasRef} className="spark-lattice-background" aria-hidden="true" />
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("predict")
  const [answer, setAnswer] = useState("")
  const [lastResponse, setLastResponse] = useState("")
  const [feedback, setFeedback] = useState(
    "Start with a prediction: what number does the buggy function return?",
  )
  const [voiceStatus, setVoiceStatus] = useState(
    "Browser speech is optional. You can always type an answer.",
  )
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [traceVisible, setTraceVisible] = useState(false)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const speechVersionRef = useRef(0)
  const stageRef = useRef<Stage>(stage)
  const processAnswerRef = useRef<(text: string) => void>(() => {})

  stageRef.current = stage

  const stopListening = () => {
    const recognition = recognitionRef.current
    recognitionRef.current = null

    if (recognition) {
      try {
        recognition.stop()
      } catch {
        try {
          recognition.abort?.()
        } catch {
          // The browser may already have stopped the recognition session.
        }
      }
    }

    setIsListening(false)
  }

  const speak = (text: string) => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      setVoiceStatus("Text-to-speech is unavailable in this browser.")
      return
    }

    speechVersionRef.current += 1
    const version = speechVersionRef.current

    const recognition = recognitionRef.current
    recognitionRef.current = null

    if (recognition) {
      try {
        recognition.stop()
      } catch {
        // Ignore a recognition session that has already stopped.
      }
    }

    setIsListening(false)
    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = "en-IN"
    utterance.rate = 0.95
    utterance.pitch = 1

    utterance.onstart = () => {
      if (version === speechVersionRef.current) {
        setIsSpeaking(true)
        setVoiceStatus("Duck is speaking. Tap the button to interrupt.")
      }
    }

    utterance.onend = () => {
      if (version === speechVersionRef.current) {
        setIsSpeaking(false)
        setVoiceStatus("Duck finished speaking. You can answer now.")
      }
    }

    utterance.onerror = () => {
      if (version === speechVersionRef.current) {
        setIsSpeaking(false)
        setVoiceStatus("Speech playback stopped. You can continue by typing.")
      }
    }

    try {
      setIsSpeaking(true)
      setVoiceStatus("Duck is speaking. Tap the button to interrupt.")
      window.speechSynthesis.speak(utterance)
    } catch {
      setIsSpeaking(false)
      setVoiceStatus("Could not start speech playback in this browser.")
    }
  }

  const handleAnswer = (rawText: string) => {
    const text = rawText.trim()

    if (!text) {
      setFeedback("Say or type a short answer before submitting.")
      return
    }

    setAnswer("")
    setLastResponse(text)

    const normalized = normalizeSpeech(text)
    const currentStage = stageRef.current

    if (currentStage === "predict") {
      if (/\bzero\b|\b0\b/.test(normalized)) {
        const message =
          "Correct. The buggy function returns zero, even though the best non-empty subarray is negative two. The trace is now open. Why does the reset cause this?"

        stageRef.current = "explain"
        setStage("explain")
        setTraceVisible(true)
        setFeedback(message)
        speak(message)
      } else {
        const message =
          "Not quite. Follow the loop for negative four, negative two, and negative seven. Each time the running sum goes below zero, the code resets it to zero. What does maxSum return?"

        setFeedback(message)
        speak(message)
      }

      return
    }

    if (currentStage === "explain") {
      const explainsBug =
        /\bnegative\b|\breset\b|\bzero\b|\bdiscard\b|\bempty\b|\bnonempty\b/.test(
          normalized,
        )

      if (explainsBug) {
        const message =
          "That is the issue: resetting to zero lets the algorithm choose an empty subarray, so it misses the best non-empty answer when every value is negative. How would you repair the initialization and update?"

        stageRef.current = "repair"
        setStage("repair")
        setFeedback(message)
        speak(message)
      } else {
        const message =
          "Think about what happens to the running sum after each negative value. Why can returning zero be wrong when the subarray must contain an element?"

        setFeedback(message)
        speak(message)
      }

      return
    }

    if (currentStage === "repair") {
      const initializesFromFirst =
        /\b(first|element|number zero|index zero|nums? 0)\b/.test(normalized) ||
        /\binitializ|\binitialis/.test(normalized)

      const updatesMaximum =
        /\b(max|maximum|largest|best|bigger|larger|compare)\b/.test(
          normalized,
        ) || normalized.includes("maxsum")

      if (initializesFromFirst && updatesMaximum) {
        const message =
          "That is the key repair. Start currentSum and maxSum from the first value. At each step, compare the current value with the previous running sum plus that value, then update the best maximum. The reference tests are below."

        stageRef.current = "complete"
        setStage("complete")
        setFeedback(message)
        speak(message)
      } else {
        const message =
          "Include both parts of the fix: initialize from the first array element, and keep comparing against the best maximum as you scan."

        setFeedback(message)
        speak(message)
      }

      return
    }

    const message = "This exercise is complete. Restart if you want to try it again."
    setFeedback(message)
    speak(message)
  }

  processAnswerRef.current = handleAnswer

  const startListening = () => {
    if (typeof window === "undefined") return

    const speechWindow = window as WindowWithSpeechRecognition
    const Recognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition

    if (!Recognition) {
      setVoiceStatus(
        "Speech recognition is not available here. Type your answer below instead.",
      )
      return
    }

    let recognition: SpeechRecognitionLike

    try {
      recognition = new Recognition()
    } catch {
      setVoiceStatus(
        "Could not open speech recognition. You can type your answer instead.",
      )
      return
    }

    recognition.lang = "en-IN"
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onresult = (event) => {
      const result =
        event.results[event.resultIndex] ??
        event.results[event.results.length - 1]
      const transcript = result?.[0]?.transcript?.trim() ?? ""

      if (transcript) {
        setLastResponse(transcript)
        processAnswerRef.current(transcript)
      }
    }

    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return

      recognitionRef.current = null
      setIsListening(false)

      const error = event.error ?? "unknown"

      if (error === "not-allowed" || error === "service-not-allowed") {
        setVoiceStatus(
          "Microphone access was denied. Allow it in your browser, or type your answer.",
        )
      } else if (error === "no-speech") {
        setVoiceStatus("No speech heard. Try again or type your answer.")
      } else {
        setVoiceStatus(
          "Speech recognition had a problem. Try again or type your answer.",
        )
      }
    }

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return

      recognitionRef.current = null
      setIsListening(false)
      setVoiceStatus("Listening ended. Try again or type your answer.")
    }

    recognitionRef.current = recognition

    try {
      recognition.start()
      setIsListening(true)
      setVoiceStatus("Listening. Say a short answer.")
    } catch {
      recognitionRef.current = null
      setIsListening(false)
      setVoiceStatus(
        "Could not start the microphone. Check browser permissions or type your answer.",
      )
    }
  }

  const handleMicButton = () => {
    if (isListening) {
      stopListening()
      setVoiceStatus("Listening stopped. You can try again or type.")
      return
    }

    if (isSpeaking) {
      speechVersionRef.current += 1
      window.speechSynthesis.cancel()
      setIsSpeaking(false)
      setVoiceStatus("Duck interrupted. Opening the microphone…")

      // Give the browser a moment to cancel speech before starting recognition.
      window.setTimeout(startListening, 150)
      return
    }

    startListening()
  }

  const handleTextSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    processAnswerRef.current(answer)
  }

  const resetExercise = () => {
    stopListening()
    speechVersionRef.current += 1

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel()
    }

    stageRef.current = "predict"
    setStage("predict")
    setAnswer("")
    setLastResponse("")
    setTraceVisible(false)
    setIsSpeaking(false)
    setFeedback(
      "Start with a prediction: what number does the buggy function return?",
    )
    setVoiceStatus("Browser speech is optional. You can always type an answer.")
  }

  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current
      recognitionRef.current = null

      if (recognition) {
        try {
          if (recognition.abort) {
            recognition.abort()
          } else {
            recognition.stop()
          }
        } catch {
          // The browser may already have stopped the session.
        }
      }

      speechVersionRef.current += 1

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const activeStepIndex = STEPS.findIndex((step) => step.key === stage)

  return (
    <>
      <main className="ducktrace-page">
        <SparkLattice
          background="#080A0F"
          lineColor="#1A2230"
          accent="#E5AE5C"
          size={132}
          lights={3}
          speed={35}
          trail={2}
          glow={65}
          hover={55}
        />

        <div className="content-shell">
          <header className="topbar">
            <a className="brand" href="#" aria-label="DuckTrace home">
              <span className="brand-mark">D</span>
              <span>ducktrace</span>
            </a>

            <div className="topbar-right">
              <span className="topbar-label">VOICE-FIRST CODING PRACTICE</span>
              <span className="theme-pill">INCLUSIVE EDUCATION</span>
            </div>
          </header>

          <section className="hero">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              ONE BUG. ONE TRACE. ONE BETTER FIX.
            </div>

            <h1>
              Think it through.
              <br />
              <span>Talk through the bug.</span>
            </h1>

            <p>
              A focused debugging exercise with a rubber-duck coach. Predict the
              output, explain the bug, then describe the repair aloud or by
              text.
            </p>
          </section>

          <div className="workspace">
            <section className="panel exercise-panel">
              <div className="panel-topline">
                <div>
                  <span className="section-label">EXERCISE 01</span>
                  <h2>Kadane’s algorithm</h2>
                </div>
                <span className="status-pill">
                  <span className="status-dot" />
                  Ready to trace
                </span>
              </div>

              <p className="exercise-description">
                This version resets every negative running sum to zero. What
                does it return for an array containing only negative values?
              </p>

              <div className="code-window">
                <div className="code-window-top">
                  <span className="window-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>buggy-kadane.js</span>
                  <span className="code-language">JavaScript</span>
                </div>
                <pre>
                  <code>{CODE_SAMPLE}</code>
                </pre>
              </div>

              <div className="input-callout">
                <div>
                  <span className="section-label">INPUT</span>
                  <code>[-4, -2, -7]</code>
                </div>
                <div>
                  <span className="section-label">EXPECTED MAX</span>
                  <code className="expected-value">-2</code>
                </div>
              </div>

              <div className="scope-note">
                <span className="scope-icon">i</span>
                <span>
                  This prototype checks answers for one built-in exercise. It
                  does not run or patch arbitrary user code.
                </span>
              </div>
            </section>

            <section className="panel voice-panel">
              <div className="panel-topline">
                <div>
                  <span className="section-label">DUCKTRACE SESSION</span>
                  <h2>Work it out</h2>
                </div>
                <span className="session-number">01 / 01</span>
              </div>

              <div className="stepper" aria-label="Exercise progress">
                {STEPS.map((step, index) => (
                  <div
                    key={step.key}
                    className={`step ${
                      index < activeStepIndex
                        ? "done"
                        : index === activeStepIndex
                          ? "active"
                          : ""
                    }`}
                  >
                    <span className="step-number">
                      {index < activeStepIndex ? "✓" : `0${index + 1}`}
                    </span>
                    <span>{step.label}</span>
                  </div>
                ))}
              </div>

              <div className="prompt-card">
                <div className="prompt-label">
                  <span className="prompt-spark">✳</span>
                  DUCK ASKS
                </div>
                <p>{PROMPTS[stage]}</p>
              </div>

              <div className="voice-status">
                <div className={`voice-orb ${isListening ? "listening" : ""}`}>
                  <span>{isListening ? "●" : "◉"}</span>
                </div>
                <div className="voice-status-copy">
                  <strong>
                    {isListening
                      ? "Listening"
                      : isSpeaking
                        ? "Duck is speaking"
                        : "Your turn"}
                  </strong>
                  <span>{voiceStatus}</span>
                </div>
              </div>

              <div className="voice-buttons">
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleMicButton}
                >
                  <span className="button-icon">
                    {isListening ? "■" : isSpeaking ? "Ⅱ" : "🎙"}
                  </span>
                  {isListening
                    ? "Stop listening"
                    : isSpeaking
                      ? "Interrupt Duck & answer"
                      : "Speak your answer"}
                </button>

                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => speak(PROMPTS[stage])}
                  disabled={isSpeaking}
                >
                  Read prompt
                </button>
              </div>

              <div className="feedback-box" aria-live="polite">
                <span className="feedback-label">COACH FEEDBACK</span>
                <p>{feedback}</p>
              </div>

              {lastResponse && (
                <div className="last-response">
                  <span className="feedback-label">YOUR LAST RESPONSE</span>
                  <p>“{lastResponse}”</p>
                </div>
              )}

              <form className="text-answer-form" onSubmit={handleTextSubmit}>
                <label htmlFor="answer-input">Or type your answer</label>
                <div className="answer-input-row">
                  <textarea
                    id="answer-input"
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder="Type a short answer here…"
                    rows={2}
                  />
                  <GenerateButton
                  className="ducktrace-mic-button"
                  hue={38}
                  label="Speak your answer"
                  activeLabel={isSpeaking ? "Interrupt Duck & answer" : "Stop listening"}
                  isGenerating={isListening || isSpeaking}
                  onClick={handleMicButton}
                  />
                </div>
              </form>

              <p className="browser-note">
                Speech features depend on your browser. Microphone access may
                need permission; text input is always available.
              </p>
            </section>
          </div>

          {traceVisible && (
            <section className="panel trace-panel">
              <div className="panel-topline trace-heading">
                <div>
                  <span className="section-label">DETERMINISTIC TRACE</span>
                  <h2>Watch the reset happen</h2>
                </div>
                <span className="trace-result">
                  Buggy output <strong>0</strong>
                </span>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Step</th>
                      <th>Value</th>
                      <th>Before</th>
                      <th>After add</th>
                      <th>After reset</th>
                      <th>maxSum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BUGGY_TRACE.map((row) => (
                      <tr key={row.index}>
                        <td>{row.index}</td>
                        <td>{row.value}</td>
                        <td>{row.before}</td>
                        <td className="negative-value">{row.afterAdd}</td>
                        <td>
                          {row.reset ? (
                            <span className="reset-pill">0 · reset</span>
                          ) : (
                            row.afterReset
                          )}
                        </td>
                        <td>{row.maxSum}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="trace-explanation">
                Every running sum becomes negative and is reset to zero. Since
                <code> maxSum </code>
                also starts at zero, the function never selects a non-empty
                subarray. The correct answer is <strong>[-2] → -2</strong>.
              </p>

              {stage === "complete" && (
                <div className="tests-section">
                  <div className="tests-heading">
                    <div>
                      <span className="section-label">REFERENCE TESTS</span>
                      <h3>Compare the buggy and fixed algorithms</h3>
                    </div>
                    <div className="test-summaries">
                      <span className="test-summary buggy-summary">
                        Buggy: {BUGGY_PASS_COUNT}/{TEST_RESULTS.length}
                      </span>
                      <span className="test-summary fixed-summary">
                        Fixed: {FIXED_PASS_COUNT}/{TEST_RESULTS.length}
                      </span>
                    </div>
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Case</th>
                          <th>Input</th>
                          <th>Expected</th>
                          <th>Buggy</th>
                          <th>Fixed reference</th>
                        </tr>
                      </thead>
                      <tbody>
                        {TEST_RESULTS.map((test) => (
                          <tr key={test.label}>
                            <td>{test.label}</td>
                            <td>
                              <code>[{test.values.join(", ")}]</code>
                            </td>
                            <td>{test.expected}</td>
                            <td>
                              <span
                                className={
                                  test.buggyPasses ? "test-pass" : "test-fail"
                                }
                              >
                                {test.buggyPasses ? "Pass" : "Fail"} ·{" "}
                                {test.buggy}
                              </span>
                            </td>
                            <td>
                              <span
                                className={
                                  test.fixedPasses ? "test-pass" : "test-fail"
                                }
                              >
                                {test.fixedPasses ? "Pass" : "Fail"} ·{" "}
                                {test.fixed}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="reference-note">
                    These results come from fixed reference functions for this
                    exercise, not from executing or analysing code you speak.
                  </p>
                </div>
              )}
            </section>
          )}

          <footer className="page-footer">
            <span>DuckTrace · one focused debugging exercise</span>
            <button type="button" onClick={resetExercise}>
              Restart exercise
            </button>
          </footer>
        </div>
      </main>

      <style jsx global>{`
        :root {
          color-scheme: dark;
          background: #080a0f;
          color: #f3f0e9;
          font-family:
            Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
            "Segoe UI", sans-serif;
        }

        * {
          box-sizing: border-box;
        }

        html,
        body {
          min-height: 100%;
          margin: 0;
          background: #080a0f;
        }

        body {
          color: #f3f0e9;
        }

        button,
        textarea {
          font: inherit;
        }

        button:focus-visible,
        textarea:focus-visible,
        a:focus-visible {
          outline: 2px solid #e5ae5c;
          outline-offset: 3px;
        }

        .ducktrace-page {
          position: relative;
          isolation: isolate;
          min-height: 100vh;
          overflow: hidden;
          background: #080a0f;
        }

        .spark-lattice-background {
          position: fixed;
          z-index: 0;
          inset: 0;
          display: block;
          width: 100vw;
          height: 100vh;
          pointer-events: none;
        }

        .content-shell {
          position: relative;
          z-index: 1;
          width: min(1160px, calc(100% - 44px));
          margin: 0 auto;
          padding: 25px 0 28px;
        }

        .topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          min-height: 44px;
          margin-bottom: 56px;
        }

        .brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          color: #f5f1e9;
          font-size: 17px;
          font-weight: 700;
          letter-spacing: -0.04em;
          text-decoration: none;
        }

        .brand-mark {
          display: grid;
          width: 31px;
          height: 31px;
          place-items: center;
          border: 1px solid rgba(229, 174, 92, 0.55);
          border-radius: 10px;
          background: rgba(229, 174, 92, 0.1);
          color: #efc783;
          font-size: 15px;
        }

        .topbar-right {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .topbar-label,
        .theme-pill {
          color: #a9a9a9;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.14em;
        }

        .theme-pill {
          padding: 8px 10px;
          border: 1px solid rgba(229, 174, 92, 0.24);
          border-radius: 999px;
          background: rgba(229, 174, 92, 0.07);
          color: #e6c58f;
          letter-spacing: 0.08em;
        }

        .hero {
          max-width: 770px;
          margin-bottom: 32px;
        }

        .eyebrow,
        .section-label {
          color: #d5aa67;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
        }

        .eyebrow {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 16px;
        }

        .eyebrow-dot,
        .status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #e5ae5c;
          box-shadow: 0 0 13px rgba(229, 174, 92, 0.7);
        }

        .hero h1 {
          margin: 0;
          color: #f7f4ee;
          font-size: clamp(38px, 6vw, 66px);
          font-weight: 650;
          letter-spacing: -0.065em;
          line-height: 1.03;
        }

        .hero h1 span {
          color: #dfb56f;
        }

        .hero > p {
          max-width: 620px;
          margin: 17px 0 0;
          color: #a8a9ac;
          font-size: 15px;
          line-height: 1.7;
        }

        .workspace {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(340px, 0.95fr);
          align-items: start;
          gap: 18px;
        }

        .panel {
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 18px;
          background:
            linear-gradient(
              145deg,
              rgba(20, 23, 30, 0.92),
              rgba(12, 14, 19, 0.92)
            );
          box-shadow:
            0 18px 70px rgba(0, 0, 0, 0.25),
            inset 0 1px 0 rgba(255, 255, 255, 0.035);
          backdrop-filter: blur(12px);
        }

        .exercise-panel,
        .voice-panel,
        .trace-panel {
          padding: 23px;
        }

        .panel-topline {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }

        .panel-topline h2 {
          margin: 7px 0 0;
          color: #f3f0e9;
          font-size: 21px;
          font-weight: 600;
          letter-spacing: -0.04em;
        }

        .status-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 10px;
          border: 1px solid rgba(119, 187, 146, 0.18);
          border-radius: 999px;
          background: rgba(80, 145, 109, 0.09);
          color: #a7d0b4;
          font-size: 10px;
          white-space: nowrap;
        }

        .status-dot {
          width: 6px;
          height: 6px;
          background: #82c99c;
          box-shadow: 0 0 10px rgba(130, 201, 156, 0.7);
        }

        .exercise-description {
          margin: 17px 0;
          color: #a9abb0;
          font-size: 13px;
          line-height: 1.65;
        }

        .code-window {
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 12px;
          background: rgba(5, 7, 10, 0.82);
        }

        .code-window-top {
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 39px;
          padding: 0 13px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
          color: #8e9199;
          font-size: 10px;
        }

        .window-dots {
          display: flex;
          gap: 4px;
        }

        .window-dots i {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #52545a;
        }

        .window-dots i:first-child {
          background: #d98778;
        }

        .window-dots i:nth-child(2) {
          background: #d7b06a;
        }

        .window-dots i:nth-child(3) {
          background: #80ad85;
        }

        .code-language {
          margin-left: auto;
          color: #71747b;
        }

        .code-window pre {
          overflow-x: auto;
          margin: 0;
          padding: 17px 16px 19px;
          color: #d8d7d1;
          font-size: 12px;
          line-height: 1.75;
          tab-size: 2;
        }

        .code-window code,
        .input-callout code,
        table code,
        .trace-explanation code {
          font-family:
            "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        }

        .input-callout {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 15px;
          padding: 13px 14px;
          border: 1px solid rgba(229, 174, 92, 0.14);
          border-radius: 11px;
          background: rgba(229, 174, 92, 0.045);
        }

        .input-callout > div {
          display: grid;
          gap: 6px;
        }

        .input-callout code {
          color: #f0ede6;
          font-size: 13px;
        }

        .input-callout .expected-value {
          color: #e9bd77;
        }

        .scope-note {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 15px;
          color: #8f9299;
          font-size: 11px;
          line-height: 1.55;
        }

        .scope-icon {
          display: grid;
          flex: 0 0 16px;
          width: 16px;
          height: 16px;
          place-items: center;
          border: 1px solid rgba(229, 174, 92, 0.42);
          border-radius: 50%;
          color: #e5ae5c;
          font-size: 10px;
          font-weight: 700;
        }

        .session-number {
          padding-top: 4px;
          color: #777a82;
          font-size: 10px;
          letter-spacing: 0.1em;
        }

        .stepper {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 6px;
          margin: 19px 0;
        }

        .step {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
          color: #737780;
          font-size: 10px;
        }

        .step-number {
          display: grid;
          flex: 0 0 25px;
          width: 25px;
          height: 25px;
          place-items: center;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 50%;
          color: #858891;
          font-size: 9px;
        }

        .step.active {
          color: #edc783;
        }

        .step.active .step-number,
        .step.done .step-number {
          border-color: rgba(229, 174, 92, 0.45);
          background: rgba(229, 174, 92, 0.1);
          color: #edc783;
        }

        .prompt-card {
          padding: 16px;
          border: 1px solid rgba(229, 174, 92, 0.2);
          border-radius: 12px;
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(229, 174, 92, 0.08),
              transparent 58%
            ),
            rgba(6, 8, 12, 0.62);
        }

        .prompt-label {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #d7b16f;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.13em;
        }

        .prompt-spark {
          color: #f0cb8d;
          font-size: 13px;
        }

        .prompt-card p {
          margin: 10px 0 0;
          color: #f0eee9;
          font-size: 14px;
          line-height: 1.65;
        }

        .voice-status {
          display: flex;
          align-items: center;
          gap: 12px;
          min-height: 58px;
          margin: 12px 0;
        }

        .voice-orb {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          border: 1px solid rgba(229, 174, 92, 0.26);
          border-radius: 50%;
          background: rgba(229, 174, 92, 0.08);
          color: #e9c07b;
          font-size: 14px;
        }

        .voice-orb.listening {
          animation: listening-pulse 1.2s ease-in-out infinite;
          border-color: rgba(130, 201, 156, 0.55);
          background: rgba(130, 201, 156, 0.12);
          color: #9dd4ae;
        }

        .voice-status-copy {
          display: grid;
          gap: 4px;
        }

        .voice-status-copy strong {
          color: #e9e7e1;
          font-size: 12px;
          font-weight: 600;
        }

        .voice-status-copy span {
          color: #8f9299;
          font-size: 10px;
          line-height: 1.5;
        }

        .voice-buttons {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
        }

        .primary-button,
        .secondary-button,
        .send-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 41px;
          padding: 0 14px;
          border-radius: 10px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 650;
          transition:
            transform 140ms ease,
            background 140ms ease,
            border-color 140ms ease;
        }

        .primary-button {
          flex: 1 1 190px;
          border: 1px solid rgba(241, 198, 125, 0.58);
          background: linear-gradient(135deg, #d2a45f, #a97a3c);
          color: #14110c;
        }

        .primary-button:hover,
        .secondary-button:hover,
        .send-button:hover:not(:disabled) {
          transform: translateY(-1px);
        }

        .primary-button:hover {
          background: linear-gradient(135deg, #e3b972, #bd8e4c);
        }

        .button-icon {
          font-size: 13px;
        }

        .secondary-button {
          border: 1px solid rgba(255, 255, 255, 0.11);
          background: rgba(255, 255, 255, 0.035);
          color: #d4d3cf;
        }

        .secondary-button:disabled {
          cursor: not-allowed;
          opacity: 0.5;
        }

        .feedback-box,
        .last-response {
          margin-top: 13px;
          padding: 12px 13px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.035);
        }

        .feedback-box {
          border-left: 2px solid rgba(229, 174, 92, 0.65);
        }

        .feedback-label {
          color: #b18f5c;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.12em;
        }

        .feedback-box p,
        .last-response p {
          margin: 6px 0 0;
          color: #c3c3c2;
          font-size: 11px;
          line-height: 1.6;
        }

        .last-response {
          border: 1px solid rgba(255, 255, 255, 0.06);
        }

        .last-response p {
          color: #e6e3dc;
        }

        .text-answer-form {
          margin-top: 15px;
        }

        .text-answer-form label {
          display: block;
          margin-bottom: 7px;
          color: #b8b9bc;
          font-size: 10px;
          font-weight: 600;
        }

        .answer-input-row {
          display: flex;
          align-items: stretch;
          gap: 8px;
        }

        .answer-input-row textarea {
          flex: 1;
          min-width: 0;
          resize: vertical;
          padding: 10px 11px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 9px;
          background: rgba(5, 7, 10, 0.7);
          color: #f0eee9;
          font-size: 11px;
          line-height: 1.5;
        }

        .answer-input-row textarea::placeholder {
          color: #686b73;
        }

        .send-button {
          align-self: flex-end;
          min-height: 36px;
          border: 1px solid rgba(229, 174, 92, 0.26);
          background: rgba(229, 174, 92, 0.1);
          color: #e6c58f;
        }

        .send-button:disabled {
          cursor: not-allowed;
          opacity: 0.45;
        }

        .browser-note {
          margin: 10px 0 0;
          color: #777a82;
          font-size: 9px;
          line-height: 1.55;
        }

        .trace-panel {
          margin-top: 18px;
        }

        .trace-heading {
          align-items: center;
          margin-bottom: 16px;
        }

        .trace-result {
          padding: 8px 10px;
          border: 1px solid rgba(239, 136, 120, 0.22);
          border-radius: 9px;
          background: rgba(239, 136, 120, 0.07);
          color: #d5a49b;
          font-size: 10px;
        }

        .trace-result strong {
          margin-left: 5px;
          color: #f0b7aa;
          font-family:
            "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        }

        .table-scroll {
          overflow-x: auto;
          border: 1px solid rgba(255, 255, 255, 0.075);
          border-radius: 10px;
        }

        table {
          width: 100%;
          min-width: 590px;
          border-collapse: collapse;
          text-align: left;
        }

        th,
        td {
          padding: 11px 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.065);
          color: #c5c5c3;
          font-size: 10px;
          white-space: nowrap;
        }

        th {
          background: rgba(255, 255, 255, 0.025);
          color: #8f9299;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.07em;
          text-transform: uppercase;
        }

        tbody tr:last-child td {
          border-bottom: 0;
        }

        .negative-value {
          color: #e6a493;
        }

        .reset-pill {
          display: inline-block;
          padding: 4px 7px;
          border: 1px solid rgba(229, 174, 92, 0.2);
          border-radius: 6px;
          background: rgba(229, 174, 92, 0.07);
          color: #e5be7f;
        }

        .trace-explanation {
          margin: 13px 0 0;
          color: #a7a9ad;
          font-size: 11px;
          line-height: 1.7;
        }

        .trace-explanation code {
          color: #e7c17f;
        }

        .trace-explanation strong {
          color: #f0d39e;
        }

        .tests-section {
          margin-top: 22px;
          padding-top: 19px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
        }

        .tests-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          margin-bottom: 13px;
        }

        .tests-heading h3 {
          margin: 6px 0 0;
          color: #ece9e2;
          font-size: 15px;
          font-weight: 600;
          letter-spacing: -0.03em;
        }

        .test-summaries {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .test-summary {
          padding: 7px 9px;
          border-radius: 8px;
          font-size: 9px;
          font-weight: 650;
          white-space: nowrap;
        }

        .buggy-summary {
          border: 1px solid rgba(239, 136, 120, 0.2);
          background: rgba(239, 136, 120, 0.06);
          color: #dba49a;
        }

        .fixed-summary {
          border: 1px solid rgba(130, 201, 156, 0.19);
          background: rgba(130, 201, 156, 0.06);
          color: #a9d5b6;
        }

        .test-pass {
          color: #a9d5b6;
        }

        .test-fail {
          color: #e4a398;
        }

        .reference-note {
          margin: 11px 0 0;
          color: #777a82;
          font-size: 9px;
          line-height: 1.55;
        }

        .page-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 21px 2px 0;
          color: #777a82;
          font-size: 10px;
        }

        .page-footer button {
          padding: 7px 10px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.035);
          color: #bdbdb9;
          cursor: pointer;
          font-size: 10px;
        }

        .page-footer button:hover {
          border-color: rgba(229, 174, 92, 0.35);
          color: #e8c78e;
        }

        @keyframes listening-pulse {
          0%,
          100% {
            box-shadow: 0 0 0 0 rgba(130, 201, 156, 0.13);
          }
          50% {
            box-shadow: 0 0 0 7px rgba(130, 201, 156, 0);
          }
        }

        @media (max-width: 840px) {
          .topbar {
            margin-bottom: 42px;
          }

          .workspace {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 560px) {
          .content-shell {
            width: min(100% - 28px, 520px);
            padding-top: 17px;
          }

          .topbar {
            align-items: flex-start;
            margin-bottom: 36px;
          }

          .topbar-right {
            align-items: flex-end;
            flex-direction: column;
            gap: 6px;
          }

          .topbar-label {
            font-size: 8px;
          }

          .theme-pill {
            padding: 6px 8px;
            font-size: 8px;
          }

          .hero {
            margin-bottom: 24px;
          }

          .hero > p {
            font-size: 13px;
          }

          .exercise-panel,
          .voice-panel,
          .trace-panel {
            padding: 17px;
          }

          .panel-topline h2 {
            font-size: 19px;
          }

          .step {
            align-items: flex-start;
            flex-direction: column;
            gap: 5px;
            font-size: 9px;
          }

          .voice-buttons {
            display: grid;
            grid-template-columns: 1fr;
          }

          .primary-button,
          .secondary-button {
            width: 100%;
          }

          .tests-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .page-footer {
            align-items: flex-start;
            flex-direction: column;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>
    </>
  )
}