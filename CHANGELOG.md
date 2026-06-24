# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-06-23

### Added

- **Queues (7 tools):** `search_queues`, `create_queue`, `list_queue_items`,
  `add_prompt_to_queue`, `dequeue_queue`, `mark_queue_item`, `remove_queue_item`.
  Queues are ordered collections of prompts for batch processing; `dequeue_queue`
  returns the next pending item with its compiled prompt text. Requires
  `@prompty-tools/core ^0.5.0`.
- **Tone Collections (5 tools):** `search_tone_collections`, `get_tone_collection`,
  `create_tone_collection`, `update_tone_collection`, `set_tone_collection_items`.
  Named, curated sets of tones backed by `client.tones.collections`
  (`/api/v1/tones/collections`).
- **Constraint Collections (5 tools):** `search_constraint_collections`,
  `get_constraint_collection`, `create_constraint_collection`,
  `update_constraint_collection`, `set_constraint_collection_items`.
  Named, curated sets of constraints backed by `client.constraints.collections`
  (`/api/v1/constraints/collections`).
- Total tool count increases from 33 to 50 across 9 resource groups.

### Changed

- Updated `@prompty-tools/core` peer dependency from `^0.4.0` to `^0.5.0`.

## [0.1.0] - 2026-06-11

### Added

- Initial release.
- MCP server over stdio exposing 33 tools for the prompty.tools platform:
  prompts (search, get, versions, create, update, visibility), personas
  (same surface), tones, outputs, constraints (search, get, create, update),
  and libraries (search, get, prompts, create, update, membership).
- Server-side prompt compilation workflow: prompts are created from a task
  plus building-block references; the platform compiles the final text.
- Typed error surfacing from `@prompty-tools/core`, including rate-limit
  details on HTTP 429.
- Static documentation site generated from the registered tool schemas.
