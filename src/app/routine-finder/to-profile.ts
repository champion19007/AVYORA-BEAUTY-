import { skinProfileV2Schema, type SkinProfileV2 } from '@/modules/personalization/contracts';
import { budgetProblem, ESSENTIALS, hasOwnProducts, namedOwned, UNLISTED_ALLERGEN, type Answers } from './quiz';

/**
 * A validated profile, or the first missing required answer. Unanswered
 * safety questions become `unknown`. An allergen we cannot name means no
 * listed ingredient can be ruled out, so the allergy stays unspecified.
 */
export function toProfile(
  answers: Answers
): { ok: true; profile: SkinProfileV2 } | { ok: false; missing: keyof Answers } {
  for (const id of ['experience', 'adherence', 'maxDailySteps', 'budgetRupees'] as const) {
    if (id === 'budgetRupees' ? budgetProblem(answers.budgetRupees) !== null : answers[id] === undefined)
      return { ok: false, missing: id };
  }
  const allergyHistory = answers.allergyHistory ?? 'unknown';
  const allergens = allergyHistory === 'yes' ? (answers.allergens ?? []) : [];
  const profile = skinProfileV2Schema.parse({
    schemaVersion: 2,
    ageBand: answers.ageBand ?? 'unknown',
    skinType: answers.skinType ?? 'unknown',
    reactivity: answers.reactivity ?? 'unknown',
    pregnancy: answers.pregnancy ?? 'unknown',
    nursing: answers.nursing ?? 'unknown',
    currentlyIrritated: answers.currentlyIrritated ?? 'unknown',
    allergyHistory,
    prescribedTreatment: answers.prescribedTreatment ?? 'unknown',
    priorities: (answers.priorities ?? []).slice(0, 3),
    budgetPaise: answers.budgetRupees! * 100,
    maxDailySteps: Number(answers.maxDailySteps),
    experience: answers.experience,
    adherence: answers.adherence,
    allergyIngredientIds: allergens.includes(UNLISTED_ALLERGEN) ? [] : allergens,
    preferences: { eyeCare: false, bodyCare: false },
    ownedItems: [
      ...namedOwned(answers).map((o) => ({
        id: o.id,
        label: o.label.trim().slice(0, 80),
        ingredientIds: [],
        coverage: 'unknown',
        prescribed: o.prescribed,
        role: o.role,
      })),
      // A step marked "have one" without a named product: an unnamed one of theirs fills it.
      ...ESSENTIALS.filter(
        (e) => answers.haveEssentials?.includes(e.role) && !namedOwned(answers).some((o) => o.role === e.role)
      ).map((e) => ({
        id: `own-${e.role}`,
        label: e.own,
        ingredientIds: [],
        coverage: 'unknown',
        prescribed: false,
        role: e.role,
      })),
    ].slice(0, 20),
    ...(hasOwnProducts(answers) ? { ownedActives: answers.ownedActives ?? 'unknown' } : {}),
  });
  return { ok: true, profile };
}
