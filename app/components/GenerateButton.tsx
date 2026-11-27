"use client"

import {
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
} from "react"

export interface GenerateButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  hue?: number
  isGenerating?: boolean
  label?: string
  activeLabel?: string
  fullWidth?: boolean
}

export function GenerateButton({
  hue = 210,
  isGenerating: controlledIsGenerating,
  label = "Generate",
  activeLabel = "Generating",
  fullWidth = false,
  className,
  onClick,
  onFocus,
  onBlur,
  type = "button",
  style,
  "aria-label": ariaLabel,
  ...buttonProps
}: GenerateButtonProps) {
  const [isFocused, setIsFocused] = useState(false)

  const isGenerating =
    controlledIsGenerating !== undefined
      ? controlledIsGenerating
      : isFocused

  const safeHue = ((hue % 360) + 360) % 360

  const renderLetters = (text: string, prefix: string) =>
    Array.from(text).map((letter, index) => (
      <span
        key={`${prefix}-${index}`}
        className="gen-btn-letter"
        style={{ "--letter-delay": `${index * 60}ms` } as CSSProperties}
      >
        {letter === " " ? "\u00a0" : letter}
      </span>
    ))

  const buttonStyle = {
    ...style,
    "--highlight-color-hue": `${safeHue}deg`,
  } as CSSProperties

  return (
    <>
      <style>{`
        .gen-button-wrap {
          display: inline-block;
          max-width: 100%;
        }

        .gen-button-wrap--full {
          display: block;
          width: 100%;
        }

        .gen-btn {
          --border-radius: 24px;
          position: relative;
          isolation: isolate;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          min-height: 44px;
          padding: 8px 16px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: var(--border-radius);
          background: #101010;
          color: #fff;
          font-family: inherit;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          user-select: none;
          transition:
            border-color 0.3s ease,
            background-color 0.3s ease,
            box-shadow 0.3s ease;
        }

        .gen-btn::before {
          position: absolute;
          z-index: -1;
          inset: -4px;
          border-radius: calc(var(--border-radius) + 4px);
          background: linear-gradient(
            0deg,
            rgba(0, 0, 0, 0.3),
            rgba(0, 0, 0, 0.75)
          );
          box-shadow:
            1px 1px 1px rgba(255, 255, 255, 0.14),
            2px 2px 2px rgba(255, 255, 255, 0.06),
            -1px -1px 1px rgba(0, 0, 0, 0.15);
          content: "";
          pointer-events: none;
          transition: box-shadow 0.3s ease;
        }

        .gen-btn::after {
          position: absolute;
          z-index: 0;
          inset: 0;
          border-radius: inherit;
          background: linear-gradient(
            0deg,
            #fff,
            hsl(var(--highlight-color-hue), 100%, 70%),
            transparent 75%
          );
          content: "";
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.3s ease;
        }

        .gen-btn-svg,
        .gen-txt-wrapper {
          position: relative;
          z-index: 1;
        }

        .gen-btn-svg {
          flex: 0 0 24px;
          width: 24px;
          height: 24px;
          fill: #e8e8e8;
          filter: drop-shadow(0 0 2px rgba(255, 255, 255, 0.5));
          animation: gen-flicker 2s linear infinite;
          transition:
            fill 0.3s ease,
            filter 0.3s ease;
        }

        .gen-txt-wrapper {
          display: grid;
          align-items: center;
          min-height: 24px;
        }

        .gen-txt-1,
        .gen-txt-2 {
          grid-area: 1 / 1;
          display: inline-flex;
          white-space: nowrap;
          transition:
            opacity 0.25s ease,
            transform 0.25s ease;
        }

        .gen-txt-2 {
          opacity: 0;
          transform: translateY(4px);
        }

        .gen-btn-letter {
          display: inline-block;
          color: rgba(255, 255, 255, 0.55);
          animation: gen-letter-anim 2s ease-in-out infinite;
          animation-delay: var(--letter-delay, 0ms);
          transition:
            color 0.3s ease,
            text-shadow 0.3s ease;
        }

        .gen-btn[data-generating="true"] .gen-txt-1 {
          opacity: 0;
          transform: translateY(-4px);
        }

        .gen-btn[data-generating="true"] .gen-txt-2 {
          opacity: 1;
          transform: translateY(0);
        }

        .gen-btn[data-generating="true"] .gen-btn-letter {
          color: #fff;
          text-shadow: 0 0 5px rgba(255, 255, 255, 0.55);
        }

        .gen-btn[data-generating="true"]::before {
          box-shadow:
            0 -8px 12px -6px rgba(255, 255, 255, 0.2) inset,
            0 -16px 16px -8px
              hsla(var(--highlight-color-hue), 100%, 70%, 0.2) inset,
            1px 1px 1px rgba(255, 255, 255, 0.2);
        }

        .gen-btn[data-generating="true"]::after,
        .gen-btn:hover::after {
          opacity: 0.45;
        }

        .gen-btn:hover {
          border-color: hsla(var(--highlight-color-hue), 100%, 80%, 0.5);
        }

        .gen-btn:hover .gen-btn-svg {
          fill: #fff;
          filter: drop-shadow(
            0 0 5px hsl(var(--highlight-color-hue), 100%, 70%)
          );
          animation: none;
        }

        .gen-btn:active {
          background: hsla(var(--highlight-color-hue), 50%, 20%, 0.6);
        }

        .gen-btn:focus-visible {
          outline: 2px solid hsl(var(--highlight-color-hue), 100%, 70%);
          outline-offset: 4px;
        }

        .gen-btn:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        @keyframes gen-letter-anim {
          50% {
            color: #fff;
            text-shadow: 0 0 4px rgba(255, 255, 255, 0.6);
          }
        }

        @keyframes gen-flicker {
          50% {
            opacity: 0.4;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .gen-btn,
          .gen-btn *,
          .gen-btn::before,
          .gen-btn::after {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <div
        className={`gen-button-wrap${fullWidth ? " gen-button-wrap--full" : ""}`}
      >
        <button
          {...buttonProps}
          type={type}
          className={["gen-btn", className].filter(Boolean).join(" ")}
          data-generating={isGenerating ? "true" : "false"}
          aria-busy={isGenerating}
          aria-label={
            ariaLabel ?? (isGenerating ? activeLabel : label)
          }
          style={buttonStyle}
          onFocus={(event) => {
            setIsFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setIsFocused(false)
            onBlur?.(event)
          }}
          onClick={(event) => {
            setIsFocused(true)
            onClick?.(event)
          }}
        >
          <svg
            className="gen-btn-svg"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" />
          </svg>

          <span className="gen-txt-wrapper" aria-hidden="true">
            <span className="gen-txt-1">
              {renderLetters(label, "idle")}
            </span>
            <span className="gen-txt-2">
              {renderLetters(activeLabel, "active")}
            </span>
          </span>
        </button>
      </div>
    </>
  )
}

export default GenerateButton