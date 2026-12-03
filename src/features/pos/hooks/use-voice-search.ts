import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/* Minimal typings for the Web Speech API (not in lib.dom for all TS versions). */
interface SpeechRecognitionResultLike {
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type VoiceSearchError = "not-allowed" | "no-speech" | "network" | "other";

/**
 * Browser speech-to-text (Chrome/Edge; needs internet). Product names are
 * stored in English, so `en-US` is the default language — Bangla speech
 * would be transcribed in Bangla script and never match.
 */
export function useVoiceSearch({
  onResult,
  onError,
  lang = "en-US",
}: {
  onResult: (text: string) => void;
  onError?: (error: VoiceSearchError) => void;
  lang?: string;
}) {
  const [isListening, setIsListening] = useState(false);
  // Server snapshot is `false` so server and first client render match.
  const isSupported = useSyncExternalStore(
    noopSubscribe,
    () => getRecognitionCtor() !== null,
    () => false,
  );
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onResultRef.current = onResult;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    return () => recognitionRef.current?.abort();
  }, []);

  function start() {
    const Ctor = getRecognitionCtor();
    if (!Ctor || isListening) return;

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript?.trim();
      if (text) onResultRef.current(text);
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      const known: VoiceSearchError[] = ["not-allowed", "no-speech", "network"];
      const mapped = event.error === "service-not-allowed" ? "not-allowed" : event.error;
      onErrorRef.current?.(known.includes(mapped as VoiceSearchError) ? (mapped as VoiceSearchError) : "other");
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  function stop() {
    recognitionRef.current?.stop();
  }

  return { isSupported, isListening, start, stop };
}
