import type { OpenCvModule } from './opencv.d.js';
import { OPENCV_JS_URL, waitForOpenCv } from './opencv-loader.js';

export async function loadOpenCvInWorker(): Promise<OpenCvModule | null> {
  const scope = self as DedicatedWorkerGlobalScope & { cv?: OpenCvModule };
  if (!scope.cv) {
    try {
      scope.importScripts(OPENCV_JS_URL);
    } catch (error) {
      console.warn('[JanCame] OpenCV.js worker importScripts failed', error);
      return null;
    }
  }
  return waitForOpenCv(scope);
}
