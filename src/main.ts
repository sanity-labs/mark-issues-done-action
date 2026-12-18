import * as core from '@actions/core'
import { LinearClient } from '@linear/sdk'
import { isInRelease, pullRequestNumbers, ReleaseCheck } from './release'

/**
 * The main function for the action.
 * @returns {Promise<void>} Resolves when the action is complete.
 */
export async function run(): Promise<void> {
  try {
    const linearApiToken: string = core.getInput('linear_api_key')
    const repositoryName: string = core.getInput('repository_name')
    const initial_state_id: string = core.getInput('initial_state_id')
    const done_state_id: string = core.getInput('done_state_id')
    const onlyReleased = core.getBooleanInput('only_released_prs')

    if (!linearApiToken || !repositoryName) {
      console.error('Linear API token and repository name are required.')
      process.exit(1)
    }

    let releaseCheck: ReleaseCheck | undefined
    if (onlyReleased) {
      const token = core.getInput('github_token')
      const repository = process.env.GITHUB_REPOSITORY ?? ''
      const ref = core.getInput('release_ref') || process.env.GITHUB_SHA || ''
      if (!token || !repository || !ref) {
        core.setFailed(
          'only_released_prs needs github_token, GITHUB_REPOSITORY and a release ref.'
        )
        return
      }
      releaseCheck = { token, repository, ref }
      console.log(`Only issues whose PRs are in ${ref} will be updated.`)
    }

    const linear = new LinearClient({ apiKey: linearApiToken })

    console.log(`Processing for repository: ${repositoryName}`)

    try {
      const issues = await linear.issues({
        filter: {
          state: { id: { eq: initial_state_id } },
          attachments: {
            url: { contains: `/${repositoryName.toLowerCase()}/` }
          }
        }
      })

      if (issues.nodes.length === 0) {
        console.log('No issues found with the specified initial state ID.')
        return
      }

      console.log(`Found ${issues.nodes.length} issues to check:`)

      for (const issue of issues.nodes) {
        if (releaseCheck) {
          try {
            const attachments = await issue.attachments()
            const prs = pullRequestNumbers(
              attachments.nodes.map(a => a.url),
              releaseCheck.repository
            )
            const released: number[] = []
            for (const pr of prs) {
              if (await isInRelease(releaseCheck, pr)) released.push(pr)
            }
            if (released.length === 0) {
              console.log(
                `- Skipping ${issue.identifier}: no linked PR is in this release.`
              )
              continue
            }
          } catch (checkError) {
            console.error(
              `- Skipping ${issue.identifier}: release check failed:`,
              checkError
            )
            continue
          }
        }

        console.log(`- Updating ${issue.title} (${issue.identifier})`)

        try {
          await linear.updateIssue(issue.id, {
            stateId: done_state_id
          })
          console.log(`  Updated successfully.`)
        } catch (updateError) {
          console.error(
            `  Failed to update issue ${issue.identifier}:`,
            updateError
          )
        }
      }

      console.log('Finished processing issues.')
    } catch (error) {
      console.error('Error querying or updating Linear API:', error)
      process.exit(1)
    }
  } catch (error) {
    // Fail the workflow run if an error occurs
    if (error instanceof Error) core.setFailed(error.message)
  }
}
