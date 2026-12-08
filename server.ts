import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns/promises';
import express from 'express';
import fs from 'fs';
import net from 'net';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const SUPER_ADMIN_EMAIL = 'ismailkasule77@gmail.com';

interface FirebaseRuntimeConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseRuntimeConfig(): FirebaseRuntimeConfig {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf-8');
  const parsed = JSON.parse(raw) as Partial<FirebaseRuntimeConfig>;
  return {
    projectId: parsed.projectId || '',
    firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
  };
}

const firebaseCfg = loadFirebaseRuntimeConfig();

// Cache Google's public Firebase ID token x509 certificates
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch token verification certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;
  cachedCerts = { certs, expiresAt: now + Math.max(60_000, ttlMs) };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  return Buffer.from(pad ? normalized + '='.repeat(4 - pad) : normalized, 'base64');
}

interface VerifiedFirebaseClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseClaims> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }

  const certs = await getGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Token signing key not found.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigValid = verifier.verify(certPem, decodeBase64Url(sigB64));
  if (!sigValid) {
    throw new Error('Invalid token signature.');
  }

  const claims = JSON.parse(decodeBase64Url(payloadB64).toString('utf-8')) as VerifiedFirebaseClaims;
  const nowSec = Math.floor(Date.now() / 1000);
  if (claims.aud !== firebaseCfg.projectId) {
    throw new Error('Token audience mismatch.');
  }
  if (claims.iss !== `https://securetoken.google.com/${firebaseCfg.projectId}`) {
    throw new Error('Token issuer mismatch.');
  }
  if (!claims.sub || claims.exp <= nowSec || claims.iat > nowSec + 300) {
    throw new Error('Token expired or not yet active.');
  }
  return claims;
}

async function verifyAdminCaller(idToken: string): Promise<VerifiedFirebaseClaims> {
  const claims = await verifyFirebaseIdToken(idToken);
  if (claims.email_verified && (claims.email || '').toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
    return claims;
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseCfg.projectId
  )}/databases/${encodeURIComponent(
    firebaseCfg.firestoreDatabaseId
  )}/documents/admins/${encodeURIComponent(claims.sub)}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!resp.ok) {
    throw new Error('Administrator authorization required.');
  }
  return claims;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^::ffff:/, '');
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === '::' || low === '::1') return true;
    if (low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('ff')) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Enter a valid University feed URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('University data feed URL must use secure HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL must not contain embedded username or password credentials.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Internal or local hostnames are not permitted.');
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved IP addresses are not permitted.');
    }
    return parsed;
  }
  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length) {
    throw new Error('Could not resolve university host address.');
  }
  for (const addr of resolved) {
    if (isPrivateOrReservedIp(addr.address)) {
      throw new Error('Resolved host points to a restricted network address.');
    }
  }
  return parsed;
}

function getNestedField(obj: Record<string, unknown>, pathKey: string): string {
  const parts = pathKey.split('.').map((p) => p.trim()).filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return '';
    }
  }
  if (cur === null || cur === undefined) return '';
  return String(cur).trim();
}

function pickFieldWithFallback(
  row: Record<string, unknown>,
  preferredKey: string,
  aliases: string[]
): string {
  const candidates = [preferredKey, ...aliases].filter(Boolean);
  const lowerMap = new Map<string, string>();
  for (const k of Object.keys(row)) {
    lowerMap.set(k.toLowerCase().trim(), k);
  }
  for (const cand of candidates) {
    if (cand.includes('.')) {
      const nested = getNestedField(row, cand);
      if (nested) return nested;
    }
    const exactKey = lowerMap.get(cand.toLowerCase().trim());
    if (exactKey) {
      const val = row[exactKey];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        return String(val).trim();
      }
    }
  }
  return '';
}

function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === '\t') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

interface NormalizedStudentRow {
  regNumber: string;
  fullName: string;
  department: string;
  yearOfStudy: string;
  semester: string;
}

function normalizeStudentArray(
  items: unknown[],
  mapping: {
    regField: string;
    nameField: string;
    departmentField: string;
    yearField: string;
    semesterField: string;
    defaultDepartment: string;
    defaultSemester: string;
  }
): NormalizedStudentRow[] {
  const out: NormalizedStudentRow[] = [];
  for (const item of items.slice(0, 1000)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const regNumber = pickFieldWithFallback(obj, mapping.regField, [
      'regNumber',
      'reg_number',
      'reg_no',
      'regNo',
      'registrationNumber',
      'registration_number',
      'studentId',
      'student_id',
    ]).toUpperCase();
    const fullName = pickFieldWithFallback(obj, mapping.nameField, [
      'fullName',
      'full_name',
      'fullNames',
      'name',
      'studentName',
      'student_name',
    ]);
    if (!regNumber || !fullName) continue;
    const department =
      pickFieldWithFallback(obj, mapping.departmentField, [
        'department',
        'programme',
        'program',
        'course',
        'faculty',
      ]) || mapping.defaultDepartment;
    const yearOfStudy =
      pickFieldWithFallback(obj, mapping.yearField, ['yearOfStudy', 'year_of_study', 'year', 'level']) ||
      'Year 1';
    const semester =
      pickFieldWithFallback(obj, mapping.semesterField, ['semester', 'term', 'academicTerm']) ||
      mapping.defaultSemester;

    out.push({
      regNumber: regNumber.slice(0, 48),
      fullName: fullName.slice(0, 120),
      department: department.slice(0, 100),
      yearOfStudy: yearOfStudy.slice(0, 32),
      semester: semester.slice(0, 64),
    });
  }
  return out;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) });
  });

  app.post('/api/admin/fetch-student-feed', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      await verifyAdminCaller(idToken);

      const body = req.body as {
        endpointUrl?: unknown;
        feedType?: unknown;
        bearerToken?: unknown;
        regField?: unknown;
        nameField?: unknown;
        departmentField?: unknown;
        yearField?: unknown;
        semesterField?: unknown;
        defaultDepartment?: unknown;
        defaultSemester?: unknown;
      };

      const endpointUrl = typeof body.endpointUrl === 'string' ? body.endpointUrl.trim() : '';
      const feedType = body.feedType === 'csv_url' ? 'csv_url' : 'json_api';
      const bearerToken = typeof body.bearerToken === 'string' ? body.bearerToken.trim().slice(0, 512) : '';

      const validatedUrl = await validateExternalHttpsUrl(endpointUrl);

      const headers: Record<string, string> = {
        Accept: feedType === 'csv_url' ? 'text/csv, text/plain, */*' : 'application/json, text/plain, */*',
      };
      if (bearerToken) {
        headers.Authorization = bearerToken.startsWith('Bearer ') ? bearerToken : `Bearer ${bearerToken}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      let rawText = '';
      try {
        const upstream = await fetch(validatedUrl.toString(), {
          method: 'GET',
          headers,
          redirect: 'error',
          signal: controller.signal,
        });
        if (!upstream.ok) {
          res.status(502).json({
            error: `University endpoint responded with status ${upstream.status}.`,
          });
          return;
        }
        const contentLength = Number(upstream.headers.get('content-length') || 0);
        if (contentLength > 3 * 1024 * 1024) {
          res.status(413).json({ error: 'Student feed response exceeds 3 MB limit.' });
          return;
        }
        rawText = await upstream.text();
        if (Buffer.byteLength(rawText, 'utf-8') > 3 * 1024 * 1024) {
          res.status(413).json({ error: 'Student feed response exceeds 3 MB limit.' });
          return;
        }
      } finally {
        clearTimeout(timeout);
      }

      const mapping = {
        regField: typeof body.regField === 'string' && body.regField.trim() ? body.regField.trim().slice(0, 64) : 'regNumber',
        nameField: typeof body.nameField === 'string' && body.nameField.trim() ? body.nameField.trim().slice(0, 64) : 'fullName',
        departmentField: typeof body.departmentField === 'string' && body.departmentField.trim() ? body.departmentField.trim().slice(0, 64) : 'department',
        yearField: typeof body.yearField === 'string' && body.yearField.trim() ? body.yearField.trim().slice(0, 64) : 'yearOfStudy',
        semesterField: typeof body.semesterField === 'string' && body.semesterField.trim() ? body.semesterField.trim().slice(0, 64) : 'semester',
        defaultDepartment:
          typeof body.defaultDepartment === 'string' && body.defaultDepartment.trim()
            ? body.defaultDepartment.trim().slice(0, 100)
            : 'Bachelor of Information Technology',
        defaultSemester:
          typeof body.defaultSemester === 'string' && body.defaultSemester.trim()
            ? body.defaultSemester.trim().slice(0, 64)
            : 'Fall Semester 2026',
      };

      let students: NormalizedStudentRow[] = [];

      if (feedType === 'json_api') {
        const parsedJson = JSON.parse(rawText) as unknown;
        let list: unknown[] = [];
        if (Array.isArray(parsedJson)) {
          list = parsedJson;
        } else if (parsedJson && typeof parsedJson === 'object') {
          const obj = parsedJson as Record<string, unknown>;
          for (const key of ['students', 'data', 'records', 'items', 'results']) {
            if (Array.isArray(obj[key])) {
              list = obj[key] as unknown[];
              break;
            }
          }
        }
        students = normalizeStudentArray(list, mapping);
      } else {
        const matrix = parseCsvMatrix(rawText);
        if (matrix.length > 0) {
          const headerRow = matrix[0].map((h) => h.trim());
          const looksLikeHeader = headerRow.some((h) =>
            /reg|student|name|program|dept|department|year|semester/i.test(h)
          );
          if (looksLikeHeader && matrix.length > 1) {
            const objs = matrix.slice(1).map((cols) => {
              const rec: Record<string, unknown> = {};
              headerRow.forEach((colName, idx) => {
                rec[colName] = cols[idx] || '';
              });
              return rec;
            });
            students = normalizeStudentArray(objs, mapping);
          } else {
            students = matrix
              .filter((cols) => cols.length >= 2 && cols[0] && cols[1])
              .slice(0, 1000)
              .map((cols) => ({
                regNumber: cols[0].toUpperCase().slice(0, 48),
                fullName: cols[1].slice(0, 120),
                department: (cols[2] || mapping.defaultDepartment).slice(0, 100),
                yearOfStudy: (cols[3] || 'Year 1').slice(0, 32),
                semester: (cols[4] || mapping.defaultSemester).slice(0, 64),
              }));
          }
        }
      }

      res.json({
        count: students.length,
        students,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync university student feed.';
      const status = msg.includes('authorization') || msg.includes('Token') || msg.includes('Authentication') ? 403 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/notifications/missed-class-email', async (req, res) => {
    const body = req.body as {
      recipientEmail?: unknown;
      studentName?: unknown;
      courseCode?: unknown;
      sessionDate?: unknown;
      subject?: unknown;
      summaryBody?: unknown;
      institutionName?: unknown;
    };

    const recipientEmail = typeof body.recipientEmail === 'string' ? body.recipientEmail.trim() : '';
    const studentName = typeof body.studentName === 'string' ? body.studentName.trim().slice(0, 120) : '';
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim().slice(0, 24) : '';
    const sessionDate = typeof body.sessionDate === 'string' ? body.sessionDate.trim().slice(0, 32) : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 180) : '';
    const summaryBody = typeof body.summaryBody === 'string' ? body.summaryBody.trim().slice(0, 4000) : '';
    const institutionName = typeof body.institutionName === 'string' ? body.institutionName.trim().slice(0, 140) : 'University Academic Portal';

    if (!studentName || !courseCode || !sessionDate || !subject || !summaryBody) {
      res.status(400).json({ error: 'Missing required missed-class summary fields.' });
      return;
    }

    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const smtpFrom = process.env.SMTP_FROM || smtpUser || 'no-reply@university.edu';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!smtpHost || !smtpUser || !smtpPass || !emailRegex.test(recipientEmail)) {
      res.json({
        dispatchStatus: 'queued_in_app',
        deliveredViaSmtp: false,
        reason: !recipientEmail || !emailRegex.test(recipientEmail)
          ? 'Student email address not on file; summary stored in portal.'
          : 'SMTP relay not configured; summary stored in student portal.',
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"${institutionName}" <${smtpFrom}>`,
        to: recipientEmail,
        subject,
        text: summaryBody,
      });

      res.json({
        dispatchStatus: 'sent_smtp',
        deliveredViaSmtp: true,
      });
    } catch (err) {
      console.error('SMTP dispatch error:', err);
      res.json({
        dispatchStatus: 'queued_in_app',
        deliveredViaSmtp: false,
        reason: 'SMTP delivery encountered an error; summary stored in portal.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Academic portal server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
