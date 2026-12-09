# 0004. Scope is the digital menu app only

Date: 2026-12-09 · Status: **accepted** · Deciders: owner

## Context

The team could drift into ordering, payments, loyalty or shop operations.

## Options considered

A. Digital menu PWA + Agent Console only. B. A broader shop platform (ordering, loyalty). B adds payments, PII and servers.

## Decision

**Option A.** Customers never sign in. Anything else is a new owner decision.

## Consequences

Keeps the design static. Auth (0008) is for the Agent Console only, never for customers.

## Links

docs/README.md (D4)
