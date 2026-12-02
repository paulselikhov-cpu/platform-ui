import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ThemeService, type Theme } from '../../../services/theme.service';
import { DefaultGhostButton } from '../../../shared/default-components/default-ghost-button/default-ghost-button';
import { DefaultButtonComponent } from '../../../shared/default-components/default-button/default-button';
import { DefaultList } from '../../../shared/default-components/default-list/default-list';
import {
  LANGUAGE_OPTIONS,
  SETTINGS_PAGE_TITLES,
  type SettingsSubpage,
  THEME_OPTIONS,
} from '../../../shared/menu/settings-menu/settings-menu';

@Component({
  selector: 'app-public-settings-page',
  imports: [DefaultGhostButton, DefaultButtonComponent, DefaultList],
  templateUrl: './public-settings-page.html',
  styleUrl: './public-settings-page.scss',
  standalone: true,
})
export class PublicSettingsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly themeService = inject(ThemeService);
  readonly page: SettingsSubpage =
    this.route.snapshot.data['settingsPage'] === 'language' ? 'language' : 'theme';
  readonly title = SETTINGS_PAGE_TITLES[this.page];
  readonly themes = THEME_OPTIONS;
  readonly languages = LANGUAGE_OPTIONS;

  private readonly returnUrl =
    window.history.state?.returnUrl === '/register' ? '/register' : '/login';

  selectTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  goBack(): void {
    void this.router.navigateByUrl(this.returnUrl);
  }
}
