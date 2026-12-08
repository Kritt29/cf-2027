import { onRequest } from 'firebase-functions/v2/https';
import { handleRegistration } from './registration-handler.js';

export const registration = onRequest({ region: 'asia-south1', maxInstances: 5 }, handleRegistration);
