import type { OpenCvModule } from './opencv.d.js';

export const OPENCV_JS_URL =
  'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.9.0-release.3/dist/opencv.js';
const LOAD_TIMEOUT_MS = 10_000;
let loadPromise: Promise<OpenCvModule | null> | null = null;

function isOpenCvReady(cv: unknown): cv is OpenCvModule {
  return typeof cv === 'object' && cv !== null && 'Mat' in cv && typeof cv.Mat === 'function';
}

export function waitForOpenCv(scope: { cv?: OpenCvModule }): Promise<OpenCvModule | null> {
  return new Promise((resolve) => {
    const deadline = Date.now() + LOAD_TIMEOUT_MS;
    const check = () => {
      const cv = scope.cv;
      if (isOpenCvReady(cv)) {
        // Emscripten の then は自身を返すため、Promise に渡す時だけ隠す。
        resolve(
          'then' in cv
            ? Object.defineProperty(Object.create(cv), 'then', { value: undefined })
            : cv,
        );
      } else if (Date.now() >= deadline) {
        resolve(null);
      } else {
        setTimeout(check, 100);
      }
    };
    if (scope.cv instanceof Promise) {
      scope.cv.then(
        (cv) => {
          scope.cv = cv;
        },
        () => resolve(null),
      );
    }
    check();
  });
}

export function loadOpenCv(onProgress?: (message: string) => void): Promise<OpenCvModule | null> {
  if (isOpenCvReady(window.cv)) return waitForOpenCv(window);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    onProgress?.('OpenCV.js を読み込み中…');
    const script = document.createElement('script');
    const finish = (cv: OpenCvModule | null, message: string) => {
      window.clearTimeout(timeoutId);
      script.onload = script.onerror = null;
      onProgress?.(message);
      resolve(cv);
    };
    const timeoutId = window.setTimeout(() => {
      finish(null, 'OpenCV.js をスキップ（輪郭検出なしで続行）');
    }, LOAD_TIMEOUT_MS);

    script.src = OPENCV_JS_URL;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onerror = () => finish(null, 'OpenCV.js 読み込み失敗（輪郭検出なしで続行）');
    script.onload = async () => {
      onProgress?.('OpenCV.js を初期化中…');
      const cv = await waitForOpenCv(window);
      if (script.onload)
        finish(cv, cv ? 'OpenCV.js 準備完了' : 'OpenCV.js 初期化失敗（輪郭検出なしで続行）');
    };
    document.head.appendChild(script);
  });
  return loadPromise;
}

export function getOpenCv(): OpenCvModule {
  if (!isOpenCvReady(window.cv)) throw new Error('OpenCV.js is not loaded');
  return window.cv;
}

export function isOpenCvLoaded(): boolean {
  return isOpenCvReady(window.cv);
}
