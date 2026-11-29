"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ElevenLabsVoiceStatus =
  | "idle"
  | "connecting"
  | "live"
  | "ending"
  | "error";

export type ElevenLabsTranscript = {
  role: "coach" | "user";
  text: string;
};

type VoiceInputMode = "push-to-talk" | "always-on";

type ElevenLabsVoiceProps = {
  problemTitle: string;
  problemPrompt: string;
  language: string;
  code: string;
  cursorLine: number;
  onStatusChange?: (status: ElevenLabsVoiceStatus) => void;
  onTranscript?: (transcript: ElevenLabsTranscript) => void;
};

type VoiceHistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

const SILENCE_GAP_MS = 2000;

const STOP_COMMANDS = new Set([
  "stop",
  "stop talking",
  "wait",
  "hold on",
  "pause",
  "quiet",
  "be quiet",
  "cancel",
  "enough",
  "shut up",
  "okay stop",
  "hey stop",
]);

function normalizeCodingSpeech(raw: string): string {
  return raw
    .replace(/\b(council log|console log)\b/gi, "console.log")
    .replace(/\b(wearable|veriable|variabel|burial)\b/gi, "variable")
    .replace(/\bsee plus plus\b/gi, "C++")
    .replace(/\bsee sharp\b/gi, "C#")
    .replace(/\bpie thon\b/gi, "Python")
    .replace(/\bfor loot\b/gi, "for loop")
    .replace(/\bwhile loot\b/gi, "while loop")
    .replace(/\s+/g, " ")
    .trim();
}

function isStopCommand(text: string): boolean {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim();
  return STOP_COMMANDS.has(cleaned);
}

function isSpeakerEcho(heard: string, coachText: string): boolean {
  if (!coachText) return false;
  const h = heard.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const c = coachText.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  if (h.length < 4) return false;
  return c.includes(h);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable ||
    Boolean(target.closest(".monaco-editor, .cm-editor"))
  );
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const value: unknown = await response.json().catch(() => ({}));
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {    
  return value as Record<string, unknown>;
  }
  return {};
}

function responseError(
  data: Record<string, unknown>,
  fallback: string,
): string {
  return typeof data.error === "string" && data.error.trim()
    ? data.error
    : fallback;
}

export default function ElevenLabsVoice({
  problemTitle,
  problemPrompt,
  language,
  code,
  cursorLine,
  onStatusChange,
  onTranscript,
}: ElevenLabsVoiceProps) {
  const [inputMode, setInputMode] = useState<VoiceInputMode>("push-to-talk");
  const [status, setStatus] = useState<ElevenLabsVoiceStatus>("idle");
  const [isSpeakingReply, setIsSpeakingReply] = useState(false);
  const [isHoldingSpace, setIsHoldingSpace] = useState(false);
  const [phase, setPhase] = useState(
    "Hold Space to speak & release to send (or switch to 2s auto-gap mode).",
  );
  const [ccEnabled, setCcEnabled] = useState(true);
  const [userCaption, setUserCaption] = useState("");
  const [coachCaption, setCoachCaption] = useState("");
  const [spokenCharIndex, setSpokenCharIndex] = useState(0);
  const [error, setError] = useState("");

  const inputModeRef = useRef<VoiceInputMode>(inputMode);
  const isSessionActiveRef = useRef(false);
  const isHoldingSpaceRef = useRef(false);
  const pendingSendOnSpaceUpRef = useRef(false);
  const isFetchingCoachRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const currentCoachTextRef = useRef("");

  const recognitionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const historyRef = useRef<VoiceHistoryTurn[]>([]);

  const latestContextRef = useRef({
    problemTitle,
    problemPrompt,
    language,
    code,
    cursorLine,
    onTranscript,
  });

  useEffect(() => {
    inputModeRef.current = inputMode;
  }, [inputMode]);

  useEffect(() => {
    latestContextRef.current = {
      problemTitle,
      problemPrompt,
      language,
      code,
      cursorLine,
      onTranscript,
    };
  }, [problemTitle, problemPrompt, language, code, cursorLine, onTranscript]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [onStatusChange, status]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const clearCapturedSpeech = useCallback(() => {
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setUserCaption("");
    clearSilenceTimer();
  }, [clearSilenceTimer]);

  const stopAudioPlayback = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    isSpeakingRef.current = false;
    currentCoachTextRef.current = "";
    setIsSpeakingReply(false);
  }, []);

  const stopRecognitionAndStream = useCallback(() => {
    clearSilenceTimer();
    const rec = recognitionRef.current;
    if (rec) {
      rec.onresult = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, [clearSilenceTimer]);

  const speakReplyWithBargeIn = useCallback(
    async (replyText: string) => {
      const cleanSpeechText = replyText
        .replace(/```[\s\S]*?```/g, " Look at the code in chat. ")
        .replace(/[`*#_]/g, "")
        .trim();

      currentCoachTextRef.current = cleanSpeechText;
      setCoachCaption(cleanSpeechText);
      setSpokenCharIndex(0);
      isSpeakingRef.current = true;
      setIsSpeakingReply(true);
      setStatus("live");
      setPhase("DuckTrace speaking… say “stop” or hold Space to interrupt.");

      const finishSpeaking = () => {
        isSpeakingRef.current = false;
        currentCoachTextRef.current = "";
        setIsSpeakingReply(false);
        setSpokenCharIndex(cleanSpeechText.length);
        if (isSessionActiveRef.current && !isFetchingCoachRef.current) {
          setStatus("live");
          setPhase(
            inputModeRef.current === "push-to-talk"
              ? "Hold Space to speak, lift Space to send."
              : "Always listening (2s silence gap)… speak anytime.",
          );
        } else if (!isSessionActiveRef.current) {
          setStatus("idle");
        }
      };

      const speechResponse = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanSpeechText }),
        signal: AbortSignal.timeout(4_000),
      }).catch(() => null);

      if (!isSessionActiveRef.current) return;

      if (speechResponse && speechResponse.ok) {
        const audioBlob = await speechResponse.blob();
        if (audioBlob.size > 0 && isSessionActiveRef.current) {
          stopAudioPlayback();
          currentCoachTextRef.current = cleanSpeechText;
          isSpeakingRef.current = true;
          setIsSpeakingReply(true);

          const url = URL.createObjectURL(audioBlob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          activeAudioRef.current = audio;

          const progressTimer = setInterval(() => {
            if (!audio.duration || Number.isNaN(audio.duration)) return;
            const ratio = Math.min(1, audio.currentTime / audio.duration);
            setSpokenCharIndex(Math.floor(cleanSpeechText.length * ratio));
          }, 120);

          audio.onended = () => {
            clearInterval(progressTimer);
            finishSpeaking();
          };
          audio.onerror = () => {
            clearInterval(progressTimer);
            finishSpeaking();
          };

          try {
            await audio.play();
            return;
          } catch {
            clearInterval(progressTimer);
          }
        }
      }

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
        utterance.rate = 1.03;

        utterance.onboundary = (event) => {
          if (typeof event.charIndex === "number") {
            setSpokenCharIndex(event.charIndex + (event.charLength || 1));
          }
        };
        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;

        window.speechSynthesis.speak(utterance);
      } else {
        finishSpeaking();
      }
    },
    [stopAudioPlayback],
  );

  const sendSpokenTurn = useCallback(
    async (spokenText: string) => {
      if (isFetchingCoachRef.current || !isSessionActiveRef.current) return;
      isFetchingCoachRef.current = true;
      setStatus("ending");
      setError("");
      setPhase("DuckTrace is thinking…");

      const ctx = latestContextRef.current;
      ctx.onTranscript?.({ role: "user", text: spokenText });

      const previousHistory = historyRef.current.slice(-8);

      try {
        const coachResponse = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: spokenText,
            history: previousHistory,
            code: ctx.code,
            language: ctx.language,
            cursorLine: ctx.cursorLine,
            problemTitle: ctx.problemTitle,
            problemPrompt: ctx.problemPrompt,
          }),
          signal: AbortSignal.timeout(12_000),
        });

        const coachData = await readJson(coachResponse);
        if (!coachResponse.ok) {
          throw new Error(responseError(coachData, "Coach request failed."));
        }

        const reply =
          typeof coachData.reply === "string" ? coachData.reply.trim() : "";
        if (!reply) {
          throw new Error("Coach returned an empty reply.");
        }

        const nextHistory: VoiceHistoryTurn[] = [
          ...previousHistory,
          { role: "user", content: spokenText },
          { role: "assistant", content: reply },
        ];
        historyRef.current = nextHistory.slice(-10);

        ctx.onTranscript?.({ role: "coach", text: reply });
        isFetchingCoachRef.current = false;

        if (isSessionActiveRef.current) {
          await speakReplyWithBargeIn(reply);
        }
      } catch (err) {
        isFetchingCoachRef.current = false;
        setError(err instanceof Error ? err.message : "Coach request failed.");
        if (isSessionActiveRef.current) {
          setStatus("live");
          setPhase(
            inputModeRef.current === "push-to-talk"
              ? "Hold Space to speak, lift Space to send."
              : "Always listening (2s silence gap)… speak anytime.",
          );
        } else {
          setStatus("error");
        }
      }
    },
    [speakReplyWithBargeIn],
  );

  const commitCapturedSpeechIfReady = useCallback(() => {
    const readyQuestion = normalizeCodingSpeech(
      `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
    );
    clearCapturedSpeech();

    if (!readyQuestion || isStopCommand(readyQuestion)) return;
    if (!isFetchingCoachRef.current && isSessionActiveRef.current) {
      void sendSpokenTurn(readyQuestion);
    }
  }, [clearCapturedSpeech, sendSpokenTurn]);

  const startRecognitionInstance = useCallback(() => {
    const SpeechRecognitionAPI =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognitionAPI) {
      setError("Speech-to-Speech requires Chrome, Edge, or Safari.");
      setStatus("error");
      isSessionActiveRef.current = false;
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";

    let processedResultCount = 0;

    recognition.onresult = (event: any) => {
      if (!isSessionActiveRef.current) return;

      let committedChunk = "";
      let latestInterim = "";

      for (let i = processedResultCount; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          committedChunk += piece + " ";
          processedResultCount = i + 1;
        } else {
          latestInterim += piece;
        }
      }

      const rawCombined = `${finalTranscriptRef.current} ${committedChunk} ${latestInterim}`;
      const normalized = normalizeCodingSpeech(rawCombined);

      if (!normalized) return;

      if (
        isSpeakingRef.current &&
        isSpeakerEcho(normalized, currentCoachTextRef.current)
      ) {
        return;
      }

      if (isSpeakingRef.current && isStopCommand(normalized)) {
        stopAudioPlayback();
        clearCapturedSpeech();
        setPhase("Stopped. Ready when you are.");
        return;
      }

      if (isSpeakingRef.current && normalized.length >= 3) {
        stopAudioPlayback();
      }

      if (committedChunk.trim()) {
        finalTranscriptRef.current = normalizeCodingSpeech(
          `${finalTranscriptRef.current} ${committedChunk}`,
        );
      }
      interimTranscriptRef.current = normalizeCodingSpeech(latestInterim);

      const liveText = normalizeCodingSpeech(
        `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
      );
      setUserCaption(liveText);

      // In Push-to-Talk mode, wait until Space is released before sending
      if (inputModeRef.current === "push-to-talk") {
        clearSilenceTimer();
        return;
      }

      // In Always-On mode, wait for a full 2-second silence gap before sending
      clearSilenceTimer();
      silenceTimerRef.current = setTimeout(() => {
        commitCapturedSpeechIfReady();
      }, SILENCE_GAP_MS);
    };

    recognition.onerror = (event: any) => {
      if (event?.error === "not-allowed") {
        setError("Microphone permission was denied.");
        setStatus("error");
        isSessionActiveRef.current = false;
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }

      if (pendingSendOnSpaceUpRef.current) {
        pendingSendOnSpaceUpRef.current = false;
        commitCapturedSpeechIfReady();
      }

      if (isSessionActiveRef.current) {
        try {
          startRecognitionInstance();
        } catch {}
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  }, [
    clearCapturedSpeech,
    clearSilenceTimer,
    commitCapturedSpeechIfReady,
    stopAudioPlayback,
  ]);

  const endStsSession = useCallback(() => {
    isSessionActiveRef.current = false;
    isHoldingSpaceRef.current = false;
    pendingSendOnSpaceUpRef.current = false;
    isFetchingCoachRef.current = false;
    setIsHoldingSpace(false);
    clearCapturedSpeech();
    stopRecognitionAndStream();
    stopAudioPlayback();
    setStatus("idle");
    setPhase("Voice session stopped.");
  }, [clearCapturedSpeech, stopAudioPlayback, stopRecognitionAndStream]);

  useEffect(() => {
    return () => {
      isSessionActiveRef.current = false;
      stopRecognitionAndStream();
      stopAudioPlayback();
    };
  }, [stopAudioPlayback, stopRecognitionAndStream]);

  const ensureMicAndSession = useCallback(async () => {
    if (isSessionActiveRef.current) return true;

    setError("");
    setCoachCaption("");
    setStatus("connecting");
    setPhase("Enabling microphone with echo cancellation…");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is not available in this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      isSessionActiveRef.current = true;
      isFetchingCoachRef.current = false;
      startRecognitionInstance();
      setStatus("live");
      return true;
    } catch (err) {
      isSessionActiveRef.current = false;
      setError(
        err instanceof Error ? err.message : "Could not access microphone.",
      );
      setStatus("error");
      setPhase("Microphone permission required.");
      return false;
    }
  }, [startRecognitionInstance]);

  const handleSpaceDown = useCallback(async () => {
    if (isHoldingSpaceRef.current || isFetchingCoachRef.current) return;

    if (isSpeakingRef.current) {
      stopAudioPlayback();
    }

    isHoldingSpaceRef.current = true;
    pendingSendOnSpaceUpRef.current = false;
    setIsHoldingSpace(true);
    clearCapturedSpeech();

    if (!isSessionActiveRef.current) {
      const ok = await ensureMicAndSession();
      if (!ok || !isHoldingSpaceRef.current) return;
    }

    setStatus("live");
    setPhase("Recording while holding Space… lift Space to transcribe & send.");
  }, [clearCapturedSpeech, ensureMicAndSession, stopAudioPlayback]);

  const handleSpaceUp = useCallback(() => {
    if (!isHoldingSpaceRef.current) return;

    isHoldingSpaceRef.current = false;
    setIsHoldingSpace(false);

    const hasDraft = Boolean(
      normalizeCodingSpeech(
        `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
      ),
    );

    if (hasDraft) {
      pendingSendOnSpaceUpRef.current = true;
      setPhase("Finalizing transcript on Space release…");
      try {
        recognitionRef.current?.stop();
      } catch {
        pendingSendOnSpaceUpRef.current = false;
        commitCapturedSpeechIfReady();
      }
    } else {
      clearCapturedSpeech();
      setPhase("Hold Space to speak & release to send.");
    }
  }, [clearCapturedSpeech, commitCapturedSpeechIfReady]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      if (isEditableTarget(e.target)) return;
      if (inputModeRef.current !== "push-to-talk") return;

      e.preventDefault();
      if (!e.repeat) {
        void handleSpaceDown();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      if (!isHoldingSpaceRef.current) return;

      e.preventDefault();
      handleSpaceUp();
    };

    const onWindowBlur = () => {
      if (isHoldingSpaceRef.current) {
        handleSpaceUp();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [handleSpaceDown, handleSpaceUp]);

  async function startAlwaysOnSession() {
    if (isSessionActiveRef.current) return;
    setInputMode("always-on");
    inputModeRef.current = "always-on";
    clearCapturedSpeech();
    const ok = await ensureMicAndSession();
    if (ok) {
      setPhase("Always listening (2s silence gap)… say “stop” anytime.");
    }
  }

  const isSessionActive =
    status === "live" || status === "ending" || status === "connecting";

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {inputMode === "push-to-talk" ? (
          <button
            type="button"
            onMouseDown={() => void handleSpaceDown()}
            onMouseUp={handleSpaceUp}
            onMouseLeave={() => {
              if (isHoldingSpaceRef.current) handleSpaceUp();
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              void handleSpaceDown();
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              handleSpaceUp();
            }}
            className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
              isHoldingSpace
                ? "bg-emerald-400 text-slate-950"
                : "bg-[#F1F054] text-slate-950 hover:bg-[#f7f678]"
            }`}
          >
            {isHoldingSpace
              ? "🎙 Recording… Lift Space to Send"
              : "🎙 Hold Space (or Press) to Talk"}
          </button>
        ) : !isSessionActive ? (
          <button
            type="button"
            onClick={() => void startAlwaysOnSession()}
            className="rounded-lg bg-[#F1F054] px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-[#f7f678]"
          >
            🎙 Start Always-On (2s Gap)
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            clearCapturedSpeech();
            const nextMode: VoiceInputMode =
              inputMode === "push-to-talk" ? "always-on" : "push-to-talk";
            setInputMode(nextMode);
            inputModeRef.current = nextMode;
            if (nextMode === "always-on" && !isSessionActiveRef.current) {
              void startAlwaysOnSession();
            } else {
              setPhase(
                nextMode === "push-to-talk"
                  ? "Hold Space to speak & release to send."
                  : "Always listening (2s silence gap)… speak anytime.",
              );
            }
          }}
          className="rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-2 text-[11px] font-semibold text-slate-200 transition hover:bg-white/[0.08]"
        >
          Mode: {inputMode === "push-to-talk" ? "Spacebar PTT" : "2s Auto-Gap"}
        </button>

        {isSessionActive && (
          <button
            type="button"
            onClick={endStsSession}
            className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-400"
          >
            ■ Stop Mic
          </button>
        )}

        {isSpeakingReply && (
          <button
            type="button"
            onClick={() => {
              stopAudioPlayback();
              setPhase("Stopped. Ready when you are.");
            }}
            className="rounded-lg border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/25"
          >
            Stop Speaking (or say “stop”)
          </button>
        )}

        <button
          type="button"
          onClick={() => setCcEnabled((prev) => !prev)}
          className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
            ccEnabled
              ? "border-[#F1F054]/50 bg-[#F1F054]/15 text-[#F1F054]"
              : "border-white/10 bg-white/[0.03] text-slate-400"
          }`}
          title="Toggle live closed captions"
        >
          CC {ccEnabled ? "ON" : "OFF"}
        </button>
      </div>

      <p className="text-[11px] text-slate-400" role="status" aria-live="polite">
        {phase}
      </p>

      {ccEnabled && (userCaption || coachCaption || isSessionActive) && (
        <div className="rounded-lg border border-white/15 bg-black/75 px-3 py-2 text-xs leading-5">
          {(userCaption || isSessionActive) && (
            <div className="text-slate-200">
              <span className="mr-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                You CC
              </span>
              {userCaption ? (
                <span>“{userCaption}”</span>
              ) : (
                <span className="italic text-slate-500">
                  {inputMode === "push-to-talk"
                    ? "Hold Space to speak; releases on Space up"
                    : "Listening… pauses 2s after you finish speaking"}
                </span>
              )}
            </div>
          )}

          {coachCaption && (
            <div
              className={
                userCaption || isSessionActive
                  ? "mt-1.5 border-t border-white/10 pt-1.5"
                  : ""
              }
            >
              <span className="mr-1.5 rounded bg-[#F1F054]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#F1F054]">
                DuckTrace CC
              </span>
              <span className="text-[#F1F054]">
                {coachCaption.slice(0, spokenCharIndex)}
              </span>
              <span className="text-slate-400">
                {coachCaption.slice(spokenCharIndex)}
              </span>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}