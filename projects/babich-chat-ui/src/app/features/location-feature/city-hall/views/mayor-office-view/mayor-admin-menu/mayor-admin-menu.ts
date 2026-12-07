import { Component } from '@angular/core';
import { DefaultButtonComponent } from '../../../../../../shared/default-components/default-button/default-button';
import { DefaultList } from '../../../../../../shared/default-components/default-list/default-list';

@Component({
  selector: 'app-mayor-admin-menu',
  imports: [DefaultButtonComponent, DefaultList],
  templateUrl: './mayor-admin-menu.html',
  styleUrl: './mayor-admin-menu.scss',
})
export class MayorAdminMenu {

}
