import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedUser {
  uid: string;
  email?: string;
}

function ensureAdminApp() {
  if (getApps().length > 0) return getApps()[0];

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    const parsed = JSON.parse(rawJson);
    return initializeApp({ credential: cert(parsed) });
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  throw new Error('Firebase Admin credentials are not configured on the server.');
}

/** Verifies the Firebase ID token from the Authorization Bearer header. */
export async function verifyFirebaseToken(request: Request): Promise<VerifiedUser> {
  const header = request.headers.get('authorization') ?? request.headers.get('Authorization');
  if (!header || !header.startsWith('Bearer ')) {
    throw new Error('Missing Authorization Bearer token');
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw new Error('Empty Bearer token');
  }

  const app = ensureAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return { uid: decoded.uid, email: decoded.email };
}
