import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { env } from "../config/env";
import {
  decodeGitHubFileContent,
  getLatestRelease,
  getRepoFile,
  hasUpdate,
  parseVersion,
} from "./github.service";

export type UpdateInfo = {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  changelog: string;
};

function readVersionFile(): string | null {
  const candidates = [
    process.env.UPDATE_VERSION_FILE,
    path.resolve(process.cwd(), "VERSION"),
    path.resolve(__dirname, "..", "..", "VERSION"),
  ];

  for (const filePath of candidates) {
    if (!filePath || !existsSync(filePath)) continue;
    const version = readFileSync(filePath, "utf8").trim();
    if (version) return version;
  }

  return null;
}

export const CURRENT_VERSION = readVersionFile() || process.env.APP_VERSION || "v0.0.0";
export const GITHUB_REPO = env.GITHUB_REPO || (env.NODE_ENV === "production" ? "" : "owner/repo");

function getRepoParts(): { owner: string; repo: string } {
  if (env.NODE_ENV === "production" && (!GITHUB_REPO || GITHUB_REPO === "owner/repo")) {
    throw new Error("GITHUB_REPO e obrigatorio em producao para consulta de versao.");
  }

  const [owner, repo] = GITHUB_REPO.split("/");
  if (!owner || !repo) throw new Error(`GITHUB_REPO mal formatado: ${GITHUB_REPO}`);
  return { owner, repo };
}

// This endpoint only compares versions. Updates are deliberately performed by the VPS operator.
export async function getUpdateStatusPayload(): Promise<UpdateInfo> {
  const { owner, repo } = getRepoParts();
  const currentVersion = parseVersion(CURRENT_VERSION);

  try {
    const release = await getLatestRelease(owner, repo);
    const latestVersion = parseVersion(release.tag_name);
    return {
      currentVersion,
      latestVersion,
      hasUpdate: hasUpdate(currentVersion, latestVersion),
      releaseUrl: release.html_url,
      changelog: release.body || "Sem changelog disponivel.",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("GitHub API error: 404")) throw error;

    const versionFile = await getRepoFile(owner, repo, "backend/VERSION", "main");
    const latestVersion = parseVersion(decodeGitHubFileContent(versionFile));
    return {
      currentVersion,
      latestVersion,
      hasUpdate: hasUpdate(currentVersion, latestVersion),
      releaseUrl: `https://github.com/${owner}/${repo}`,
      changelog: "Repositorio sem GitHub Release publicada. Comparacao feita pelo arquivo backend/VERSION no branch main.",
    };
  }
}
