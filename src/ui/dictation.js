// Optional voice dictation for a HUD text field.
//
// The Web Speech API (SpeechRecognition / webkitSpeechRecognition) fills the
// field. Where it is missing, the microphone control is absent. A denied
// microphone leaves the typed text in place. Keyboard edits stay the primary
// path: dictation only appends, and a field change that is not the live
// interim preview becomes the new base.

const DENIED = new Set([
  "not-allowed",
  "service-not-allowed",
  "NotAllowedError",
  "audio-capture",
]);

/**
 * @param {object} [scope]
 * @returns {Function | null}
 */
export function speechRecognitionConstructor(scope = globalThis) {
  const ctor = scope?.SpeechRecognition || scope?.webkitSpeechRecognition;
  return typeof ctor === "function" ? ctor : null;
}

/**
 * @param {{ supported?: boolean, listening?: boolean, denied?: boolean }} state
 * @returns {{ label: string, hover: string } | null}
 */
export function dictationButton(state) {
  if (!state?.supported) return null;
  if (state.listening) return { label: "Stop", hover: "Stop dictation" };
  if (state.denied) {
    return { label: "Mic", hover: "Microphone blocked. Type instead." };
  }
  return { label: "Mic", hover: "Dictate into this field" };
}

/**
 * @param {{ supported?: boolean, listening?: boolean, denied?: boolean }} state
 * @returns {string}
 */
export function dictationStatus(state) {
  if (!state?.supported) return "";
  if (state.listening) return "Listening…";
  if (state.denied) return "Microphone blocked. Type instead.";
  return "";
}

/**
 * HUD lines for the control above a text field. No button where speech is unsupported.
 * @param {{ dictation: { button: () => { label: string, hover: string } | null, statusText: () => string }, onToggle: () => void }} options
 * @returns {Array<object>}
 */
export function noteFieldEntries({ dictation, onToggle }) {
  const button = dictation.button();
  if (!button) return [];
  return [{
    text: dictation.statusText() || "Voice",
    actionButtonText: button.label,
    actionButtonHoverText: button.hover,
    actionButtonWidthPx: 88,
    actionButtonOnClick: () => onToggle(),
  }];
}

function resultTranscript(result) {
  if (result == null) return "";
  if (typeof result.transcript === "string") return result.transcript;
  const first = result[0];
  if (typeof first === "string") return first;
  if (first && typeof first.transcript === "string") return first.transcript;
  return "";
}

/**
 * Drop a live interim suffix. A keyboard edit that no longer ends with that
 * suffix is kept whole.
 * @param {string} field
 * @param {string} interim
 * @returns {string}
 */
export function stripDictationInterim(field, interim) {
  const text = String(field ?? "");
  const suffix = String(interim ?? "");
  if (suffix && text.endsWith(suffix)) return text.slice(0, -suffix.length);
  return text;
}

/**
 * Append one recognition event onto a field.
 * @param {{ field?: string, interim?: string }} prior
 * @param {{ results?: Array<{ transcript?: string, isFinal?: boolean } | Array<{ transcript?: string }>>, resultIndex?: number }} event
 * @returns {{ field: string, interim: string }}
 */
export function applyDictationResult(prior, event) {
  const base = stripDictationInterim(prior?.field, prior?.interim);
  const results = event?.results ?? [];
  const start = Number.isFinite(event?.resultIndex) ? Math.max(0, event.resultIndex) : 0;
  let finalChunk = "";
  let interim = "";
  for (let i = start; i < results.length; i++) {
    const result = results[i];
    const transcript = resultTranscript(result);
    if (result?.isFinal === true) finalChunk += transcript;
    else interim += transcript;
  }
  const spoken = finalChunk + interim;
  if (!spoken) return { field: base, interim: "" };
  const gap = base.length > 0 && !/\s$/.test(base) ? " " : "";
  return {
    field: base + gap + spoken,
    interim: finalChunk ? interim : gap + interim,
  };
}

function denialCode(error) {
  const code = error?.error || error?.name || "";
  return DENIED.has(code) ? code : "";
}

/**
 * A dictation session bound to one text field.
 * @param {object} options
 * @param {() => string} options.getText
 * @param {(text: string) => void} options.setText
 * @param {Function | null} [options.Recognition]
 * @param {string} [options.lang]
 * @param {(state: object) => void} [options.onChange]
 */
export function createFieldDictation({
  getText,
  setText,
  Recognition = null,
  lang = "",
  onChange = null,
} = {}) {
  const supported = typeof Recognition === "function";
  let listening = false;
  let denied = false;
  let interim = "";
  let recognition = null;

  function snapshot() {
    return { supported, listening, denied, interim };
  }

  function emit() {
    try {
      onChange?.(snapshot());
    } catch {
      // A repaint failure must not abort recognition.
    }
  }

  function ensure() {
    if (recognition || !supported) return recognition;
    recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    if (lang) recognition.lang = lang;
    const current = recognition;
    recognition.onresult = (event) => {
      if (current !== recognition) return;
      const next = applyDictationResult({ field: getText?.() ?? "", interim }, event);
      interim = next.interim;
      try {
        setText?.(next.field);
      } catch {
        // The field stays as the editor left it.
      }
      emit();
    };
    recognition.onerror = (event) => {
      if (current !== recognition) return;
      if (denialCode(event)) denied = true;
      listening = false;
      interim = "";
      emit();
    };
    recognition.onend = () => {
      if (current !== recognition) return;
      if (!listening && !interim) return;
      listening = false;
      interim = "";
      emit();
    };
    return recognition;
  }

  function start() {
    if (!supported || listening) return snapshot();
    denied = false;
    interim = "";
    // Mark listening before start() so an error delivered inside start()
    // (permission denial) is not overwritten when start() returns.
    listening = true;
    try {
      ensure().start();
    } catch (error) {
      listening = false;
      if (denialCode(error)) denied = true;
    }
    emit();
    return snapshot();
  }

  function stop() {
    if (!listening && !interim) return snapshot();
    listening = false;
    interim = "";
    try {
      recognition?.stop?.();
    } catch {
      // Already stopped.
    }
    emit();
    return snapshot();
  }

  function toggle() {
    return listening ? stop() : start();
  }

  function dispose() {
    listening = false;
    interim = "";
    try {
      const previous = recognition;
      recognition = null;
      previous?.abort?.();
    } catch {
      // Already gone.
    }
    recognition = null;
  }

  return {
    get supported() {
      return supported;
    },
    snapshot,
    button: () => dictationButton(snapshot()),
    statusText: () => dictationStatus(snapshot()),
    start,
    stop,
    toggle,
    dispose,
  };
}
