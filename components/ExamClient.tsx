"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import CandidateShell from "./CandidateShell";
import { optionLetter } from "./ui";

type Q = { id: string; order: number; text: string; options: string[] };
type Phase = "permissions" | "starting" | "exam";

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
};

export default function ExamClient({ slug, roleName, minutes, resuming }: { slug: string; roleName: string; minutes: number; resuming: boolean }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("permissions");
  const phaseRef = useRef<Phase>("permissions");
  const [permError, setPermError] = useState("");
  const [camOk, setCamOk] = useState(false);
  const [screenOk, setScreenOk] = useState(false);
  const camStream = useRef<MediaStream | null>(null);
  const screenStream = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);
  const [deadline, setDeadline] = useState(0); // ms, in the client's clock
  const [now, setNow] = useState(() => Date.now());
  const [saveError, setSaveError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const chains = useRef<Record<string, Promise<void>>>({});
  const submittingRef = useRef(false);

  const setPhaseBoth = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  const post = useCallback((path: string, body?: unknown) =>
    fetch(`/api/t/${slug}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }), [slug]);

  const logEnded = useCallback((type: "camera" | "screen") => {
    if (type === "camera") setCamOk(false); else setScreenOk(false);
    if (phaseRef.current === "exam" && !submittingRef.current) post("event", { type }).catch(() => {});
  }, [post]);

  const watch = useCallback((stream: MediaStream, type: "camera" | "screen") => {
    stream.getTracks().forEach((t) => t.addEventListener("ended", () => logEnded(type), { once: true }));
  }, [logEnded]);

  /** Must be called from a click. Asks only for what is missing. Nothing is recorded or uploaded. */
  async function acquire() {
    setPermError("");
    try {
      if (!camStream.current?.active || !camStream.current.getVideoTracks().some((t) => t.readyState === "live")) {
        const cam = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        camStream.current = cam; watch(cam, "camera"); setCamOk(true);
      }
      if (!screenStream.current?.getVideoTracks().some((t) => t.readyState === "live")) {
        const scr = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        screenStream.current = scr; watch(scr, "screen"); setScreenOk(true);
      }
      return true;
    } catch {
      setPermError("Camera and screen sharing are both required. Click the camera/lock icon in your browser's address bar, allow camera access, then choose \"Entire screen\" (or a window) when asked to share. Then try again.");
      return false;
    }
  }

  async function begin() {
    if (!(await acquire())) return;
    setPhaseBoth("starting");
    const res = await post("start");
    if (res.status === 409) return router.replace(`/t/${slug}`);
    if (!res.ok) {
      setPhaseBoth("permissions");
      return setPermError((await res.json().catch(() => ({}))).error ?? "Could not start the exam. Please try again.");
    }
    const d = await res.json();
    setQuestions(d.questions);
    setAnswers(d.answers);
    setDeadline(new Date(d.deadline).getTime() - (new Date(d.serverNow).getTime() - Date.now())); // server clock owns the deadline
    setPhaseBoth("exam");
  }

  async function reacquire() {
    // Re-grant after a camera/screen closure. Only sends a new request for the track that ended.
    setPermError("");
    await acquire();
  }

  // Live camera preview
  useEffect(() => {
    if (phase === "exam" && videoRef.current && camStream.current) videoRef.current.srcObject = camStream.current;
  }, [phase, camOk]);

  // Display-only countdown
  useEffect(() => {
    if (phase !== "exam") return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [phase]);

  // Warn before accidental close/refresh during the exam
  useEffect(() => {
    if (phase !== "exam") return;
    const h = (e: BeforeUnloadEvent) => { if (!submittingRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  // Stop camera/screen when leaving the page
  useEffect(() => () => {
    camStream.current?.getTracks().forEach((t) => t.stop());
    screenStream.current?.getTracks().forEach((t) => t.stop());
  }, []);

  function pick(q: Q, option: number) {
    setAnswers((a) => ({ ...a, [q.id]: option }));
    const send = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const res = await fetch(`/api/t/${slug}/answer`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ questionId: q.id, selectedOption: option }) });
          if (res.ok) return setSaveError("");
          if (res.status === 409) { // submitted or timed out on the server
            setSaveError("");
            return finish(true);
          }
          if (res.status === 401) return setSaveError("Your session expired. Reload the page and confirm your details again.");
        } catch { /* network: retry */ }
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
      setSaveError("Could not save your last answer. Check your connection; it will retry when you pick again.");
    };
    chains.current[q.id] = (chains.current[q.id] ?? Promise.resolve()).then(send);
  }

  const finish = useCallback(async (auto: boolean) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setConfirming(false);
    setSubmitError("");
    await Promise.allSettled(Object.values(chains.current)); // flush pending saves first
    for (;;) {
      try {
        const res = await post("submit", { auto });
        if (res.ok || res.status === 409) break;
        if (!auto) { // manual submit failed: let them retry
          setSubmitError("Could not submit. Please try again.");
          submittingRef.current = false; setSubmitting(false);
          return;
        }
      } catch {
        if (!auto) {
          setSubmitError("Network problem. Please try again.");
          submittingRef.current = false; setSubmitting(false);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 2000)); // auto-submit keeps trying
    }
    camStream.current?.getTracks().forEach((t) => t.stop());
    screenStream.current?.getTracks().forEach((t) => t.stop());
    router.replace(`/t/${slug}/done`);
  }, [post, router, slug]);

  const remaining = deadline - now;
  useEffect(() => {
    if (phase === "exam" && deadline && remaining <= 0) finish(true);
  }, [phase, deadline, remaining, finish]);

  // ---------- Permissions screen ----------
  if (phase !== "exam") {
    return (
      <CandidateShell>
        <div className="card space-y-4">
          <h1 className="text-xl font-semibold">{resuming ? "Resume your exam" : "Before you begin"}</h1>
          <p className="text-sm text-slate-600">
            {roleName} · {minutes} minutes.{" "}
            {resuming ? "Your timer is still running." : "The timer starts as soon as the exam opens."}
          </p>
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            <p className="mb-1 font-medium">We need two permissions:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Camera</strong>, shown as a small preview during the exam.</li>
              <li><strong>Screen sharing</strong>, choose your entire screen when asked.</li>
            </ul>
            <p className="mt-2 text-slate-500">Nothing is recorded, uploaded or stored. We only check that both stay on.</p>
          </div>
          {permError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{permError}</p>}
          <button className="btn btn-primary w-full" disabled={phase === "starting"} onClick={begin}>
            {phase === "starting" ? "Starting…" : permError ? "Try again" : resuming ? "Allow access & resume" : "Allow access & start exam"}
          </button>
        </div>
      </CandidateShell>
    );
  }

  // ---------- Exam screen ----------
  const q = questions[current];
  const answered = questions.filter((x) => answers[x.id] != null).length;
  const unanswered = questions.length - answered;
  const blocked = !camOk || !screenOk;

  return (
    <>
      <header className="border-b border-slate-200 bg-white"><div className="mx-auto max-w-6xl px-4 py-3 font-semibold text-indigo-700">Ctruh Assessment · {roleName}</div></header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[1fr_280px]">
        <section className="card space-y-5">
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Question {current + 1} of {questions.length}</span>
            <span>+1 correct · −0.25 wrong · 0 skipped</span>
          </div>
          <p className="whitespace-pre-wrap break-words text-lg font-medium">{q.text}</p>
          <div className="space-y-2" role="radiogroup" aria-label="Options">
            {q.options.map((o, i) => (
              <label key={i} className={clsx("flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition", answers[q.id] === i ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:bg-slate-50")}>
                <input type="radio" className="mt-1 shrink-0" name={`q-${q.id}`} checked={answers[q.id] === i} onChange={() => pick(q, i)} />
                <span className="min-w-0 break-words"><span className="mr-2 font-semibold">{optionLetter(i)}.</span>{o}</span>
              </label>
            ))}
          </div>
          {saveError && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{saveError}</p>}
          <div className="flex justify-between">
            <button className="btn" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>Previous</button>
            <button className="btn btn-primary" disabled={current === questions.length - 1} onClick={() => setCurrent((c) => c + 1)}>Next</button>
          </div>
        </section>

        <aside className="card h-fit space-y-4 lg:sticky lg:top-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Time left</p>
            <p className={clsx("font-mono text-3xl font-semibold", remaining < 5 * 60_000 ? "text-red-600" : "text-slate-900")}>{clock(remaining)}</p>
          </div>
          <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-slate-900 object-cover" />
          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">Questions · {answered}/{questions.length} answered</p>
            <div className="grid grid-cols-5 gap-1.5">
              {questions.map((x, i) => (
                <button key={x.id} onClick={() => setCurrent(i)} aria-label={`Question ${i + 1}${answers[x.id] != null ? ", answered" : ", unanswered"}`}
                  className={clsx("h-9 rounded-md border text-sm font-medium",
                    answers[x.id] != null ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white text-slate-700",
                    i === current && "ring-2 ring-indigo-300 ring-offset-1")}>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
          {submitError && <p className="text-sm text-red-600">{submitError}</p>}
          <button className="btn btn-primary w-full" disabled={submitting} onClick={() => setConfirming(true)}>Submit exam</button>
        </aside>
      </main>

      {confirming && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm space-y-4">
            <h2 className="text-lg font-semibold">Submit exam?</h2>
            <p className="text-sm text-slate-600">
              {unanswered > 0 ? <><strong className="text-red-600">{unanswered}</strong> question{unanswered > 1 ? "s are" : " is"} unanswered. </> : "You have answered every question. "}
              You cannot change your answers after submitting.
            </p>
            <div className="flex justify-end gap-2">
              <button className="btn" onClick={() => setConfirming(false)}>Keep working</button>
              <button className="btn btn-primary" onClick={() => finish(false)}>Submit</button>
            </div>
          </div>
        </div>
      )}

      {submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80"><p className="font-medium">Submitting your exam…</p></div>
      )}

      {blocked && !submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4" role="alertdialog" aria-modal="true">
          <div className="card w-full max-w-md space-y-4">
            <h2 className="text-lg font-semibold text-red-700">Exam paused: {!camOk && !screenOk ? "camera and screen sharing are off" : !camOk ? "camera is off" : "screen sharing is off"}</h2>
            <p className="text-sm text-slate-600">Turn it back on to continue. <strong>Your timer keeps running</strong>, and HR is able to see that this happened.</p>
            {permError && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{permError}</p>}
            <button className="btn btn-primary w-full" onClick={reacquire}>Allow access again</button>
          </div>
        </div>
      )}
    </>
  );
}
