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
  selector: 'app-district-info-menu',
  templateUrl: './district-info-menu.html',
  styleUrl: './district-info-menu.scss',
  standalone: true,
  imports: [DefaultButtonComponent, DefaultGhostButton, RouterLink, DefaultList],
})
export class DistrictInfoMenu {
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
      this.currentPage.set(data['districtInfoPage'] ?? 'menu');
    });
    effect((onCleanup) => {
      const character = this.currentUserService.currentChatUser();
      const districtId = this.currentUserService.selectedDistrictId();
      if (character == null || districtId == null || character.districtId !== districtId) {
        this.mayorName.set('—');
        return;
      }

      const subscription = this.chatUserService.getDistrictMayor(districtId, character.id).subscribe({
        next: (mayor) => this.mayorName.set(mayor?.characterName ?? '—'),
        error: () => this.mayorName.set('—'),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  private routePage(): 'menu' | 'rules' | 'police' | 'city-hall' {
    return this.route.snapshot.data['districtInfoPage'] ?? 'menu';
  }

  goBack(): void {
    this.router.navigateByUrl('/chat/district/info');
  }
}