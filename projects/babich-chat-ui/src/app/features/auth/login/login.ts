import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/backend-services/base/auth.service';
import { DefaultButtonComponent } from '../../../shared/default-components/default-button/default-button';
import { DefaultInput } from '../../../shared/default-components/default-input/default-input.component';
import { ContextMenu } from '../../../shared/menu/context-menu/context-menu';
import type { RoomMenuItem } from '../../../shared/menu/context-menu/room-menu-item.interface';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, DefaultButtonComponent, DefaultInput, ContextMenu],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  username = signal('');
  password = signal('');
  error = signal('');
  loading = signal(false);
  readonly settingsMenuItems: RoomMenuItem[] = [
    { id: 'theme', icon: '🎨', label: 'Оформление', run: () => this.openSettings('theme') },
    { id: 'language', icon: '🌐', label: 'Язык', run: () => this.openSettings('language') },
  ];

  private openSettings(page: 'theme' | 'language'): void {
    void this.router.navigate(['/settings', page], { state: { returnUrl: this.router.url } });
  }

  onSubmit(event: Event) {
    const formData = event.target instanceof HTMLFormElement ? new FormData(event.target) : null;
    const usernameValue = formData?.get('username');
    const passwordValue = formData?.get('password');
    const username = typeof usernameValue === 'string' ? usernameValue : this.username();
    const password = typeof passwordValue === 'string' ? passwordValue : this.password();
    this.username.set(username);
    this.password.set(password);

    if (!username || !password) {
      this.error.set('Заполните все поля');
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.auth.login({
      username,
      password
    }).subscribe({
      next: () => this.router.navigate(['/district-select']),
      error: () => {
        this.error.set('Неверный логин или пароль');
        this.loading.set(false);
      }
    });
  }
}