import 'dotenv/config';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { database } from './db.js';

const app = express();
const port = Number(process.env.PORT ?? 3000);
const jwtSecret = process.env.JWT_SECRET ?? 'dev-only-secret-change-before-deploy';
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('Configura un JWT_SECRET de al menos 32 caracteres antes de iniciar en producción.');
}
const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 60 * 60 * 1000,
  path: '/',
};
const roles = {
  administrator: 'Administrador',
  service_manager: 'Gestor de servicios',
  technician: 'Técnico de soporte',
  end_user: 'Usuario final',
};
const levels = { low: 1, medium: 2, high: 3 };
const allowedTypes = new Set(['incident', 'problem', 'change']);
const allowedLevels = new Set(['low', 'medium', 'high']);
const allowedStatuses = new Set(['open', 'in_progress', 'resolved', 'closed']);
const managers = new Set(['administrator', 'service_manager']);

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const api = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

function publicUser(user) {
  return {
    id: user.id,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    role: user.role,
    roleLabel: roles[user.role],
    isActive: Boolean(user.is_active),
  };
}

function serviceSummary(service) {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    category: service.category,
    isActive: Boolean(service.is_active),
    createdAt: service.created_at,
  };
}

function authenticate(request, response, next) {
  const token = request.cookies.session;
  if (!token) return response.status(401).json({ error: 'Inicia sesión para continuar.' });
  try {
    request.auth = jwt.verify(token, jwtSecret);
    const user = database.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(request.auth.sub);
    if (!user) return response.status(401).json({ error: 'La sesión ya no es válida.' });
    request.user = user;
    return next();
  } catch {
    return response.status(401).json({ error: 'La sesión expiró. Inicia sesión nuevamente.' });
  }
}

function requireRoles(...allowedRoles) {
  return (request, response, next) => {
    if (!allowedRoles.includes(request.user.role)) {
      return response.status(403).json({ error: 'No tienes permiso para realizar esta acción.' });
    }
    return next();
  };
}

function canManageTickets(user) {
  return managers.has(user.role) || user.role === 'technician';
}

function ticketIsVisible(user, ticket) {
  return managers.has(user.role)
    || ticket.requester_id === user.id
    || ticket.assigned_to_id === user.id
    || (user.role === 'technician' && ticket.status === 'open' && ticket.assigned_to_id === null);
}

function calculatePriority(impact, urgency) {
  const score = levels[impact] + levels[urgency];
  if (score >= 5) return 'high';
  if (score <= 2) return 'low';
  return 'medium';
}

function addHistory(ticketId, actorId, message) {
  database.prepare(
    'INSERT INTO ticket_history (ticket_id, actor_id, message) VALUES (?, ?, ?)',
  ).run(ticketId, actorId, message);
}

function ticketSummary(row) {
  return {
    id: row.id,
    ticketNumber: `T-${String(row.id).padStart(5, '0')}`,
    title: row.title,
    description: row.description,
    type: row.ticket_type,
    typeLabel: { incident: 'Incidente', problem: 'Problema', change: 'Solicitud de cambio' }[row.ticket_type],
    serviceId: row.service_id,
    serviceName: row.service_name,
    requesterId: row.requester_id,
    requesterName: [row.requester_first_name, row.requester_last_name].filter(Boolean).join(' ') || row.requester_email,
    requesterEmail: row.requester_email,
    assignedToId: row.assigned_to_id,
    assignedToName: row.assignee_id
      ? [row.assignee_first_name, row.assignee_last_name].filter(Boolean).join(' ') || row.assignee_email
      : null,
    priority: row.priority,
    priorityLabel: { high: 'Alto', medium: 'Medio', low: 'Bajo' }[row.priority],
    impact: row.impact,
    urgency: row.urgency,
    status: row.status,
    statusLabel: { open: 'Abierto', in_progress: 'En progreso', resolved: 'Resuelto', closed: 'Cerrado' }[row.status],
    rootCause: row.root_cause,
    changeApproved: Boolean(row.change_approved),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    dueAt: row.due_at,
    resolvedAt: row.resolved_at,
    isOverdue: new Date(row.due_at).getTime() < Date.now()
      && !['resolved', 'closed'].includes(row.status),
  };
}

const ticketSelect = `
  SELECT t.*, s.name AS service_name,
    r.first_name AS requester_first_name, r.last_name AS requester_last_name, r.email AS requester_email,
    a.id AS assignee_id, a.first_name AS assignee_first_name, a.last_name AS assignee_last_name, a.email AS assignee_email
  FROM tickets t
  JOIN services s ON s.id = t.service_id
  JOIN users r ON r.id = t.requester_id
  LEFT JOIN users a ON a.id = t.assigned_to_id
`;

api.post('/auth/login', loginLimiter, async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim() : '';
  const password = typeof request.body?.password === 'string' ? request.body.password : '';
  const user = database.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email);
  if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
    return response.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  const token = jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn: '8h' });
  response.cookie('session', token, cookieOptions);
  return response.json({ user: publicUser(user) });
});

api.post('/auth/logout', (request, response) => {
  response.clearCookie('session', { ...cookieOptions, maxAge: undefined });
  return response.status(204).end();
});

api.get('/auth/me', authenticate, (request, response) => {
  response.json({ user: publicUser(request.user) });
});

api.use(authenticate);

api.get('/dashboard', (request, response) => {
  let where = '';
  let parameters = [];
  if (request.user.role === 'end_user') {
    where = 'WHERE t.requester_id = ?';
    parameters = [request.user.id];
  } else if (request.user.role === 'technician') {
    where = "WHERE t.assigned_to_id = ? OR (t.status = 'open' AND t.assigned_to_id IS NULL)";
    parameters = [request.user.id];
  }
  const rows = database.prepare(`${ticketSelect} ${where} ORDER BY t.created_at DESC`).all(...parameters);
  const tickets = rows.map(ticketSummary);
  response.json({
    openCount: tickets.filter((ticket) => ticket.status === 'open').length,
    inProgressCount: tickets.filter((ticket) => ticket.status === 'in_progress').length,
    overdueCount: tickets.filter((ticket) => ticket.isOverdue).length,
    unassignedCount: tickets.filter((ticket) => !ticket.assignedToId && !['resolved', 'closed'].includes(ticket.status)).length,
    serviceCount: database.prepare('SELECT COUNT(*) AS count FROM services WHERE is_active = 1').get().count,
    userCount: managers.has(request.user.role)
      ? database.prepare('SELECT COUNT(*) AS count FROM users WHERE is_active = 1').get().count
      : null,
    recentTickets: tickets.slice(0, 8),
  });
});

api.get('/services', (request, response) => {
  const search = typeof request.query.q === 'string' ? `%${request.query.q.trim()}%` : null;
  const activeOnly = request.user.role === 'end_user';
  let rows = database.prepare(`
    SELECT * FROM services
    WHERE (? IS NULL OR name LIKE ? OR description LIKE ?)
      AND (? = 0 OR is_active = 1)
    ORDER BY name
  `).all(search, search, search, Number(activeOnly));
  response.json(rows.map(serviceSummary));
});

api.post('/services', requireRoles(...managers), (request, response) => {
  const { name, description = '', category, isActive = true } = request.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || !['infrastructure', 'applications', 'support'].includes(category)) {
    return response.status(400).json({ error: 'Ingresa un nombre y una categoría de servicio válidos.' });
  }
  try {
    const result = database.prepare(`
      INSERT INTO services (name, description, category, is_active) VALUES (?, ?, ?, ?)
    `).run(name.trim(), String(description).trim(), category, Number(Boolean(isActive)));
    const service = database.prepare('SELECT * FROM services WHERE id = ?').get(result.lastInsertRowid);
    return response.status(201).json(serviceSummary(service));
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return response.status(409).json({ error: 'Ya existe un servicio con ese nombre.' });
    }
    throw error;
  }
});

api.patch('/services/:id', requireRoles(...managers), (request, response) => {
  const service = database.prepare('SELECT * FROM services WHERE id = ?').get(request.params.id);
  if (!service) return response.status(404).json({ error: 'Servicio no encontrado.' });
  const name = typeof request.body?.name === 'string' ? request.body.name.trim() : service.name;
  const description = typeof request.body?.description === 'string' ? request.body.description.trim() : service.description;
  const category = request.body?.category ?? service.category;
  const isActive = request.body?.isActive === undefined ? service.is_active : Number(Boolean(request.body.isActive));
  if (name.length < 2 || !['infrastructure', 'applications', 'support'].includes(category)) {
    return response.status(400).json({ error: 'Los datos del servicio no son válidos.' });
  }
  try {
    database.prepare(`
      UPDATE services SET name = ?, description = ?, category = ?, is_active = ? WHERE id = ?
    `).run(name, description, category, isActive, service.id);
    const updated = database.prepare('SELECT * FROM services WHERE id = ?').get(service.id);
    return response.json(serviceSummary(updated));
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return response.status(409).json({ error: 'Ya existe un servicio con ese nombre.' });
    }
    throw error;
  }
});

api.delete('/services/:id', requireRoles(...managers), (request, response) => {
  const service = database.prepare('SELECT id FROM services WHERE id = ?').get(request.params.id);
  if (!service) return response.status(404).json({ error: 'Servicio no encontrado.' });
  if (database.prepare('SELECT 1 FROM tickets WHERE service_id = ? LIMIT 1').get(service.id)) {
    return response.status(409).json({ error: 'El servicio tiene tickets asociados. Puedes archivarlo para conservar el historial.' });
  }
  database.prepare('DELETE FROM services WHERE id = ?').run(service.id);
  return response.status(204).end();
});

api.get('/users', requireRoles('administrator'), (request, response) => {
  const search = typeof request.query.q === 'string' ? `%${request.query.q.trim()}%` : null;
  const users = database.prepare(`
    SELECT * FROM users
    WHERE ? IS NULL OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?
    ORDER BY last_name, first_name
  `).all(search, search, search, search);
  response.json(users.map(publicUser));
});

api.post('/users', requireRoles('administrator'), async (request, response) => {
  const { firstName, lastName = '', email, password, role } = request.body ?? {};
  if (typeof firstName !== 'string' || firstName.trim().length < 1
    || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || typeof password !== 'string' || password.length < 8
    || !Object.hasOwn(roles, role)) {
    return response.status(400).json({ error: 'Completa nombre, correo, rol y una contraseña de al menos 8 caracteres.' });
  }
  try {
    const hash = await bcrypt.hash(password, 12);
    const result = database.prepare(`
      INSERT INTO users (first_name, last_name, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(firstName.trim(), String(lastName).trim(), email.trim(), hash, role);
    return response.status(201).json(publicUser(database.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid)));
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return response.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    }
    throw error;
  }
});

api.patch('/users/:id', requireRoles('administrator'), async (request, response) => {
  const user = database.prepare('SELECT * FROM users WHERE id = ?').get(request.params.id);
  if (!user) return response.status(404).json({ error: 'Usuario no encontrado.' });
  const { firstName, lastName, role, isActive, password } = request.body ?? {};
  if (role !== undefined && !Object.hasOwn(roles, role)) {
    return response.status(400).json({ error: 'El rol seleccionado no es válido.' });
  }
  if (typeof password === 'string' && password.length > 0 && password.length < 8) {
    return response.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
  }
  if (request.user.id === user.id && isActive === false) {
    return response.status(400).json({ error: 'No puedes desactivar tu propia cuenta.' });
  }
  const passwordHash = password ? await bcrypt.hash(password, 12) : user.password_hash;
  database.prepare(`
    UPDATE users SET first_name = ?, last_name = ?, role = ?, is_active = ?, password_hash = ?
    WHERE id = ?
  `).run(
    typeof firstName === 'string' ? firstName.trim() : user.first_name,
    typeof lastName === 'string' ? lastName.trim() : user.last_name,
    role ?? user.role,
    isActive === undefined ? user.is_active : Number(Boolean(isActive)),
    passwordHash,
    user.id,
  );
  const updated = database.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  return response.json(publicUser(updated));
});

api.get('/technicians', requireRoles(...managers), (request, response) => {
  const users = database.prepare(`
    SELECT * FROM users WHERE role = 'technician' AND is_active = 1
    ORDER BY last_name, first_name
  `).all();
  response.json(users.map(publicUser));
});

api.get('/tickets', (request, response) => {
  const clauses = [];
  const parameters = [];
  if (request.user.role === 'end_user') {
    clauses.push('t.requester_id = ?');
    parameters.push(request.user.id);
  } else if (request.user.role === 'technician') {
    clauses.push('(t.assigned_to_id = ? OR (t.status = \'open\' AND t.assigned_to_id IS NULL))');
    parameters.push(request.user.id);
  }
  const search = typeof request.query.q === 'string' ? request.query.q.trim() : '';
  if (search) {
    clauses.push('(t.title LIKE ? OR t.description LIKE ? OR r.email LIKE ? OR r.first_name LIKE ?)');
    const term = `%${search}%`;
    parameters.push(term, term, term, term);
  }
  if (allowedStatuses.has(request.query.status)) {
    clauses.push('t.status = ?');
    parameters.push(request.query.status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const tickets = database.prepare(`${ticketSelect} ${where} ORDER BY t.created_at DESC`)
    .all(...parameters).map(ticketSummary);
  response.json(tickets);
});

api.post('/tickets', (request, response) => {
  const { serviceId, type, title, description, impact, urgency } = request.body ?? {};
  const service = database.prepare('SELECT id FROM services WHERE id = ? AND is_active = 1').get(serviceId);
  if (!service || !allowedTypes.has(type)
    || typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 160
    || typeof description !== 'string' || description.trim().length < 5
    || !allowedLevels.has(impact) || !allowedLevels.has(urgency)) {
    return response.status(400).json({ error: 'Revisa el servicio, tipo, asunto, descripción, impacto y urgencia.' });
  }
  const priority = calculatePriority(impact, urgency);
  const slaHours = { high: 4, medium: 24, low: 72 }[priority];
  const dueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000).toISOString();
  const result = database.prepare(`
    INSERT INTO tickets (requester_id, service_id, ticket_type, title, description, impact, urgency, priority, due_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(request.user.id, service.id, type, title.trim(), description.trim(), impact, urgency, priority, dueAt);
  const ticketId = Number(result.lastInsertRowid);
  addHistory(ticketId, request.user.id, `Ticket creado · Prioridad ${{ high: 'Alta', medium: 'Media', low: 'Baja' }[priority]}`);
  const ticket = ticketSummary(database.prepare(`${ticketSelect} WHERE t.id = ?`).get(ticketId));
  return response.status(201).json(ticket);
});

api.get('/tickets/:id', (request, response) => {
  const row = database.prepare(`${ticketSelect} WHERE t.id = ?`).get(request.params.id);
  if (!row) return response.status(404).json({ error: 'Ticket no encontrado.' });
  if (!ticketIsVisible(request.user, row)) return response.status(403).json({ error: 'No tienes permiso para ver este ticket.' });

  const ticket = ticketSummary(row);
  ticket.history = database.prepare(`
    SELECT h.id, h.message, h.created_at AS createdAt, u.first_name AS firstName, u.last_name AS lastName, u.email
    FROM ticket_history h JOIN users u ON u.id = h.actor_id
    WHERE h.ticket_id = ? ORDER BY h.created_at
  `).all(row.id).filter((entry) => canManageTickets(request.user) || entry.message !== 'Se agregó una nota interna').map((entry) => ({
    id: entry.id,
    message: entry.message,
    actor: [entry.firstName, entry.lastName].filter(Boolean).join(' ') || entry.email,
    createdAt: entry.createdAt,
  }));
  const comments = database.prepare(`
    SELECT c.id, c.body, c.is_internal AS isInternal, c.created_at AS createdAt,
      u.first_name AS firstName, u.last_name AS lastName, u.email
    FROM ticket_comments c JOIN users u ON u.id = c.author_id
    WHERE c.ticket_id = ? ORDER BY c.created_at
  `).all(row.id);
  ticket.comments = comments
    .filter((comment) => !comment.isInternal || canManageTickets(request.user))
    .map((comment) => ({
      id: comment.id,
      body: comment.body,
      isInternal: Boolean(comment.isInternal),
      createdAt: comment.createdAt,
      author: [comment.firstName, comment.lastName].filter(Boolean).join(' ') || comment.email,
    }));
  ticket.relatedTickets = database.prepare(`
    SELECT t.id, t.title, t.status, t.ticket_type, t.requester_id, t.assigned_to_id
    FROM related_tickets rel JOIN tickets t ON t.id = rel.related_ticket_id
    WHERE rel.ticket_id = ?
    UNION
    SELECT t.id, t.title, t.status, t.ticket_type, t.requester_id, t.assigned_to_id
    FROM related_tickets rel JOIN tickets t ON t.id = rel.ticket_id
    WHERE rel.related_ticket_id = ?
  `).all(row.id, row.id).filter((related) => ticketIsVisible(request.user, related)).map(({ requester_id, assigned_to_id, ...related }) => ({
    ...related,
    ticketNumber: `T-${String(related.id).padStart(5, '0')}`,
  }));
  return response.json(ticket);
});

api.patch('/tickets/:id/status', (request, response) => {
  const ticket = database.prepare('SELECT * FROM tickets WHERE id = ?').get(request.params.id);
  if (!ticket) return response.status(404).json({ error: 'Ticket no encontrado.' });
  if (!ticketIsVisible(request.user, ticket)) return response.status(403).json({ error: 'No tienes permiso para actualizar este ticket.' });
  const { status } = request.body ?? {};
  if (!allowedStatuses.has(status)) return response.status(400).json({ error: 'El estado seleccionado no es válido.' });
  const requesterClosingResolved = request.user.id === ticket.requester_id
    && ticket.status === 'resolved' && status === 'closed';
  if (!requesterClosingResolved && !canManageTickets(request.user)) {
    return response.status(403).json({ error: 'Solo el equipo de soporte puede actualizar el estado.' });
  }
  if (ticket.ticket_type === 'change' && status === 'in_progress' && !ticket.change_approved) {
    return response.status(400).json({ error: 'El gestor de servicios debe aprobar el cambio antes de iniciarlo.' });
  }
  const previous = ticket.status;
  const resolvedAt = ['resolved', 'closed'].includes(status) ? (ticket.resolved_at ?? new Date().toISOString()) : null;
  database.prepare(`
    UPDATE tickets SET status = ?, resolved_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).run(status, resolvedAt, ticket.id);
  const labels = { open: 'Abierto', in_progress: 'En progreso', resolved: 'Resuelto', closed: 'Cerrado' };
  addHistory(ticket.id, request.user.id, `Estado actualizado: ${labels[previous]} → ${labels[status]}`);
  return response.json(ticketSummary(database.prepare(`${ticketSelect} WHERE t.id = ?`).get(ticket.id)));
});

api.patch('/tickets/:id/assign', requireRoles(...managers), (request, response) => {
  const ticket = database.prepare('SELECT * FROM tickets WHERE id = ?').get(request.params.id);
  if (!ticket) return response.status(404).json({ error: 'Ticket no encontrado.' });
  const technician = database.prepare(`
    SELECT * FROM users WHERE id = ? AND role = 'technician' AND is_active = 1
  `).get(request.body?.technicianId);
  if (!technician) return response.status(400).json({ error: 'Selecciona un técnico activo.' });
  database.prepare('UPDATE tickets SET assigned_to_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(technician.id, ticket.id);
  addHistory(ticket.id, request.user.id, `Asignado a ${[technician.first_name, technician.last_name].filter(Boolean).join(' ') || technician.email}`);
  return response.json(ticketSummary(database.prepare(`${ticketSelect} WHERE t.id = ?`).get(ticket.id)));
});

api.patch('/tickets/:id/approve', requireRoles(...managers), (request, response) => {
  const ticket = database.prepare('SELECT * FROM tickets WHERE id = ? AND ticket_type = \'change\'').get(request.params.id);
  if (!ticket) return response.status(404).json({ error: 'Solicitud de cambio no encontrada.' });
  database.prepare('UPDATE tickets SET change_approved = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(ticket.id);
  addHistory(ticket.id, request.user.id, 'Solicitud de cambio aprobada');
  return response.json(ticketSummary(database.prepare(`${ticketSelect} WHERE t.id = ?`).get(ticket.id)));
});

api.patch('/tickets/:id/analysis', requireRoles(...managers), (request, response) => {
  const ticket = database.prepare('SELECT * FROM tickets WHERE id = ? AND ticket_type = \'problem\'').get(request.params.id);
  if (!ticket) return response.status(404).json({ error: 'Problema no encontrado.' });
  const rootCause = typeof request.body?.rootCause === 'string' ? request.body.rootCause.trim() : '';
  const relatedIds = Array.isArray(request.body?.relatedTicketIds) ? request.body.relatedTicketIds : [];
  if (relatedIds.length > 100 || relatedIds.some((id) => !Number.isInteger(Number(id)))) {
    return response.status(400).json({ error: 'La lista de incidentes relacionados no es válida.' });
  }
  const relatedRows = relatedIds.length
    ? database.prepare(`
      SELECT id FROM tickets WHERE id IN (${relatedIds.map(() => '?').join(',')})
      AND ticket_type = 'incident' AND id <> ?
    `).all(...relatedIds.map(Number), ticket.id)
    : [];
  if (relatedRows.length !== new Set(relatedIds.map(Number)).size) {
    return response.status(400).json({ error: 'Solo se pueden relacionar incidentes existentes.' });
  }
  database.exec('BEGIN IMMEDIATE');
  try {
    database.prepare('UPDATE tickets SET root_cause = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(rootCause, ticket.id);
    database.prepare('DELETE FROM related_tickets WHERE ticket_id = ? OR related_ticket_id = ?')
      .run(ticket.id, ticket.id);
    const insertRelated = database.prepare('INSERT INTO related_tickets (ticket_id, related_ticket_id) VALUES (?, ?)');
    for (const related of relatedRows) insertRelated.run(ticket.id, related.id);
    addHistory(ticket.id, request.user.id, 'Se actualizó el análisis del problema');
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  return response.json({ saved: true });
});

api.post('/tickets/:id/comments', (request, response) => {
  const ticket = database.prepare('SELECT * FROM tickets WHERE id = ?').get(request.params.id);
  if (!ticket) return response.status(404).json({ error: 'Ticket no encontrado.' });
  if (!ticketIsVisible(request.user, ticket)) return response.status(403).json({ error: 'No tienes permiso para comentar en este ticket.' });
  const body = typeof request.body?.body === 'string' ? request.body.body.trim() : '';
  if (body.length < 1 || body.length > 5000) return response.status(400).json({ error: 'El comentario no puede estar vacío ni superar 5000 caracteres.' });
  const isInternal = Boolean(request.body?.isInternal) && canManageTickets(request.user);
  database.prepare('INSERT INTO ticket_comments (ticket_id, author_id, body, is_internal) VALUES (?, ?, ?, ?)')
    .run(ticket.id, request.user.id, body, Number(isInternal));
  addHistory(ticket.id, request.user.id, isInternal ? 'Se agregó una nota interna' : 'Se agregó un comentario');
  return response.status(201).json({ saved: true });
});

app.use('/api', api);
app.use('/api', (error, request, response, next) => {
  console.error(error);
  if (response.headersSent) return next(error);
  return response.status(500).json({ error: 'Ocurrió un error inesperado en el servidor.' });
});

const clientDist = resolve('client/dist/web/browser');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*splat', (request, response) => response.sendFile(join(clientDist, 'index.html')));
}

app.listen(port, () => {
  console.log(`ITE4OAF API disponible en http://localhost:${port}`);
});
