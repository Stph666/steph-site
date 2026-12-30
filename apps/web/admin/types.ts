export interface ApiResponse<T> {
  code: string;
  data: T | null;
  message: string;
  requestId: string;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  size: number;
}

export type EntryType = 'BLOG' | 'PROJECT' | 'FRAGMENT' | 'PAGE';
export type EntryStatus = 'DRAFT' | 'PUBLISHED';
export type Visibility = 'PUBLIC' | 'PRIVATE';

export interface UserView {
  id: number;
  username: string;
  role: string;
}

export interface TagItem {
  id: number;
  name: string;
  slug: string;
  primary: boolean;
}

export interface AdminTagView {
  id: number;
  name: string;
  slug: string;
  primaryTag?: boolean | null;
  entryCount: number;
  entryId?: number | null;
}

export interface EntrySummary {
  id: number;
  type: EntryType;
  slug: string;
  title: string;
  summary: string;
  status: EntryStatus;
  visibility: Visibility;
  featured: boolean;
  coverUrl: string;
  projectUrl: string;
  repoUrl: string;
  fragmentKind: string;
  lockVersion: number;
  tags: TagItem[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EntryDetail extends Omit<EntrySummary, 'tags'> {
  contentMd: string;
  readingTimeMinutes: number;
  tags: TagItem[];
}

export interface EntryPayload {
  type: EntryType;
  title: string;
  slug?: string;
  summary: string;
  contentMd: string;
  status: EntryStatus;
  visibility: Visibility;
  featured: boolean;
  coverUrl: string;
  projectUrl: string;
  repoUrl: string;
  fragmentKind: string;
  tags: string[];
  primaryTag: string | null;
  saveSnapshot?: boolean;
  lockVersion?: number;
}

export interface RevisionSummary {
  id: number;
  entryId: number;
  title: string;
  summary: string;
  status: string;
  visibility: string;
  createdAt: string;
}

export interface RevisionDetail {
  id: number;
  entryId: number;
  title: string;
  summary: string;
  contentMd: string;
  status: string;
  visibility: string;
  coverUrl: string;
  projectUrl: string;
  repoUrl: string;
  fragmentKind: string;
  tags: string[];
  primaryTag: string | null;
  createdAt: string;
}

export interface PreviewTokenResponse {
  token: string;
  previewUrl: string;
  expiresAt: string;
}

export interface AdminCounts {
  all: number;
  blog: number;
  project: number;
  fragment: number;
  page: number;
  draft: number;
  privateCount: number;
  trash: number;
}

export interface MediaView {
  id: number;
  fileName: string;
  url: string;
  thumbUrl: string;
  mime: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
}
