import type { ContentBase } from '../domain/content.ts';
import { defineModule } from '../domain/module.ts';

export interface ProjectEntry extends ContentBase {
  readonly module: 'projects';
  title: string;
  summary?: string;
  cover?: string;
  tags: string[];
  url?: string;
  repo?: string;
}

export const PROJECTS_MODULE = defineModule({
  id: 'projects',
  path: '/projects',
  label: '项目作品',
  summary: '做过的东西，以及还在进行的实验。',
  order: 20,
} as const);
