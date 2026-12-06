import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getMessaging } from 'firebase-admin/messaging';
import { setGlobalOptions } from 'firebase-functions/v2';

export const REGIAO = 'southamerica-east1';

setGlobalOptions({ region: REGIAO, maxInstances: 10, memory: '512MiB' });

if (getApps().length === 0) initializeApp();

export const db = getFirestore();
export const storage = getStorage();
export const messaging = getMessaging();
