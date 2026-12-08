import { Component, input } from '@angular/core';
import { DefaultSteps } from '../../default-components/default-steps/default-steps';

@Component({
  selector: 'app-management-panel',
  standalone: true,
  imports: [DefaultSteps],
  templateUrl: './management-panel.html',
  styleUrl: './management-panel.scss',
})
export class ManagementPanelFrame {
  readonly title = input.required<string>();
  readonly totalSteps = input.required<number>();
  readonly activeStep = input.required<number>();
  readonly showTitle = input(true);
}
