/**
 * パッドやキーで項目を選ぶためのカーソル。
 * 画面を作り直しても、同じ並び順の位置にカーソルが残る。
 */
export class MenuCursor {
  private index = 0;
  private visible = false;

  constructor(private readonly items: () => HTMLElement[]) {
    // 指やマウスで操作し始めたら枠を消す
    window.addEventListener('pointerdown', () => {
      this.visible = false;
      this.paint();
    });
  }

  get current(): HTMLElement | undefined {
    return this.items()[this.index];
  }

  /** 画面が切り替わったときに、最初に選んでおく項目を指定する */
  reset(initial: (item: HTMLElement) => boolean): void {
    this.index = Math.max(0, this.items().findIndex(initial));
    this.paint();
  }

  move(dir: number): void {
    const n = this.items().length;
    if (n === 0) return;
    // 枠が出ていないときは、まず今の位置を見せる
    if (this.visible) this.index = (this.index + dir + n) % n;
    this.visible = true;
    this.paint();
    this.current?.scrollIntoView({ block: 'nearest' });
  }

  show(): void {
    this.visible = true;
    this.paint();
  }

  paint(): void {
    const items = this.items();
    this.index = Math.min(this.index, Math.max(0, items.length - 1));
    document.querySelectorAll('.cursor').forEach((e) => e.classList.remove('cursor'));
    if (this.visible) items[this.index]?.classList.add('cursor');
  }
}
