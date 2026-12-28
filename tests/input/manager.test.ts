/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it, vi } from 'vitest';
import { CameraError } from '../../src/camera/stream.js';
import { InputManager } from '../../src/input/manager.js';

async function pngFile(name: string): Promise<File> {
  const dataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z5+BAQAAAP//Aw4BqwAAAABJRU5ErkJggg==';
  const blob = await fetch(dataUrl).then((response) => response.blob());
  return new File([blob], name, { type: 'image/png' });
}

describe('InputManager', () => {
  it('starts in camera mode', () => {
    const video = document.createElement('video');
    const manager = new InputManager(video);
    expect(manager.getMode()).toBe('camera');
  });

  it('switches to image mode and clears camera stream usage', async () => {
    const video = document.createElement('video');
    const manager = new InputManager(video);
    manager.camera.setEnabled(false);

    const invalid = new File([new Uint8Array([1, 2, 3])], 'test.txt', {
      type: 'text/plain',
    });

    await expect(manager.loadImageFile(invalid)).rejects.toThrow('JPEG または PNG');
    expect(manager.getMode()).toBe('camera');
  });

  it('reports image mode after loading a valid image', async () => {
    const video = document.createElement('video');
    const manager = new InputManager(video);

    const file = await pngFile('hand.png');
    await manager.loadImageFile(file);

    expect(manager.getMode()).toBe('image');
    expect(manager.image.getFileName()).toBe('hand.png');
  });

  it('clears the selection even when the camera fails, then allows another image', async () => {
    const manager = new InputManager(document.createElement('video'));
    const changed = vi.fn();
    manager.onChange(changed);
    const error = new CameraError('カメラが見つかりませんでした。');
    vi.spyOn(manager.camera, 'restart').mockRejectedValueOnce(error).mockResolvedValueOnce();

    await manager.loadImageFile(await pngFile('first.png'));
    await expect(manager.clearImage()).rejects.toBe(error);
    expect(manager.getActiveSource()).toBe(manager.camera);
    expect(manager.image.getFileName()).toBeNull();
    expect(changed).toHaveBeenLastCalledWith('camera', null);

    await manager.loadImageFile(await pngFile('second.png'));
    expect(changed).toHaveBeenLastCalledWith('image', 'second.png');
    await manager.clearImage();
    expect(manager.camera.restart).toHaveBeenCalledTimes(2);
    expect(changed).toHaveBeenLastCalledWith('camera', null);
  });

  it('stops a late camera restart without replacing a newly selected image', async () => {
    const manager = new InputManager(document.createElement('video'));
    const changed = vi.fn();
    manager.onChange(changed);
    const restart = Promise.withResolvers<void>();
    vi.spyOn(manager.camera, 'restart').mockReturnValue(restart.promise);
    await manager.loadImageFile(await pngFile('first.png'));
    const clearing = manager.clearImage();
    expect(changed).toHaveBeenLastCalledWith('camera', null);

    await manager.loadImageFile(await pngFile('second.png'));
    const stop = vi.spyOn(manager.camera, 'stop');
    restart.resolve();
    await clearing;
    expect(stop).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenLastCalledWith('image', 'second.png');
  });

  it('returns to camera mode when image is cleared', async () => {
    const video = document.createElement('video');
    const manager = new InputManager(video);
    manager.camera.setEnabled(false);

    await manager.loadImageFile(await pngFile('hand.png'));
    await manager.clearImage();

    expect(manager.getMode()).toBe('camera');
  });
});
