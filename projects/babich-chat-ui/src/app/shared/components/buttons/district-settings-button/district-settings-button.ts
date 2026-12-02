import { Component, output } from '@angular/core';

@Component({
  selector: 'app-district-settings-button',
  standalone: true,
  templateUrl: './district-settings-button.html',
  styleUrl: './district-settings-button.scss',
})
export class DistrictSettingsButton {
  readonly buttonClick = output<void>();
}