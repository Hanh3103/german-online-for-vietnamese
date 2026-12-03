import { db } from '../../firebase.js';
import { parsePublicId, type PublicIdEntity } from '../../services/publicIdFormat.js';
import { ensurePublicIdCounterAtLeast, reservePublicIds } from '../../services/publicIds.js';

const targets: { entity: PublicIdEntity; collection: string }[] = [
  { entity: 'user', collection: 'user_profiles' },
  { entity: 'exam', collection: 'exams' },
  { entity: 'lesson', collection: 'lessons' },
];
const apply = process.argv.includes('--apply');

async function backfillEntity(entity: PublicIdEntity, collection: string) {
  const snapshot = await db.collection(collection).get();
  const missing = [];
  let maxExistingNumber = 0;
  const seen = new Set<string>();

  for (const doc of snapshot.docs) {
    const value: unknown = doc.get('publicId');
    if (value === undefined) {
      missing.push(doc);
      continue;
    }
    if (typeof value !== 'string') {
      throw new Error(`${collection}/${doc.id} has a non-string publicId`);
    }
    const number = parsePublicId(entity, value);
    if (number === undefined) {
      throw new Error(`${collection}/${doc.id} has an invalid publicId: ${value}`);
    }
    if (seen.has(value)) {
      throw new Error(`Duplicate publicId ${value} found in ${collection}`);
    }
    seen.add(value);
    maxExistingNumber = Math.max(maxExistingNumber, number);
  }

  missing.sort((left, right) => left.id.localeCompare(right.id));
  console.log(`${entity}: ${missing.length} missing public IDs among ${snapshot.size} records.`);
  if (!apply) return;

  await ensurePublicIdCounterAtLeast(entity, maxExistingNumber + 1);
  if (missing.length === 0) return;
  const publicIds = await reservePublicIds(entity, missing.length);
  for (let offset = 0; offset < missing.length; offset += 400) {
    const batch = db.batch();
    const chunk = missing.slice(offset, offset + 400);
    chunk.forEach((doc, index) => {
      batch.update(doc.ref, { publicId: publicIds[offset + index] });
    });
    await batch.commit();
  }
}

async function main() {
  for (const target of targets) await backfillEntity(target.entity, target.collection);
  if (!apply) {
    console.log('Dry run only. Re-run with --apply to assign missing public IDs.');
    return;
  }
  console.log('Public ID backfill complete.');
}

main().catch((error) => {
  console.error('Public ID backfill failed:', error);
  process.exitCode = 1;
});
