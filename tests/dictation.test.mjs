import assert from "node:assert/strict";
import test from "node:test";
import {
  applyDictationResult,
  createFieldDictation,
  dictationButton,
  noteFieldEntries,
  speechRecognitionConstructor,
  stripDictationInterim,
} from "../src/ui/dictation.js";

test("speech recognition is detected by constructor name", () => {
  assert.equal(speechRecognitionConstructor({}), null);
  function SpeechRecognition() {}
  assert.equal(speechRecognitionConstructor({ SpeechRecognition }), SpeechRecognition);
  function webkitSpeechRecognition() {}
  assert.equal(speechRecognitionConstructor({ webkitSpeechRecognition }), webkitSpeechRecognition);
});

test("the microphone control is absent where speech is unsupported", () => {
  const dictation = createFieldDictation({
    getText: () => "",
    setText: () => {},
    Recognition: null,
  });
  assert.equal(dictation.supported, false);
  assert.equal(dictation.button(), null);
  assert.deepEqual(noteFieldEntries({ dictation, onToggle: () => {} }), []);
  assert.equal(dictation.start().listening, false);
});

test("final and interim transcripts append without replacing typed text", () => {
  assert.equal(stripDictationInterim("Hello there", " there"), "Hello");
  assert.equal(stripDictationInterim("Hello!", " there"), "Hello!");

  let field = "Hello";
  const interim = { field: "Hello", interim: "" };
  const preview = applyDictationResult(interim, {
    resultIndex: 0,
    results: [{ transcript: "there", isFinal: false }],
  });
  assert.equal(preview.field, "Hello there");
  assert.equal(preview.interim, " there");

  const committed = applyDictationResult(preview, {
    resultIndex: 0,
    results: [{ transcript: "there", isFinal: true }],
  });
  assert.equal(committed.field, "Hello there");
  assert.equal(committed.interim, "");

  field = "Hello!";
  const afterTyping = applyDictationResult({ field, interim: " there" }, {
    resultIndex: 0,
    results: [{ transcript: "again", isFinal: true }],
  });
  assert.equal(afterTyping.field, "Hello! again");
});

test("the microphone button starts and stops without touching typed text", () => {
  class FakeRecognition {
    start() {}
    stop() {
      this.onend?.();
    }
    abort() {}
  }
  let text = "Typed";
  const dictation = createFieldDictation({
    getText: () => text,
    setText: (value) => {
      text = value;
    },
    Recognition: FakeRecognition,
  });
  const entry = noteFieldEntries({ dictation, onToggle: () => dictation.toggle() })[0];
  assert.equal(entry.actionButtonText, "Mic");
  entry.actionButtonOnClick();
  assert.equal(dictation.snapshot().listening, true);
  assert.equal(text, "Typed");
  const stop = noteFieldEntries({ dictation, onToggle: () => dictation.toggle() })[0];
  assert.equal(stop.actionButtonText, "Stop");
  stop.actionButtonOnClick();
  assert.equal(dictation.snapshot().listening, false);
  assert.equal(text, "Typed");
});

test("permission denial does not clear the field and the button can retry", () => {
  class FakeRecognition {
    constructor() {
      FakeRecognition.latest = this;
    }
    start() {
      if (FakeRecognition.deny) {
        const error = new Error("denied");
        error.name = "NotAllowedError";
        throw error;
      }
    }
    stop() {}
    abort() {}
  }
  FakeRecognition.deny = true;
  let text = "Keep me";
  const dictation = createFieldDictation({
    getText: () => text,
    setText: (value) => {
      text = value;
    },
    Recognition: FakeRecognition,
  });
  const denied = dictation.toggle();
  assert.equal(denied.denied, true);
  assert.equal(denied.listening, false);
  assert.equal(text, "Keep me");
  assert.equal(dictation.statusText(), "Microphone blocked. Type instead.");
  assert.equal(dictationButton(denied).label, "Mic");

  FakeRecognition.deny = false;
  class Reporting extends FakeRecognition {
    start() {
      super.start();
      this.onerror?.({ error: "not-allowed" });
    }
  }
  let second = "Still here";
  const again = createFieldDictation({
    getText: () => second,
    setText: (value) => {
      second = value;
    },
    Recognition: Reporting,
  });
  again.start();
  assert.equal(again.snapshot().denied, true);
  assert.equal(second, "Still here");
  const entry = noteFieldEntries({ dictation: again, onToggle: () => again.toggle() })[0];
  assert.equal(entry.text, "Microphone blocked. Type instead.");
  assert.equal(entry.actionButtonText, "Mic");
});

test("results from the recognizer append to the field", () => {
  class FakeRecognition {
    constructor() {
      FakeRecognition.latest = this;
    }
    start() {}
    stop() {
      this.onend?.();
    }
    abort() {}
  }
  let text = "Hello";
  const dictation = createFieldDictation({
    getText: () => text,
    setText: (value) => {
      text = value;
    },
    Recognition: FakeRecognition,
  });
  dictation.start();
  FakeRecognition.latest.onresult({
    resultIndex: 0,
    results: [{ transcript: "world", isFinal: false }],
  });
  assert.equal(text, "Hello world");
  FakeRecognition.latest.onresult({
    resultIndex: 0,
    results: [{ transcript: "world", isFinal: true }],
  });
  assert.equal(text, "Hello world");
  text = "Hello world!";
  FakeRecognition.latest.onresult({
    resultIndex: 0,
    results: [{ 0: { transcript: "again" }, isFinal: true }],
  });
  assert.equal(text, "Hello world! again");
  dictation.stop();
  assert.equal(dictation.snapshot().listening, false);
  assert.equal(text, "Hello world! again");
});
