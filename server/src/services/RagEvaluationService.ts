const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'on', 'and', 'a', 'an', 'to', 'for', 'with',
  'by', 'as', 'that', 'this', 'it', 'be', 'are', 'was', 'were', 'or', 'from',
  'can', 'will', 'should', 'would', 'could', 'which', 'what', 'when', 'where',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function computeCosineSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) || 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) || 0) + 1);

  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const [k, v] of freqA.entries()) {
    magA += v * v;
    if (freqB.has(k)) dot += v * (freqB.get(k) || 0);
  }
  for (const v of freqB.values()) magB += v * v;

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export interface RagEvaluationOutput {
  earnedMarks: number;
  similarityScore: number;
  feedback: string;
}

export class RagEvaluationService {
  async evaluateDescriptiveAnswer(params: {
    questionText: string;
    studentAnswer: string;
    referenceAnswer?: string;
    ragContext?: string;
    maxMarks: number;
    similarityThreshold?: number;
  }): Promise<RagEvaluationOutput> {
    const {
      questionText,
      studentAnswer,
      referenceAnswer = '',
      ragContext = '',
      maxMarks,
      similarityThreshold = 70,
    } = params;

    const trimmedStudent = studentAnswer.trim();
    if (!trimmedStudent) {
      return {
        earnedMarks: 0,
        similarityScore: 0,
        feedback: 'No answer was submitted.',
      };
    }

    const combinedReference = [referenceAnswer, ragContext].filter(Boolean).join(' ').trim();
    if (!combinedReference) {
      return {
        earnedMarks: 0,
        similarityScore: 0,
        feedback: 'No reference answer or RAG context configured for automated evaluation.',
      };
    }

    // Optional Gemini API evaluation when GEMINI_API_KEY is configured
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const prompt = `You are an exam evaluator. Grade the student's answer on a scale from 0 to ${maxMarks}.
Question: ${questionText}
Reference Answer / Rubric: ${referenceAnswer}
Additional Context: ${ragContext}
Student Answer: ${trimmedStudent}
Return ONLY valid JSON: {"similarityScore": <0-100>, "earnedMarks": <0-${maxMarks}>, "feedback": "<short constructive feedback>"}`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );

        if (res.ok) {
          const json = await res.json();
          const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            const sim = Math.max(0, Math.min(100, Math.round(Number(parsed.similarityScore) || 0)));
            const marks = Math.max(0, Math.min(maxMarks, Math.round(Number(parsed.earnedMarks) || 0)));
            return {
              similarityScore: sim,
              earnedMarks: marks,
              feedback: String(parsed.feedback || `Evaluated via AI (${sim}% match)`),
            };
          }
        }
      } catch {
        // Fall through to deterministic local RAG similarity scorer
      }
    }

    // Local deterministic semantic/concept similarity evaluation
    const refTokens = tokenize(combinedReference);
    const studentTokens = tokenize(trimmedStudent);
    const uniqueRef = Array.from(new Set(refTokens));
    const studentSet = new Set(studentTokens);

    const cosine = computeCosineSimilarity(refTokens, studentTokens);
    const keywordCoverage = uniqueRef.length > 0
      ? uniqueRef.filter((t) => studentSet.has(t)).length / uniqueRef.length
      : 0;

    const similarityScore = Math.min(100, Math.round((cosine * 0.55 + keywordCoverage * 0.45) * 100));
    const ratio = similarityScore >= similarityThreshold
      ? 1
      : Math.max(0, similarityScore / Math.max(1, similarityThreshold));
    const earnedMarks = Math.round(maxMarks * ratio);

    const missingConcepts = uniqueRef.filter((t) => !studentSet.has(t)).slice(0, 4);
    const feedback = similarityScore >= similarityThreshold
      ? `Strong alignment (${similarityScore}% similarity, meets ${similarityThreshold}% threshold).`
      : `Partial match (${similarityScore}% similarity vs ${similarityThreshold}% threshold).${
          missingConcepts.length > 0 ? ` Consider covering: ${missingConcepts.join(', ')}.` : ''
        }`;

    return {
      earnedMarks,
      similarityScore,
      feedback,
    };
  }
}
