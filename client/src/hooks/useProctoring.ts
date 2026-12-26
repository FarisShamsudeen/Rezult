import { useState, useEffect, useRef, useCallback } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export const MAX_PROCTORING_STRIKES = 10;
const LOOK_AWAY_MS = 3000;
const SAMPLE_INTERVAL_MS = 250;
const HEAD_YAW_THRESHOLD_DEG = 24;
const HEAD_PITCH_THRESHOLD_DEG = 22;
const EYE_GAZE_HORIZONTAL_THRESHOLD = 0.5;
const EYE_GAZE_UP_THRESHOLD = 0.55;
const EYE_GAZE_DOWN_THRESHOLD = 0.62;

interface UseProctoringOptions {
  cameraEnabled: boolean;
  proctoringActive: boolean;
  onMaxStrikes: (strikes: number, violations: string[]) => void;
}

export function useProctoring({ cameraEnabled, proctoringActive, onMaxStrikes }: UseProctoringOptions) {
  const [strikes, setStrikes] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [violations, setViolations] = useState<string[]>([]);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [cameraStatus, setCameraStatus] = useState<'initializing' | 'active' | 'denied' | 'unsupported'>('initializing');
  const [faceStatus, setFaceStatus] = useState<'centered' | 'away' | 'multiple'>('centered');
  const [lookAwayMs, setLookAwayMs] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cameraRetryCount, setCameraRetryCount] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strikesRef = useRef(0);
  const violationsRef = useRef<string[]>([]);
  const lastFocusStrikeRef = useRef(0);
  const lastInputStrikeRef = useRef(0);
  const lastCameraStrikeRef = useRef(0);
  const awaySinceRef = useRef<number | null>(null);
  const terminatedRef = useRef(false);
  const proctoringActiveRef = useRef(proctoringActive);
  proctoringActiveRef.current = proctoringActive;
  const onMaxStrikesRef = useRef(onMaxStrikes);
  onMaxStrikesRef.current = onMaxStrikes;

  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  const retryCamera = useCallback(() => {
    setCameraStatus('initializing');
    setCameraRetryCount((c) => c + 1);
  }, []);

  const addStrike = useCallback((reason: string, isTabSwitch = false) => {
    if (terminatedRef.current) return;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const entry = `[${timestamp}] ${reason}`;
    const nextStrikes = strikesRef.current + 1;
    strikesRef.current = nextStrikes;
    const nextViolations = [...violationsRef.current, entry];
    violationsRef.current = nextViolations;

    setStrikes(nextStrikes);
    setViolations(nextViolations);
    if (isTabSwitch) {
      setTabSwitches((prev) => prev + 1);
    }
    setWarningMessage(`Strike ${nextStrikes}/${MAX_PROCTORING_STRIKES}: ${reason}`);

    if (nextStrikes >= MAX_PROCTORING_STRIKES && !terminatedRef.current) {
      terminatedRef.current = true;
      onMaxStrikesRef.current(nextStrikes, nextViolations);
    }
  }, []);

  const enterFullscreen = useCallback(async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // iOS Safari or blocked fullscreen request
    }
  }, []);

  // 1. Camera initialization + 3-second look-away / face-presence monitor (Laptop & Mobile front camera)
  useEffect(() => {
    if (!cameraEnabled) return;
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('unsupported');
        return;
      }

      let faceLandmarker: FaceLandmarker | null = null;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('active');

        try {
          const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
          if (!cancelled) {
            const landmarkerOptions = {
              baseOptions: {
                modelAssetPath: '/mediapipe/face_landmarker.task',
                delegate: 'GPU' as const,
              },
              runningMode: 'VIDEO' as const,
              numFaces: 3,
              outputFaceBlendshapes: true,
              outputFacialTransformationMatrixes: true,
              minFaceDetectionConfidence: 0.45,
              minFacePresenceConfidence: 0.45,
              minTrackingConfidence: 0.45,
            };
            try {
              faceLandmarker = await FaceLandmarker.createFromOptions(vision, landmarkerOptions);
            } catch {
              faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
                ...landmarkerOptions,
                baseOptions: { ...landmarkerOptions.baseOptions, delegate: 'CPU' },
              });
            }
          }
        } catch {
          faceLandmarker = null;
        }

        if (cancelled) {
          faceLandmarker?.close();
          return;
        }

        const FaceDetectorCtor = !faceLandmarker ? (window as any).FaceDetector : null;
        const faceDetector = FaceDetectorCtor ? new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 3 }) : null;

        if (!faceLandmarker && !faceDetector && !canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
          canvasRef.current.width = 64;
          canvasRef.current.height = 48;
        }

        let lastVideoTime = -1;
        let lastDetectTimestamp = 0;
        let awayReason = 'Looked away / face not visible for 3s';

        // Adaptive baseline for pixel fallback only if both FaceLandmarker & FaceDetector are unavailable
        let baselineSamples = 0;
        let baselineSkinRatio = 0;
        let baselineCenterLuma = 0;

        intervalId = setInterval(async () => {
          const video = videoRef.current;
          if (!video || video.readyState < 2 || video.videoWidth === 0 || terminatedRef.current) return;

          let status: 'centered' | 'away' | 'multiple' = 'centered';

          if (faceLandmarker) {
            try {
              const nowMs = Math.max(performance.now(), lastDetectTimestamp + 1);
              if (video.currentTime !== lastVideoTime) {
                lastVideoTime = video.currentTime;
                lastDetectTimestamp = nowMs;
                const result = faceLandmarker.detectForVideo(video, nowMs);
                const faces = result.faceLandmarks;

                if (!faces || faces.length === 0) {
                  status = 'away';
                  awayReason = 'Face not visible in camera for 3s';
                } else if (faces.length > 1) {
                  status = 'multiple';
                } else {
                  const landmarks = faces[0];
                  // Nose tip (1) or bounding box center check
                  let minX = 1, maxX = 0, minY = 1, maxY = 0;
                  for (const pt of landmarks) {
                    if (pt.x < minX) minX = pt.x;
                    if (pt.x > maxX) maxX = pt.x;
                    if (pt.y < minY) minY = pt.y;
                    if (pt.y > maxY) maxY = pt.y;
                  }
                  const cx = (minX + maxX) / 2;
                  const cy = (minY + maxY) / 2;

                  let headTurned = false;
                  const matrix = result.facialTransformationMatrixes?.[0]?.data;
                  if (matrix && matrix.length >= 11) {
                    // Column-major 4x4 rotation matrix: forward Z-axis is (m[8], m[9], m[10])
                    const r02 = matrix[8];
                    const r12 = matrix[9];
                    const r22 = matrix[10];
                    const yawDeg = Math.atan2(r02, r22) * (180 / Math.PI);
                    const pitchDeg = Math.atan2(-r12, Math.hypot(r02, r22)) * (180 / Math.PI);
                    if (Math.abs(yawDeg) > HEAD_YAW_THRESHOLD_DEG || Math.abs(pitchDeg) > HEAD_PITCH_THRESHOLD_DEG) {
                      headTurned = true;
                    }
                  }

                  let eyesOffscreen = false;
                  const categories = result.faceBlendshapes?.[0]?.categories;
                  if (categories && categories.length > 0) {
                    const scores: Record<string, number> = {};
                    for (const c of categories) {
                      scores[c.categoryName] = c.score;
                    }
                    const lookLeft = ((scores.eyeLookOutLeft ?? 0) + (scores.eyeLookInRight ?? 0)) / 2;
                    const lookRight = ((scores.eyeLookOutRight ?? 0) + (scores.eyeLookInLeft ?? 0)) / 2;
                    const lookUp = ((scores.eyeLookUpLeft ?? 0) + (scores.eyeLookUpRight ?? 0)) / 2;
                    const lookDown = ((scores.eyeLookDownLeft ?? 0) + (scores.eyeLookDownRight ?? 0)) / 2;

                    if (
                      lookLeft > EYE_GAZE_HORIZONTAL_THRESHOLD ||
                      lookRight > EYE_GAZE_HORIZONTAL_THRESHOLD ||
                      lookUp > EYE_GAZE_UP_THRESHOLD ||
                      lookDown > EYE_GAZE_DOWN_THRESHOLD
                    ) {
                      eyesOffscreen = true;
                    }
                  }

                  if (cx < 0.12 || cx > 0.88 || cy < 0.1 || cy > 0.9 || headTurned || eyesOffscreen) {
                    status = 'away';
                    awayReason = headTurned || eyesOffscreen
                      ? 'Looked away (head/eyes off-screen) for 3s'
                      : 'Face moved out of camera frame for 3s';
                  }
                }
              }
            } catch {
              status = 'centered';
            }
          } else if (faceDetector) {
            try {
              const faces = await faceDetector.detect(video);
              if (!faces || faces.length === 0) {
                status = 'away';
                awayReason = 'Face not visible in camera for 3s';
              } else if (faces.length > 1) {
                status = 'multiple';
              } else {
                const box = faces[0].boundingBox;
                const vw = video.videoWidth || 320;
                const vh = video.videoHeight || 240;
                const cx = (box.x + box.width / 2) / vw;
                const cy = (box.y + box.height / 2) / vh;
                if (cx < 0.12 || cx > 0.88 || cy < 0.1 || cy > 0.9) {
                  status = 'away';
                  awayReason = 'Face moved out of camera frame for 3s';
                }
              }
            } catch {
              status = 'centered';
            }
          } else if (canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, 64, 48);
              const data = ctx.getImageData(14, 6, 36, 36).data;
              let skinLikePixels = 0;
              let lumaSum = 0;
              const total = data.length / 4;

              for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                const y = 0.299 * r + 0.587 * g + 0.114 * b;
                const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
                const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
                lumaSum += y;
                if (y > 25 && cb >= 72 && cb <= 138 && cr >= 126 && cr <= 185) {
                  skinLikePixels++;
                }
              }

              const skinRatio = skinLikePixels / total;
              const centerLuma = lumaSum / total;

              if (baselineSamples < 6) {
                baselineSamples++;
                baselineSkinRatio = ((baselineSkinRatio * (baselineSamples - 1)) + skinRatio) / baselineSamples;
                baselineCenterLuma = ((baselineCenterLuma * (baselineSamples - 1)) + centerLuma) / baselineSamples;
                status = 'centered';
              } else {
                const skinDropped = skinRatio < Math.max(0.02, baselineSkinRatio * 0.25);
                const lumaShifted = Math.abs(centerLuma - baselineCenterLuma) > 22;
                if (skinDropped && lumaShifted) {
                  status = 'away';
                  awayReason = 'Looked away / face not visible for 3s';
                }
              }
            }
          }

          setFaceStatus(status);

          if (!proctoringActiveRef.current) {
            awaySinceRef.current = null;
            setLookAwayMs(0);
            return;
          }

          const now = Date.now();
          if (status === 'away' || status === 'multiple') {
            if (awaySinceRef.current === null) {
              awaySinceRef.current = now;
            }
            const elapsed = now - awaySinceRef.current;
            setLookAwayMs(elapsed);

            if (elapsed >= LOOK_AWAY_MS && now - lastCameraStrikeRef.current > 2500) {
              lastCameraStrikeRef.current = now;
              awaySinceRef.current = now;
              setLookAwayMs(0);
              addStrike(
                status === 'multiple'
                  ? 'Multiple faces detected in camera for 3s'
                  : awayReason
              );
            }
          } else {
            awaySinceRef.current = null;
            setLookAwayMs(0);
          }
        }, SAMPLE_INTERVAL_MS);
      } catch {
        setCameraStatus('denied');
      }

      return () => {
        faceLandmarker?.close();
      };
    };

    let cleanupLandmarker: (() => void) | undefined;
    startCamera().then((fn) => {
      cleanupLandmarker = fn;
    });

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      cleanupLandmarker?.();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraEnabled, cameraRetryCount, addStrike]);

  // 2. Tab switch, window blur, fullscreen exit, and copy/paste/devtools prevention (Laptop & Mobile)
  useEffect(() => {
    if (!proctoringActive) return;

    const recordFocusViolation = (reason: string, isTab = false) => {
      const now = Date.now();
      if (now - lastFocusStrikeRef.current < 1500) return;
      lastFocusStrikeRef.current = now;
      addStrike(reason, isTab);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        recordFocusViolation('Switched browser tab or app', true);
      }
    };

    const handleBlur = () => {
      recordFocusViolation('Window lost focus / split-screen detected', true);
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen((wasActive) => {
        if (wasActive && !active) {
          recordFocusViolation('Exited fullscreen mode');
        }
        return active;
      });
    };

    const recordBlockedInput = (reason: string) => {
      const now = Date.now();
      if (now - lastInputStrikeRef.current < 2000) return;
      lastInputStrikeRef.current = now;
      addStrike(reason);
    };

    const preventClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      recordBlockedInput('Attempted copy/cut/paste');
    };

    const preventContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        (ctrlOrMeta && ['c', 'v', 'x', 'u'].includes(key))
      ) {
        e.preventDefault();
        recordBlockedInput(`Blocked shortcut (${ctrlOrMeta ? 'Ctrl+' : ''}${e.key.toUpperCase()})`);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('copy', preventClipboard);
    document.addEventListener('cut', preventClipboard);
    document.addEventListener('paste', preventClipboard);
    document.addEventListener('contextmenu', preventContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('copy', preventClipboard);
      document.removeEventListener('cut', preventClipboard);
      document.removeEventListener('paste', preventClipboard);
      document.removeEventListener('contextmenu', preventContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [proctoringActive, addStrike]);

  return {
    videoRef: attachVideo,
    strikes,
    maxStrikes: MAX_PROCTORING_STRIKES,
    tabSwitches,
    violations,
    warningMessage,
    dismissWarning: () => setWarningMessage(null),
    cameraStatus,
    retryCamera,
    faceStatus,
    lookAwayMs,
    isFullscreen,
    enterFullscreen,
  };
}
