import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/backend-services/base/auth.service';
import { DefaultButtonComponent } from '../../../shared/default-components/default-button/default-button';
import { DefaultInput } from '../../../shared/default-components/default-input/default-input.component';
import { ContextMenu } from '../../../shared/menu/context-menu/context-menu';
import type { RoomMenuItem } from '../../../shared/menu/context-menu/room-menu-item.interface';

@Component({
  selector: 'app-register',
  imports: [RouterLink, DefaultButtonComponent, DefaultInput, ContextMenu],
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class Register {
  private auth = inject(AuthService);
  private router = inject(Router);

  username = signal('');
  email = signal('');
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

  onSubmit() {
    if (!this.username() || !this.email() || !this.password()) {
      this.error.set('Заполните все поля');
      return;
    }

    this.loading.set(true);
    this.error.set('');

    this.auth.register({
      username: this.username(),
      email: this.email(),
      password: this.password()
      }).subscribe({
            next: () => {
              console.log('Registration successful');
              this.router.navigate(['/district-select']);
            },
            error: (err) => {
              this.error.set(err.error?.message || 'Ошибка регистрации');
              this.loading.set(false);
            }
          });
  }
}