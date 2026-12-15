import { Directive, ElementRef, HostListener } from '@angular/core';

/**
 * Gắn lên khung chứa form: nút Enter/"Tiếp" trên bàn phím nhảy sang ô gõ kế tiếp.
 * Bỏ qua ô readonly/disabled/ẩn và ô có `data-skip-next` (ô mở danh sách chọn khi focus).
 * Ô cuối: ẩn bàn phím. Textarea giữ Enter để xuống dòng.
 */
@Directive({
  selector: '[appEnterNext]'
})
export class EnterNextDirective {

  constructor(private el: ElementRef<HTMLElement>) { }

  private fields(): HTMLElement[] {
    const all = this.el.nativeElement.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    return Array.from(all).filter(f =>
      !f.readOnly && !f.disabled && f.type !== 'hidden' &&
      !f.hasAttribute('data-skip-next') && f.getClientRects().length > 0);
  }

  private nextOf(target: HTMLElement): HTMLElement | undefined {
    const list = this.fields();
    const i = list.indexOf(target);
    return i >= 0 ? list[i + 1] : undefined;
  }

  @HostListener('focusin', ['$event'])
  onFocusIn(e: FocusEvent) {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLInputElement) {
      t.setAttribute('enterkeyhint', this.nextOf(t) ? 'next' : 'done');
    }
  }

  @HostListener('keydown', ['$event'])
  onKeyDown(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (e.key !== 'Enter' || !(t instanceof HTMLInputElement)) return;
    e.preventDefault();
    const next = this.nextOf(t);
    if (next) {
      next.focus();
    } else {
      t.blur();
    }
  }
}
