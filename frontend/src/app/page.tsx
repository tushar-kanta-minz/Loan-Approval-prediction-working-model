
"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import {
  predictLoan,
  submitFeedback,
  type LoanApplication,
  type PredictionResponse,
} from "@/lib/api";

/* =========================================================
   INTERACTIVE PARTICLE BACKGROUND
========================================================= */

function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrame = 0;
    let particles: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      opacity: number;
    }[] = [];

    let width = 0;
    let height = 0;

    const mouse = {
      x: -1000,
      y: -1000,
      active: false,
    };

    const particleCount = 90;
    const connectionDistance = 125;
    const mouseRadius = 160;

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      width = window.innerWidth;
      height = window.innerHeight;

      canvas!.width = width * dpr;
      canvas!.height = height * dpr;

      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;

      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles = Array.from({ length: particleCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 1.5 + 0.6,
        opacity: Math.random() * 0.5 + 0.2,
      }));
    }

    function handleMouseMove(e: MouseEvent) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }

    function handleMouseLeave() {
      mouse.active = false;
    }

    function draw() {
      ctx!.clearRect(0, 0, width, height);

      // Update particles
      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        // Wrap around screen edges
        if (particle.x < 0) particle.x = width;
        if (particle.x > width) particle.x = 0;
        if (particle.y < 0) particle.y = height;
        if (particle.y > height) particle.y = 0;

        // Mouse interaction
        if (mouse.active) {
          const dx = particle.x - mouse.x;
          const dy = particle.y - mouse.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < mouseRadius && distance > 0) {
            const force = (mouseRadius - distance) / mouseRadius;
            const push = force * 0.045;

            particle.vx += (dx / distance) * push;
            particle.vy += (dy / distance) * push;
          }
        }

        // Smooth movement
        particle.vx *= 0.995;
        particle.vy *= 0.995;

        // Maximum particle speed
        const speed = Math.sqrt(
          particle.vx ** 2 + particle.vy ** 2
        );

        if (speed > 1.5) {
          particle.vx = (particle.vx / speed) * 1.5;
          particle.vy = (particle.vy / speed) * 1.5;
        }

        // Particle rendering
        ctx!.beginPath();
        ctx!.arc(
          particle.x,
          particle.y,
          particle.radius,
          0,
          Math.PI * 2
        );

        ctx!.fillStyle = `rgba(248, 113, 113, ${particle.opacity})`;
        ctx!.shadowBlur = 10;
        ctx!.shadowColor = "#ef4444";
        ctx!.fill();
        ctx!.shadowBlur = 0;
      });

      // Connecting lines
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const p1 = particles[i];
          const p2 = particles[j];

          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < connectionDistance) {
            const opacity =
              (1 - distance / connectionDistance) * 0.2;

            ctx!.beginPath();
            ctx!.moveTo(p1.x, p1.y);
            ctx!.lineTo(p2.x, p2.y);

            ctx!.strokeStyle = `rgba(239, 68, 68, ${opacity})`;
            ctx!.lineWidth = 0.6;
            ctx!.stroke();
          }
        }
      }

      // Cursor glow
      if (mouse.active) {
        const gradient = ctx!.createRadialGradient(
          mouse.x,
          mouse.y,
          0,
          mouse.x,
          mouse.y,
          180
        );

        gradient.addColorStop(0, "rgba(239, 68, 68, 0.09)");
        gradient.addColorStop(0.5, "rgba(239, 68, 68, 0.035)");
        gradient.addColorStop(1, "rgba(239, 68, 68, 0)");

        ctx!.fillStyle = gradient;
        ctx!.fillRect(
          mouse.x - 180,
          mouse.y - 180,
          360,
          360
        );
      }

      animationFrame = requestAnimationFrame(draw);
    }

    resizeCanvas();
    draw();

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}

/* =========================================================
   INITIAL FORM DATA
========================================================= */

const initialForm: LoanApplication = {
  Text: "",
  Income: 150000,
  Credit_Score: 820,
  Loan_Amount: 30000,
  DTI_Ratio: 12,
  Employment_Status: "employed",
};

/* =========================================================
   INPUT STYLES
========================================================= */

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#090909] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-red-500/70 focus:ring-2 focus:ring-red-500/10";

/* =========================================================
   MAIN PAGE
========================================================= */

export default function Home() {
  const [form, setForm] = useState<LoanApplication>(initialForm);

  const [result, setResult] =
    useState<PredictionResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  function updateField(
    field: keyof LoanApplication,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]:
        field === "Text" || field === "Employment_Status"
          ? value
          : Number(value),
    }));
  }

  /* =======================================================
     PREDICTION API
  ======================================================= */

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setResult(null);
    setFeedbackMessage("");
    setFeedbackSubmitted(false);

    try {
      const response = await predictLoan(form);
      setResult(response);

      setTimeout(() => {
        document.getElementById("result")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 100);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process the application."
      );
    } finally {
      setLoading(false);
    }
  }

  /* =======================================================
     VERIFIED FEEDBACK API
  ======================================================= */

  async function handleFeedback(
    approval: "Approved" | "Rejected"
  ) {
    if (!result || feedbackLoading || feedbackSubmitted) return;

    setFeedbackLoading(true);
    setFeedbackMessage("");

    try {
      await submitFeedback(result.application_id, approval);

      setFeedbackSubmitted(true);
      setFeedbackMessage("Verified outcome submitted successfully.");
    } catch (err) {
      setFeedbackMessage(
        err instanceof Error
          ? err.message
          : "Feedback submission failed."
      );
    } finally {
      setFeedbackLoading(false);
    }
  }

  const approved = result?.confidence.Approved ?? 0;
  const rejected = result?.confidence.Rejected ?? 0;

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#080808] text-white">

      {/* BACKGROUND */}
      <InteractiveBackground />

      {/* AMBIENT LIGHTING */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-40 top-10 h-[450px] w-[450px] rounded-full bg-red-600/[0.07] blur-[150px]" />

        <div className="absolute -right-40 top-[35%] h-[500px] w-[500px] rounded-full bg-red-800/[0.07] blur-[160px]" />

        <div className="absolute bottom-0 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-red-950/20 blur-[140px]" />
      </div>

      {/* MAIN CONTENT */}
      <div className="relative z-10 mx-auto w-full max-w-[1800px] px-4 sm:px-6 md:px-10 lg:px-14 xl:px-20">

        {/* =================================================
            NAVBAR
        ================================================= */}

        <nav className="relative z-20 w-full border-b border-white/[0.08]">

          <div className="flex min-h-[76px] w-full items-center justify-between gap-4">

            {/* BRAND TEXT ONLY */}
            <a
              href="#home"
              className="shrink-0 text-[9px] font-bold tracking-[0.2em] text-neutral-400 transition hover:text-red-400 sm:text-[11px] sm:tracking-[0.3em] md:text-xs"
            >
              AI CREDIT INTELLIGENCE
            </a>

            {/* DESKTOP NAVIGATION */}
            <div className="hidden items-center gap-6 text-[10px] font-bold tracking-[0.18em] text-neutral-400 md:flex lg:gap-10">
              <a href="#home" className="transition hover:text-red-400">
                HOME
              </a>

              <a href="#predict" className="transition hover:text-red-400">
                PREDICTION
              </a>

              <a href="#technology" className="transition hover:text-red-400">
                TECHNOLOGY
              </a>
            </div>

            {/* SYSTEM STATUS */}
            <div className="flex shrink-0 items-center gap-2 rounded-full border border-red-500/20 bg-red-500/[0.06] px-2.5 py-2 sm:px-3">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]" />

              <span className="text-[8px] font-bold tracking-wider text-red-400 sm:text-[9px]">
                SYSTEM ONLINE
              </span>
            </div>
          </div>

          {/* MOBILE NAVIGATION */}
          <div className="flex items-center justify-center gap-7 border-t border-white/[0.05] py-3 text-[9px] font-bold tracking-widest text-neutral-500 md:hidden">
            <a href="#home" className="transition hover:text-red-400">
              HOME
            </a>

            <a href="#predict" className="transition hover:text-red-400">
              PREDICTION
            </a>

            <a href="#technology" className="transition hover:text-red-400">
              TECHNOLOGY
            </a>
          </div>
        </nav>

        {/* =================================================
            HERO SECTION
        ================================================= */}

        <section
          id="home"
          className="grid w-full grid-cols-1 items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:py-24"
        >

          {/* HERO CONTENT */}
          <div className="min-w-0">

            <div className="mb-7 inline-flex max-w-full items-center gap-3 rounded-full border border-red-500/20 bg-red-500/[0.06] px-4 py-2">
              <span className="text-sm text-red-500">✦</span>

              <span className="text-[8px] font-bold tracking-[0.2em] text-red-300 sm:text-[10px] sm:tracking-[0.25em]">
                NEXT GENERATION CREDIT ANALYTICS
              </span>
            </div>

            <h1 className="max-w-3xl break-words text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl xl:text-[76px]">
              Financial
              <br />
              Intelligence.
              <br />

              <span className="bg-gradient-to-r from-red-400 via-red-500 to-red-700 bg-clip-text text-transparent">
                Powered by AI.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-sm leading-8 text-neutral-400 sm:text-base">
              Transform financial information into intelligent
              predictions. Analyze applicant profiles using a
              machine learning engine built for loan approval
              classification.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">

              <a
                href="#predict"
                className="group flex items-center justify-center gap-3 rounded-lg bg-gradient-to-r from-red-600 to-red-500 px-6 py-4 text-xs font-black tracking-widest text-white shadow-[0_0_30px_rgba(239,68,68,0.2)] transition hover:-translate-y-1 hover:shadow-[0_0_40px_rgba(239,68,68,0.35)]"
              >
                START ANALYSIS

                <span className="text-lg transition group-hover:translate-x-1">
                  →
                </span>
              </a>

              <a
                href="#technology"
                className="flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] px-6 py-4 text-xs font-bold tracking-widest text-neutral-300 transition hover:border-red-500/40 hover:text-red-400"
              >
                EXPLORE SYSTEM
              </a>
            </div>

            {/* TECHNOLOGY STATS */}
            <div className="mt-14 grid max-w-lg grid-cols-3 gap-3 border-t border-white/10 pt-7 sm:gap-5">

              <div>
                <p className="text-base font-black sm:text-xl">
                  XGBoost
                </p>
                <p className="mt-2 text-[8px] tracking-[0.15em] text-neutral-500 sm:text-[9px]">
                  ML ENGINE
                </p>
              </div>

              <div>
                <p className="text-base font-black sm:text-xl">
                  FastAPI
                </p>
                <p className="mt-2 text-[8px] tracking-[0.15em] text-neutral-500 sm:text-[9px]">
                  BACKEND
                </p>
              </div>

              <div>
                <p className="text-base font-black sm:text-xl">
                  SQLite
                </p>
                <p className="mt-2 text-[8px] tracking-[0.15em] text-neutral-500 sm:text-[9px]">
                  DATABASE
                </p>
              </div>

            </div>
          </div>

          {/* AI CORE VISUAL */}
          <div className="relative mx-auto flex aspect-square w-full max-w-[440px] items-center justify-center">

            <div className="absolute inset-[5%] rounded-full border border-red-500/10" />

            <div className="absolute inset-[14%] rounded-full border border-dashed border-red-500/20" />

            <div className="absolute inset-[25%] rounded-full border border-red-500/20" />

            <div className="absolute inset-[14%] animate-[spin_28s_linear_infinite] rounded-full border border-transparent border-t-red-500/80" />

            <div className="absolute inset-[25%] animate-[spin_18s_linear_infinite_reverse] rounded-full border border-transparent border-b-red-400/70" />

            <div className="absolute h-64 w-64 rounded-full bg-red-600/[0.09] blur-[85px]" />

            <div className="relative flex h-40 w-40 flex-col items-center justify-center rounded-full border border-red-500/40 bg-[#130b0b]/95 shadow-[0_0_65px_rgba(239,68,68,0.15)] sm:h-48 sm:w-48">

              <div className="absolute inset-3 rounded-full border border-red-500/10" />

              <span className="relative text-5xl text-red-500">
                ⌘
              </span>

              <p className="relative mt-4 text-xs font-black tracking-[0.3em]">
                AI CORE
              </p>

              <p className="relative mt-2 text-[9px] tracking-[0.25em] text-red-400">
                MODEL READY
              </p>
            </div>

            {/* FLOATING CARDS */}
            <div className="absolute right-0 top-[18%] rounded-xl border border-red-500/20 bg-[#130d0d]/95 p-3 shadow-xl backdrop-blur-xl sm:p-4">
              <p className="text-[8px] tracking-widest text-neutral-500 sm:text-[9px]">
                MODEL
              </p>

              <p className="mt-2 text-[10px] font-black text-red-400 sm:text-xs">
                XGBOOST
              </p>
            </div>

            <div className="absolute bottom-[15%] left-0 rounded-xl border border-white/10 bg-[#111111]/95 p-3 shadow-xl backdrop-blur-xl sm:p-4">
              <p className="text-[8px] tracking-widest text-neutral-500 sm:text-[9px]">
                ANALYSIS
              </p>

              <p className="mt-2 text-[10px] font-black text-white sm:text-xs">
                MULTI-FACTOR
              </p>
            </div>

            <div className="absolute left-[15%] top-[13%] h-2 w-2 rounded-full bg-red-400 shadow-[0_0_15px_#ef4444]" />

            <div className="absolute bottom-[18%] right-[15%] h-2 w-2 rounded-full bg-red-500 shadow-[0_0_15px_#ef4444]" />

          </div>
        </section>

        {/* =================================================
            PREDICTION SECTION
        ================================================= */}

        <section id="predict" className="scroll-mt-10 py-12 sm:py-16">

          <div className="mb-9">
            <p className="mb-3 text-[10px] font-black tracking-[0.3em] text-red-500">
              01 / APPLICATION ANALYSIS
            </p>

            <h2 className="text-3xl font-black sm:text-4xl">
              Applicant <span className="text-red-500">Profile</span>
            </h2>

            <p className="mt-3 text-sm text-neutral-500">
              Enter financial details to initiate machine learning analysis.
            </p>
          </div>

          <div className="grid min-w-0 gap-6 xl:grid-cols-[1.15fr_0.85fr]">

            {/* APPLICATION FORM */}
            <form
              onSubmit={handleSubmit}
              className="min-w-0 rounded-2xl border border-white/[0.09] bg-[#101010]/90 p-5 shadow-2xl backdrop-blur-xl sm:p-8"
            >

              <div className="mb-8 flex items-center justify-between gap-3 border-b border-white/[0.08] pb-5">

                <div>
                  <h3 className="text-base font-bold">
                    Financial Information
                  </h3>

                  <p className="mt-1 text-xs text-neutral-500">
                    Applicant data parameters
                  </p>
                </div>

                <span className="shrink-0 rounded-md border border-red-500/20 bg-red-500/[0.07] px-3 py-1.5 text-[9px] font-bold tracking-widest text-red-400">
                  INPUT / 01
                </span>
              </div>

              <div className="space-y-6">

                {/* LOAN PURPOSE */}
                <div>
                  <label className="mb-3 block text-[10px] font-bold tracking-widest text-neutral-300">
                    LOAN PURPOSE
                  </label>

                  <textarea
                    required
                    value={form.Text}
                    onChange={(e) => updateField("Text", e.target.value)}
                    rows={3}
                    placeholder="Describe the purpose of the loan..."
                    className={`${inputClass} resize-none`}
                  />
                </div>

                {/* NUMERICAL INPUTS */}
                <div className="grid min-w-0 grid-cols-1 gap-5 sm:grid-cols-2">

                  {([
                    {
                      label: "ANNUAL INCOME",
                      field: "Income",
                    },
                    {
                      label: "CREDIT SCORE",
                      field: "Credit_Score",
                    },
                    {
                      label: "LOAN AMOUNT",
                      field: "Loan_Amount",
                    },
                    {
                      label: "DTI RATIO (%)",
                      field: "DTI_Ratio",
                    },
                  ] as const).map((item, index) => (
                    <div key={item.field} className="min-w-0">

                      <label className="mb-3 flex items-center justify-between gap-2 text-[10px] font-bold tracking-widest text-neutral-300">
                        {item.label}

                        <span className="text-neutral-700">
                          0{index + 1}
                        </span>
                      </label>

                      <input
                        type="number"
                        min="0"
                        max={
                          item.field === "Credit_Score"
                            ? 850
                            : item.field === "DTI_Ratio"
                              ? 100
                              : undefined
                        }
                        step={item.field === "DTI_Ratio" ? "0.01" : "1"}
                        required
                        value={form[item.field]}
                        onChange={(e) =>
                          updateField(item.field, e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>
                  ))}

                </div>

                {/* EMPLOYMENT STATUS */}
                <div>
                  <label className="mb-3 block text-[10px] font-bold tracking-widest text-neutral-300">
                    EMPLOYMENT STATUS
                  </label>

                  <select
                    value={form.Employment_Status}
                    onChange={(e) =>
                      updateField("Employment_Status", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="employed">Employed</option>
                    <option value="unemployed">Unemployed</option>
                  </select>
                </div>

              </div>

              {/* ERROR MESSAGE */}
              {error && (
                <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/[0.07] p-4 text-sm text-red-400">
                  {error}
                </div>
              )}

              {/* SUBMIT BUTTON */}
              <button
                type="submit"
                disabled={loading}
                className="group mt-9 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-red-700 to-red-500 px-5 py-4 text-xs font-black tracking-[0.16em] text-white shadow-[0_0_30px_rgba(239,68,68,0.15)] transition hover:-translate-y-0.5 hover:shadow-[0_0_40px_rgba(239,68,68,0.3)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />

                    ANALYZING APPLICATION...
                  </>
                ) : (
                  <>
                    INITIATE AI PREDICTION

                    <span className="text-lg transition group-hover:translate-x-1">
                      →
                    </span>
                  </>
                )}
              </button>

              <p className="mt-4 text-center text-[9px] tracking-wider text-neutral-600">
                SECURE REQUEST · FASTAPI · XGBOOST INFERENCE
              </p>

            </form>

            {/* =================================================
                PREDICTION RESULT
            ================================================= */}

            <div
              id="result"
              className="min-w-0 scroll-mt-10 rounded-2xl border border-white/[0.09] bg-[#101010]/90 p-5 shadow-2xl backdrop-blur-xl sm:p-8"
            >

              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-5">

                <div>
                  <h3 className="font-bold">
                    Prediction Intelligence
                  </h3>

                  <p className="mt-1 text-xs text-neutral-500">
                    Machine learning inference output
                  </p>
                </div>

                <span className="shrink-0 rounded-md border border-red-500/20 bg-red-500/[0.07] px-3 py-1.5 text-[9px] font-bold tracking-widest text-red-400">
                  OUTPUT
                </span>
              </div>

              {!result ? (
                <div className="flex min-h-[410px] flex-col items-center justify-center text-center">

                  <div className="relative mb-8 flex h-32 w-32 items-center justify-center rounded-full border border-dashed border-red-500/30">

                    <div className="absolute inset-3 animate-pulse rounded-full bg-red-500/[0.05]" />

                    <span className="relative text-5xl text-red-500">
                      ◈
                    </span>
                  </div>

                  <h4 className="font-bold text-neutral-300">
                    Awaiting Input
                  </h4>

                  <p className="mt-3 max-w-xs text-xs leading-7 text-neutral-500">
                    Submit an applicant profile to generate the prediction
                    and model confidence scores.
                  </p>

                  <div className="mt-9 flex items-center gap-2 text-[9px] font-bold tracking-[0.2em] text-neutral-600">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    READY FOR ANALYSIS
                  </div>
                </div>
              ) : (
                <div className="pt-8">

                  {/* PREDICTION STATUS */}
                  <div className="text-center">

                    <p className="text-[10px] font-bold tracking-[0.3em] text-neutral-500">
                      PREDICTED OUTCOME
                    </p>

                    <div
                      className={`mx-auto mt-6 flex h-36 w-36 items-center justify-center rounded-full border-2 sm:h-40 sm:w-40 ${
                        result.prediction === "Approved"
                          ? "border-emerald-500/50 shadow-[0_0_45px_rgba(16,185,129,0.12)]"
                          : "border-red-500/50 shadow-[0_0_45px_rgba(239,68,68,0.14)]"
                      }`}
                    >
                      <div>
                        <p
                          className={`text-xl font-black sm:text-2xl ${
                            result.prediction === "Approved"
                              ? "text-emerald-400"
                              : "text-red-500"
                          }`}
                        >
                          {result.prediction.toUpperCase()}
                        </p>

                        <p className="mt-2 text-[9px] tracking-widest text-neutral-500">
                          AI RESULT
                        </p>
                      </div>
                    </div>

                    <p className="mt-5 text-xs text-neutral-500">
                      Application ID:{" "}
                      <span className="font-bold text-red-400">
                        #{result.application_id}
                      </span>
                    </p>
                  </div>

                  {/* PROBABILITY BARS */}
                  <div className="mt-10 space-y-7">

                    <div>
                      <div className="mb-3 flex justify-between gap-3 text-xs">
                        <span className="text-neutral-300">
                          Approval probability
                        </span>

                        <span className="font-bold text-emerald-400">
                          {approved.toFixed(2)}%
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-1000"
                          style={{
                            width: `${Math.min(100, Math.max(0, approved))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-3 flex justify-between gap-3 text-xs">
                        <span className="text-neutral-300">
                          Rejection probability
                        </span>

                        <span className="font-bold text-red-400">
                          {rejected.toFixed(2)}%
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-red-700 to-red-400 transition-all duration-1000"
                          style={{
                            width: `${Math.min(100, Math.max(0, rejected))}%`,
                          }}
                        />
                      </div>
                    </div>

                  </div>

                  {/* VERIFIED FEEDBACK */}
                  <div className="mt-9 border-t border-white/[0.08] pt-6">

                    <p className="mb-4 text-[10px] font-bold tracking-widest text-neutral-400">
                      VERIFIED ACTUAL OUTCOME
                    </p>

                    <div className="grid grid-cols-2 gap-3">

                      <button
                        type="button"
                        disabled={feedbackLoading || feedbackSubmitted}
                        onClick={() => handleFeedback("Approved")}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] px-3 py-3 text-[10px] font-bold tracking-wider text-emerald-400 transition hover:bg-emerald-500/15 disabled:opacity-40"
                      >
                        APPROVED
                      </button>

                      <button
                        type="button"
                        disabled={feedbackLoading || feedbackSubmitted}
                        onClick={() => handleFeedback("Rejected")}
                        className="rounded-lg border border-red-500/30 bg-red-500/[0.06] px-3 py-3 text-[10px] font-bold tracking-wider text-red-400 transition hover:bg-red-500/15 disabled:opacity-40"
                      >
                        REJECTED
                      </button>

                    </div>

                    {feedbackMessage && (
                      <p className="mt-4 text-center text-xs text-neutral-300">
                        {feedbackMessage}
                      </p>
                    )}

                    {feedbackSubmitted && (
                      <p className="mt-3 text-center text-[9px] tracking-wider text-emerald-400">
                        FEEDBACK SUCCESSFULLY RECORDED
                      </p>
                    )}
                  </div>

                </div>
              )}
            </div>
          </div>
        </section>

        {/* =================================================
            TECHNOLOGY SECTION
        ================================================= */}

        <section id="technology" className="scroll-mt-10 py-12 sm:py-16">

          <div className="mb-9">

            <p className="mb-3 text-[10px] font-black tracking-[0.3em] text-red-500">
              02 / SYSTEM ARCHITECTURE
            </p>

            <h2 className="text-3xl font-black sm:text-4xl">
              Intelligence <span className="text-red-500">Pipeline</span>
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-7 text-neutral-500">
              A complete machine learning workflow connecting data
              processing, model inference, verified feedback and
              scheduled retraining.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {[
              {
                number: "01",
                title: "Input Processing",
                description:
                  "Collect and structure applicant financial information.",
                icon: "◈",
              },
              {
                number: "02",
                title: "Feature Analysis",
                description:
                  "Process numerical, categorical and text features.",
                icon: "⌘",
              },
              {
                number: "03",
                title: "AI Prediction",
                description:
                  "Generate predictions through the trained XGBoost model.",
                icon: "✳",
              },
              {
                number: "04",
                title: "Model Feedback",
                description:
                  "Store verified outcomes for future model retraining.",
                icon: "↻",
              },
            ].map((item) => (
              <div
                key={item.number}
                className="group rounded-xl border border-white/[0.08] bg-[#111111] p-6 transition duration-300 hover:-translate-y-1 hover:border-red-500/40 hover:bg-[#171010]"
              >
                <div className="flex items-center justify-between">

                  <span className="text-2xl text-red-500">
                    {item.icon}
                  </span>

                  <span className="text-xs text-neutral-600">
                    {item.number}
                  </span>
                </div>

                <h3 className="mt-8 font-bold">
                  {item.title}
                </h3>

                <p className="mt-3 text-xs leading-6 text-neutral-500">
                  {item.description}
                </p>

                <div className="mt-6 h-[2px] w-8 bg-red-600 transition-all duration-300 group-hover:w-full" />
              </div>
            ))}

          </div>
        </section>

        {/* =================================================
            FOOTER
        ================================================= */}

        <footer className="flex flex-col justify-between gap-4 border-t border-white/[0.08] py-8 text-center text-[9px] font-semibold tracking-[0.16em] text-neutral-600 sm:flex-row sm:text-left">

          <p>
            © 2026 AI CREDIT INTELLIGENCE
          </p>

          <p>
            POWERED BY NEXT.JS · FASTAPI · XGBOOST
          </p>

        </footer>

      </div>
    </main>
  );
}
