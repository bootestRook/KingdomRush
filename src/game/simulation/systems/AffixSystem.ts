import type { AffixDefinition } from '../../../content/schemas/affixSchema';
import type { SystemContext } from './SystemContext';

export const MAX_UNLOCKED_TOWERS = 4;

export function createLevelChoices(context: SystemContext): string[] {
  const campaign = context.state.campaign;
  const content = context.campaignContent;
  if (!campaign || !content) return [];

  const eligible = content.affixes.filter((affix) =>
    isEligible(context, affix),
  );
  const selected: AffixDefinition[] = [];

  const weaponChoice = pickWeighted(
    context,
    eligible.filter((affix) => affix.targetKind === 'weapon'),
  );
  if (weaponChoice) selected.push(weaponChoice);

  const hasEveryTower = content.towers.every((tower) =>
    campaign.unlockedTowerIds.has(tower.id),
  );
  if (!hasEveryTower) {
    const unlockChoice = pickWeighted(
      context,
      eligible.filter(
        (affix) =>
          affix.targetKind === 'tower-unlock' &&
          !selected.some((choice) => choice.id === affix.id),
      ),
    );
    if (unlockChoice) selected.push(unlockChoice);
  }

  while (selected.length < 3) {
    const choice = pickWeighted(
      context,
      eligible.filter(
        (affix) =>
          !selected.some((selectedAffix) => selectedAffix.id === affix.id),
      ),
    );
    if (!choice) break;
    selected.push(choice);
  }

  return selected.map((affix) => affix.id);
}

export function applyAffixChoice(
  context: SystemContext,
  affixId: string,
): boolean {
  const campaign = context.state.campaign;
  const content = context.campaignContent;
  if (!campaign || !content) return false;

  if (!campaign.pendingAffixIds.includes(affixId)) return false;

  const affix = content.affixById.get(affixId);
  if (!affix || !isEligible(context, affix)) return false;

  if (affix.targetKind === 'tower-unlock') {
    if (campaign.unlockedTowerIds.size >= MAX_UNLOCKED_TOWERS) return false;
    campaign.unlockedTowerIds.add(affix.targetId);
  }

  campaign.affixStacks.set(
    affixId,
    (campaign.affixStacks.get(affixId) ?? 0) + 1,
  );
  const resumeSpeed = campaign.speedBeforeAffix ?? 1;
  campaign.pendingAffixIds = [];
  campaign.speedBeforeAffix = null;
  campaign.selectedBuildSpotId = null;
  campaign.selectedTowerId = null;
  if (context.state.speed !== resumeSpeed) {
    context.state.speed = resumeSpeed;
    context.emit({ type: 'battleSpeedChanged', speed: resumeSpeed });
  }
  context.emit({ type: 'affixApplied', affixId });
  return true;
}

function isEligible(
  context: SystemContext,
  affix: Readonly<AffixDefinition>,
): boolean {
  const campaign = context.state.campaign;
  if (!campaign || campaign.playerLevel < affix.minPlayerLevel) return false;
  if ((campaign.affixStacks.get(affix.id) ?? 0) >= affix.maxStacks) {
    return false;
  }
  if (
    affix.requirements.some(
      (requirement) =>
        (campaign.affixStacks.get(requirement.affixId) ?? 0) <
        requirement.minStacks,
    )
  ) {
    return false;
  }
  if (
    affix.excludedAffixIds.some(
      (excludedId) => (campaign.affixStacks.get(excludedId) ?? 0) > 0,
    )
  ) {
    return false;
  }
  if (
    affix.targetKind === 'tower-unlock' &&
    campaign.unlockedTowerIds.size >= MAX_UNLOCKED_TOWERS
  ) {
    return false;
  }
  if (
    affix.targetKind === 'tower-unlock' &&
    campaign.unlockedTowerIds.has(affix.targetId)
  ) {
    return false;
  }
  return true;
}

function pickWeighted(
  context: SystemContext,
  candidates: readonly Readonly<AffixDefinition>[],
): Readonly<AffixDefinition> | null {
  if (candidates.length === 0) return null;
  const totalWeight = candidates.reduce((sum, affix) => sum + affix.weight, 0);
  let cursor = context.random.nextFloat() * totalWeight;
  for (const affix of candidates) {
    cursor -= affix.weight;
    if (cursor <= 0) return affix;
  }
  return candidates[candidates.length - 1] ?? null;
}
