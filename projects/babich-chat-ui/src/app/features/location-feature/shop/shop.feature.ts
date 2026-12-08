import { BaseLocationFeature, LocationFeatureContext, LocationFeatureScreen } from '../location-feature.interface';
import { ShopManagementView } from './views/shop-management-view/shop-management.view';

export class ShopLocationFeature extends BaseLocationFeature {
  readonly locationId: number;

  override readonly screens: LocationFeatureScreen[] = [
    {
      id: 'shop-management',
      label: 'Управление магазином',
      icon: '🛒',
      component: ShopManagementView,
    },
  ];

  constructor(ctx: LocationFeatureContext) {
    super();
    this.init(ctx);
    this.locationId = ctx.location.id;
  }
}
