import { z } from "zod";

/**
 * Canonical Character & Branding Contracts (`config/characters.json`).
 *
 * Per `AGENTS.md` Section 1:
 * `config/characters.json` is the Single Source of Truth for all character names,
 * recurring series Easter eggs, and `Wayfarer Autonomous` / `Pythia AI` branding.
 * UI, dialogue, clues, and objectives MUST NEVER hardcode character or brand names;
 * always use `{{...}}` template tokens validated by this module.
 */

export const SUSPECT_IDS = [
  "suspect_victorian",
  "suspect_presidio",
  "suspect_wharf",
  "suspect_palace",
  "suspect_cable",
] as const;

export type SuspectId = (typeof SUSPECT_IDS)[number];
export const SuspectIdSchema = z.enum(SUSPECT_IDS);

export const PHONE_FRIEND_CONTACT_IDS = [
  "dad",
  "partner",
  "cousins",
  "brothers",
  "client",
] as const;

export type PhoneFriendContactId = (typeof PHONE_FRIEND_CONTACT_IDS)[number];
export const PhoneFriendContactIdSchema = z.enum(PHONE_FRIEND_CONTACT_IDS);

export const SPEAKER_IDS = [
  "sleuth",
  "sleuth_1907",
  "dad",
  "partner",
  "cousins_friend_a",
  "cousins_friend_b",
  "brother_a",
  "brother_b",
  "client",
  "suspect_victorian",
  "suspect_presidio",
  "suspect_wharf",
  "suspect_palace",
  "suspect_cable",
  "automaton_oracle",
  "narrator",
] as const;

export type SpeakerId = (typeof SPEAKER_IDS)[number];
export const SpeakerIdSchema = z.enum(SPEAKER_IDS);

export type CharacterId = SpeakerId | PhoneFriendContactId;

export const CHARACTER_TOKEN_PATHS = [
  "meta.gameTitle",
  "meta.gameSubtitle",
  "meta.seriesLabel",
  "protagonist.firstName",
  "protagonist.lastName",
  "protagonist.fullName",
  "protagonist.hometown",
  "protagonist.catchphrases.locked",
  "protagonist.catchphrases.needKey",
  "protagonist.catchphrases.cantTouchYet",
  "protagonist.catchphrases.clueFound",
  "throwbackProtagonist.firstName",
  "throwbackProtagonist.lastName",
  "throwbackProtagonist.fullName",
  "throwbackProtagonist.era",
  "throwbackProtagonist.role",
  "phoneFriends.dad.firstName",
  "phoneFriends.dad.lastName",
  "phoneFriends.dad.fullName",
  "phoneFriends.dad.label",
  "phoneFriends.partner.firstName",
  "phoneFriends.partner.lastName",
  "phoneFriends.partner.fullName",
  "phoneFriends.partner.label",
  "phoneFriends.bestFriends.duoLabel",
  "phoneFriends.bestFriends.friendA.firstName",
  "phoneFriends.bestFriends.friendA.lastName",
  "phoneFriends.bestFriends.friendB.firstName",
  "phoneFriends.bestFriends.friendB.lastName",
  "phoneFriends.brotherDetectives.duoLabel",
  "phoneFriends.brotherDetectives.brotherA",
  "phoneFriends.brotherDetectives.brotherB",
  "hostClient.firstName",
  "hostClient.lastName",
  "hostClient.fullName",
  "hostClient.role",
  "suspects.suspect_victorian.firstName",
  "suspects.suspect_victorian.lastName",
  "suspects.suspect_victorian.fullName",
  "suspects.suspect_presidio.title",
  "suspects.suspect_presidio.firstName",
  "suspects.suspect_presidio.lastName",
  "suspects.suspect_presidio.fullName",
  "suspects.suspect_wharf.firstName",
  "suspects.suspect_wharf.lastName",
  "suspects.suspect_wharf.fullName",
  "suspects.suspect_palace.firstName",
  "suspects.suspect_palace.lastName",
  "suspects.suspect_palace.fullName",
  "suspects.suspect_palace.companyName",
  "suspects.suspect_cable.firstName",
  "suspects.suspect_cable.lastName",
  "suspects.suspect_cable.fullName",
  "seriesEasterEggs.eccentricTempName",
  "seriesEasterEggs.collectibleSnack",
  "seriesEasterEggs.autonomousTaxiBrand",
  "seriesEasterEggs.collectibleToken",
  "seriesEasterEggs.shippingCompany",
] as const;

export type CharacterTokenPath = (typeof CHARACTER_TOKEN_PATHS)[number];
export type CharacterTemplateToken = `{{${CharacterTokenPath}}}`;

export const CharacterTokenPathSchema = z.enum(CHARACTER_TOKEN_PATHS);

const CHARACTER_TOKEN_PATH_SET: ReadonlySet<string> = new Set(CHARACTER_TOKEN_PATHS);

export const SuspectEntrySchema = z.object({
  id: SuspectIdSchema,
  title: z.string().min(1).optional(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  fullName: z.string().min(1),
  companyName: z.string().min(1).optional(),
  stationLocation: z.string().min(1),
  role: z.string().min(1),
  publicPersona: z.string().min(1),
});

export type SuspectEntry = z.infer<typeof SuspectEntrySchema>;

export const CharactersConfigSchema = z
  .object({
    meta: z.object({
      gameTitle: z.string().min(1),
      gameSubtitle: z.string().min(1),
      seriesLabel: z.string().min(1),
      note: z.string().min(1),
    }),
    protagonist: z.object({
      id: z.literal("sleuth"),
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      fullName: z.string().min(1),
      hometown: z.string().min(1),
      voiceProfile: z.string().min(1),
      catchphrases: z.object({
        locked: z.string().min(1),
        needKey: z.string().min(1),
        cantTouchYet: z.string().min(1),
        clueFound: z.string().min(1),
      }),
    }),
    throwbackProtagonist: z.object({
      id: z.literal("sleuth_1907"),
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      fullName: z.string().min(1),
      era: z.string().min(1),
      role: z.string().min(1),
      voiceProfile: z.string().min(1),
    }),
    phoneFriends: z.object({
      dad: z.object({
        id: z.literal("dad"),
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        fullName: z.string().min(1),
        label: z.string().min(1),
        specialty: z.string().min(1),
      }),
      partner: z.object({
        id: z.literal("partner"),
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        fullName: z.string().min(1),
        label: z.string().min(1),
        specialty: z.string().min(1),
      }),
      bestFriends: z.object({
        id: z.literal("cousins"),
        duoLabel: z.string().min(1),
        friendA: z.object({
          firstName: z.string().min(1),
          lastName: z.string().min(1),
          personality: z.string().min(1),
        }),
        friendB: z.object({
          firstName: z.string().min(1),
          lastName: z.string().min(1),
          personality: z.string().min(1),
        }),
      }),
      brotherDetectives: z.object({
        id: z.literal("brothers"),
        duoLabel: z.string().min(1),
        brotherA: z.string().min(1),
        brotherB: z.string().min(1),
        specialty: z.string().min(1),
      }),
    }),
    hostClient: z.object({
      id: z.literal("client"),
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      fullName: z.string().min(1),
      role: z.string().min(1),
    }),
    suspects: z.array(SuspectEntrySchema).length(5),
    seriesEasterEggs: z.object({
      eccentricTempName: z.string().min(1),
      collectibleSnack: z.string().min(1),
      autonomousTaxiBrand: z.string().min(1),
      collectibleToken: z.string().min(1),
      shippingCompany: z.string().min(1),
    }),
  })
  .superRefine((cfg, ctx) => {
    const seenIds = new Set<SuspectId>();
    for (const suspect of cfg.suspects) {
      if (seenIds.has(suspect.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["suspects"],
          message: `Duplicate suspect id "${suspect.id}" in characters.json.`,
        });
      }
      seenIds.add(suspect.id);
    }
    for (const expectedId of SUSPECT_IDS) {
      if (!seenIds.has(expectedId)) {
        ctx.addIssue({
          code: "custom",
          path: ["suspects"],
          message: `Missing required suspect id "${expectedId}" in characters.json.`,
        });
      }
    }
    const palaceSuspect = cfg.suspects.find((s) => s.id === "suspect_palace");
    if (!palaceSuspect?.companyName) {
      ctx.addIssue({
        code: "custom",
        path: ["suspects"],
        message: `Suspect "suspect_palace" must define companyName (e.g. Pythia AI).`,
      });
    }
    const presidioSuspect = cfg.suspects.find((s) => s.id === "suspect_presidio");
    if (!presidioSuspect?.title) {
      ctx.addIssue({
        code: "custom",
        path: ["suspects"],
        message: `Suspect "suspect_presidio" must define academic title (e.g. Dr.).`,
      });
    }
  });

export type CharactersConfig = z.infer<typeof CharactersConfigSchema>;

/**
 * Resolves a canonical `CharacterTokenPath` against a validated `CharactersConfig`.
 */
export function resolveCharacterToken(
  config: CharactersConfig,
  tokenPath: CharacterTokenPath,
): string {
  if (tokenPath.startsWith("suspects.")) {
    const parts = tokenPath.split(".");
    const suspectId = parts[1] as SuspectId;
    const prop = parts[2] as keyof SuspectEntry;
    const suspect = config.suspects.find((s) => s.id === suspectId);
    if (!suspect) {
      throw new Error(`Unknown suspect "${suspectId}" while resolving token "{{${tokenPath}}}".`);
    }
    const value = suspect[prop];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing string property "${prop}" on suspect "${suspectId}".`);
    }
    return value;
  }

  const segments = tokenPath.split(".");
  let cursor: unknown = config;
  for (const segment of segments) {
    if (typeof cursor !== "object" || cursor === null || !(segment in cursor)) {
      throw new Error(`Invalid character token path "{{${tokenPath}}}".`);
    }
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  if (typeof cursor !== "string") {
    throw new Error(`Character token "{{${tokenPath}}}" did not resolve to a string.`);
  }
  return cursor;
}

export interface TokenValidationIssue {
  readonly kind: "unknown_token" | "malformed_braces" | "hardcoded_name";
  readonly match: string;
  readonly suggestion?: string;
  readonly message: string;
}

const DOUBLE_BRACE_REGEX = /\{\{([^{}]+)\}\}/g;

/**
 * Extracts all `{{...}}` token paths referenced inside a string.
 */
export function extractTemplateTokens(text: string): string[] {
  const matches: string[] = [];
  for (const match of text.matchAll(DOUBLE_BRACE_REGEX)) {
    if (match[1] !== undefined) {
      matches.push(match[1].trim());
    }
  }
  return matches;
}

/**
 * Validates that any `{{...}}` expressions in `text` are well-formed and belong
 * to `CHARACTER_TOKEN_PATHS`.
 */
export function validateTemplateTokenSyntax(text: string): TokenValidationIssue[] {
  const issues: TokenValidationIssue[] = [];
  const stripped = text.replace(DOUBLE_BRACE_REGEX, "");
  if (stripped.includes("{{") || stripped.includes("}}")) {
    issues.push({
      kind: "malformed_braces",
      match: text,
      message: `Unbalanced "{{" or "}}" template token braces in text: "${text}"`,
    });
  }

  for (const match of text.matchAll(DOUBLE_BRACE_REGEX)) {
    const rawPath = (match[1] ?? "").trim();
    if (!CHARACTER_TOKEN_PATH_SET.has(rawPath)) {
      issues.push({
        kind: "unknown_token",
        match: `{{${rawPath}}}`,
        message: `Unknown character template token "{{${rawPath}}}". Must be one of CHARACTER_TOKEN_PATHS.`,
      });
    }
  }

  return issues;
}

/**
 * Interpolates all valid `{{...}}` tokens in `text` using `config/characters.json`.
 */
export function interpolateCharacterTokens(text: string, config: CharactersConfig): string {
  const syntaxIssues = validateTemplateTokenSyntax(text);
  if (syntaxIssues.length > 0) {
    throw new Error(syntaxIssues.map((i) => i.message).join("; "));
  }
  return text.replace(DOUBLE_BRACE_REGEX, (_full, rawPath: string) => {
    const trimmed = rawPath.trim() as CharacterTokenPath;
    return resolveCharacterToken(config, trimmed);
  });
}

interface ForbiddenLiteralRule {
  readonly literal: string;
  readonly pattern: RegExp;
  readonly suggestedToken: CharacterTemplateToken;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Dynamically compiles forbidden hardcoded name/brand rules directly from `config/characters.json`
 * so script, UI, clue, and objective strings are guaranteed never to hardcode cast or brand names.
 */
export function buildForbiddenLiteralRules(config: CharactersConfig): ForbiddenLiteralRule[] {
  const entries: Array<{ literal: string; token: CharacterTemplateToken }> = [
    { literal: config.protagonist.fullName, token: "{{protagonist.fullName}}" },
    { literal: config.protagonist.firstName, token: "{{protagonist.firstName}}" },
    { literal: config.protagonist.lastName, token: "{{protagonist.lastName}}" },
    { literal: config.protagonist.hometown, token: "{{protagonist.hometown}}" },
    { literal: config.throwbackProtagonist.fullName, token: "{{throwbackProtagonist.fullName}}" },
    { literal: config.throwbackProtagonist.firstName, token: "{{throwbackProtagonist.firstName}}" },
    { literal: config.throwbackProtagonist.lastName, token: "{{throwbackProtagonist.lastName}}" },
    { literal: config.phoneFriends.dad.fullName, token: "{{phoneFriends.dad.fullName}}" },
    { literal: config.phoneFriends.dad.firstName, token: "{{phoneFriends.dad.firstName}}" },
    { literal: config.phoneFriends.partner.fullName, token: "{{phoneFriends.partner.fullName}}" },
    { literal: config.phoneFriends.partner.firstName, token: "{{phoneFriends.partner.firstName}}" },
    { literal: config.phoneFriends.partner.lastName, token: "{{phoneFriends.partner.lastName}}" },
    {
      literal: config.phoneFriends.bestFriends.friendA.firstName,
      token: "{{phoneFriends.bestFriends.friendA.firstName}}",
    },
    {
      literal: config.phoneFriends.bestFriends.friendA.lastName,
      token: "{{phoneFriends.bestFriends.friendA.lastName}}",
    },
    {
      literal: config.phoneFriends.bestFriends.friendB.firstName,
      token: "{{phoneFriends.bestFriends.friendB.firstName}}",
    },
    {
      literal: config.phoneFriends.bestFriends.friendB.lastName,
      token: "{{phoneFriends.bestFriends.friendB.lastName}}",
    },
    {
      literal: config.phoneFriends.brotherDetectives.brotherA,
      token: "{{phoneFriends.brotherDetectives.brotherA}}",
    },
    {
      literal: config.phoneFriends.brotherDetectives.brotherB,
      token: "{{phoneFriends.brotherDetectives.brotherB}}",
    },
    { literal: config.hostClient.fullName, token: "{{hostClient.fullName}}" },
    { literal: config.hostClient.firstName, token: "{{hostClient.firstName}}" },
    { literal: config.hostClient.lastName, token: "{{hostClient.lastName}}" },
    {
      literal: config.seriesEasterEggs.eccentricTempName,
      token: "{{seriesEasterEggs.eccentricTempName}}",
    },
    {
      literal: config.seriesEasterEggs.collectibleSnack,
      token: "{{seriesEasterEggs.collectibleSnack}}",
    },
    {
      literal: config.seriesEasterEggs.autonomousTaxiBrand,
      token: "{{seriesEasterEggs.autonomousTaxiBrand}}",
    },
    {
      literal: config.seriesEasterEggs.collectibleToken,
      token: "{{seriesEasterEggs.collectibleToken}}",
    },
    {
      literal: config.seriesEasterEggs.shippingCompany,
      token: "{{seriesEasterEggs.shippingCompany}}",
    },
  ];

  for (const suspect of config.suspects) {
    const id = suspect.id;
    entries.push(
      {
        literal: suspect.fullName,
        token: `{{suspects.${id}.fullName}}` as CharacterTemplateToken,
      },
      {
        literal: suspect.firstName,
        token: `{{suspects.${id}.firstName}}` as CharacterTemplateToken,
      },
      {
        literal: suspect.lastName,
        token: `{{suspects.${id}.lastName}}` as CharacterTemplateToken,
      },
    );
    if (suspect.companyName) {
      entries.push({
        literal: suspect.companyName,
        token: `{{suspects.${id}.companyName}}` as CharacterTemplateToken,
      });
    }
  }

  // Sort longest literals first so full names match before single first/last names.
  entries.sort((a, b) => b.literal.length - a.literal.length);

  const seen = new Set<string>();
  const rules: ForbiddenLiteralRule[] = [];
  for (const entry of entries) {
    if (seen.has(entry.literal)) continue;
    seen.add(entry.literal);
    // Allow the lowercase-second-word metal alloy phrase "Sterling silver" (used in docs/04 Scene 3)
    // while still catching any standalone surname usage of "Sterling".
    const alloyException = entry.literal === "Sterling" ? "(?!\\s+silver\\b)" : "";
    rules.push({
      literal: entry.literal,
      // Case-sensitive non-alphanumeric boundary works cleanly for names and brands ending in "." (e.g. "Co.").
      pattern: new RegExp(
        `(?<![A-Za-z0-9])${escapeRegExp(entry.literal)}${alloyException}(?![A-Za-z0-9])`,
      ),
      suggestedToken: entry.token,
    });
  }
  return rules;
}

/**
 * Checks a user-facing string (dialogue line, choice, clue summary, notebook objective, UI label)
 * for both invalid `{{...}}` template tokens AND hardcoded character/brand literals.
 */
export function validateTokenizedText(
  text: string,
  config: CharactersConfig,
  prebuiltRules?: readonly ForbiddenLiteralRule[],
): TokenValidationIssue[] {
  const issues = validateTemplateTokenSyntax(text);
  const rules = prebuiltRules ?? buildForbiddenLiteralRules(config);

  // Strip valid `{{...}}` tokens prior to checking the surrounding prose for hardcoded names.
  let remainingProse = text.replace(DOUBLE_BRACE_REGEX, " ");
  for (const rule of rules) {
    if (rule.pattern.test(remainingProse)) {
      issues.push({
        kind: "hardcoded_name",
        match: rule.literal,
        suggestion: rule.suggestedToken,
        message: `Hardcoded character/brand literal "${rule.literal}" detected; use template token "${rule.suggestedToken}" instead.`,
      });
      // Replace matched literal so shorter sub-name rules don't double-report the same span.
      remainingProse = remainingProse.replace(
        new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(rule.literal)}(?![A-Za-z0-9])`, "g"),
        " ",
      );
    }
  }
  return issues;
}

/**
 * Creates a Zod string schema that enforces well-formed `{{...}}` tokens
 * and rejects any hardcoded character or brand names from `config/characters.json`.
 */
export function createTokenSafeTextSchema(config: CharactersConfig) {
  const rules = buildForbiddenLiteralRules(config);
  return z
    .string()
    .min(1)
    .superRefine((value, ctx) => {
      const issues = validateTokenizedText(value, config, rules);
      for (const issue of issues) {
        ctx.addIssue({
          code: "custom",
          message: issue.message,
        });
      }
    });
}
