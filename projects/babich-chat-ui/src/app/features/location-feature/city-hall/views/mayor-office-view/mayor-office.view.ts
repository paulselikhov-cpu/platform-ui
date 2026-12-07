import { Component, computed, input } from '@angular/core';
import { LocationFeature } from '../../../location-feature.interface';
import { CityHallFeature } from '../../city-hall.feature';
import { MayorAdminMenu } from './mayor-admin-menu/mayor-admin-menu';
/**
 * Режим «Панель управления районом» (кабинет мэра).
 * Содержимое видно только текущему мэру — остальным заглушка.
 */
@Component({
  selector: 'app-mayor-office-view',
  imports: [MayorAdminMenu],
  templateUrl: './mayor-office.view.html',
  styleUrl: './mayor-office.view.scss',
})
export class MayorOfficeView {
  readonly feature = input.required<LocationFeature>();
  readonly f = computed(() => this.feature() as CityHallFeature);
}