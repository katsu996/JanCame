import { afterEach, expect, it, vi } from 'vitest';
import { loadOpenCv } from '../../src/recognition/opencv-loader.js';
import { loadOpenCvInWorker } from '../../src/recognition/opencv-worker-loader.js';
import { generateTileTemplates } from '../../src/recognition/templates.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

for (const load of [loadOpenCv, loadOpenCvInWorker]) {
  it(`${load.name} does not await the Emscripten module itself`, async () => {
    const then = vi.fn(() => {
      throw new Error('Resolving the module with itself would block the event loop');
    });
    const cv = Object.defineProperty({ Mat: class {} }, 'then', { value: then });
    vi.stubGlobal('window', { cv });
    vi.stubGlobal('self', { cv });
    expect((await load())?.Mat).toBe(cv.Mat);
    expect(then).not.toHaveBeenCalled();
  });
}

it('falls back when the worker runtime never becomes ready', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('self', { cv: {}, setTimeout, clearTimeout, importScripts: vi.fn() });
  const pending = loadOpenCvInWorker();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await pending).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});

it('can generate missing tile templates inside a worker without document', () => {
  vi.stubGlobal('document', undefined);
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return { fillRect() {}, strokeRect() {}, fillText() {} };
      }
    },
  );
  expect(generateTileTemplates()).toHaveLength(34);
});
