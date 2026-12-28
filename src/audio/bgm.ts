import { LoopPlayer } from './loopPlayer';
import { nextIndex, TRACK_INFO, type TrackInfo } from './tracks';

// bgm/ フォルダの mp3・ogg をファイル名順に並べる。曲名とループの指定は tracks.ts
const TRACKS: (TrackInfo & { id: string; url: string })[] = Object.entries(
  import.meta.glob<string>('../../bgm/*.{mp3,ogg}', { eager: true, query: '?url', import: 'default' }),
)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => {
    const id = path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.'));
    return { id, url, ...(TRACK_INFO[id] ?? { title: id }) };
  });

/** タイトル画面の曲選択に使う一覧 */
export const BGM_TRACKS: readonly { id: string; title: string }[] = TRACKS;

const FADE_OUT_MS = 800;

/**
 * BGM再生。ループ指定のない曲は終わったら次の曲へ進み、指定のある曲はその曲を繰り返す。
 */
export class Bgm {
  private readonly audio = new Audio();
  private readonly looper = new LoopPlayer();
  private index = -1;
  private selected = 0;
  private volume = 0.6;
  private fadeTimer = 0;
  /** ゲーム側が音楽を鳴らしたい状態か（プレイ中なら true） */
  private wantPlaying = false;
  /**
   * 設定の「BGMを流す」。OFFのときは play() を一切呼ばない。
   * Android ではページが音を鳴らすと、裏で流している音楽アプリが止まってしまうため
   */
  private enabled = true;

  constructor() {
    this.audio.preload = 'auto';
    // <audio> で流すのはループしない曲だけなので、終わったら次の曲へ。
    // ただし、フェードアウト中（ゲームは終わっている）に曲が終わった場合は進まない
    this.audio.addEventListener('ended', () => {
      if (this.wantPlaying) this.playTrack(nextIndex(TRACKS, this.index));
    });
    // ブラウザは「画面のクリックやキー入力」の後でないと音を出させてくれない。
    // ゲームパッドのボタンだけで開始した場合に備え、次の操作で鳴らし直す
    const retry = () => {
      if (!this.wantPlaying) return;
      if (TRACKS[this.index]?.loopStart !== undefined) this.looper.resume();
      else if (this.audio.paused) this.tryPlay();
    };
    window.addEventListener('pointerdown', retry);
    window.addEventListener('keydown', retry);
  }

  /** 0〜100。0 で無音 */
  setVolume(percent: number): void {
    this.volume = Math.min(1, Math.max(0, percent / 100));
    if (!this.fadeTimer) this.audio.volume = this.volume;
    this.looper.setVolume(this.volume);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      this.clearFade();
      this.audio.pause();
      this.looper.close();
      this.loaded = -1;
    } else {
      this.preload();
      if (this.wantPlaying) this.tryPlay();
    }
  }

  /** ゲーム開始時に流す曲。知らない id（消した曲など）は先頭の曲にする */
  select(id: string): void {
    this.selected = Math.max(0, TRACKS.findIndex((t) => t.id === id));
    this.preload();
  }

  /** 音がすぐに出せないときの通知を受け取る */
  onNotice(handler: (notice: 'loading' | 'blocked') => void): void {
    this.looper.onNotice = handler;
  }

  private preload(): void {
    const track = TRACKS[this.selected];
    if (this.enabled && track?.loopStart !== undefined) void this.looper.preload(track.url).catch(() => {});
  }

  /** 新しいゲームの開始: 選んでいる曲を頭から流す */
  start(): void {
    this.playTrack(this.selected);
  }

  pause(): void {
    this.wantPlaying = false;
    this.audio.pause();
    this.looper.pause();
  }

  resume(): void {
    if (this.index < 0) return;
    this.wantPlaying = true;
    this.tryPlay();
  }

  /** ゲームオーバー: フェードアウトして止める */
  stop(): void {
    this.wantPlaying = false;
    this.loaded = -1;
    this.looper.fadeOut(FADE_OUT_MS);
    this.clearFade();
    const from = this.audio.volume;
    const started = performance.now();
    this.fadeTimer = window.setInterval(() => {
      const t = (performance.now() - started) / FADE_OUT_MS;
      if (t >= 1) {
        this.audio.pause();
        this.clearFade();
        return;
      }
      this.audio.volume = from * (1 - t);
    }, 50);
  }

  private playTrack(i: number): void {
    if (TRACKS.length === 0) return;
    this.clearFade();
    this.audio.pause();
    this.looper.stop();
    this.index = i % TRACKS.length;
    this.loaded = -1;
    this.wantPlaying = true;
    this.tryPlay();
  }

  /** 読み込み済みの曲番号（OFFのときは曲を読み込まないため、index とずれることがある） */
  private loaded = -1;

  private tryPlay(): void {
    if (!this.enabled || this.index < 0) return;
    const track = TRACKS[this.index];
    if (track.loopStart !== undefined) {
      if (this.loaded === this.index) this.looper.resume();
      else void this.looper.play(track.url, track.loopStart);
      this.loaded = this.index;
      return;
    }
    if (this.loaded !== this.index) {
      this.audio.src = track.url;
      this.audio.currentTime = 0;
      this.loaded = this.index;
    }
    // 再生を拒否されても（自動再生の制限）ゲームは続ける
    this.audio.play().catch(() => {});
  }

  private clearFade(): void {
    window.clearInterval(this.fadeTimer);
    this.fadeTimer = 0;
    this.audio.volume = this.volume;
  }
}
