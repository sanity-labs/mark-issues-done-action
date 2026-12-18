# Mark linked Linear Issues as "Done"

This repository contains a reusable GitHub Action that automates the process of
marking "In staging" or "Merged" Issues in Linear as "Done".

Linear (for now) only allows you to change the state of an issue with a linked
GitHub PR when the PR is merged. By default, this marks the issue as "Done".
However, at Sanity, many of our repositories are only actually released to
production when a new Git tag is pushed.

This means teams are presented with a trade-off: keep the default automation and
not know if "Done" means "Released" or create a new state on merge like "In
staging" or "Merged" and manually mark the issue as "Done" when the code is
released.

By using this action, teams can have the best of both worlds: use a custom state
like "In staging" for merged PRs and have all of those issues automatically
marked as "Done" when a production release is fired.

## Usage

To setup this action in a repository, you will need to:

1. Add a `LINEAR_API_TOKEN` to the target repository's Action Secrets
2. Find the IDs of your team's "merged" state and "Done" state in Linear
3. Add a new workflow to the target repository

### 1. Adding a `LINEAR_API_TOKEN`

To create a new Linear API token, you can head to Linear's
[API Settings page](https://linear.app/sanity/settings/api) and create a new
"Personal API key".

Once you have an API token from Linear, you can add it as a repository secret by
following
[this guide from GitHub](https://docs.GitHub.com/en/actions/security-for-GitHub-actions/security-guides/using-secrets-in-GitHub-actions#creating-secrets-for-a-repository).

### 2. Find your team's state IDs

States in Linear are scoped to Teams and not across organizations. So, in order
to use this action on your team, you'll need to find the unique IDs for both
your custom "merged" state as well as the "Done" state for your team.

To do this, you can use the API token we generated in the previous step (or
generate another one) and run the following query in
[Linear's GraphQL API explorer](https://studio.apollographql.com/public/Linear-API/variant/current/explorer):

```sh
query Query($filter: IssueFilter){
  issues(filter: $filter) {
    nodes {
      id
      title
      state {
        id
        name
      }
    }
  }
}
```

In the "Variables" input, add the following JSON parameters. Be sure to adjust
the variables for your team:

```json
{
  "filter": {
    "team": {
      "name": { "eq": "YOUR_LINEAR_TEAM_NAME" }
    },
    "state": {
      "name": { "eq": "Done" }
    }
  }
}
```

You can run this twice to find both state IDs. Once you have both IDs, you have
everything you need to...

### 3. Create your new GitHub workflow

Make a new file in `.GitHub/workflows` inside your target repository and create
a new `.yml` file similar to this example:

```yml
name: Mark YOUR_TEAM_NAME Issues Done on Release

on:
  push:
    tags:
      - 'production*'

jobs:
  mark-issues-done:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        id: checkout
        uses: actions/checkout@v4

      - name: Mark Linear issues Done
        id: mark-issues-done
        uses: sanity-io/mark-issues-done-action
        with:
          linear_api_key: ${{secrets.LINEAR_API_TOKEN}}
          repository_name: ${{GitHub.event.repository.name}}
          initial_state_id: 'YOUR_MERGED_STATE_ID'
          done_state_id: 'YOUR_DONE_STATE_ID'
```

If all has gone according to plan, you should now have your merged state issues
automatically marked as "Done" when a new tagged release is made.

You can adjust this example for your repositories specific production deployment
trigger.

## Need help?

If you have questions or run into any issues, feel free to ping
[Drew Lyton](https://sanity-io.slack.com/team/U066GJZV4B0) on Slack.

## Only mark issues whose PRs are in the release

By default the action moves every issue in `initial_state_id` that links a PR in
this repository, even if that PR isn't in the tag being released (for example a
hotfix tag cut from an older commit). Set `only_released_prs: true` to move an
issue only when at least one of its linked PRs in this repository has its merge
commit in the release:

```yaml
- uses: sanity-labs/mark-issues-done-action@<sha>
  with:
    linear_api_key: ${{ secrets.LINEAR_API_KEY }}
    repository_name: ${{ github.event.repository.name }}
    initial_state_id: '<state id>'
    done_state_id: '<state id>'
    only_released_prs: true
    # release_ref defaults to the commit that triggered the workflow
```

The job needs `contents: read` and `pull-requests: read`. Issues that are
skipped stay in their current state and are picked up by a later release.
