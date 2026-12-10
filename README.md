# git-checkout-interactive

Quick switch between git branches.

### Install

```bash
npm install -g git-checkout-interactive
```

### Usage

```bash
gci
```

In a repository with [worktrees](https://git-scm.com/docs/git-worktree), the other worktrees are listed after the branches. Pick one to list its branches and check one out in that worktree. Branches checked out in another worktree are left out of the list, as git refuses to check them out twice.

![image](https://user-images.githubusercontent.com/1926029/56238297-11153f00-6086-11e9-93b7-fe22800e0056.png)
