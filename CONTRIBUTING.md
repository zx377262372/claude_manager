# Contributing to Claude Manager

Thank you for your interest in contributing! This document outlines the workflow and conventions used in this project.

## Development Setup

1. Fork and clone the repository.
2. Install Python dependencies:
   ```bash
   pip install -e ".[dev]"
   ```
3. Install frontend dependencies:
   ```bash
   cd frontend && npm install
   ```

## Branching

- Create feature branches from `main` (or `master`):
  ```bash
  git checkout -b feat/your-feature-name
  ```

## Code Style

- **Python**: Format with `ruff` before committing.
  ```bash
  ruff format src/
  ```
- **TypeScript/React**: Follow the existing patterns in `frontend/src/`.

## Commits

Use clear, concise commit messages in the present tense:

```
feat: add batch start/stop for providers
fix: resolve WebSocket reconnect race condition
refactor: extract provider card into separate component
```

## Testing

Run the Python test suite:
```bash
pytest
```

## Pull Request Process

1. Ensure your branch is up to date with the upstream `main` branch.
2. Run formatting and tests locally.
3. Open a PR with a clear description of the changes and motivation.
4. Address review feedback promptly.

## Questions?

Open an issue on GitHub for bug reports, feature requests, or questions.
