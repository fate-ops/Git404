export type Repo = {
  id: number;
  name: string;
  author: string;
  description: string;
  language: string;
  license: string;
  tags: string[];
  created: string;
  updated: string;
  origin: number | null;
  stars: number;
  forks: number;
  threads: number;
  owned: boolean;
  starred: boolean;
  score: number;
};
export type Entry = {
  path: string;
  bytes: number;
  hash: string;
  changed: string;
  message: string;
  created: string;
};
export type Snapshot = {
  id: string;
  parent: string | null;
  message: string;
  author: string;
  details: string;
  created: string;
};
export type Thread = {
  id: number;
  title: string;
  repo: number;
  name: string;
  author: string;
  updated: string;
  replies: number;
};
export type Post = {
  id: number;
  thread: number;
  author: string;
  body: string;
  created: string;
  owned: boolean;
};
export type Feed = {
  repos: Repo[];
  threads: Thread[];
  trending: Repo[];
  languages: { language: string; n: number }[];
  tags: { tag: string; n: number }[];
  stats: {
    total: number;
    stars: number;
    commits: number;
    bytes: number;
    forks: number;
  };
  more: boolean;
};
export type Detail = {
  changes: string[];
  repo: Repo;
  branches: { name: string; head: string }[];
  history: Snapshot[];
  files: Entry[];
  previous: Entry[];
  threads: Thread[];
  posts: Post[];
  snapshot: Snapshot;
};
export type Result = {
  id: number;
  key?: string;
  thread?: number;
  hash?: string;
};
export type Params = Record<string, string>;
