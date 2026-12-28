import { beforeAll, describe, expect, it, vi } from 'vitest';

/** <audio> の代わり。曲が終わった通知は finish() で起こす */
class FakeAudio {
  static last: FakeAudio;
  preload = '';
  src = '';
  volume = 1;
  currentTime = 0;
  paused = true;
  private onEnded = () => {};
  constructor() {
    FakeAudio.last = this;
  }
  addEventListener(_type: string, handler: () => void): void {
    this.onEnded = handler;
  }
  play(): Promise<void> {
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
  finish(): void {
    this.paused = true;
    this.onEnded();
  }
}

let Bgm: typeof import('../src/audio/bgm').Bgm;

beforeAll(async () => {
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('window', { addEventListener() {}, setInterval, clearInterval, setTimeout });
  ({ Bgm } = await import('../src/audio/bgm'));
});

function playing(id: string) {
  const bgm = new Bgm();
  bgm.select(id);
  bgm.start();
  return { bgm, audio: FakeAudio.last };
}

describe('BGM の停止', () => {
  it('プレイ中に曲が終わると次の曲が鳴る', () => {
    const { audio } = playing('01-one_more_credit');
    const first = audio.src;
    audio.finish();
    expect(audio.src).not.toBe(first);
    expect(audio.paused).toBe(false);
  });

  for (const id of ['01-one_more_credit', '02-final_lap_glory']) {
    it(`${id}: フェードアウト中に曲が終わっても、次の曲を始めない`, () => {
      const { bgm, audio } = playing(id);
      bgm.stop();
      audio.finish();
      expect(audio.paused).toBe(true);
    });
  }

  it('ポーズと同時に曲が終わっても、鳴り出さない', () => {
    const { bgm, audio } = playing('01-one_more_credit');
    bgm.pause();
    audio.finish();
    expect(audio.paused).toBe(true);
  });
});
