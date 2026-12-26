import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Award,
  AlertTriangle,
  Save,
  UserCheck,
} from 'lucide-react';
import { assessmentService } from '../../services/assessment.service';

interface GradeInput {
  earnedMarks: number;
  feedback: string;
}

interface ParsedViolation {
  index: number;
  timestamp: string;
  trigger: string;
  category: string;
}

function parseViolationEntry(raw: string, index: number): ParsedViolation {
  const match = raw.match(/^\[([^\]]+)\]\s*(.+)$/);
  const timestamp = match ? match[1] : '—';
  const trigger = match ? match[2].trim() : raw.trim();
  const lower = trigger.toLowerCase();

  let category = 'Other';
  if (lower.includes('face') || lower.includes('look') || lower.includes('camera') || lower.includes('head') || lower.includes('eye')) {
    category = 'Camera / Gaze';
  } else if (lower.includes('tab') || lower.includes('focus') || lower.includes('split')) {
    category = 'Tab / Focus';
  } else if (lower.includes('fullscreen')) {
    category = 'Fullscreen';
  } else if (lower.includes('copy') || lower.includes('paste') || lower.includes('cut') || lower.includes('shortcut') || lower.includes('blocked')) {
    category = 'Input / Shortcut';
  }

  return { index: index + 1, timestamp, trigger, category };
}

export function RezulterSubmissionReview() {
  const { id, candidateId } = useParams<{ id: string; candidateId: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<any>(null);
  const [initialGrades, setInitialGrades] = useState<Record<string, GradeInput>>({});
  const [gradeInputs, setGradeInputs] = useState<Record<string, GradeInput>>({});
  const [savingGrades, setSavingGrades] = useState(false);
  const [autoGrading, setAutoGrading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadSubmission = useCallback(async () => {
    if (!id || !candidateId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await assessmentService.getSubmissionDetails(id, candidateId);
      const details = res.data;
      setSubmission(details);

      const initial: Record<string, GradeInput> = {};
      (details.answers || []).forEach((a: any) => {
        initial[a.questionId] = {
          earnedMarks: Number(a.earnedMarks ?? 0),
          feedback: a.feedback || '',
        };
      });
      setInitialGrades(initial);
      setGradeInputs(initial);
    } catch (err: any) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to load submission');
    } finally {
      setLoading(false);
    }
  }, [id, candidateId]);

  useEffect(() => {
    loadSubmission();
  }, [loadSubmission]);

  const hasEdits = useMemo(() => {
    const keys = Object.keys(gradeInputs);
    if (keys.length === 0) return false;
    return keys.some((qId) => {
      const curr = gradeInputs[qId];
      const init = initialGrades[qId];
      if (!init) return true;
      return Number(curr.earnedMarks || 0) !== Number(init.earnedMarks || 0) || (curr.feedback || '') !== (init.feedback || '');
    });
  }, [gradeInputs, initialGrades]);

  const parsedViolations = useMemo(() => {
    const list: string[] = submission?.proctoringViolations || [];
    return list.map((entry, idx) => parseViolationEntry(entry, idx));
  }, [submission?.proctoringViolations]);

  const liveTotalMarks = useMemo(() => {
    return Object.values(gradeInputs).reduce((sum, g) => sum + (Number(g.earnedMarks) || 0), 0);
  }, [gradeInputs]);

  const handleFinalizeGrades = async (mode: 'save' | 'verify') => {
    if (!id || !candidateId) return;
    if (mode === 'save' && !hasEdits) return;

    try {
      setSavingGrades(true);
      setStatusBanner(null);
      const grades = Object.entries(gradeInputs).map(([questionId, val]) => ({
        questionId,
        earnedMarks: Number(val.earnedMarks) || 0,
        feedback: val.feedback,
      }));
      await assessmentService.gradeSubmission(id, candidateId, grades);
      await loadSubmission();
      setStatusBanner(
        mode === 'verify'
          ? 'Human verification confirmed and final grade published.'
          : 'Edited grades saved, human-verified, and finalized.'
      );
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to finalize grade');
    } finally {
      setSavingGrades(false);
    }
  };

  const handleAutoEvaluateRag = async () => {
    if (!id || !candidateId) return;
    try {
      setAutoGrading(true);
      setStatusBanner(null);
      await assessmentService.autoEvaluateSubmission(id, candidateId);
      await loadSubmission();
      setStatusBanner('AI / RAG evaluation completed. Review the suggested scores and confirm human verification to finalize.');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to run AI/RAG evaluation');
    } finally {
      setAutoGrading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-white">
        <div className="w-10 h-10 border-4 border-[#00EBD5] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-white/50 text-sm">Loading student submission...</p>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-white p-6">
        <AlertTriangle className="w-12 h-12 text-red-400 mb-3" />
        <h2 className="text-xl font-bold mb-2">Unable to Load Submission</h2>
        <p className="text-white/60 text-sm mb-6">{error || 'Submission not found'}</p>
        <button
          onClick={() => navigate(`/assessments/${id}`)}
          className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-sm font-semibold flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Assessment
        </button>
      </div>
    );
  }

  const strikes = submission.proctoringStrikes ?? 0;
  const maxMarks = submission.totalPossibleMarks || 0;
  const livePercentage = maxMarks > 0 ? Math.round((liveTotalMarks / maxMarks) * 100) : 0;

  return (
    <div className="w-full h-full overflow-y-auto pr-1 sm:pr-4 pb-16 custom-scrollbar">
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-6">
        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={() => navigate(`/assessments/${id}`)}
            className="flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" /> Back to {submission.assessmentTitle}
          </button>

          <div className="flex items-center gap-2">
            {submission.humanVerified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="w-3.5 h-3.5" /> Human Verified
              </span>
            ) : submission.aiAutoGraded ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Sparkles className="w-3.5 h-3.5" /> AI Auto-Graded • Pending Human Verification
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white/10 text-white/70 border border-white/10">
                <Clock className="w-3.5 h-3.5" /> Pending Verification
              </span>
            )}
          </div>
        </div>

        {statusBanner && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusBanner}</span>
          </div>
        )}

        {/* Candidate Summary Header */}
        <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {submission.candidate.profileImage ? (
              <img
                src={submission.candidate.profileImage}
                alt={submission.candidate.name}
                className="w-14 h-14 rounded-2xl object-cover border border-[#00EBD5]/30 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#00EBD5]/20 to-[#0072FF]/20 border border-white/10 flex items-center justify-center text-lg font-extrabold text-[#00EBD5] shrink-0">
                {(submission.candidate.name || 'C').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <span className="text-xs uppercase font-bold tracking-wider text-[#00EBD5]">
                Student Submission Review
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                {submission.candidate.name}
              </h1>
              <p className="text-sm text-white/50 mt-0.5">
                {submission.candidate.email} • Submitted {new Date(submission.submittedAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#1A2328] border border-white/5 rounded-2xl px-4 py-3">
              <span className="text-[11px] uppercase font-bold text-white/40 block">Score</span>
              <span className="text-lg font-extrabold text-white">
                {liveTotalMarks} / {maxMarks}
              </span>
              <span className="text-xs text-[#00EBD5] font-bold ml-1.5">({livePercentage}%)</span>
            </div>

            <div className="bg-[#1A2328] border border-white/5 rounded-2xl px-4 py-3">
              <span className="text-[11px] uppercase font-bold text-white/40 block">Result Status</span>
              <span className={`text-lg font-extrabold ${
                submission.status === 'PASSED'
                  ? 'text-emerald-400'
                  : submission.status === 'FAILED'
                    ? 'text-red-400'
                    : 'text-amber-400'
              }`}>
                {submission.status}
              </span>
            </div>

            <div className="bg-[#1A2328] border border-white/5 rounded-2xl px-4 py-3">
              <span className="text-[11px] uppercase font-bold text-white/40 block">Time Spent</span>
              <span className="text-lg font-extrabold text-white">
                {Math.floor((submission.timeSpentSeconds || 0) / 60)}m {(submission.timeSpentSeconds || 0) % 60}s
              </span>
            </div>

            <div className="bg-[#1A2328] border border-white/5 rounded-2xl px-4 py-3">
              <span className="text-[11px] uppercase font-bold text-white/40 block">Strikes</span>
              <span className={`text-lg font-extrabold ${
                strikes >= 7 ? 'text-red-400' : strikes > 0 ? 'text-amber-300' : 'text-emerald-400'
              }`}>
                {strikes} / 10
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Proctoring Strikes & Violations Table */}
        <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className={`w-5 h-5 ${strikes > 0 ? 'text-red-400' : 'text-emerald-400'}`} />
              <div>
                <h2 className="text-lg font-bold text-white">Proctoring Strikes & Trigger Log</h2>
                <p className="text-xs text-white/50">
                  Detailed record of every integrity trigger detected during the student&apos;s attempt.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-3 py-1 rounded-full bg-white/5 text-white/70 border border-white/10">
                Tab Switches: {submission.tabSwitches ?? 0}
              </span>
              {submission.terminatedForProctoring && (
                <span className="px-3 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
                  Auto-Terminated (10/10 Strikes)
                </span>
              )}
            </div>
          </div>

          {parsedViolations.length === 0 ? (
            <div className="bg-[#1A2328] border border-white/5 rounded-2xl p-6 text-center text-sm text-white/50">
              No proctoring strikes were triggered during this assessment.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1A2328] border-b border-white/10 text-[11px] uppercase tracking-wider text-white/50">
                    <th className="py-3 px-4 w-16">Strike #</th>
                    <th className="py-3 px-4">Trigger / Violation</th>
                    <th className="py-3 px-4 w-40">Category</th>
                    <th className="py-3 px-4 w-36">Triggered At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-sm">
                  {parsedViolations.map((v) => (
                    <tr key={v.index} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-mono font-bold text-red-400">#{v.index}</td>
                      <td className="py-3 px-4 text-white font-medium">{v.trigger}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/5 text-white/70 border border-white/10">
                          {v.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-white/60">{v.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Question-by-Question Review & Grading */}
        <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-[#00EBD5]" /> Answers & Evaluation
              </h2>
              <p className="text-xs text-white/50">
                Review responses, adjust marks or feedback if needed, and confirm human verification.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {(submission.answers || []).map((ans: any, idx: number) => (
              <div key={ans.questionId} className="bg-[#1A2328] border border-white/5 rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-[#00EBD5]">
                    Q{idx + 1} • {ans.questionType.replace('_', ' ')}
                  </span>
                  <div className="flex items-center gap-3">
                    {ans.questionType === 'descriptive' && ans.isEvaluated && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#00EBD5]/10 text-[#00EBD5] border border-[#00EBD5]/20">
                        Similarity: {ans.similarityScore}%
                      </span>
                    )}
                    <span className="text-xs font-bold text-white/60">Max: {ans.maxMarks} pts</span>
                  </div>
                </div>

                <p className="text-white text-sm font-medium leading-relaxed">{ans.questionText}</p>

                <div className="bg-[#12181C] rounded-xl p-3.5 border border-white/5 text-sm text-white/85">
                  <span className="text-[11px] uppercase font-bold text-white/40 block mb-1">Candidate Answer</span>
                  {ans.questionType === 'mcq' && (ans.userMCQAnswer?.length ? ans.userMCQAnswer.join(', ') : '(No selection)')}
                  {ans.questionType === 'one_word' && (ans.userOneWordAnswer || '(No answer)')}
                  {ans.questionType === 'descriptive' && (
                    <p className="whitespace-pre-wrap">{ans.userDescriptiveAnswer || '(No response)'}</p>
                  )}
                </div>

                {ans.referenceAnswer && (
                  <div className="text-xs text-white/65 bg-black/20 rounded-xl p-3 border border-white/5">
                    <span className="font-bold text-[#00EBD5]">Reference Answer: </span>
                    {ans.referenceAnswer}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-white/5">
                  <div className="w-full sm:w-40">
                    <label className="block text-[10px] uppercase font-bold text-white/40 mb-1">
                      Marks (0 - {ans.maxMarks})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={ans.maxMarks}
                      value={gradeInputs[ans.questionId]?.earnedMarks ?? 0}
                      onChange={(e) =>
                        setGradeInputs((prev) => ({
                          ...prev,
                          [ans.questionId]: {
                            ...prev[ans.questionId],
                            earnedMarks: Math.max(0, Math.min(ans.maxMarks, Number(e.target.value) || 0)),
                          },
                        }))
                      }
                      className="w-full bg-[#12181C] border border-white/10 rounded-xl px-3 py-2 text-white text-sm font-bold focus:outline-none focus:border-[#00EBD5]"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] uppercase font-bold text-white/40 mb-1">Feedback</label>
                    <input
                      type="text"
                      value={gradeInputs[ans.questionId]?.feedback || ''}
                      onChange={(e) =>
                        setGradeInputs((prev) => ({
                          ...prev,
                          [ans.questionId]: {
                            ...prev[ans.questionId],
                            feedback: e.target.value,
                          },
                        }))
                      }
                      placeholder="Optional evaluator feedback..."
                      className="w-full bg-[#12181C] border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-[#00EBD5]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sticky Bottom Grading & Human Verification Bar */}
        <div className="sticky bottom-2 z-20 bg-[#0E1317]/95 backdrop-blur-md border border-white/10 rounded-2xl px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <button
              onClick={handleAutoEvaluateRag}
              disabled={autoGrading || savingGrades}
              className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {autoGrading ? 'Evaluating...' : 'AI / RAG Auto-Grade'}
            </button>
            <span className="text-xs text-white/50 hidden md:inline">
              {hasEdits
                ? 'Unsaved edits detected — click Save & Finalize Grade.'
                : submission.humanVerified
                  ? 'Grade is human-verified. Edit marks or feedback to make changes.'
                  : 'No edits made. Confirm human verification to finalize the current grades.'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!submission.humanVerified && !hasEdits && (
              <button
                onClick={() => handleFinalizeGrades('verify')}
                disabled={savingGrades || autoGrading}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {savingGrades ? 'Verifying...' : 'Confirm Human Verification & Finalize'}
              </button>
            )}

            {hasEdits && (
              <button
                onClick={() => handleFinalizeGrades('save')}
                disabled={savingGrades || autoGrading}
                className="px-6 py-2.5 rounded-xl bg-[#00EBD5] hover:brightness-110 text-black text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingGrades ? 'Saving...' : 'Save & Finalize Grade'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
