import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { database } from './db.js';

const addUser = database.prepare(`
  INSERT INTO users (first_name, last_name, email, password_hash, role)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(email) DO NOTHING
`);
const adminPassword = await bcrypt.hash('nti104', 12);
addUser.run('Administrador', '', 'administrador@gmail.com', adminPassword, 'administrator');

const addService = database.prepare(`
  INSERT INTO services (name, description, category)
  VALUES (?, ?, ?)
  ON CONFLICT(name) DO NOTHING
`);
const services = [
  ['Red corporativa', 'Conectividad y red de las oficinas.', 'infrastructure'],
  ['Correo electrónico', 'Correo institucional y herramientas de comunicación.', 'applications'],
  ['Acceso VPN', 'Acceso remoto seguro a los sistemas de la organización.', 'infrastructure'],
  ['Mesa de soporte', 'Asistencia técnica para equipos y usuarios.', 'support'],
];
for (const service of services) addService.run(...service);

console.log('Datos iniciales listos.');
console.log('Acceso inicial: administrador@gmail.com / nti104');
database.close();
