import * as fs from 'fs';

if(!process.env['GITHUB_PAT']) {
  throw new Error('GITHUB_PAT environment variable must be set to a user personal access token.')
}

const API = 'https://api.github.com';

async function getJson(url: string) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `token ${process.env['GITHUB_PAT']}`
    }
  });
  if (response.status === 409) {
    // An empty repository has no commits.
    return [];
  }
  if (!response.ok) {
    throw new Error(`GET ${url} failed: ${response.status} ${response.statusText}`);
  }
  return await response.json();
}

/**
 * Fetch every page of a GitHub list endpoint.
 */
async function getAllPages(url: string) {
  const separator = url.includes('?') ? '&' : '?';
  const items: any[] = [];
  for (let page = 1; ; page++) {
    const batch = await getJson(`${url}${separator}per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) {
      return items;
    }
  }
}

async function getRepos() {
  return getAllPages(`${API}/orgs/accordproject/repos`);
}

/**
 * The roll date for a TSC election, from the ROLL_DATE environment variable
 * (YYYY-MM-DD, UTC). Only commits made before the start of that day count.
 * Defaults to today. See the TSC Elections policy in accordproject/governance.
 */
function getRollDate(): Date {
  const value = process.env['ROLL_DATE'] ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`ROLL_DATE must be a date in the form YYYY-MM-DD, not "${value}".`);
  }
  return new Date(`${value}T00:00:00Z`);
}

/**
 * The GitHub logins of the people who authored commits on the default branch
 * of a repository before the roll date. Bot accounts are left out.
 */
async function getRepoAuthors(repo: string, until: Date) {
  const commits = await getAllPages(`${API}/repos/accordproject/${repo}/commits?until=${until.toISOString()}`);
  return commits
    .filter(c => c.author && c.author.type !== 'Bot')
    .map(c => c.author.login);
}

async function getRepoCommits(repo: any, since: string) {
  return [repo, await getJson(`${API}/repos/accordproject/${repo.name}/commits?since=${since}`)];
}

/**
 * Write the electoral roll for a TSC election: everyone who authored a commit
 * on the default branch of an Accord Project repository before the roll date,
 * in Helios Voting format, to a CSV file:
 * github,<GH_USER_ID>
 * This file can then be uploaded to Helios Voting to create a
 * ballot via CSV upload.
 */
async function writeContributorsToCsv() {
  const rollDate = getRollDate();
  const repos = await getRepos();
  const names: string[] = [];
  // One repository at a time, to stay within GitHub's rate limits.
  for (const repo of repos) {
    names.push(...await getRepoAuthors(repo.name, rollDate));
  }
  const uniq = [...new Set(names)].sort();
  const lines = uniq.map( githubId => `github,${githubId}`);
  fs.writeFileSync("contributors.csv", lines.join('\n'));
  console.log(`Created file contributors.csv: ${uniq.length} voters from ${repos.length} repositories, counting commits before ${rollDate.toISOString().slice(0, 10)}.`);
}

/**
 * Write a CSV file listing all merged commits in the last week
 */
 async function writeRecentCommitsToCsv() {
  const repos = await getRepos();
  const lastWeek = new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000);
  const promises = repos.map(repo => getRepoCommits(repo, lastWeek.toISOString()));
  const results = await Promise.all(promises);
  const names = results.flatMap(([repo, commits]) => commits.map(c => `${repo.full_name},${c.commit.message.split('\n')[0]},${c.author.login},${c.html_url}`));
  fs.writeFileSync("recentCommits.csv", names.join('\n'));
  console.log('Created file recentCommits.csv.');
}

writeRecentCommitsToCsv();
writeContributorsToCsv();