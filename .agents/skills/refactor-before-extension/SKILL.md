---
name: refactor-before-extension
description: "Use before adding or changing production code for a feature. Inspects existing ownership, duplication, and extension points before writing a new parallel implementation; chooses a focused refactor when it improves ownership or removes meaningful duplication."
---

# Refactor Before Extension

Run this inspection before adding production code or creating a new implementation path for a **feature** (bug fixes are exempt under `AGENTS.md` Rule 0).

## Required decision

1. Locate the nearest code that currently computes, mutates, renders, or otherwise owns the requested behavior. Read its direct call sites and the closest relevant test.
2. Check that local surface for:
   - duplicated logic, data, validation, or UI
   - an existing helper, component, service, or route that can be extended
   - behavior placed in a module that does not own the responsibility
   - parallel implementations that should be consolidated
3. **Refactor** when it removes meaningful duplication, consolidates competing implementations, or moves behavior into its existing owner.
4. **Add directly** only when the current code has a distinct responsibility, no reusable owner exists, or refactoring would add complexity or risk without improving ownership or reducing duplication.
5. State the decision before editing. For a direct addition, name the specific code inspected and the concrete reason refactoring is not smaller or safer.

## Scope limits

Keep any refactor focused on the ownership or duplication problem that justifies it. Avoid speculative cleanup, broad renames, or behavior changes outside the request.

## Validation

After the edit, run the narrowest relevant test, typecheck, lint, or build command available. If the refactor changes shared behavior or a public contract, add or update focused coverage before proceeding.
