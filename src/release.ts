const PR_URL = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i

export interface ReleaseCheck {
  token: string
  repository: string
  ref: string
}

async function gh(token: string, path: string): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }
  })
}

export function pullRequestNumbers(
  urls: string[],
  repository: string
): number[] {
  const numbers = new Set<number>()
  for (const url of urls) {
    const match = PR_URL.exec(url)
    if (
      match &&
      `${match[1]}/${match[2]}`.toLowerCase() === repository.toLowerCase()
    ) {
      numbers.add(Number(match[3]))
    }
  }
  return [...numbers]
}

export async function isInRelease(
  check: ReleaseCheck,
  prNumber: number
): Promise<boolean> {
  const pr = await gh(
    check.token,
    `/repos/${check.repository}/pulls/${prNumber}`
  )
  if (!pr.ok) throw new Error(`Reading PR #${prNumber} failed: ${pr.status}`)
  const { merged, merge_commit_sha } = (await pr.json()) as {
    merged: boolean
    merge_commit_sha: string | null
  }
  if (!merged || !merge_commit_sha) return false

  const compare = await gh(
    check.token,
    `/repos/${check.repository}/compare/${merge_commit_sha}...${encodeURIComponent(check.ref)}`
  )
  if (!compare.ok)
    throw new Error(
      `Comparing PR #${prNumber} with ${check.ref} failed: ${compare.status}`
    )
  const { status } = (await compare.json()) as { status: string }
  return status === 'ahead' || status === 'identical'
}
