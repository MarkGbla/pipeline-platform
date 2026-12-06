export type GitHubRepository = {
  id: number;
  fullName: string;
  defaultBranch: string;
  private: boolean;
  htmlUrl: string;
};

export type GitHubTreeEntry = { path: string; sha: string; size: number };

/** A small, public-safe snapshot of a repository's recent work (dates as ISO strings: it is stored as JSON). */
export type GitHubActivity = {
  pushedAt: string | null;
  /** Counted from one page of 100, so 100 means "100 or more". */
  openPulls: number;
  openIssues: number;
  /** `avatar` is the author's GitHub avatar URL (absent in snapshots taken before it was added). */
  commits: {
    sha: string;
    message: string;
    author: string | null;
    avatar?: string | null;
    at: string;
    url: string;
  }[];
  pulls: {
    number: number;
    title: string;
    state: 'open' | 'merged' | 'closed';
    author: string | null;
    avatar?: string | null;
    at: string;
    url: string;
  }[];
  issues: {
    number: number;
    title: string;
    author: string | null;
    avatar?: string | null;
    at: string;
    url: string;
  }[];
};

/** GitHub App access with installation tokens. A user token is used only to prove access during install. */
export interface GitHubClient {
  listInstallationRepositories(installationId: number): Promise<GitHubRepository[]>;
  getInstallation(installationId: number): Promise<{
    id: number;
    accountLogin: string;
    accountType: string;
    suspended: boolean;
    /** Granted app permissions, e.g. { issues: 'write' }. */
    permissions: Record<string, string>;
  } | null>;
  /** Repository plus the head commit of its default branch; null if gone or no longer accessible. */
  getRepository(
    installationId: number,
    fullName: string,
  ): Promise<(GitHubRepository & { headSha: string | null }) | null>;
  /** Blobs of the tree at `ref` (recursive). `truncated` means GitHub cut the listing short. */
  getTree(
    installationId: number,
    fullName: string,
    ref: string,
  ): Promise<{ entries: GitHubTreeEntry[]; truncated: boolean }>;
  /** Returns null when the file does not exist. Content is UTF-8 text. */
  getFileContent(input: {
    installationId: number;
    owner: string;
    repo: string;
    path: string;
    ref?: string;
  }): Promise<string | null>;
  /**
   * Exchanges the one-time OAuth `code` from the install callback and returns the ids of the installation's
   * repositories that this user can access. The user token is discarded immediately.
   */
  userAccessibleRepositoryIds(code: string, installationId: number): Promise<number[]>;
  /** Recent commits on `branch`, recently updated pull requests and the newest open issues; null if inaccessible. */
  getActivity(installationId: number, fullName: string, branch: string): Promise<GitHubActivity | null>;
  /** Number of a recent issue whose body contains `marker` (scans the newest issues; no search-index lag). */
  findIssueByMarker(installationId: number, fullName: string, marker: string): Promise<number | null>;
  createIssue(
    installationId: number,
    fullName: string,
    issue: { title: string; body: string; labels: string[] },
  ): Promise<{ number: number }>;
}
