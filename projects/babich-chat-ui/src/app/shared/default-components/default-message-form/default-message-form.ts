import { Component, computed, input, output, signal } from '@angular/core';
import { DefaultButtonComponent } from '../default-button/default-button';

@Component({
  selector: 'app-default-message-form',
  standalone: true,
  imports: [DefaultButtonComponent],
  templateUrl: './default-message-form.html',
  styleUrl: './default-message-form.scss',
})
export class DefaultMessageForm {
  readonly label = input('Сообщение');
  readonly placeholder = input('Введите текст');
  readonly submitLabel = input('Отправить');
  readonly maxLength = input(1000);
  readonly disabled = input(false);

  readonly submitted = output<string>();
  readonly cancelled = output<void>();
  readonly message = signal('');
  readonly canSubmit = computed(() =>
    !this.disabled()
    && this.message().trim().length > 0
    && this.message().trim().length <= this.maxLength()
  );

  onMessageInput(event: Event): void {
    this.message.set((event.target as HTMLTextAreaElement).value);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.canSubmit()) {
      this.submitted.emit(this.message().trim());
    }
  }
}
