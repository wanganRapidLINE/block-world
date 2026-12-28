/**
 * ループ曲の再生。<audio> では曲の終わりを検知してから戻るまでに無音の間ができるので、
 * Web Audio でサンプル単位にループさせる。
 * AudioContext は鳴らすときに初めて作る（Android で他の音楽アプリを止めないため）。
 */
export class LoopPlayer {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private volume = 0.6;
  /** 読み込み中に別の曲や停止が指示されたら、古い読み込みは捨てる */
  private token = 0;
  /** 読み込み済み（または読み込み中）の曲。展開後の音声は大きいので1曲だけ持つ */
  private cache: { url: string; buffer: Promise<AudioBuffer> } | null = null;
  /** 音がすぐに出せないときの通知 */
  onNotice: ((notice: 'loading' | 'blocked') => void) | null = null;

  /**
   * 曲を先に読み込んでおく。ゲーム開始の瞬間に読み込むと、回線が遅いときにしばらく無音になる。
   * 展開には OfflineAudioContext を使う（音を出す準備をしないので、他の音楽アプリを止めない）
   */
  preload(url: string): Promise<AudioBuffer> {
    if (this.cache?.url === url) return this.cache.buffer;
    const buffer = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`BGM ${res.status}`);
      return new OfflineAudioContext(1, 1, 48000).decodeAudioData(await res.arrayBuffer());
    })();
    const entry = { url, buffer };
    this.cache = entry;
    // 失敗したら、次に鳴らすときに読み直す
    buffer.catch(() => {
      if (this.cache === entry) this.cache = null;
    });
    return buffer;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.gain) this.gain.gain.value = volume;
  }

  /** 曲を頭から鳴らし、終わりまで来たら loopStart（秒）へ戻る */
  async play(url: string, loopStart: number): Promise<void> {
    this.stop();
    const token = this.token;
    const ctx = (this.ctx ??= new AudioContext());
    void ctx.resume().catch(() => {});
    // 少し待っても鳴らせない状態なら、理由を知らせる
    const notice = window.setTimeout(() => {
      if (token !== this.token) return;
      if (!this.source) this.onNotice?.('loading');
      else if (ctx.state !== 'running') this.onNotice?.('blocked');
    }, 700);
    try {
      const buffer = await this.preload(url);
      if (token !== this.token) return;
      const gain = ctx.createGain();
      gain.gain.value = this.volume;
      gain.connect(ctx.destination);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loopStart;
      source.loopEnd = buffer.duration;
      source.connect(gain);
      source.start();
      this.source = source;
      this.gain = gain;
      // 読み込みを待った場合は、上の確認のあとで鳴らし始めるのでここでも確かめる
      if (ctx.state === 'suspended') window.setTimeout(() => {
        if (token === this.token && ctx.state !== 'running') this.onNotice?.('blocked');
      }, 700);
    } catch {
      window.clearTimeout(notice);
      // 読めない・再生できないときは無音のままゲームを続ける
    }
  }

  pause(): void {
    void this.ctx?.suspend().catch(() => {});
  }

  resume(): void {
    void this.ctx?.resume().catch(() => {});
  }

  fadeOut(ms: number): void {
    if (!this.ctx || !this.gain || !this.source) {
      this.stop();
      return;
    }
    const end = this.ctx.currentTime + ms / 1000;
    this.gain.gain.setValueAtTime(this.gain.gain.value, this.ctx.currentTime);
    this.gain.gain.linearRampToValueAtTime(0, end);
    this.source.stop(end);
  }

  stop(): void {
    this.token++;
    this.source?.stop();
    this.source?.disconnect();
    this.gain?.disconnect();
    this.source = null;
    this.gain = null;
  }

  /** BGM を OFF にしたとき。音声の出力そのものを手放す */
  close(): void {
    this.stop();
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
