import { Component, output } from '@angular/core';

@Component({
  selector: 'app-city-settings-button',
  standalone: true,
  templateUrl: './city-settings-button.html',
  styleUrl: './city-settings-button.scss',
})
export class CitySettingsButton {
  readonly buttonClick = output<void>();
}