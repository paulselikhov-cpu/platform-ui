import { HttpClient } from "@angular/common/http";
import { computed, Injectable, signal, Signal } from "@angular/core";
import { Subscription, Observable, tap, map, of } from "rxjs";
import { StompConnectionService } from "../../../services/backend-services/base/stomp-connection.service";

export interface LocationPresenceCountEvent {
  locationId: number;
  online: boolean;
}

@Injectable({ providedIn: 'root' })
export class OnlineTrackingSidebarService {
  private readonly counts = signal<Map<number, number>>(new Map());
  private readonly topicSubs = new Map<number, Subscription>();
  private trackedIds = new Set<number>();
  private trackedCharacterId: number | null = null;

  constructor(
    private http: HttpClient,
    private stomp: StompConnectionService,
  ) {
    let isFirstConnect = true;
    this.stomp.onConnect(() => {
      if (isFirstConnect) {
        isFirstConnect = false;
        return;
      }
      this.refreshSnapshot();
    });
  }

  /** Синхронизирует presence-подписки со списком локаций активного персонажа. */
  track(locationIds: number[], characterId: number | null): Observable<Map<number, number>> {
    const nextIds = new Set(locationIds);
    if (this.trackedCharacterId !== characterId) {
      this.counts.set(new Map());
    }
    this.trackedCharacterId = characterId;
    this.trackedIds = nextIds;

    this.topicSubs.forEach((subscription, id) => {
      if (!nextIds.has(id)) {
        subscription.unsubscribe();
        this.topicSubs.delete(id);
      }
    });

    if (!characterId) return of(this.counts());

    nextIds.forEach(id => {
      if (this.topicSubs.has(id)) return;
      const subscription = this.stomp
        .topic<LocationPresenceCountEvent>(`/topic/location.${id}.presence-counts`)
        .subscribe(event => this.applyEvent(event));
      this.topicSubs.set(id, subscription);
    });

    return this.fetchSnapshot(locationIds, characterId)
      .pipe(
        tap(record => {
          this.counts.update(prev => {
            const next = new Map(prev);
            Object.entries(record).forEach(([id, count]) => next.set(+id, count));
            return next;
          });
        }),
        map(() => this.counts()),
      );
  }

  countFor(locationId: number): Signal<number> {
    return computed(() => this.counts().get(locationId) ?? 0);
  }

  private fetchSnapshot(locationIds: number[], characterId: number) {
    return this.http.get<Record<string, number>>('/api/location-users/online-counts', {
      params: { locationIds: locationIds.join(','), characterId: characterId.toString() },
    });
  }

  private refreshSnapshot(): void {
    const characterId = this.trackedCharacterId;
    const locationIds = Array.from(this.trackedIds);
    if (!characterId || locationIds.length === 0) return;

    this.fetchSnapshot(locationIds, characterId).subscribe(record => {
      this.counts.update(prev => {
        const next = new Map(prev);
        Object.entries(record).forEach(([id, count]) => next.set(+id, count));
        return next;
      });
    });
  }

  private applyEvent(event: LocationPresenceCountEvent): void {
    if (!this.trackedIds.has(event.locationId)) return;
    this.counts.update(prev => {
      const next = new Map(prev);
      const current = next.get(event.locationId) ?? 0;
      next.set(event.locationId, Math.max(0, current + (event.online ? 1 : -1)));
      return next;
    });
  }
}