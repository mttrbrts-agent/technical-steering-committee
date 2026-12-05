# Helios Voting

This repo uses the GitHub API to retrieve all contributors to Accord Project repositories and then creates a CSV file containing a line for each contributor. This file can then be uploaded to 
Helios Voting and used as the basis for defining the voters eligible for a ballot.

## Install

Note that this code requires Node 17+.

```console
npm i
```

## Running

Set the `GITHUB_PAT` environment variable to the value of a GitHub Personal Access Token
that has read permissions to all the Accord Project repositories as well as their users.

Set `ROLL_DATE` to the election's roll date, in the form `YYYY-MM-DD`. Under the [TSC Elections policy](https://github.com/accordproject/governance/blob/main/policies/tsc-elections.md), this is the day the election is announced. Only commits made on the default branch of an Accord Project repository before that day count. If `ROLL_DATE` isn't set, today's date is used.

```console
ROLL_DATE=2026-12-05 npm start
```

A file `contributors.csv` is created which can be manually uploaded to Helios Voting to define a ballot for an election. Bot accounts, and commits whose author has no linked GitHub account, are left out.

Run the tool on the roll date itself. GitHub filters commits by their commit date, which the author can set, so a roll drawn up later could include commits that were merged after the roll date but carry an earlier date.

Note that the `contributors.csv` file should be committed to this repository so we have an auditable log of who was invited to cast a vote in an election.