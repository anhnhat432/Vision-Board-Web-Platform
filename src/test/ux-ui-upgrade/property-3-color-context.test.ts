/**
 * Property-Based Test — Property 3: Thống nhất bảng màu Core_Flow (không dùng warm accent).
 *
 * Feature: ux-ui-upgrade, Property 3: Thống nhất bảng màu xanh chính trên Core_Flow_Screen.
 *
 * Theo hệ thiết kế mockup v2, toàn bộ Core_Flow_Screen (bao gồm cả màn Nhật ký
 * `ReflectionJournal.tsx`) dùng chung bảng màu xanh chính (`app-accent-*`), không
 * dùng họ màu terracotta/warm (`app-warm-*`, `--reflection-*`, `app-focus-ring-warm`).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEFAULT_REPO_ROOT, resolveCoreFlowFiles } from "./token-scan";

const PROPERTY_TAG = "Feature: ux-ui-upgrade, Property 3: Core_Flow_Screen không dùng token warm";

interface ScreenNode {
  filePath: string;
  relativePath: string;
  tokens: ReadonlySet<string>;
}

const APP_TOKEN_RE = /\bapp-[a-z][a-z0-9-]*/g;
const REFLECTION_VAR_RE = /var\(\s*--(reflection-[a-z][a-z0-9-]*)/g;

function extractTokens(source: string): Set<string> {
  const tokens = new Set<string>();
  for (const match of source.matchAll(APP_TOKEN_RE)) {
    tokens.add(match[0]);
  }
  for (const match of source.matchAll(REFLECTION_VAR_RE)) {
    tokens.add(match[1]);
  }
  return tokens;
}

function isWarmToken(name: string): boolean {
  return name === "app-warm" || name.startsWith("app-warm-");
}

function isReflectionScopedToken(name: string): boolean {
  return name.startsWith("reflection-");
}

function isFocusRingWarm(name: string): boolean {
  return name === "app-focus-ring-warm";
}

function isForbiddenWarmToken(name: string): boolean {
  return isWarmToken(name) || isReflectionScopedToken(name) || isFocusRingWarm(name);
}

function buildNodes(): ScreenNode[] {
  const files = resolveCoreFlowFiles();
  return files.map((filePath) => {
    const relativePath = path.relative(DEFAULT_REPO_ROOT, filePath).split(path.sep).join("/");
    const source = readFileSync(filePath, "utf8");
    return {
      filePath,
      relativePath,
      tokens: extractTokens(source),
    };
  });
}

const NODES: ReadonlyArray<ScreenNode> = buildNodes();

function findWarmTokens(node: ScreenNode): string[] {
  return [...node.tokens].filter(isForbiddenWarmToken).sort();
}

describe("Property 3 — Thống nhất bảng màu Core_Flow (không dùng app-warm-*)", () => {
  it("danh sách Core_Flow_Screen không rỗng và có gồm ReflectionJournal.tsx (sanity)", () => {
    expect(NODES.length).toBeGreaterThan(0);
    expect(NODES.some((n) => n.relativePath === "src/app/pages/ReflectionJournal.tsx")).toBe(true);
  });

  it(PROPERTY_TAG, () => {
    fc.assert(
      fc.property(fc.constantFrom(...NODES), (node) => {
        const offending = findWarmTokens(node);
        if (offending.length > 0) {
          throw new Error(
            `Phát hiện token warm bị cấm tại "${node.relativePath}": ${offending.join(", ")}. ` +
              "Mockup v2 thống nhất bảng màu xanh chính cho toàn bộ Core_Flow_Screen (gồm cả Nhật ký).",
          );
        }
      }),
      { numRuns: 100 },
    );
  });

  it("toàn bộ Core_Flow_Screen (bao gồm Nhật ký) không dùng token app-warm-* (deterministic)", () => {
    const violations = NODES.map((node) => ({
      relativePath: node.relativePath,
      offending: findWarmTokens(node),
    })).filter((entry) => entry.offending.length > 0);

    expect(
      violations,
      violations.length === 0
        ? ""
        : `Phát hiện ${violations.length} file dùng token warm bị cấm:\n` +
            violations.map((v) => `  - ${v.relativePath}: [${v.offending.join(", ")}]`).join("\n"),
    ).toEqual([]);
  });
});
