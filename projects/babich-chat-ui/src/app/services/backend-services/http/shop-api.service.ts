import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  IShopBalanceResponse,
  IShopItemResponse,
  IShopPurchaseRequest,
  IShopPurchaseResponse,
  IUserInventoryItemResponse,
  IUseInventoryItemResponse,
} from '../../../models/shop/shop.interface';
import { WarehouseProduct, WarehouseRestockQuote } from '../../../models/shop/warehouse.interface';

@Injectable({ providedIn: 'root' })
export class ShopApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/shops';

  getItems(locationId: number, characterId: number): Observable<IShopItemResponse[]> {
    return this.http.get<IShopItemResponse[]>(`${this.baseUrl}/${locationId}/items`, {
      params: { characterId: characterId.toString() },
    });
  }

  getBalance(locationId: number, characterId: number): Observable<IShopBalanceResponse> {
    return this.http.get<IShopBalanceResponse>(`${this.baseUrl}/${locationId}/balance`, {
      params: { characterId: characterId.toString() },
    });
  }

  purchase(
    locationId: number,
    characterId: number,
    request: IShopPurchaseRequest,
  ): Observable<IShopPurchaseResponse> {
    return this.http.post<IShopPurchaseResponse>(
      `${this.baseUrl}/${locationId}/purchase`,
      request,
      { params: { characterId: characterId.toString() } },
    );
  }

  getInventory(characterId: number): Observable<IUserInventoryItemResponse[]> {
    return this.http.get<IUserInventoryItemResponse[]>(`${this.baseUrl}/inventory`, {
      params: { characterId: characterId.toString() },
    });
  }

  useInventoryItem(
    characterId: number,
    catalogItemId: number,
  ): Observable<IUseInventoryItemResponse> {
    return this.http.post<IUseInventoryItemResponse>(
      `${this.baseUrl}/inventory/${catalogItemId}/use`,
      null,
      { params: { characterId: characterId.toString() } },
    );
  }

  getWarehouseRestockQuote(
    locationId: number,
    characterId: number,
  ): Observable<WarehouseRestockQuote> {
    return this.http.get<WarehouseRestockQuote>(
      `${this.baseUrl}/${locationId}/warehouse-restock-quote`,
      { params: { characterId: characterId.toString() } },
    );
  }

  restockFromWarehouse(
    locationId: number,
    characterId: number,
  ): Observable<WarehouseRestockQuote> {
    return this.http.post<WarehouseRestockQuote>(
      `${this.baseUrl}/${locationId}/warehouse-restock`,
      null,
      { params: { characterId: characterId.toString() } },
    );
  }

  getWarehouseCatalog(
    locationId: number,
    characterId: number,
  ): Observable<WarehouseProduct[]> {
    return this.http.get<WarehouseProduct[]>(
      `${this.baseUrl}/warehouses/${locationId}/catalog`,
      { params: { characterId: characterId.toString() } },
    );
  }
}

export function getShopErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const message = error.error?.message;
    if (typeof message === 'string' && message.trim()) return message;
    return error.status === 0
      ? 'Не удалось связаться с сервером магазина'
      : `Сервер магазина вернул ошибку (${error.status})`;
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Не удалось выполнить операцию магазина';
}
