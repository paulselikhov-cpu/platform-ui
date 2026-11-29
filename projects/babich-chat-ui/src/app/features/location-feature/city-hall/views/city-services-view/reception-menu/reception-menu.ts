import { Component, inject, signal } from '@angular/core';
import { APPLICATION_TYPE_LABELS } from '../../../../../../models/economy/application.interface';
import { ApplicationService } from '../../../../../../services/backend-services/http/application.service';
import { MessageService } from '../../../../../../services/message.service';
import { ConfirmModal, ConfirmModalConfig } from '../../../../../../shared/components/modals/confirm-modal/confirm-modal';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { DefaultList } from '../../../../../../shared/default-components/default-list/default-list';


@Component({
  selector: 'app-reception-menu',
  imports: [ConfirmModal, DefaultButtonComponent, DefaultList],
  templateUrl: './reception-menu.html',
  styleUrl: './reception-menu.scss',
})
export class ReceptionMenu {
  private applicationService = inject(ApplicationService);
  private toast = inject(MessageService);
  protected APPLICATION_TYPE_LABELS = APPLICATION_TYPE_LABELS;
  
  readonly isOpenModalPassportApplication = signal(false);
  readonly isOpenModalWorkLicenceApplication = signal(false);

  readonly passportApplicationModalConfig: ConfirmModalConfig = {
    icon: '🗳️',
    title: 'Подать заявку на получение паспорта?',
    message:
      'Вы уверены что хотите подать заявку на получение паспорта?<br/> После подачи заявки наблюдейте за статусом выполнения.',
    confirmText: 'Да!',
    cancelText: 'Нет!',
    confirmDanger: false,
  };

  readonly workLicenceModalConfig: ConfirmModalConfig = {
    icon: '🗳️',
    title: 'Подать заявку на получение лицензии для работы?',
    message:
      'Вы уверены что хотите подать заявку на на получение лицензии для работы?<br/> После подачи заявки наблюдейте за статусом выполнения.',
    confirmText: 'Да!',
    cancelText: 'Нет!',
    confirmDanger: false,
  };

  readonly passportApplicationLoading = signal(false);
  readonly workLicenceApplicationLoading = signal(false);

  protected cancelModalPassportApplication(): void {
    this.isOpenModalPassportApplication.set(false);
  }

  protected confirmPassportApplication(): void {
    this.isOpenModalPassportApplication.set(false);

    // Заявка создаётся в PENDING — выдача паспорта произойдёт после одобрения
    // сотрудником мэрии (см. ApplicationService.createPendingApplication).
    this.applicationService.registerPassport().subscribe({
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

  protected openModalWorkLicenceApplication(): void {
    this.isOpenModalWorkLicenceApplication.set(true);
  }

  protected confirmWorkLicenceApplication(): void {
    this.isOpenModalWorkLicenceApplication.set(false);

    this.applicationService.registerWorkLicence().subscribe({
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

  protected cancelModalWorkLicenceApplication(): void {
    this.isOpenModalWorkLicenceApplication.set(false);
  }

  protected openModalWorkMenu(): void {
    console.log('меню открыто!');
  }
}
