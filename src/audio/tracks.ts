/** BGMの曲の情報（ファイル名ごと） */
export interface TrackInfo {
  /** 画面に出す曲名 */
  title: string;
  /**
   * 指定した曲は次の曲へ移らずにループする。値は曲の終わりから戻る位置（秒）。
   * 省略した曲は、終わったら次の（ループしない）曲へ進む
   */
  loopStart?: number;
}

/** 打ち込みのフレーム数を秒にする */
const frames = (n: number) => n / 60.0988;

export const TRACK_INFO: Record<string, TrackInfo> = {
  '01-one_more_credit': { title: 'もう1クレジット' },
  '02-final_lap_glory': { title: '最終ラップの栄光' },
  '03-badinerie': { title: 'バディネリ', loopStart: 0 },
  '04-marche_militaire': { title: '軍隊行進曲', loopStart: frames(384) },
  '05-ievan_polkka': { title: 'Ievan polkka', loopStart: frames(224) },
  '06-little_fugue': { title: '小フーガ ト短調', loopStart: 0 },
  '07-ode_to_joy': { title: '歓喜の歌', loopStart: frames(384) },
};

/** 1曲が終わったあとに流す曲の番号。ループ曲は同じ曲、それ以外は次のループしない曲 */
export function nextIndex(tracks: readonly TrackInfo[], index: number): number {
  if (tracks[index].loopStart !== undefined) return index;
  for (let step = 1; step < tracks.length; step++) {
    const i = (index + step) % tracks.length;
    if (tracks[i].loopStart === undefined) return i;
  }
  return index;
}
