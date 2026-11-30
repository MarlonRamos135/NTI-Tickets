import { HttpErrorResponse } from '@angular/common/http';

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const serverMessage = error.error?.error;
    if (typeof serverMessage === 'string') return serverMessage;
    if (error.status === 0) return 'No se pudo conectar con el servidor. Verifica que la API esté iniciada.';
  }
  return 'Ocurrió un error inesperado. Inténtalo nuevamente.';
}

export function initials(firstName: string, lastName = ''): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const timestamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? `${value.replace(' ', 'T')}Z`
    : value;
  return new Intl.DateTimeFormat('es-SV', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
}

export const roleOptions = [
  { value: 'administrator', label: 'Administrador' },
  { value: 'service_manager', label: 'Gestor de servicios' },
  { value: 'technician', label: 'Técnico de soporte' },
  { value: 'end_user', label: 'Usuario final' },
] as const;

export const statusOptions = [
  { value: 'open', label: 'Abierto' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'resolved', label: 'Resuelto' },
  { value: 'closed', label: 'Cerrado' },
] as const;
