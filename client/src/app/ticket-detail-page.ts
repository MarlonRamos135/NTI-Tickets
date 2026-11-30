import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from './api.service';
import { Ticket, TicketPriority, TicketStatus, User, isManager } from './models';
import { SessionService } from './session.service';
import { errorMessage, formatDate, statusOptions } from './utils';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './ticket-detail-page.html',
})
export class TicketDetailPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly session = inject(SessionService);
  protected readonly ticket = signal<Ticket | null>(null);
  protected readonly technicians = signal<User[]>([]);
  protected readonly incidents = signal<Ticket[]>([]);
  protected readonly statusOptions = statusOptions;
  protected readonly formatDate = formatDate;
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected assignedId = 0;
  protected newStatus: TicketStatus = 'open';
  protected comment = '';
  protected internalNote = false;
  protected rootCause = '';
  protected relatedIds = '';

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.load(id);
    if (this.canManage()) {
      this.api.technicians().subscribe({
        next: (technicians) => this.technicians.set(technicians),
        error: (error: unknown) => this.error.set(errorMessage(error)),
      });
      this.api.tickets().subscribe({
        next: (tickets) => this.incidents.set(tickets.filter((ticket) => ticket.type === 'incident' && ticket.id !== id)),
        error: (error: unknown) => this.error.set(errorMessage(error)),
      });
    }
  }

  protected canManage(): boolean {
    const role = this.session.user()?.role;
    return role ? isManager(role) : false;
  }

  protected canWork(): boolean {
    const role = this.session.user()?.role;
    return role === 'administrator' || role === 'service_manager' || role === 'technician';
  }

  protected isRequester(): boolean {
    return this.session.user()?.id === this.ticket()?.requesterId;
  }

  protected canCommentInternal(): boolean {
    return this.canWork();
  }

  protected updateStatus(): void {
    const ticket = this.ticket();
    if (!ticket) return;
    this.api.updateTicketStatus(ticket.id, this.newStatus).subscribe({
      next: () => this.load(ticket.id, 'Estado actualizado.'),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected assign(): void {
    const ticket = this.ticket();
    if (!ticket || !this.assignedId) return;
    this.api.assignTicket(ticket.id, this.assignedId).subscribe({
      next: () => this.load(ticket.id, 'Técnico asignado.'),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected approve(): void {
    const ticket = this.ticket();
    if (!ticket) return;
    this.api.approveChange(ticket.id).subscribe({
      next: () => this.load(ticket.id, 'Solicitud de cambio aprobada.'),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected saveAnalysis(): void {
    const ticket = this.ticket();
    if (!ticket) return;
    const values = this.relatedIds.split(',').map((value) => value.trim()).filter(Boolean);
    if (values.some((value) => !/^\d+$/.test(value) || Number(value) < 1)) {
      this.error.set('Ingresa IDs de incidentes válidos, separados por comas.');
      return;
    }
    const ids = values.map(Number);
    if (new Set(ids).size !== ids.length) {
      this.error.set('No repitas un ID de incidente.');
      return;
    }
    this.api.updateProblemAnalysis(ticket.id, this.rootCause, ids).subscribe({
      next: () => this.load(ticket.id, 'Análisis del problema guardado.'),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected postComment(): void {
    const ticket = this.ticket();
    if (!ticket || !this.comment.trim()) return;
    this.api.addComment(ticket.id, this.comment, this.internalNote).subscribe({
      next: () => {
        this.comment = '';
        this.internalNote = false;
        this.load(ticket.id, 'Comentario agregado.');
      },
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected setPriorityLabel(level: TicketPriority): string {
    return { high: 'Alto', medium: 'Medio', low: 'Bajo' }[level];
  }

  protected typeLabel(type: string): string {
    return { incident: 'Incidente', problem: 'Problema', change: 'Solicitud de cambio' }[type] ?? type;
  }

  private load(id: number, notice = ''): void {
    this.error.set('');
    this.notice.set(notice);
    this.api.ticket(id).subscribe({
      next: (ticket) => {
        this.ticket.set(ticket);
        this.newStatus = ticket.status;
        this.rootCause = ticket.rootCause;
        this.relatedIds = ticket.relatedTickets?.map((related) => String(related.id)).join(', ') ?? '';
        this.assignedId = ticket.assignedToId ?? 0;
      },
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }
}
