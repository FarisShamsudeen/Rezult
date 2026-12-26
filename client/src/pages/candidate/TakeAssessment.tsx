import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { assessmentService, type AssessmentForTakingResponse } from '../../services/assessment.service';
import { Clock, AlertTriangle, CheckCircle, ChevronLeft, ChevronRight, Send, ArrowLeft, Shield, ShieldAlert, Video, VideoOff, Maximize2, Eye, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { useProctoring } from '../../hooks/useProctoring';
import { ConfirmModal } from '../../components/modals/ConfirmModal';

export function TakeAssessment() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<AssessmentForTakingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Active question index
  const [currentIdx, setCurrentIdx] = useState(0);

  // Candidate answers: map of questionId -> answers
  const [answers, setAnswers] = useState<Record<string, {
    mcq: string[];
    oneWord: string;
    descriptive: string;
  }>>({});

  // Timer in seconds
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [examStarted, setExamStarted] = useState(false);
  const [agreedToProctoring, setAgreedToProctoring] = useState(false);
  const [isSubmitConfirmOpen, setIsSubmitConfirmOpen] = useState(false);
  const timerRef = useRef<any>(null);
  const submitLatestRef = useRef<(isAuto?: boolean, terminated?: boolean, strikeOverride?: number, violationsOverride?: string[]) => void>(() => {});

  const handleMaxStrikes = useCallback((finalStrikes: number, finalViolations: string[]) => {
    submitLatestRef.current(true, true, finalStrikes, finalViolations);
  }, []);

  const {
    videoRef,
    strikes,
    maxStrikes,
    tabSwitches,
    violations,
    warningMessage,
    dismissWarning,
    cameraStatus,
    retryCamera,
    faceStatus,
    lookAwayMs,
    isFullscreen,
    enterFullscreen,
  } = useProctoring({
    cameraEnabled: !loading && Boolean(data) && !submitting,
    proctoringActive: examStarted && !submitting,
    onMaxStrikes: handleMaxStrikes,
  });

  useEffect(() => {
    if (!id) return;

    const loadAssessment = async () => {
      try {
        setLoading(true);
        const res = await assessmentService.getForTaking(id);
        if (res.data.alreadySubmitted) {
          navigate(`/assessments/${id}/result`, { replace: true });
          return;
        }

        setData(res.data);
        const totalSeconds =
          typeof res.data.remainingSeconds === 'number'
            ? res.data.remainingSeconds
            : (res.data.assessment.durationInMinutes || 30) * 60;
        setTimeLeft(totalSeconds);

        // Pre-initialize answer state and restore any saved draft
        const initialAnswers: Record<string, { mcq: string[]; oneWord: string; descriptive: string }> = {};
        res.data.questions.forEach((q) => {
          initialAnswers[q._id] = { mcq: [], oneWord: '', descriptive: '' };
        });
        try {
          const savedDraft = localStorage.getItem(`exam_draft_${id}`);
          if (savedDraft) {
            const parsed = JSON.parse(savedDraft);
            Object.keys(initialAnswers).forEach((qId) => {
              if (parsed[qId]) {
                initialAnswers[qId] = { ...initialAnswers[qId], ...parsed[qId] };
              }
            });
          }
        } catch {
          // Ignore malformed draft
        }
        setAnswers(initialAnswers);
      } catch (err: any) {
        setError(err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to load assessment');
      } finally {
        setLoading(false);
      }
    };

    loadAssessment();
  }, [id, navigate]);

  // Persist in-progress answers so a page refresh does not lose work
  useEffect(() => {
    if (!id || loading || !data) return;
    try {
      localStorage.setItem(`exam_draft_${id}`, JSON.stringify(answers));
    } catch {
      // Ignore storage quota errors
    }
  }, [answers, id, loading, data]);

  // Timer Countdown (starts only after candidate passes camera check & clicks Start)
  useEffect(() => {
    if (loading || !data || !examStarted || timeLeft <= 0) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loading, data, examStarted]);

  const handleAutoSubmit = () => {
    handleSubmit(true);
  };

  const handleSelectMCQ = (qId: string, optText: string) => {
    setAnswers((prev) => {
      const currentMCQ = prev[qId]?.mcq || [];
      const isSelected = currentMCQ.includes(optText);
      const updatedMCQ = isSelected
        ? currentMCQ.filter((t) => t !== optText)
        : [...currentMCQ, optText];

      return {
        ...prev,
        [qId]: {
          ...prev[qId],
          mcq: updatedMCQ,
        },
      };
    });
  };

  const handleOneWordChange = (qId: string, val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        oneWord: val,
      },
    }));
  };

  const handleDescriptiveChange = (qId: string, val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        descriptive: val,
      },
    }));
  };

  const handleSubmit = async (
    isAuto = false,
    terminated = false,
    strikeOverride?: number,
    violationsOverride?: string[]
  ) => {
    if (!id || !data || submitting) return;

    if (!isAuto) {
      setIsSubmitConfirmOpen(true);
      return;
    }

    setIsSubmitConfirmOpen(false);

    try {
      setSubmitting(true);
      const payloadAnswers = data.questions.map((q) => {
        const ans = answers[q._id];
        return {
          questionId: q._id,
          questionType: q.questionType,
          userMCQAnswer: ans?.mcq || [],
          userOneWordAnswer: ans?.oneWord || undefined,
          userDescriptiveAnswer: ans?.descriptive || undefined,
        };
      });

      await assessmentService.submitAssessment(id, {
        answers: payloadAnswers,
        timeSpentSeconds: (data.assessment.durationInMinutes * 60) - timeLeft,
        tabSwitches,
        proctoringStrikes: strikeOverride ?? strikes,
        proctoringViolations: violationsOverride ?? violations,
        terminatedForProctoring: terminated,
      });

      localStorage.removeItem(`exam_draft_${id}`);
      navigate(`/assessments/${id}/result`, { replace: true });
    } catch (err: any) {
      alert(err.response?.data?.error || err.response?.data?.message || 'Failed to submit assessment. Please try again.');
      setSubmitting(false);
    }
  };

  submitLatestRef.current = handleSubmit;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-white">
        <div className="w-12 h-12 border-4 border-[#00EBD5] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-white/60 font-medium">Preparing test environment...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-white p-6">
        <AlertTriangle className="w-14 h-14 text-red-500 mb-4" />
        <h2 className="text-2xl font-bold mb-2">Error Loading Assessment</h2>
        <p className="text-white/60 mb-6 text-center max-w-md">{error || 'Unknown error occurred'}</p>
        <button
          onClick={() => navigate('/assessments')}
          className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Exams
        </button>
      </div>
    );
  }

  const canStartExam = cameraStatus === 'active' && faceStatus === 'centered' && agreedToProctoring;

  if (!examStarted) {
    return (
      <div className="w-full h-full overflow-y-auto pr-2 pb-12 custom-scrollbar">
        <div className="w-full max-w-4xl mx-auto py-4">
          <button
            onClick={() => navigate('/assessments')}
            className="flex items-center gap-2 text-white/60 hover:text-white transition-colors mb-6 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Assessments
          </button>

          <div className="bg-[#0A0D14] border border-white/10 rounded-[28px] p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#00EBD5]/10 text-[#00EBD5] border border-[#00EBD5]/30 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> Proctored Exam Check
              </span>
              <span className="text-xs text-white/50 font-medium">
                {data.questions.length} Questions • {data.assessment.durationInMinutes} Minutes
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">{data.assessment.title}</h1>
            <p className="text-sm text-white/60 mb-6">
              Before starting, verify your camera and review the proctoring rules below. The exam cannot begin without a working camera and your face centered in view.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Live Camera Verification */}
              <div className="bg-[#13111C] border border-white/10 rounded-2xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-[#00EBD5]" /> Camera Preview
                  </span>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    cameraStatus !== 'active'
                      ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                      : faceStatus === 'centered'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}>
                    {cameraStatus === 'initializing' && 'Starting Camera...'}
                    {cameraStatus === 'denied' && 'Camera Denied'}
                    {cameraStatus === 'unsupported' && 'Camera Unsupported'}
                    {cameraStatus === 'active' && faceStatus === 'centered' && 'Ready • Face Centered'}
                    {cameraStatus === 'active' && faceStatus === 'away' && 'Look at Camera'}
                    {cameraStatus === 'active' && faceStatus === 'multiple' && 'Multiple Faces'}
                  </span>
                </div>

                <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black/70 border border-white/10 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    autoPlay
                    className={`w-full h-full object-cover scale-x-[-1] transition-opacity ${
                      cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  {cameraStatus !== 'active' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                      <VideoOff className="w-8 h-8 text-red-400 mb-2" />
                      <p className="text-xs text-white/75 font-medium mb-3">
                        {cameraStatus === 'initializing'
                          ? 'Requesting camera permission...'
                          : 'Camera access is required to take this exam. Allow camera access in your browser and retry.'}
                      </p>
                      {(cameraStatus === 'denied' || cameraStatus === 'unsupported') && (
                        <button
                          type="button"
                          onClick={retryCamera}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#00EBD5] text-black text-xs font-bold hover:opacity-90 transition-opacity"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Retry Camera Access
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {cameraStatus === 'active' && faceStatus !== 'centered' && (
                  <p className="text-xs text-amber-300 mt-3">
                    {faceStatus === 'multiple'
                      ? 'Multiple faces detected. Ensure only you are visible in the camera frame.'
                      : 'Position your face in the center of the camera and look straight at the screen to unlock Start.'}
                  </p>
                )}
              </div>

              {/* Precautions & Proctoring Rules */}
              <div className="bg-[#13111C] border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#00EBD5]" /> Precautions & Rules
                  </h2>
                  <ul className="space-y-2.5 text-xs text-white/75 leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="text-[#00EBD5] font-bold">•</span>
                      <span><strong className="text-white">Camera Must Stay On:</strong> Your webcam must remain unobstructed throughout the entire assessment.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#00EBD5] font-bold">•</span>
                      <span><strong className="text-white">3-Second Look-Away Rule:</strong> Turning your head away, looking off-screen, leaving the frame, or having multiple faces for <strong>3 seconds</strong> triggers a strike.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#00EBD5] font-bold">•</span>
                      <span><strong className="text-white">10-Strike Auto-Termination:</strong> Reaching <strong>{maxStrikes} strikes</strong> immediately terminates and submits your exam as <strong>FAILED</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#00EBD5] font-bold">•</span>
                      <span><strong className="text-white">No Tab Switching or Blur:</strong> Switching tabs, minimizing, or using split-screen gives an immediate strike.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#00EBD5] font-bold">•</span>
                      <span><strong className="text-white">Fullscreen & Input Lock:</strong> Exiting fullscreen, copy/paste, right-click, and DevTools shortcuts are blocked and penalized.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <label className="flex items-start gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/10 cursor-pointer mb-6">
              <input
                type="checkbox"
                checked={agreedToProctoring}
                onChange={(e) => setAgreedToProctoring(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#00EBD5] rounded"
              />
              <span className="text-xs sm:text-sm text-white/80">
                I have read the precautions above. I understand that looking away, switching tabs, or disabling my camera will issue strikes and that <strong>{maxStrikes} strikes</strong> will terminate my assessment.
              </span>
            </label>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-white/50">
                {canStartExam
                  ? 'Camera verified and face centered. You are ready to begin.'
                  : 'Complete camera verification, center your face, and accept the rules to start.'}
              </p>
              <button
                type="button"
                disabled={!canStartExam}
                onClick={() => {
                  enterFullscreen();
                  setExamStarted(true);
                }}
                className={`w-full sm:w-auto px-8 py-3.5 rounded-full font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  canStartExam
                    ? 'bg-gradient-to-r from-[#00EBD5] to-[#00A3FF] text-black hover:shadow-[0_0_25px_rgba(0,235,213,0.4)]'
                    : 'bg-white/10 text-white/40 cursor-not-allowed'
                }`}
              >
                <Shield className="w-4 h-4" /> Start Proctored Assessment
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = data.questions[currentIdx];
  const isLastQuestion = currentIdx === data.questions.length - 1;
  const currentAnswer = answers[currentQ._id] || { mcq: [], oneWord: '', descriptive: '' };

  const isAnswered = (qId: string) => {
    const ans = answers[qId];
    if (!ans) return false;
    return ans.mcq.length > 0 || ans.oneWord.trim().length > 0 || ans.descriptive.trim().length > 0;
  };

  const answeredCount = Object.keys(answers).filter(isAnswered).length;

  return (
    <div className="w-full h-full overflow-y-auto pr-1 sm:pr-4 pb-12 custom-scrollbar select-none">
      <div className="w-full max-w-6xl mx-auto flex flex-col">
      {/* Proctoring Strike Alert Banner */}
      {(warningMessage || lookAwayMs >= 800) && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`border rounded-2xl p-4 mb-6 flex items-center justify-between ${
            strikes >= 7
              ? 'bg-red-500/20 border-red-500/50 text-red-200'
              : 'bg-amber-500/20 border-amber-500/50 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 shrink-0" />
            <span className="text-sm font-medium">
              {lookAwayMs >= 800
                ? `${faceStatus === 'multiple' ? 'Multiple faces detected!' : 'Look at the screen!'} Strike in ${Math.max(0.1, (3000 - lookAwayMs) / 1000).toFixed(1)}s`
                : warningMessage}
            </span>
          </div>
          {warningMessage && (
            <button
              onClick={dismissWarning}
              className="text-xs font-bold underline ml-4 hover:text-white"
            >
              Dismiss
            </button>
          )}
        </motion.div>
      )}

      {/* Top Header Bar */}
      <header className="bg-[#0A0D14] border border-white/5 rounded-[20px] sm:rounded-[24px] p-4 sm:p-5 mb-6 sm:mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-4">
          {/* Live Proctoring Camera Preview (Laptop & Mobile front camera) */}
          <div className="relative w-20 h-14 rounded-xl overflow-hidden bg-[#13111C] border border-white/10 shrink-0 flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              className={`w-full h-full object-cover scale-x-[-1] ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'}`}
            />
            {cameraStatus !== 'active' && (
              <VideoOff className="absolute w-5 h-5 text-white/40" />
            )}
            <span
              className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                cameraStatus !== 'active'
                  ? 'bg-amber-400'
                  : faceStatus === 'centered'
                    ? 'bg-emerald-400'
                    : 'bg-red-500 animate-ping'
              }`}
              title={`Camera: ${cameraStatus}`}
            />
          </div>

          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-[#00EBD5] flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" /> Proctored Assessment
            </span>
            <h1 className="text-xl lg:text-2xl font-bold text-white">{data.assessment.title}</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Strikes Counter */}
          <div className={`rounded-full px-4 py-2 text-xs font-bold border ${
            strikes >= 7
              ? 'bg-red-500/15 border-red-500/40 text-red-400'
              : strikes >= 4
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-[#13111C] border-white/10 text-white/80'
          }`}>
            Strikes: <span className="font-mono">{strikes}</span> / {maxStrikes}
          </div>

          {/* Fullscreen Button (Laptop & Android) */}
          {!isFullscreen && (
            <button
              type="button"
              onClick={enterFullscreen}
              className="bg-[#13111C] hover:bg-white/5 border border-white/10 rounded-full px-3.5 py-2 text-xs font-semibold text-white/80 flex items-center gap-1.5"
              title="Enter Fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#00EBD5]" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
          )}

          {/* Answered progress */}
          <div className="bg-[#13111C] border border-white/5 rounded-full px-4 py-2 text-xs font-semibold text-white/70">
            Answered: <span className="text-[#00EBD5]">{answeredCount}</span> / {data.questions.length}
          </div>

          {/* Countdown Clock */}
          <div className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-mono font-bold text-lg border transition-all ${
            timeLeft < 300 
              ? 'bg-red-500/10 text-red-400 border-red-500/40 animate-pulse'
              : 'bg-[#13111C] text-[#00EBD5] border-[#00EBD5]/30 shadow-[0_0_15px_rgba(0,235,213,0.15)]'
          }`}>
            <Clock className="w-5 h-5" />
            <span>{formatTimer(timeLeft)}</span>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Column: Active Question */}
        <div className="lg:col-span-3 flex flex-col">
          <div className="bg-[#0A0D14] border border-white/5 rounded-[32px] p-8 min-h-[460px] flex flex-col justify-between shadow-2xl relative">
            <div>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                <span className="text-sm font-semibold text-white/50">
                  Question <span className="text-white text-lg font-bold">{currentIdx + 1}</span> of {data.questions.length}
                </span>
                <span className="bg-[#13111C] border border-white/10 px-3 py-1 rounded-full text-xs font-bold text-white/80">
                  {currentQ.maxMarks} {currentQ.maxMarks === 1 ? 'Mark' : 'Marks'}
                </span>
              </div>

              <h2 className="text-xl font-medium text-white mb-8 leading-relaxed">
                {currentQ.questionText}
              </h2>

              {/* MCQ Options */}
              {currentQ.questionType === 'mcq' && currentQ.displayOptions && (
                <div className="flex flex-col gap-3 mb-6">
                  {currentQ.displayOptions.map((opt, i) => {
                    const isSelected = currentAnswer.mcq.includes(opt.optText);
                    const letter = String.fromCharCode(65 + i);

                    return (
                      <button
                        key={opt._id || i}
                        type="button"
                        onClick={() => handleSelectMCQ(currentQ._id, opt.optText)}
                        className={`w-full flex items-center gap-4 p-4 rounded-2xl border text-left transition-all ${
                          isSelected
                            ? 'bg-[#00EBD5]/10 border-[#00EBD5] shadow-[0_0_20px_rgba(0,235,213,0.2)]'
                            : 'bg-[#13111C] border-white/5 hover:border-white/20 text-white/90'
                        }`}
                      >
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 border ${
                          isSelected
                            ? 'bg-[#00EBD5] text-black border-[#00EBD5]'
                            : 'bg-white/5 text-white/60 border-white/10'
                        }`}>
                          {letter}
                        </span>
                        <span className="font-medium text-[15px]">{opt.optText}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* One Word Answer */}
              {currentQ.questionType === 'one_word' && (
                <div className="mb-6">
                  <label className="text-xs text-white/50 mb-2 block font-medium">Your Answer (Case-insensitive)</label>
                  <input
                    type="text"
                    value={currentAnswer.oneWord}
                    onChange={(e) => handleOneWordChange(currentQ._id, e.target.value)}
                    placeholder="Type your single-word or short answer here..."
                    className="w-full bg-[#13111C] border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#00EBD5] transition-colors font-medium"
                  />
                </div>
              )}

              {/* Descriptive Answer */}
              {currentQ.questionType === 'descriptive' && (
                <div className="mb-6">
                  <label className="text-xs text-white/50 mb-2 block font-medium">Your Detailed Explanation</label>
                  <textarea
                    rows={5}
                    value={currentAnswer.descriptive}
                    onChange={(e) => handleDescriptiveChange(currentQ._id, e.target.value)}
                    placeholder="Type your explanation or descriptive answer..."
                    className="w-full bg-[#13111C] border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#00EBD5] transition-colors font-medium"
                  />
                </div>
              )}
            </div>

            {/* Navigation Bottom Bar */}
            <div className="flex items-center justify-between pt-6 border-t border-white/5 mt-6">
              <button
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => i - 1)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 text-white font-medium hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-all"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

              {isLastQuestion ? (
                <button
                  disabled={submitting}
                  onClick={() => handleSubmit(false)}
                  className="flex items-center gap-2 px-7 py-2.5 rounded-full bg-gradient-to-r from-[#00EBD5] to-[#0072FF] text-black font-bold hover:shadow-[0_0_25px_rgba(0,235,213,0.4)] transition-all"
                >
                  <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : 'Submit Exam'}
                </button>
              ) : (
                <button
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black font-bold hover:bg-[#00EBD5] transition-all"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Question Palette & Submission */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          <div className="bg-[#0A0D14] border border-white/5 rounded-[32px] p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Question Palette</h3>
            <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-4 gap-2 mb-6">
              {data.questions.map((q, idx) => {
                const answered = isAnswered(q._id);
                const isCurrent = idx === currentIdx;

                return (
                  <button
                    key={q._id}
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-10 rounded-xl font-bold text-sm transition-all flex items-center justify-center border ${
                      isCurrent
                        ? 'border-[#00EBD5] text-[#00EBD5] bg-[#00EBD5]/10 shadow-[0_0_10px_rgba(0,235,213,0.3)]'
                        : answered
                        ? 'bg-gradient-to-br from-[#00EBD5] to-[#0072FF] text-black border-transparent'
                        : 'bg-[#13111C] border-white/5 text-white/50 hover:border-white/20'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 text-xs text-white/50 pt-4 border-t border-white/5">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-gradient-to-br from-[#00EBD5] to-[#0072FF]" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#00EBD5]/20 border border-[#00EBD5]" />
                <span>Current Question</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#13111C] border border-white/10" />
                <span>Unanswered</span>
              </div>
            </div>

            <button
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="w-full mt-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-4 h-4 text-[#00EBD5]" /> Finish & Submit
            </button>
          </div>
        </div>
      </div>
      </div>

      <ConfirmModal
        isOpen={isSubmitConfirmOpen}
        onClose={() => setIsSubmitConfirmOpen(false)}
        onConfirm={() => handleSubmit(true)}
        title="Submit Assessment?"
        message="Are you sure you want to finish and submit your assessment? You will not be able to change your answers afterward."
        confirmLabel="Submit"
        variant="primary"
        loading={submitting}
      />
    </div>
  );
}
