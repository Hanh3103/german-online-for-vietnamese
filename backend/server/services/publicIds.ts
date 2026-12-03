import { db } from '../firebase.js';
import {
  formatPublicId as formatCode,
  parsePublicId,
  type PublicIdEntity,
} from './publicIdFormat.js';

function counterRef(entity: PublicIdEntity) {
  return db.collection('public_id_counters').doc(entity);
}

function nextNumberFrom(value: unknown): number {
  if (value === undefined) return 1;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new Error('Public ID counter is invalid');
  }
  return value;
}

export async function ensurePublicIdCounterAtLeast(
  entity: PublicIdEntity,
  nextNumber: number
): Promise<void> {
  if (!Number.isSafeInteger(nextNumber) || nextNumber < 1) {
    throw new Error('Public ID counter must be a positive safe integer');
  }
  const ref = counterRef(entity);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = nextNumberFrom(snapshot.get('nextNumber'));
    if (current < nextNumber) {
      transaction.set(ref, { nextNumber, updatedAt: new Date().toISOString() });
    }
  });
}

export async function reservePublicIds(entity: PublicIdEntity, count: number): Promise<string[]> {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error('Public ID count must be a non-negative safe integer');
  }
  if (count === 0) return [];

  const ref = counterRef(entity);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const first = nextNumberFrom(snapshot.get('nextNumber'));
    const lastExclusive = first + count;
    if (!Number.isSafeInteger(lastExclusive)) {
      throw new Error('Public ID counter exceeded the safe integer range');
    }
    transaction.set(ref, { nextNumber: lastExclusive, updatedAt: new Date().toISOString() });
    return Array.from({ length: count }, (_value, index) => formatCode(entity, first + index));
  });
}

export async function allocatePublicId(entity: PublicIdEntity): Promise<string> {
  const [publicId] = await reservePublicIds(entity, 1);
  if (!publicId) throw new Error('Public ID allocation returned no ID');
  return publicId;
}

export async function ensureUserPublicId(userId: string): Promise<string> {
  const profileRef = db.collection('user_profiles').doc(userId);
  const sequenceRef = counterRef('user');

  return db.runTransaction(async (transaction) => {
    const [profileSnapshot, counterSnapshot] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(sequenceRef),
    ]);
    const profile = profileSnapshot.data();
    if (typeof profile?.publicId === 'string') {
      if (parsePublicId('user', profile.publicId) === undefined) {
        throw new Error('Stored user public ID has an invalid format');
      }
      return profile.publicId;
    }

    const number = nextNumberFrom(counterSnapshot.get('nextNumber'));
    if (!Number.isSafeInteger(number + 1)) {
      throw new Error('Public ID counter exceeded the safe integer range');
    }
    const publicId = formatCode('user', number);
    const now = new Date().toISOString();
    transaction.set(sequenceRef, { nextNumber: number + 1, updatedAt: now });
    transaction.set(profileRef, {
      publicId,
      createdAt: typeof profile?.createdAt === 'string' ? profile.createdAt : now,
      updatedAt: now,
    }, { merge: true });
    return publicId;
  });
}
