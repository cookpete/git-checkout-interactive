#!/usr/bin/env node

const { promisify } = require('util')
const execFile = promisify(require('child_process').execFile)
const fs = require('fs')
const path = require('path')
const prompts = require('prompts')

async function run () {
  const { stdout: topLevel } = await git(process.cwd(), ['rev-parse', '--show-toplevel'])
  const currentWorktreePath = realPath(topLevel.trim())
  const worktrees = await listWorktrees()
  await browse(currentWorktreePath, { currentWorktreePath, worktrees })
}

async function browse (worktreePath, context) {
  const branchChoices = (await listBranches(worktreePath)).map(branch => ({
    value: branch.name,
    hint: branch.hint,
    disabled: branch.current
  }))
  const worktreeChoices = context.worktrees
    .filter(worktree => worktree.path !== worktreePath)
    .map(worktree => ({
      title: `→ ${displayPath(worktree.path)}`,
      value: worktree,
      hint: worktree.branch || `detached at ${worktree.head.slice(0, 7)}`
    }))
  const choices = branchChoices.concat(worktreeChoices)
  const { selection } = await prompts({
    type: 'select',
    name: 'selection',
    message: worktreePath === context.currentWorktreePath
      ? 'Switch branch'
      : `Switch branch in ${displayPath(worktreePath)}`,
    choices,
    hint: choices.length ? choices[0].hint : '',
    warn: 'current branch',
    onState ({ value }) {
      this.hint = choices.find(c => c.value === value).hint
    }
  })

  if (!selection) return
  if (typeof selection === 'object') return browse(selection.path, context)
  await checkout(worktreePath, selection)
}

// A branch checked out in another worktree is listed with a `+` and left out:
// git refuses to check it out twice, and its worktree is listed below.
async function listBranches (worktreePath) {
  const { stdout } = await git(worktreePath, ['branch', '-v', '--sort=-committerdate'])
  return stdout
    .split(/\n/)
    .filter(line => !!line.trim())
    .map(line => {
      const [, flag, name, hint] = line.match(/([* +]) +(\([^)]*\)|[^ ]+) +(.+)/)
      return { name, hint, current: flag === '*', inOtherWorktree: flag === '+' }
    })
    .filter(branch => !branch.inOtherWorktree)
}

async function listWorktrees () {
  const { stdout } = await git(process.cwd(), ['worktree', 'list', '--porcelain'])
  return stdout
    .split(/\n\n/)
    .filter(block => !!block.trim())
    .map(block => {
      const worktree = {}
      block.split(/\n/).forEach(line => {
        const [key, ...rest] = line.split(' ')
        worktree[key] = rest.join(' ')
      })
      return worktree
    })
    .filter(worktree => !('bare' in worktree) && !('prunable' in worktree))
    .map(worktree => ({
      path: realPath(worktree.worktree),
      head: worktree.HEAD,
      branch: worktree.branch && worktree.branch.replace(/^refs\/heads\//, '')
    }))
}

async function checkout (worktreePath, branch) {
  const { stdout, stderr } = await git(worktreePath, ['checkout', branch])
  process.stdout.write(stdout)
  process.stderr.write(stderr)
}

function git (cwd, args) {
  return execFile('git', args, { cwd })
}

function realPath (filePath) {
  return fs.realpathSync(filePath)
}

function displayPath (worktreePath) {
  return path.relative(realPath(process.cwd()), worktreePath) || '.'
}

function onError (e) {
  if (e.stderr) {
    process.stderr.write(e.stderr)
  } else {
    console.error(e)
  }
}

run().catch(onError)
