import { Component, computed, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { CurrentChatUserService } from '../../../services/current-chat-user.service';
import { CityNewsFeed } from '../city-news-feed/city-news-feed';
import { DefaultList } from '../../default-components/default-list/default-list';
import { DefaultStatCard } from '../../default-components/default-stat-card/default-stat-card';
import { DefaultButtonComponent } from '../../default-components/default-button/default-button';
import { ContextMenu } from '../../menu/context-menu/context-menu';
import type { RoomMenuItem } from '../../menu/context-menu/room-menu-item.interface';

@Component({
  selector: 'app-character-panel',
  imports: [CityNewsFeed, DefaultList, DefaultStatCard, DefaultButtonComponent, ContextMenu],
  templateUrl: './character-panel.html',
  styleUrl: './character-panel.scss',
  standalone: true,
})
export class CharacterPanel {
  private currentUserService = inject(CurrentChatUserService);
  private router = inject(Router);

  /**
   * Показывать ленту новостей города. На дескстопе панель их показывает,
   * а на мобиле новости живут отдельной вкладкой «Город» — иначе одна и та же
   * лента дублировалась бы на двух соседних вкладках.
   */
  readonly showNews = input(true);
  readonly showInventoryButton = input(true);
  readonly showCityMenu = input(true);
  readonly inventoryRequested = output<void>();

  user = computed(() => this.currentUserService.currentChatUser());
  readonly menuItems: RoomMenuItem[] = [
    { id: 'change-city', icon: '🗺️', label: 'Сменить город', run: () => this.changeCity() },
  ];

  coinBalance = computed(() => this.user()?.coinBalance ?? 0);
  userLevel = this.currentUserService.userLevel;
  energy = computed(() => this.user()?.energy ?? 0);
  xp = computed(() => this.user()?.xpUser ?? 0);

  // Константа для прогресс-бара энергии (пока бэкенд не отдаёт maxEnergy)
  readonly maxEnergy = 100;
  /** Порог XP следующего уровня — с бэкенда (CurrentChatUserService.xpThreshold). null = не загружен. */
  xpThreshold = this.currentUserService.xpThreshold;

  energyPercent = computed(() =>
    Math.round((this.energy() / this.maxEnergy) * 100)
  );
  xpPercent = computed(() => {
    const threshold = this.xpThreshold();
    if (threshold == null || threshold <= 0) return 0;
    return Math.min(100, Math.round((this.xp() / threshold) * 100));
  });

  changeCity(): void {
    this.router.navigate(['/city-select'], { queryParams: { changeCity: true } });
  }

  /**
   * Новости города — общий компонент с вкладкой «Город» мобильной раскладки,
   * поэтому список заведён в одном месте, а не в двух панелях.
   */
}