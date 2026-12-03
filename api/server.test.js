import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:net';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

async function findAvailablePort() {
  const server = createServer();
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose()));
  return address.port;
}

test('API completa el flujo inicial de autenticación, permisos y tickets', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'ite4oaf-api-test-'));
  const databasePath = join(temporaryDirectory, 'test.sqlite');
  const port = await findAvailablePort();
  const secret = 'integration-test-secret-with-at-least-thirty-two-characters';
  const environment = {
    ...process.env,
    DATABASE_PATH: databasePath,
    JWT_SECRET: secret,
    NODE_ENV: 'test',
    PORT: String(port),
  };
  let server;

  try {
    execFileSync(process.execPath, ['api/seed.js'], {
      cwd: projectRoot,
      env: environment,
      stdio: 'ignore',
    });
    server = spawn(process.execPath, ['api/server.js'], {
      cwd: projectRoot,
      env: environment,
      stdio: 'inherit',
    });
    const baseUrl = `http://127.0.0.1:${port}/api`;
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      try {
        const response = await fetch(`${baseUrl}/auth/me`);
        if (response.status === 401) {
          ready = true;
          break;
        }
      } catch {
        await delay(100);
      }
    }
    assert.equal(ready, true, 'API should become available');

    async function request(path, { method = 'GET', body, cookie } = {}) {
      const headers = {};
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (cookie) headers.cookie = cookie;
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = response.status === 204 ? null : await response.json();
      return { response, data };
    }

    async function login(email, password = 'TestPass123!') {
      const result = await request('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      assert.equal(result.response.status, 200);
      const cookie = result.response.headers.get('set-cookie')?.split(';')[0];
      assert.ok(cookie);
      return { cookie, user: result.data.user };
    }

    assert.equal((await request('/tickets')).response.status, 401);
    const admin = await login('administrador@gmail.com', 'nti104');

    const serviceResult = await request('/services', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        name: 'Servicio temporal de pruebas',
        description: 'Servicio creado en una base de datos temporal.',
        category: 'applications',
      },
    });
    assert.equal(serviceResult.response.status, 201);
    const serviceId = serviceResult.data.id;
    const removable = await request('/services', {
      method: 'POST', cookie: admin.cookie, body: { name: 'Servicio para eliminar', category: 'support' },
    });
    assert.equal(removable.response.status, 201);
    assert.equal((await request(`/services/${removable.data.id}`, { method: 'DELETE', cookie: admin.cookie })).response.status, 204);

    async function createUser(firstName, email, role) {
      const result = await request('/users', {
        method: 'POST',
        cookie: admin.cookie,
        body: { firstName, email, role, password: 'TestPass123!' },
      });
      assert.equal(result.response.status, 201);
      return result.data;
    }

    const manager = await createUser('Gestora', 'gestora@example.test', 'service_manager');
    const technician = await createUser('Técnico', 'tecnico@example.test', 'technician');
    const requester = await createUser('Solicitante', 'solicitante@example.test', 'end_user');
    const otherRequester = await createUser('Otra persona', 'otra@example.test', 'end_user');
    const managerSession = await login(manager.email);
    const technicianSession = await login(technician.email);
    const requesterSession = await login(requester.email);
    const otherSession = await login(otherRequester.email);

    assert.equal((await request('/users', { cookie: managerSession.cookie })).response.status, 403);
    const visibleServices = await request('/services', { cookie: requesterSession.cookie });
    assert.equal(visibleServices.response.status, 200);
    assert.equal(visibleServices.data.find((service) => service.id === serviceId).isActive, true);
    assert.equal(Object.hasOwn(visibleServices.data[0], 'is_active'), false);

    async function createTicket(type, title) {
      const result = await request('/tickets', {
        method: 'POST',
        cookie: requesterSession.cookie,
        body: {
          serviceId,
          type,
          title,
          description: `Descripción de prueba de ${title}.`,
          impact: 'high',
          urgency: 'medium',
        },
      });
      assert.equal(result.response.status, 201);
      assert.equal(result.data.priority, 'high');
      assert.ok(Number.isFinite(Date.parse(result.data.dueAt)));
      return result.data;
    }

    const incident = await createTicket('incident', 'Incidente temporal de prueba');
    const problem = await createTicket('problem', 'Problema temporal de prueba');
    const change = await createTicket('change', 'Cambio temporal de prueba');

    assert.match(incident.ticketNumber, /^T-\d{5}$/);
    assert.equal((await request(`/tickets/${incident.id}`, { cookie: otherSession.cookie })).response.status, 403);

    const unapprovedProgress = await request(`/tickets/${change.id}/status`, {
      method: 'PATCH',
      cookie: technicianSession.cookie,
      body: { status: 'in_progress' },
    });
    assert.equal(unapprovedProgress.response.status, 400);

    const approval = await request(`/tickets/${change.id}/approve`, {
      method: 'PATCH',
      cookie: managerSession.cookie,
      body: {},
    });
    assert.equal(approval.response.status, 200);
    assert.equal(approval.data.changeApproved, true);

    const assignment = await request(`/tickets/${change.id}/assign`, {
      method: 'PATCH',
      cookie: managerSession.cookie,
      body: { technicianId: technician.id },
    });
    assert.equal(assignment.response.status, 200);

    const progress = await request(`/tickets/${change.id}/status`, {
      method: 'PATCH',
      cookie: technicianSession.cookie,
      body: { status: 'in_progress' },
    });
    assert.equal(progress.response.status, 200);
    assert.equal(progress.data.status, 'in_progress');

    const internalComment = await request(`/tickets/${incident.id}/comments`, {
      method: 'POST',
      cookie: technicianSession.cookie,
      body: { body: 'Nota privada de prueba.', isInternal: true },
    });
    assert.equal(internalComment.response.status, 201);

    await request(`/tickets/${incident.id}/comments`, {
      method: 'POST',
      cookie: requesterSession.cookie,
      body: { body: 'Comentario público de prueba.' },
    });
    const requesterView = await request(`/tickets/${incident.id}`, { cookie: requesterSession.cookie });
    assert.equal(requesterView.data.comments.length, 1);
    assert.equal(requesterView.data.comments[0].isInternal, false);
    assert.ok(!requesterView.data.history.some((entry) => entry.message === 'Se agregó una nota interna'));
    assert.equal((await request(`/services/${serviceId}`, { method: 'DELETE', cookie: requesterSession.cookie })).response.status, 403);
    assert.equal((await request(`/services/${serviceId}`, { method: 'DELETE', cookie: managerSession.cookie })).response.status, 409);

    const resolution = await request(`/tickets/${incident.id}/status`, {
      method: 'PATCH',
      cookie: technicianSession.cookie,
      body: { status: 'resolved' },
    });
    assert.equal(resolution.response.status, 200);
    const confirmation = await request(`/tickets/${incident.id}/status`, {
      method: 'PATCH',
      cookie: requesterSession.cookie,
      body: { status: 'closed' },
    });
    assert.equal(confirmation.response.status, 200);
    assert.equal(confirmation.data.status, 'closed');
    assert.equal(confirmation.data.resolvedAt, resolution.data.resolvedAt);

    const analysis = await request(`/tickets/${problem.id}/analysis`, {
      method: 'PATCH',
      cookie: managerSession.cookie,
      body: { rootCause: 'Causa de prueba.', relatedTicketIds: [incident.id] },
    });
    assert.equal(analysis.response.status, 200);
    const problemDetails = await request(`/tickets/${problem.id}`, { cookie: managerSession.cookie });
    assert.equal(problemDetails.data.rootCause, 'Causa de prueba.');
    assert.equal(problemDetails.data.relatedTickets[0].id, incident.id);
  } finally {
    if (server && server.exitCode === null) {
      server.kill();
      await once(server, 'exit');
    }
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});
