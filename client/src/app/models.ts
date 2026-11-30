export type UserRole = 'administrator' | 'service_manager' | 'technician' | 'end_user';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'high' | 'medium' | 'low';
export type TicketType = 'incident' | 'problem' | 'change';
export type ServiceCategory = 'infrastructure' | 'applications' | 'support';

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  isActive: boolean;
}

export interface Service {
  id: number;
  name: string;
  description: string;
  category: ServiceCategory;
  isActive: boolean;
}

export interface Ticket {
  id: number;
  ticketNumber: string;
  title: string;
  description: string;
  type: TicketType;
  typeLabel: string;
  serviceId: number;
  serviceName: string;
  requesterId: number;
  requesterName: string;
  requesterEmail: string;
  assignedToId: number | null;
  assignedToName: string | null;
  priority: TicketPriority;
  priorityLabel: string;
  impact: TicketPriority;
  urgency: TicketPriority;
  status: TicketStatus;
  statusLabel: string;
  rootCause: string;
  changeApproved: boolean;
  createdAt: string;
  updatedAt: string;
  dueAt: string;
  resolvedAt: string | null;
  isOverdue: boolean;
  history?: TicketHistory[];
  comments?: TicketComment[];
  relatedTickets?: RelatedTicket[];
}

export interface TicketHistory {
  id: number;
  message: string;
  actor: string;
  createdAt: string;
}

export interface TicketComment {
  id: number;
  body: string;
  isInternal: boolean;
  createdAt: string;
  author: string;
}

export interface RelatedTicket {
  id: number;
  ticketNumber: string;
  title: string;
  status: TicketStatus;
  ticket_type: TicketType;
}

export interface DashboardData {
  openCount: number;
  inProgressCount: number;
  overdueCount: number;
  unassignedCount: number;
  serviceCount: number;
  userCount: number | null;
  recentTickets: Ticket[];
}

export interface TicketPayload {
  serviceId: number;
  type: TicketType;
  title: string;
  description: string;
  impact: TicketPriority;
  urgency: TicketPriority;
}

export function isManager(role: UserRole): boolean {
  return role === 'administrator' || role === 'service_manager';
}
