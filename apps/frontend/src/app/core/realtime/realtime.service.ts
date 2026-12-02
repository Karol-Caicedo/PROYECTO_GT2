import { effect, inject, Injectable, Injector, NgZone } from '@angular/core';
import type { RealtimeEventPayload, RealtimeTopic } from '@up/shared';
import {
  debounceTime,
  filter,
  Observable,
  Subject,
  type Observer,
} from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

@Injectable({
  providedIn: 'root',
})
export class RealtimeService {
  private readonly baseUrl = environment.apiUrl;
  private readonly injector = inject(Injector);
  private readonly auth = this.resolveAuth();
  private readonly zone = inject(NgZone);

  private readonly updates$ = new Subject<RealtimeEventPayload>();
  private eventSource: EventSource | null = null;
  private subscriberCount = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;

  constructor() {
    effect(() => {
      const authenticated = this.isUserAuthenticated();
      if (!authenticated) {
        this.disconnect();
      } else if (this.subscriberCount > 0 && !this.eventSource) {
        this.connect();
      }
    });
  }

  private resolveAuth(): AuthService | null {
    try {
      return this.injector.get(AuthService, null);
    } catch {
      return null;
    }
  }

  private isUserAuthenticated(): boolean {
    if (!this.auth) {
      return true;
    }
    if (typeof this.auth.isAuthenticated === 'function') {
      return this.auth.isAuthenticated();
    }
    if (typeof this.auth.currentUser === 'function') {
      return this.auth.currentUser() !== null;
    }
    return true;
  }

  onTopics(
    topics: readonly RealtimeTopic[],
    debounceMs = 250,
  ): Observable<RealtimeEventPayload> {
    const topicSet = new Set(topics);

    return new Observable<RealtimeEventPayload>(
      (observer: Observer<RealtimeEventPayload>) => {
        this.subscriberCount += 1;
        this.ensureConnected();

        const subscription = this.updates$
          .pipe(
            filter((event) => topicSet.has(event.topic)),
            debounceTime(debounceMs),
          )
          .subscribe(observer);

        return () => {
          subscription.unsubscribe();
          this.subscriberCount = Math.max(0, this.subscriberCount - 1);
          if (this.subscriberCount === 0) {
            this.disconnect();
          }
        };
      },
    );
  }

  private ensureConnected(): void {
    if (this.eventSource || this.reconnectTimer) {
      return;
    }
    if (!this.isUserAuthenticated()) {
      return;
    }
    this.connect();
  }

  private connect(): void {
    if (typeof EventSource === 'undefined') {
      return;
    }
    this.clearReconnectTimer();

    const source = new EventSource(`${this.baseUrl}/realtime/events`, {
      withCredentials: true,
    });
    this.eventSource = source;

    source.addEventListener('connected', () => {
      this.reconnectAttempt = 0;
    });

    source.addEventListener('update', (rawEvent: Event) => {
      const message = rawEvent as MessageEvent<string>;
      try {
        const payload = JSON.parse(message.data) as RealtimeEventPayload;
        if (payload && typeof payload.topic === 'string') {
          this.zone.run(() => {
            this.updates$.next(payload);
          });
        }
      } catch {
        // Ignore malformed SSE payload
      }
    });

    source.onerror = () => {
      this.closeSource();
      if (this.subscriberCount === 0 || !this.isUserAuthenticated()) {
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    const delayMs = Math.min(30_000, 3_000 * 2 ** this.reconnectAttempt);
    this.reconnectAttempt = Math.min(4, this.reconnectAttempt + 1);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.subscriberCount === 0 || !this.isUserAuthenticated()) {
        return;
      }
      if (this.auth && typeof this.auth.refresh === 'function') {
        this.auth.refresh().subscribe({
          next: () => {
            if (this.subscriberCount > 0 && this.isUserAuthenticated()) {
              this.connect();
            }
          },
          error: () => {
            if (this.subscriberCount > 0 && this.isUserAuthenticated()) {
              this.scheduleReconnect();
            }
          },
        });
      } else {
        this.connect();
      }
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeSource(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  private disconnect(): void {
    this.clearReconnectTimer();
    this.closeSource();
    this.reconnectAttempt = 0;
  }
}
