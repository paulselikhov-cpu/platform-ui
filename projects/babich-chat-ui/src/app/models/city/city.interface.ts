import { ILocation } from '../location/location.interface';

/**
 * Город — административная единица.
 * Создаётся администраторами платформы, вмещает жителей
 * и содержит фиксированный набор системных локаций.
 */
export interface City {
  /** ID города */
  id: number;
  
  /** Уникальный код города */
  code: string;
  
  /** Название города */
  name: string;
  
  /** Описание города */
  description?: string;
  
  /** Список системных локаций города */
  systemLocations?: ILocation[];
}