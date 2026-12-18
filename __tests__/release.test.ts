import { pullRequestNumbers } from '../src/release'

describe('pullRequestNumbers', () => {
  it('keeps PRs from this repository only, once each', () => {
    expect(
      pullRequestNumbers(
        [
          'https://github.com/sanity-io/radler/pull/76',
          'https://github.com/sanity-io/Radler/pull/76',
          'https://github.com/sanity-io/mead/pull/314',
          'https://github.com/sanity-io/radler/issues/3'
        ],
        'sanity-io/radler'
      )
    ).toEqual([76])
  })
})
