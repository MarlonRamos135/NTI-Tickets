import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./login-page').then((module) => module.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./dashboard-page').then((module) => module.DashboardPage),
  },
  {
    path: 'tickets',
    canActivate: [authGuard],
    loadComponent: () => import('./tickets-page').then((module) => module.TicketsPage),
  },
  {
    path: 'tickets/new',
    canActivate: [authGuard],
    loadComponent: () => import('./ticket-create-page').then((module) => module.TicketCreatePage),
  },
  {
    path: 'tickets/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./ticket-detail-page').then((module) => module.TicketDetailPage),
  },
  {
    path: 'services',
    canActivate: [authGuard],
    loadComponent: () => import('./services-page').then((module) => module.ServicesPage),
  },
  {
    path: 'users',
    canActivate: [authGuard],
    data: { roles: ['administrator'] },
    loadComponent: () => import('./users-page').then((module) => module.UsersPage),
  },
  { path: '**', redirectTo: '' },
];
