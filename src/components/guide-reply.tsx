"use client";

import { useState, type FormEvent } from "react";

/** The fallback is the guide's reply, not standing copy under the questions. */
export function GuideReply({ fallback }: { fallback: string }) {
  const [reply, setReply] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const question = String(data.get("question") ?? "").trim();
    if (!question) return;
    setReply(fallback);
  }

  return (
    <form className="ap-ask" onSubmit={onSubmit}>
      <label className="ap-ask-label" htmlFor="guide-question">
        Ask the guide
      </label>
      <input className="ap-ask-input" id="guide-question" name="question" />
      <button className="ap-ask-send" type="submit">
        Ask
      </button>
      {reply ? <p className="ap-fallback">{reply}</p> : null}
    </form>
  );
}
