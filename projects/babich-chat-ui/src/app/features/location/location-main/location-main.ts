import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { combineLatest, EMPTY } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ILocation, IRoom } from '../../../models/location/location.interface';
import { LocationFeature, LocationFeatureScreen } from '../../location-feature/location-feature.interface';
import { LocationHeader } from '../../../shared/components/location-header/location-header';
import { LocationInfoPanel } from '../../../shared/components/location-info-panel/location-info-panel';
import { resolveLocationIcon } from '../location-icons';
import { DefaultButtonComponent } from '../../../shared/default-components/default-button/default-button';
import { DefaultList } from '../../../shared/default-components/default-list/default-list';
import type { DefaultSize } from '../../../shared/default-components/default-base';
import { LocationUsersMenu } from '../location-users-menu/location-users-menu';
import { OnlineTrackingService } from '../room-view/services/online-tracking.service';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';

/**
 * Главное меню локации (роут `location/:locationId/main`): грид-сетка разделов
 * фичи локации. Каждая кнопка ведёт на экран раздела
 * (`location/:locationId/feature/:screenId`). Сама локация (шапка, действия)
 * берётся из фичи — компонент ничего про конкретные локации не знает.
 */
@Component({
  selector: 'app-location-main',
  imports: [LocationHeader, LocationUsersMenu, LocationInfoPanel, DefaultButtonComponent, DefaultList],
  templateUrl: './location-main.html',
  styleUrl: './location-main.scss',
})
export class LocationMain {
  readonly location = input.required<ILocation>();
  readonly rooms = input.required<IRoom[]>();
  readonly feature = input<LocationFeature | null>(null);
  readonly size = input<DefaultSize>('m');
  readonly showUsersMenu = input(true);

  private readonly router = inject(Router);
  private readonly onlineTrackingService = inject(OnlineTrackingService);
  private readonly currentChatUserService = inject(CurrentChatUserService);

  // Иконка локации для шапки; общий источник с мобильной шапкой —
  // иначе одна и та же локация выглядела бы по-разному в разных экранах.
  readonly icon = computed(() => resolveLocationIcon(this.location()));

  /** Видимые разделы локации (кнопки грида). */
  readonly screens = computed<LocationFeatureScreen[]>(() =>
    (this.feature()?.screens ?? []).filter((s) => s.visible?.() ?? true),
  );

  readonly locationId = computed(() => this.location().id);
  readonly characterId = computed(() => this.currentChatUserService.currentChatUser()?.id ?? 0);
  readonly onlineState = toSignal(
    combineLatest([
      toObservable(this.locationId),
      toObservable(this.showUsersMenu),
      toObservable(this.characterId),
    ]).pipe(
      switchMap(([id, showUsersMenu, characterId]) =>
        showUsersMenu && characterId > 0
          ? this.onlineTrackingService.getPresence$(id, characterId)
          : EMPTY,
      ),
    ),
    { initialValue: null },
  );

  openScreen(screen: LocationFeatureScreen): void {
    this.router.navigate(['/chat/location', this.location().code, 'feature', screen.id]);
  }
}
