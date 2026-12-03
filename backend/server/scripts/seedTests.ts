/**
 * One-time seed script: writes initial backend-owned test seed data into Firestore.
 *
 * Usage:
 *   npm run seed
 *
 * Requirements:
 *   - FIREBASE_SERVICE_ACCOUNT_PATH in .env.server pointing to your service account JSON
 *     (or ADC / FIRESTORE_EMULATOR_HOST configured).
 */
import { db } from '../firebase.js';
import { INITIAL_TESTS } from './seedData.js';

async function seed() {
  const existing = await db.collection('tests').get();
  const existingIds = new Set(existing.docs.map((doc) => doc.id));
  const testsToSeed = INITIAL_TESTS.filter((test) => !existingIds.has(test.id));
  console.log(`📦 Seeding ${testsToSeed.length} new tests into Firestore...`);

  const batch = db.batch();

  for (const test of testsToSeed) {
    const ref = db.collection('tests').doc(test.id);
    const {
      id: _id,
      provider: _provider,
      status: _status,
      saved: _saved,
      savedDate: _savedDate,
      progressPercentage: _progressPercentage,
      answeredQuestions: _answeredQuestions,
      totalQuestions: _totalQuestions,
      scoreAchieved: _scoreAchieved,
      maxScore: _maxScore,
      ...content
    } = test;
    batch.set(ref, {
      ...content,
      contentType: 'exam',
      skill: test.skill ?? 'lesen',
      theme: test.theme ?? test.provider ?? 'goethe',
      sourceType: 'official',
      isProOnly: false,
      isPublished: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  if (testsToSeed.length > 0) {
    await batch.commit();
  }
  console.log(`✅ Seed complete! Added ${testsToSeed.length} tests; existing records were left unchanged.`);
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
