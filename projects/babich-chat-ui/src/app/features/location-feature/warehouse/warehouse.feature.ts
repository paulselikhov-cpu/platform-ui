import { BaseLocationFeature, LocationFeatureContext, LocationFeatureScreen } from '../location-feature.interface';
import { WarehouseManagementView } from './views/warehouse-management-view/warehouse-management.view';

export class WarehouseLocationFeature extends BaseLocationFeature {
  readonly locationId: number;

  override readonly screens: LocationFeatureScreen[] = [
    {
      id: 'warehouse-management',
      label: 'Управление складом',
      icon: '📦',
      component: WarehouseManagementView,
    },
  ];

  constructor(ctx: LocationFeatureContext) {
    super();
    this.init(ctx);
    this.locationId = ctx.location.id;
  }
}
