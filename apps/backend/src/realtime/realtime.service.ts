import { Injectable, type MessageEvent } from '@nestjs/common';
import type { RealtimeEventPayload, RealtimeTopic } from '@up/shared';
import {
  Subject,
  filter,
  interval,
  map,
  merge,
  of,
  type Observable,
} from 'rxjs';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { Role } from '../generated/prisma/enums.js';

export interface InternalRealtimeEvent {
  topic: RealtimeTopic;
  action: string;
  careerIds?: string[];
  studentUserId?: string;
  timestamp: string;
}

const HEARTBEAT_INTERVAL_MS = 25_000;

@Injectable()
export class RealtimeService {
  private readonly events$ = new Subject<InternalRealtimeEvent>();

  emit(event: Omit<InternalRealtimeEvent, 'timestamp'>): void {
    this.events$.next({
      ...event,
      timestamp: new Date().toISOString(),
    });
  }

  canReceive(actor: AuthenticatedUser, event: InternalRealtimeEvent): boolean {
    if (actor.role === Role.SUPER_ADMIN) {
      return true;
    }

    if (actor.role === Role.CAREER_ADMIN) {
      if (!event.careerIds || event.careerIds.length === 0) {
        return false;
      }
      return event.careerIds.some((careerId) =>
        actor.careerIds.includes(careerId),
      );
    }

    if (actor.role === Role.STUDENT) {
      if (event.topic === 'applications' || event.topic === 'follow-ups') {
        return event.studentUserId === actor.id;
      }
      if (event.topic === 'vacancies') {
        const studentCareerId = actor.student?.careerId;
        if (!studentCareerId || !event.careerIds) {
          return false;
        }
        return event.careerIds.includes(studentCareerId);
      }
      return false;
    }

    return false;
  }

  streamForUser(actor: AuthenticatedUser): Observable<MessageEvent> {
    const connected$: Observable<MessageEvent> = of({
      type: 'connected',
      data: { timestamp: new Date().toISOString() },
    });

    const updates$: Observable<MessageEvent> = this.events$.pipe(
      filter((event) => this.canReceive(actor, event)),
      map((event) => {
        const payload: RealtimeEventPayload = {
          topic: event.topic,
          action: event.action,
          ...(event.careerIds?.[0] ? { careerId: event.careerIds[0] } : {}),
          timestamp: event.timestamp,
        };
        return {
          type: 'update',
          data: payload,
        };
      }),
    );

    const heartbeat$: Observable<MessageEvent> = interval(
      HEARTBEAT_INTERVAL_MS,
    ).pipe(
      map(() => ({
        type: 'heartbeat',
        data: { timestamp: new Date().toISOString() },
      })),
    );

    return merge(connected$, updates$, heartbeat$);
  }
}
