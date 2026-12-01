import { BaseRoomFeature, RoomFeatureContext } from "../../room-feature.interface";
import { BacketPanelComponent } from "./tabs/backet-panel/backet-panel.component";
import { ShopProductsPanelComponent } from "./tabs/products-panel/products-panel.component";
import { ShopCartService } from "./services/shop-cart.service";
import { CurrentChatUserService } from "../../../../services/current-chat-user.service";

/**
 * Фича комнаты «Торговый зал» магазина.
 * Добавляет вкладки «Продукты» и «Корзина» в таб-бар RoomView.
 */
export class ShopMainRoomFeature extends BaseRoomFeature {
  constructor(ctx: RoomFeatureContext) {
    super();
    this.init(ctx);
  }

  override onEnter(): () => void {
    const cart = this.ctx.injector.get(ShopCartService);
    const currentUser = this.ctx.injector.get(CurrentChatUserService);
    const characterId = currentUser.currentChatUser()?.id;
    if (characterId) cart.bind(characterId);

    return () => cart.unbind();
  }

  override readonly tabs = [
    {
      id: 'products',
      label: 'Продукты',
      component: ShopProductsPanelComponent,
    },
    {
      id: 'cart',
      label: 'Корзина',
      component: BacketPanelComponent,
    },
  ];
}
