import { Component, effect, inject, input, output, signal, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ILocation } from '../../../models/location/location.interface';
import { LocationService } from '../../../services/backend-services/http/location.service';
import { DefaultButtonComponent } from '../../../shared/default-components/default-button/default-button';
import { DefaultTabsSet, DefaultTabOption } from '../../../shared/default-components/default-tabs-set/default-tabs-set';
import { DefaultInput } from '../../../shared/default-components/default-input/default-input.component';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';

@Component({
  selector: 'app-find-location',
  imports: [FormsModule, DefaultButtonComponent, DefaultTabsSet, DefaultInput],
  templateUrl: './find-location.html',
  styleUrl: './find-location.scss'
})
export class FindLocation implements OnDestroy {
  readonly useMobileHeader = input(false);

  readonly modeTabs: DefaultTabOption[] = [
    { id: 'search', label: 'Публичные' },
    { id: 'private', label: 'По коду' },
  ];

  private locationService = inject(LocationService);
  private currentChatUserService = inject(CurrentChatUserService);

  locationJoined = output<ILocation>();
  cancelled = output<void>();

  // режим: search = поиск публичных, private = вход по коду
  mode = signal<'search' | 'private'>('search');

  selectMode(mode: string): void {
    if (mode === 'search' || mode === 'private') {
      this.mode.set(mode);
      if (mode === 'search') this.loadPublicLocations(false);
    }
  }
  // поиск публичных
  searchQuery = signal('');
  allPublicLocations = signal<ILocation[]>([]);
  publicLoading = signal(false);
  // фильтрованный список по поисковому запросу
  filteredLocations = signal<ILocation[]>([]);
  // вход по коду
  inviteCode = signal('');
  privateLoading = signal(false);
  privateError = signal('');
  // статусы вступления
  joiningId = signal<number | null>(null);
  joinError = signal('');
  private refreshTimer: ReturnType<typeof setInterval> | null = null;
  private publicLocationsRequestId = 0;

  constructor() {
    effect(() => {
      const characterId = this.currentChatUserService.currentChatUser()?.id;
      if (characterId) {
        this.loadPublicLocations();
      } else {
        this.publicLocationsRequestId += 1;
        this.allPublicLocations.set([]);
        this.filteredLocations.set([]);
        this.publicLoading.set(false);
      }
    });
    this.refreshTimer = setInterval(() => {
      if (this.mode() === 'search') this.loadPublicLocations(false);
    }, 3000);
    window.addEventListener('focus', this.onWindowFocus);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer != null) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
    window.removeEventListener('focus', this.onWindowFocus);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private readonly onWindowFocus = (): void => {
    if (this.mode() === 'search') this.loadPublicLocations(false);
  };

  private readonly onVisibilityChange = (): void => {
    if (!document.hidden && this.mode() === 'search') {
      this.loadPublicLocations(false);
    }
  };

  loadPublicLocations(showLoading = true) {
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) {
      this.publicLocationsRequestId += 1;
      return;
    }
    const requestId = ++this.publicLocationsRequestId;
    if (showLoading) this.publicLoading.set(true);
    this.locationService.getPublicLocations(characterId).subscribe({
      next: (locations) => {
        if (requestId !== this.publicLocationsRequestId
            || this.currentChatUserService.currentChatUser()?.id !== characterId) return;
        this.allPublicLocations.set(locations);
        this.applySearchFilter(this.searchQuery());
        this.publicLoading.set(false);
      },
      error: () => {
        if (requestId === this.publicLocationsRequestId) this.publicLoading.set(false);
      }
    });
  }

  joinPublic(location: ILocation) {
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId || !location.inviteCode) return;

    this.joiningId.set(location.id);
    this.joinError.set('');

    this.locationService.joinLocation(location.inviteCode, characterId).subscribe({
      next: () => {
        this.joiningId.set(null);
        this.locationJoined.emit(location);
      },
      error: (err) => {
        this.joiningId.set(null);
        this.joinError.set(err.error?.message || 'Ошибка вступления');
      }
    });
  }

  joinByCode() {
    const code = this.inviteCode().trim();
    if (!code) return;

    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;

    this.privateLoading.set(true);
    this.privateError.set('');

    this.locationService.joinLocation(code, characterId).subscribe({
      next: (member: any) => {
        this.privateLoading.set(false);
        // после вступления загружаем локацию по inviteCode
        // используем getMyLocations и берём последнюю добавленную
        this.locationService.getMyLocations(characterId).subscribe({
          next: (locations) => {
            const joined = locations.find(l => l.inviteCode === code);
            if (joined) this.locationJoined.emit(joined);
          }
        });
      },
      error: (err) => {
        this.privateLoading.set(false);
        this.privateError.set(err.error?.message || 'Локация не найдена');
      }
    });
  }

  onSearch(query: string): void {
    this.searchQuery.set(query);
    this.applySearchFilter(query);
  }

  private applySearchFilter(query: string): void {
    const q = query.toLowerCase().trim();
    if (!q) {
      this.filteredLocations.set(this.allPublicLocations());
      return;
    }
    this.filteredLocations.set(
      this.allPublicLocations().filter(loc =>
        loc.name.toLowerCase().includes(q) ||
        loc.description?.toLowerCase().includes(q)
      )
    );
  }
}