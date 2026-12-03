"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { applyQuizScore } from "@/lib/planner/mastery";
import { addDays } from "@/lib/planner/date";
import { makeId } from "@/lib/planner/storage";
import { FormDialog, primaryBtn, softBtn } from "./form";

export function QuizDialog({
  quizId,
  open,
  onOpenChange,
}: {
  quizId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, update, today } = usePlanner();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const quiz = data?.quizzes.find((item) => item.id === quizId) ?? null;
  const topic = data?.topics.find((item) => item.id === quiz?.topicId) ?? null;

  const score = useMemo(() => {
    if (!quiz) return { correct: 0, total: 0, accuracy: 0 };
    const correct = quiz.questions.filter((question) => answers[question.id] === question.answer).length;
    return { correct, total: quiz.questions.length, accuracy: quiz.questions.length ? correct / quiz.questions.length : 0 };
  }, [quiz, answers]);

  const close = () => {
    onOpenChange(false);
    setAnswers({});
    setSubmitted(false);
  };

  const submit = () => {
    if (!quiz || !topic) return;
    const correct = score.correct;
    const accuracy = score.accuracy;
    update((draft) => {
      const nextTopics = draft.topics.map((item) => (item.id === topic.id ? applyQuizScore(item, accuracy) : item));
      const remedialBlock =
        accuracy < 0.6
          ? [
              {
                id: makeId("block"),
                courseId: topic.courseId,
                topicId: topic.id,
                title: `Remediate: ${topic.title}`,
                date: addDays(today, 1),
                startMin: 18 * 60,
                durationMin: 45,
                kind: "remediation" as const,
              },
            ]
          : [];
      return {
        ...draft,
        topics: nextTopics,
        quizResults: [
          ...draft.quizResults,
          {
            id: makeId("result"),
            quizId: quiz.id,
            topicId: topic.id,
            courseId: topic.courseId,
            correct,
            total: quiz.questions.length,
            takenAt: new Date().toISOString(),
          },
        ],
        blocks: [...draft.blocks, ...remedialBlock],
      };
    });
    setSubmitted(true);
    if (accuracy >= 0.8) toast.success(`${correct}/${quiz.questions.length} — mastery advanced one stage.`);
    else if (accuracy >= 0.6) toast.success(`${correct}/${quiz.questions.length} — review the missed ideas.`);
    else toast.warning(`${correct}/${quiz.questions.length} — a remediation block was added for tomorrow.`);
  };

  if (!quiz || !topic) return null;
  const allAnswered = quiz.questions.every((question) => Boolean(answers[question.id]));

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Evening recall"
      description={`${topic.title} · week ${topic.week}. Five quick questions from this week's objectives.`}
      wide
      footer={
        submitted ? (
          <button type="button" className={primaryBtn} onClick={close}>Close and keep studying</button>
        ) : (
          <>
            <button type="button" className={softBtn} onClick={close}>Later</button>
            <button type="button" className={primaryBtn} onClick={submit} disabled={!allAnswered}>
              Check answers
            </button>
          </>
        )
      }
    >
      {!submitted ? (
        <p className="rounded-xl border border-trim/30 bg-paper-deep/50 px-3 py-2 text-[11px] text-ink-soft">
          Answer all five. Below 60% steps the topic back and schedules a 45-minute remediation block; 80% or higher advances its
          mastery stage.
        </p>
      ) : (
        <div className="rounded-xl border border-trim/40 bg-paper-deep/60 p-3">
          <p className="font-display text-lg text-ink">
            {score.correct} / {score.total} correct
          </p>
          <p className="text-[11px] text-ink-soft">
            {score.accuracy >= 0.8
              ? "Mastery advanced one stage and the quiz score is saved."
              : score.accuracy >= 0.6
                ? "Mastery held steady. Review the flagged answers before the next block."
                : "Mastery stepped back one stage. A remediation block is waiting tomorrow evening."}
          </p>
        </div>
      )}

      <ol className="space-y-3">
        {quiz.questions.map((question, index) => {
          const chosen = answers[question.id];
          const isCorrect = chosen === question.answer;
          return (
            <li key={question.id} className="rounded-xl border border-trim/30 bg-paper p-3">
              <p className="text-xs font-semibold leading-snug text-ink">
                {index + 1}. {question.prompt}
              </p>
              <div className="mt-2 grid gap-1.5">
                {question.options.map((option) => {
                  const selected = chosen === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={submitted}
                      aria-pressed={selected}
                      onClick={() => setAnswers((current) => ({ ...current, [question.id]: option }))}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition",
                        selected ? "border-trim-deep bg-butter/50 text-ink" : "border-trim/25 bg-paper hover:border-trim/60 hover:bg-butter/25",
                        submitted && option === question.answer && "border-[#7aa34a] bg-matcha/50",
                        submitted && selected && !isCorrect && "border-[#cf5a52] bg-strawberry/45",
                      )}
                    >
                      <span>{option}</span>
                      {submitted && option === question.answer ? <CheckCircle2 className="h-3.5 w-3.5 text-[#4e7130]" aria-hidden /> : null}
                      {submitted && selected && !isCorrect ? <XCircle className="h-3.5 w-3.5 text-[#a3453d]" aria-hidden /> : null}
                    </button>
                  );
                })}
              </div>
              {submitted && question.explanation ? (
                <p className="mt-1.5 flex items-start gap-1 text-[10px] text-ink-soft">
                  <RotateCcw className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                  {question.explanation}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </FormDialog>
  );
}
