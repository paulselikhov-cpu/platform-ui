import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './services/backend-services/base/auth.service';

const authGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated() && auth.getToken()) return true;
  return router.createUrlTree(['/login']);
};

const guestGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return true;
  return router.createUrlTree(['/city-select']);
};

export const routes: Routes = [
  { path: '', redirectTo: 'city-select', pathMatch: 'full' },
  {
    path: 'character-create',
    canActivate: [authGuard],
    loadComponent: () => import('./features/character-create/character-create').then(m => m.CharacterCreate)
  },
  {
    path: 'city-select',
    canActivate: [authGuard],
    loadComponent: () => import('./features/city-select/city-select').then(m => m.CitySelect)
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then(m => m.Login)
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then(m => m.Register)
  },
  {
    path: 'settings/theme',
    data: { settingsPage: 'theme' },
    loadComponent: () => import('./features/settings/public-settings-page/public-settings-page').then(m => m.PublicSettingsPage)
  },
  {
    path: 'settings/language',
    data: { settingsPage: 'language' },
    loadComponent: () => import('./features/settings/public-settings-page/public-settings-page').then(m => m.PublicSettingsPage)
  },
  {
    path: 'chat',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/chat-wrapper').then(m => m.ChatWrapper),
    children: [
      { path: 'city', data: { page: 'city', tab: 'city', citySegment: 'news' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/notifications', data: { page: 'city', tab: 'city', citySegment: 'notifications' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info', data: { page: 'city', tab: 'city', citySegment: 'info', cityInfoPage: 'menu' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/rules', data: { page: 'city', tab: 'city', citySegment: 'info', cityInfoPage: 'rules' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/city-hall', data: { page: 'city', tab: 'city', citySegment: 'info', cityInfoPage: 'city-hall' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/police', data: { page: 'city', tab: 'city', citySegment: 'info', cityInfoPage: 'police' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'menu' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings/election', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'election' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings/recall', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'recall' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings/economy', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'economy' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings/roles', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'roles' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings/locations', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'city/info/settings/transactions', data: { page: 'city-settings', tab: 'profile', citySettingsPage: 'transactions' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'me', data: { page: 'profile', tab: 'profile' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'settings/theme', data: { page: 'settings', tab: 'profile', settingsPage: 'theme' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'settings/language', data: { page: 'settings', tab: 'profile', settingsPage: 'language' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'settings', data: { page: 'settings', tab: 'profile', settingsPage: 'menu' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: '', data: { page: 'empty', tab: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'location/create', data: { page: 'create', tab: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'location/find', data: { page: 'find', tab: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'work', data: { page: 'work', tab: 'profile' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      // Локация адресуется code, а не id: code уникален в пределах города,
      // город резолвится на бэке из персонажа. Список комнат отдельного
      // маршрута не имеет: на мобиле он рисуется на том же экране, что и
      // главное меню локации.
      { path: 'location/:code/main', data: { page: 'location', tab: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'location/:code/feature/:featureId', data: { page: 'location', tab: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      { path: 'location/:code/room/:roomId', data: { page: 'location', tab: 'locations' }, loadComponent: () => import('./layout/chat-shell/chat-shell').then(m => m.ChatShell) },
      {
        path: 'location/:code',
        pathMatch: 'full',
        redirectTo: (route) => `/chat/location/${route.params['code']}/main`,
      },
      { path: 'error', data: { page: 'error' }, loadComponent: () => import('./features/error/chat-access-error/chat-access-error').then(m => m.ChatAccessError) },
    ]
  },
  {
    path: 'work',
    canActivate: [authGuard],
    loadComponent: () => import('./features/economy/work-page/work-page').then(m => m.WorkPage)
  },
  { path: '**', redirectTo: 'chat' }
];
