import { describe, expect, it } from 'vitest';
import { nextIndex, TRACK_INFO } from '../src/audio/tracks';

const tracks = Object.values(TRACK_INFO);
const titles = (i: number) => tracks[nextIndex(tracks, i)].title;

describe('BGM の曲送り', () => {
  it('ループしない2曲は交互に流れる', () => {
    expect(titles(0)).toBe('最終ラップの栄光');
    expect(titles(1)).toBe('もう1クレジット');
  });

  it('ループ曲は次の曲へ移らない', () => {
    for (let i = 2; i < tracks.length; i++) expect(nextIndex(tracks, i)).toBe(i);
  });
});
