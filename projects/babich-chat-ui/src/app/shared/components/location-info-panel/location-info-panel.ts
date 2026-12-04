import { Component, computed, input, output } from '@angular/core';
import type { ILocation } from '../../../models/location/location.interface';
import { DefaultList } from '../../default-components/default-list/default-list';
import { DefaultStatCard } from '../../default-components/default-stat-card/default-stat-card';

@Component({
  selector: 'app-location-info-panel',
  imports: [DefaultList, DefaultStatCard],
  templateUrl: './location-info-panel.html',
  styleUrl: './location-info-panel.scss',
  standalone: true,
})
export class LocationInfoPanel {
  readonly location = input.required<ILocation>();
  readonly avatarUrl = input<string | null>(null);
  readonly icon = input('#');
  readonly level = input<number | null>(null);
  readonly xp = input<number | null>(null);
  readonly xpToNextLevel = input<number | null>(null);
  readonly showCloseButton = input(true);
  readonly close = output<void>();

  readonly xpProgressPercent = computed(() => {
    const xp = this.xp();
    const threshold = this.xpToNextLevel();
    if (xp === null || threshold === null || threshold <= 0) return null;
    return Math.max(0, Math.min(100, Math.round((xp / threshold) * 100)));
  });
}
