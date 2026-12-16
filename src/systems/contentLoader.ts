import manifestJson from '../content/manifest.json';
import prologueJson from '../content/stories/prologue.json';
import briefing1_1Json from '../content/stories/briefing_1_1.json';
import briefing1_5Json from '../content/stories/briefing_1_5.json';
import briefing1_10Json from '../content/stories/briefing_1_10.json';
import awake1_10Json from '../content/stories/awake_1_10.json';
import chapter1Json from '../content/stages/chapter1.json';
import skillsJson from '../content/skills/skills.json';
import itemsJson from '../content/items/items.json';
import loreJson from '../content/world/lore.json';
import type {
  AssetManifest,
  ChapterDefinition,
  GearItem,
  SkillDefinition,
  StageDefinition,
  StorySequence,
  WorldLore,
} from '../types/game';

export const assetManifest = manifestJson as AssetManifest;
export const prologueStory = prologueJson as StorySequence;
export const briefing1_1Story = briefing1_1Json as StorySequence;
export const briefing1_5Story = briefing1_5Json as StorySequence;
export const briefing1_10Story = briefing1_10Json as StorySequence;
export const awake1_10Story = awake1_10Json as StorySequence;

export const storiesCatalog: StorySequence[] = [
  prologueStory,
  briefing1_1Story,
  briefing1_5Story,
  briefing1_10Story,
  awake1_10Story,
];

export const chapter1Data = chapter1Json as ChapterDefinition;
export const skillsCatalog = skillsJson as SkillDefinition[];
export const itemsCatalog = itemsJson as GearItem[];
export const worldLore = loreJson as WorldLore;

export const allChapters: ChapterDefinition[] = [chapter1Data];

export function getImageAsset(imageId: string): string {
  return assetManifest.images[imageId] ?? '';
}

export function getAudioAsset(audioId: string): string {
  return assetManifest.audio[audioId] ?? '';
}

export function getStoryById(storyId: string): StorySequence | undefined {
  return storiesCatalog.find((story) => story.id === storyId);
}

export function getItemById(itemId: string): GearItem | undefined {
  return itemsCatalog.find((item) => item.id === itemId);
}

export function getSkillById(skillId: string): SkillDefinition | undefined {
  return skillsCatalog.find((skill) => skill.id === skillId);
}
