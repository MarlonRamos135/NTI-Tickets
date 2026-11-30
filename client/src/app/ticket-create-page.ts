import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from './api.service';
import { Service, TicketPayload } from './models';
import { errorMessage } from './utils';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './ticket-create-page.html',
})
export class TicketCreatePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly services = signal<Service[]>([]);
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  protected form: TicketPayload = {
    serviceId: 0,
    type: 'incident',
    title: '',
    description: '',
    impact: 'medium',
    urgency: 'medium',
  };

  ngOnInit(): void {
    this.api.services().subscribe({
      next: (services) => this.services.set(services.filter((service) => service.isActive)),
      error: (error: unknown) => this.error.set(errorMessage(error)),
    });
  }

  protected submit(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.api.createTicket(this.form).subscribe({
      next: (ticket) => void this.router.navigate(['/tickets', ticket.id]),
      error: (error: unknown) => {
        this.error.set(errorMessage(error));
        this.loading.set(false);
      },
    });
  }
}
