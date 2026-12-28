// Written by scripts/build.js from the files in content/.
import { sections, symbols } from './content.js';

export { sections, symbols };

export const topicById = (id) =>
  sections.flatMap((section) => section.topics).find((topic) => topic.id === id);

export function locate(topicId) {
  for (const [sectionIndex, section] of sections.entries()) {
    const topicIndex = section.topics.findIndex((topic) => topic.id === topicId);
    if (topicIndex >= 0) return { sectionIndex, topicIndex };
  }
  return null;
}
