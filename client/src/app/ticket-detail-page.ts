import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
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
  protected relatedIds: number[] = [];
  protected incidentSearch = '';
  private readonly destroyRef = inject(DestroyRef);
  private ticketRequest?: Subscription;
  private currentId = 0;

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.currentId = Number(params.get('id'));
      this.ticket.set(null);
      this.comment = '';
      this.internalNote = false;
      this.incidentSearch = '';
      this.load(this.currentId);
    });
    if (this.canManage()) {
      this.api.technicians().subscribe({
        next: (technicians) => this.technicians.set(technicians),
        error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
      });
      this.api.tickets().subscribe({
        next: (tickets) => this.incidents.set(tickets.filter((ticket) => ticket.type === 'incident')),
        error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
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
      error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
    });
  }

  protected assign(): void {
    const ticket = this.ticket();
    if (!ticket || !this.assignedId) return;
    this.api.assignTicket(ticket.id, this.assignedId).subscribe({
      next: () => this.load(ticket.id, 'Técnico asignado.'),
      error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
    });
  }

  protected approve(): void {
    const ticket = this.ticket();
    if (!ticket) return;
    this.api.approveChange(ticket.id).subscribe({
      next: () => this.load(ticket.id, 'Solicitud de cambio aprobada.'),
      error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
    });
  }

  protected filteredIncidents(): Ticket[] {
    const search = this.incidentSearch.trim().toLowerCase();
    return this.incidents().filter((incident) => this.relatedIds.includes(incident.id)
      || `${incident.ticketNumber} ${incident.title}`.toLowerCase().includes(search));
  }

  protected toggleIncident(id: number, selected: boolean): void {
    this.relatedIds = selected ? [...new Set([...this.relatedIds, id])] : this.relatedIds.filter((value) => value !== id);
  }

  protected saveAnalysis(): void {
    const ticket = this.ticket();
    if (!ticket) return;
    const ids = this.relatedIds;
    this.api.updateProblemAnalysis(ticket.id, this.rootCause, ids).subscribe({
      next: () => this.load(ticket.id, 'Análisis del problema guardado.'),
      error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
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
      error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
    });
  }

  protected setPriorityLabel(level: TicketPriority): string {
    return { high: 'Alto', medium: 'Medio', low: 'Bajo' }[level];
  }

  protected typeLabel(type: string): string {
    return { incident: 'Incidente', problem: 'Problema', change: 'Solicitud de cambio' }[type] ?? type;
  }

  private load(id: number, notice = ''): void {
    if (id !== this.currentId) return;
    this.ticketRequest?.unsubscribe();
    this.error.set('');
    this.notice.set(notice);
    this.ticketRequest = this.api.ticket(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ticket) => {
        this.ticket.set(ticket);
        this.newStatus = ticket.status;
        this.rootCause = ticket.rootCause;
        this.relatedIds = ticket.relatedTickets?.filter((related) => related.ticket_type === 'incident').map((related) => related.id) ?? [];
        this.assignedId = ticket.assignedToId ?? 0;
      },
      error: (error: unknown) => { this.notice.set(''); this.error.set(errorMessage(error)); },
    });
  }
}
