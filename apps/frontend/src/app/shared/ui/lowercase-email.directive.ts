import {
  Directive,
  ElementRef,
  HostListener,
  inject,
} from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: 'input[type="email"], [upLowercaseEmail]',
  standalone: true,
})
export class UpLowercaseEmailDirective {
  private readonly el = inject(ElementRef<HTMLInputElement>);
  private readonly ngControl = inject(NgControl, { optional: true });

  @HostListener('input')
  onInput(): void {
    this.transformToLowercase(this.el.nativeElement);
  }

  @HostListener('blur')
  onBlur(): void {
    this.transformToLowercase(this.el.nativeElement);
  }

  private transformToLowercase(input: HTMLInputElement): void {
    if (!input || !input.value) {
      return;
    }

    const value = input.value;
    if (/[A-Z]/.test(value)) {
      const lower = value.toLowerCase();
      const start = input.selectionStart;
      const end = input.selectionEnd;

      input.value = lower;

      if (start !== null && end !== null) {
        input.setSelectionRange(start, end);
      }

      if (this.ngControl?.control) {
        this.ngControl.control.setValue(lower, { emitEvent: false });
      }
    }
  }
}
