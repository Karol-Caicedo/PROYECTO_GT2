import { Injectable, signal } from '@angular/core';

export interface UpToastMessage {
  id: number;
  tone: 'success' | 'error' | 'info';
  text: string;
}

@Injectable({
  providedIn: 'root',
})
export class UpToastService {
  private nextId = 1;
  readonly messages = signal<UpToastMessage[]>([]);

  show(text: string, tone: UpToastMessage['tone'] = 'info', durationMs = 4500): void {
    const id = this.nextId++;
    this.messages.update((list) => [...list, { id, tone, text }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(text: string, durationMs = 4500): void {
    this.show(text, 'success', durationMs);
  }

  error(text: string, durationMs = 4500): void {
    this.show(text, 'error', durationMs);
  }

  info(text: string, durationMs = 4500): void {
    this.show(text, 'info', durationMs);
  }

  dismiss(id: number): void {
    this.messages.update((list) => list.filter((m) => m.id !== id));
  }
}
