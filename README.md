# DuckTrace

Voice-first Socratic coding and debugging coach for Bharat (English & Hinglish).
Submitted for Scaler x Wispr Flow: India Runs on Voice - Theme: Everyday access for all.

Live Demo: https://ducktrace.vercel.app

## Quick Start (Docker Compose - Zero Keys Required)
Run `docker compose up --build` and open `http://localhost:3000`. Works out of the box with no `.env` file required.

## Environment Variables (Optional)
- `GEMINI_API_KEY` - Google AI Studio API key for live Gemini/Gemma coaching
- `ELEVENLABS_API_KEY` - Optional key for neural TTS (defaults to browser speech synthesis when unset)

## Local Development
Run `npm install` and `npm run dev`.
