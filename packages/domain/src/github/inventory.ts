import type { GitHubTreeEntry } from '../ports/github';

/** Caps for ingestion (P1.6). Content is fetched only for small text files. */
export const INVENTORY_LIMITS = {
  maxFiles: 300,
  maxContentFiles: 60,
  maxFileBytes: 256 * 1024,
  maxContentBytes: 64 * 1024,
  maxTotalContentBytes: 2 * 1024 * 1024,
};

export type Classification =
  | 'readme'
  | 'license'
  | 'governance'
  | 'contributing'
  | 'code_of_conduct'
  | 'security'
  | 'privacy'
  | 'manifest'
  | 'lockfile'
  | 'container'
  | 'ci'
  | 'deployment_doc'
  | 'docs'
  | 'test';

const EXCLUDED_DIRS =
  /(^|\/)(node_modules|vendor|vendored|third_party|dist|build|out|target|coverage|\.git|\.next|\.venv|venv|__pycache__|generated|gen|\.turbo)\//i;
const SECRET_FILES =
  /(^|\/)(\.env(\.[^/]*)?|.*\.(pem|key|p12|pfx|crt|cer|der|jks|keystore)|id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|\.npmrc|\.pypirc|credentials(\.json)?|secrets?\.(ya?ml|json))$/i;
const BINARY =
  /\.(png|jpe?g|gif|webp|ico|svg|pdf|zip|gz|tgz|tar|7z|rar|jar|war|exe|dll|so|dylib|bin|wasm|mp[34]|mov|avi|woff2?|ttf|otf|eot|psd|sqlite|db)$/i;
const MANIFESTS =
  /(^|\/)(package\.json|requirements(-[\w]+)?\.txt|pyproject\.toml|setup\.py|setup\.cfg|Pipfile|go\.mod|Cargo\.toml|pom\.xml|build\.gradle(\.kts)?|composer\.json|Gemfile|mix\.exs|pubspec\.yaml|.*\.csproj|Package\.swift)$/;
const LOCKFILES =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|Pipfile\.lock|go\.sum|Cargo\.lock|composer\.lock|Gemfile\.lock|pubspec\.lock|bun\.lockb?)$/;

/** Pure: which bucket a path falls into, or null if it is not part of the inventory. */
export function classifyPath(path: string): Classification | null {
  if (EXCLUDED_DIRS.test(path) || SECRET_FILES.test(path) || BINARY.test(path)) return null;
  const base = path.split('/').pop()!;
  const top = !path.includes('/') || /^(\.github|docs?)\//i.test(path);
  if (LOCKFILES.test(path)) return 'lockfile';
  if (MANIFESTS.test(path)) return 'manifest';
  if (/^(readme)(\.[\w]+)?$/i.test(base) && top) return 'readme';
  if (/^(license|licence|copying|notice)([.-][\w.-]+)?$/i.test(base) && top) return 'license';
  if (/^governance(\.[\w]+)?$/i.test(base)) return 'governance';
  if (/^contributing(\.[\w]+)?$/i.test(base)) return 'contributing';
  if (/^code[_-]of[_-]conduct(\.[\w]+)?$/i.test(base)) return 'code_of_conduct';
  if (/^security(\.[\w]+)?$/i.test(base)) return 'security';
  if (/privacy|data[_-]?protection|gdpr/i.test(base) && /\.(md|txt|rst|html?)$/i.test(base)) return 'privacy';
  if (
    /^(dockerfile|containerfile)(\.[\w-]+)?$/i.test(base) ||
    /^(docker-)?compose(\.[\w-]+)?\.ya?ml$/i.test(base) ||
    /(^|\/)(helm|k8s|kubernetes)\/.*\.ya?ml$/i.test(path)
  )
    return 'container';
  if (
    /^\.github\/workflows\/.+\.ya?ml$/i.test(path) ||
    /^(\.gitlab-ci\.yml|\.circleci\/config\.yml|Jenkinsfile|azure-pipelines\.yml)$/i.test(path)
  )
    return 'ci';
  if (/(deploy|install|setup|self[_-]?host|operations|admin)[\w-]*\.(md|rst|txt)$/i.test(base))
    return 'deployment_doc';
  if (/^docs?\/.+\.(md|mdx|rst|txt)$/i.test(path)) return 'docs';
  if (/(^|\/)(tests?|__tests__|spec|e2e)\//i.test(path)) return 'test';
  return null;
}

const wantsContent = (c: Classification) => c !== 'lockfile' && c !== 'test';
const PRIORITY: Classification[] = [
  'license',
  'readme',
  'security',
  'code_of_conduct',
  'contributing',
  'governance',
  'privacy',
  'manifest',
  'container',
  'ci',
  'deployment_doc',
  'docs',
  'lockfile',
  'test',
];

/** Pure: picks the inventory under the caps, decisive files first so they survive truncation. */
export function selectInventory(entries: GitHubTreeEntry[], limits = INVENTORY_LIMITS) {
  const ranked = entries
    .filter((e) => e.size <= limits.maxFileBytes)
    .map((e) => ({ ...e, classification: classifyPath(e.path) }))
    .filter((e): e is GitHubTreeEntry & { classification: Classification } => e.classification !== null)
    .sort(
      (a, b) =>
        PRIORITY.indexOf(a.classification) - PRIORITY.indexOf(b.classification) ||
        a.path.split('/').length - b.path.split('/').length ||
        a.path.localeCompare(b.path),
    )
    .slice(0, limits.maxFiles);
  let files = 0;
  let bytes = 0;
  return ranked.map((e) => {
    const fetchContent =
      wantsContent(e.classification) &&
      e.size <= limits.maxContentBytes &&
      files < limits.maxContentFiles &&
      bytes + e.size <= limits.maxTotalContentBytes;
    if (fetchContent) {
      files++;
      bytes += e.size;
    }
    return { ...e, fetchContent };
  });
}
