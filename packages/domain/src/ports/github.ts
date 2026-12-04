export type GitHubRepository = {
  id: number;
  fullName: string;
  defaultBranch: string;
  private: boolean;
  htmlUrl: string;
};

/** GitHub App access with installation tokens. Never uses a user's OAuth token. */
export interface GitHubClient {
  listInstallationRepositories(installationId: number): Promise<GitHubRepository[]>;
  /** Returns null when the file does not exist. Content is UTF-8 text. */
  getFileContent(input: {
    installationId: number;
    owner: string;
    repo: string;
    path: string;
    ref?: string;
  }): Promise<string | null>;
}
