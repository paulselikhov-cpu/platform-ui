import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { ChatUserService } from '../../../services/backend-services/http/chat-user.service';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { DefaultGhostButton } from '../../default-components/default-ghost-button/default-ghost-button';
import { DefaultList } from '../../default-components/default-list/default-list';
import type { DefaultSize } from '../../default-components/default-base';

@Component({
  selector: 'app-city-info-menu',
  templateUrl: './city-info-menu.html',
  styleUrl: './city-info-menu.scss',
  standalone: true,
  imports: [DefaultButtonComponent, DefaultGhostButton, RouterLink, DefaultList],
})
export class CityInfoMenu {
  readonly buttonSize = input<DefaultSize>('m');

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUserService = inject(CurrentChatUserService);
  private readonly chatUserService = inject(ChatUserService);

  readonly currentPage = signal<'menu' | 'rules' | 'police' | 'city-hall'>(
    this.routePage(),
  );

  readonly mayorName = signal('—');

  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.currentPage.set(data['cityInfoPage'] ?? 'menu');
    });
    effect((onCleanup) => {
      const character = this.currentUserService.currentChatUser();
      const cityId = this.currentUserService.selectedCityId();
      if (character == null || cityId == null || character.cityId !== cityId) {
        this.mayorName.set('—');
        return;
      }

      const subscription = this.chatUserService.getCityMayor(cityId, character.id).subscribe({
        next: (mayor) => this.mayorName.set(mayor?.characterName ?? '—'),
        error: () => this.mayorName.set('—'),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  private routePage(): 'menu' | 'rules' | 'police' | 'city-hall' {
    return this.route.snapshot.data['cityInfoPage'] ?? 'menu';
  }

  goBack(): void {
    this.router.navigateByUrl('/chat/city/info');
  }
}