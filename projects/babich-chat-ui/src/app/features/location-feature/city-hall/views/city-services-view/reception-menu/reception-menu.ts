import { Component, inject, signal } from '@angular/core';
import { APPLICATION_TYPE_LABELS } from '../../../../../../models/economy/application.interface';
import { ApplicationService } from '../../../../../../services/backend-services/http/application.service';
import { MessageService } from '../../../../../../services/message.service';
import { ConfirmModal, ConfirmModalConfig } from '../../../../../../shared/components/modals/confirm-modal/confirm-modal';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { DefaultList } from '../../../../../../shared/default-components/default-list/default-list';
import { CurrentChatUserService } from '../../../../../../services/current-chat-user.service';


@Component({
  selector: 'app-reception-menu',
  imports: [ConfirmModal, DefaultButtonComponent, DefaultList],
  templateUrl: './reception-menu.html',
  styleUrl: './reception-menu.scss',
})
export class ReceptionMenu {
  private applicationService = inject(ApplicationService);
  private toast = inject(MessageService);
  private currentChatUserService = inject(CurrentChatUserService);
  protected APPLICATION_TYPE_LABELS = APPLICATION_TYPE_LABELS;
  
  readonly isOpenModalPassportApplication = signal(false);

  readonly passportApplicationModalConfig: ConfirmModalConfig = {
    icon: '🗳️',
    title: 'Подать заявку на получение паспорта?',
    message:
      'Вы уверены что хотите подать заявку на получение паспорта?<br/> После подачи заявки наблюдейте за статусом выполнения.',
    confirmText: 'Да!',
    cancelText: 'Нет!',
    confirmDanger: false,
  };

  readonly passportApplicationLoading = signal(false);

  protected cancelModalPassportApplication(): void {
    this.isOpenModalPassportApplication.set(false);
  }

  protected confirmPassportApplication(): void {
    this.isOpenModalPassportApplication.set(false);
    const characterId = this.currentChatUserService.currentChatUser()?.id;
    if (!characterId) return;

    // Заявка создаётся в PENDING — выдача паспорта произойдёт после одобрения
    // сотрудником мэрии (см. ApplicationService.createPendingApplication).
    this.applicationService.registerPassport(characterId).subscribe({
      next: (app) => {
        this.toast.info(`Заявка #${app.id} подана. Статус: ${app.status}. Ожидайте одобрение мэрии.`);
      },
      error: (err) => {
        err?.error?.message 
            ? this.toast.error(err?.error?.message) 
            : this.toast.errorMessage();
      },
    });
  }

  protected openModalPassportApplication(): void {
    this.isOpenModalPassportApplication.set(true);
  }

  protected openModalWorkMenu(): void {
    console.log('меню открыто!');
  }
}
