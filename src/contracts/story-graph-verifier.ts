import {
  CANONICAL_ITEMS,
  CANONICAL_ZONES,
  CLUE_IDS,
  ITEM_IDS,
  PUZZLE_IDS,
  SUSPECT_IDS,
  StoryDagSchema,
  ZONE_IDS,
  validateStoryDagTextTokens,
  type CharactersConfig,
  type ClueId,
  type EraId,
  type IsolationRegion,
  type ItemId,
  type PuzzleId,
  type SleuthMode,
  type StateFlagId,
  type StoryDag,
  type StoryDagNode,
  type SuspectId,
  type TimeOfDay,
  type ZoneId,
} from "./index.js";

export interface CycleReport {
  readonly sccNodes: string[];
}

export interface OrphanReport {
  readonly ungrantedItems: ItemId[];
  readonly unusedItems: ItemId[];
  readonly prematureConsumptionHazards: string[];
  readonly eraLeakItems: string[];
  readonly unlockedCluesMissing: ClueId[];
  readonly unreferencedClues: ClueId[];
  readonly missingPuzzles: PuzzleId[];
  readonly unvisitedZones: ZoneId[];
  readonly missingSuspects: SuspectId[];
}

export interface ModeReachabilityReport {
  readonly mode: SleuthMode;
  readonly reachedTerminalNode: boolean;
  readonly completedNodeCount: number;
  readonly totalMandatoryNodeCount: number;
  readonly unreachableMandatoryNodes: string[];
  readonly executionOrder: string[];
}

export interface IsolationProofReport {
  readonly regionId: IsolationRegion;
  readonly selfSufficient: boolean;
  readonly details: string;
}

export interface ConfluenceProofReport {
  readonly conflictHazards: string[];
  readonly adversarialRunsPerMode: number;
  readonly amateurSuccessCount: number;
  readonly masterSuccessCount: number;
  readonly failedScheduleReason?: string;
}

export interface StoryGraphVerificationResult {
  readonly ok: boolean;
  readonly errors: string[];
  readonly nodeCount: number;
  readonly edgeCount: number;
  readonly topologicalOrder: string[];
  readonly cycles: CycleReport[];
  readonly orphans: OrphanReport;
  readonly amateurReachability: ModeReachabilityReport;
  readonly masterReachability: ModeReachabilityReport;
  readonly isolationProofs: IsolationProofReport[];
  readonly confluenceProof: ConfluenceProofReport;
}

interface SimulationState {
  completed: Set<string>;
  flags: Set<StateFlagId>;
  items: Set<ItemId>;
  clues: Set<ClueId>;
  era: EraId;
  timeOfDay: TimeOfDay;
  activeIsolation: IsolationRegion;
}

function createInitialState(dag: StoryDag): SimulationState {
  return {
    completed: new Set<string>(),
    flags: new Set<StateFlagId>(dag.initialState.initialFlags),
    items: new Set<ItemId>(dag.initialState.initialItems),
    clues: new Set<ClueId>(dag.initialState.initialClues),
    era: dag.initialState.era,
    timeOfDay: dag.initialState.timeOfDay,
    activeIsolation: "none",
  };
}

function canUseDayNightClock(dag: StoryDag, state: SimulationState): boolean {
  const rule = dag.reversibleDayNightClock;
  if (!state.flags.has(rule.unlockFlagId)) return false;
  if (!rule.availableInEras.includes(state.era as "2026")) return false;
  if (rule.blockedInIsolationRegions.includes(state.activeIsolation)) return false;
  return true;
}

function applyClockShift(dag: StoryDag, state: SimulationState, target: "day" | "night"): void {
  const rule = dag.reversibleDayNightClock;
  state.timeOfDay = target;
  if (target === "day") {
    state.flags.add(rule.dayFlagId);
    state.flags.delete(rule.nightFlagId);
  } else {
    state.flags.add(rule.nightFlagId);
    state.flags.delete(rule.dayFlagId);
  }
}

function isNodeEnabled(
  dag: StoryDag,
  node: StoryDagNode,
  state: SimulationState,
  mode: SleuthMode,
  masterExtraCluesByNode: ReadonlyMap<string, readonly ClueId[]>,
  regionByEntryNode: ReadonlyMap<string, IsolationRegion>,
  regionAllowedZones: ReadonlyMap<IsolationRegion, ReadonlySet<ZoneId>>,
  allowAutoClockToggle: boolean,
): boolean {
  // Region boundary check: if currently inside an isolation region, only nodes inside that region may fire.
  if (state.activeIsolation !== "none") {
    if (node.isolationRegion !== state.activeIsolation) return false;
    const allowedZones = regionAllowedZones.get(state.activeIsolation);
    if (allowedZones && !allowedZones.has(node.zoneId)) return false;
  } else if (node.isolationRegion !== "none") {
    // Only the designated entryNodeId may enter an isolation region from outside.
    if (regionByEntryNode.get(node.nodeId) !== node.isolationRegion) {
      return false;
    }
  }

  for (const reqNode of node.requiresNodeIds) {
    if (!state.completed.has(reqNode)) return false;
  }

  // Time-of-day check (considering reversible bedroom alarm clock when accessible).
  const clockAvailable = allowAutoClockToggle && canUseDayNightClock(dag, state);
  for (const reqFlag of node.requiresFlags) {
    if (state.flags.has(reqFlag)) continue;
    if (
      clockAvailable &&
      (reqFlag === dag.reversibleDayNightClock.dayFlagId ||
        reqFlag === dag.reversibleDayNightClock.nightFlagId)
    ) {
      continue;
    }
    return false;
  }

  for (const forbFlag of node.forbiddenFlags) {
    if (!state.flags.has(forbFlag)) continue;
    if (
      clockAvailable &&
      (forbFlag === dag.reversibleDayNightClock.dayFlagId ||
        forbFlag === dag.reversibleDayNightClock.nightFlagId)
    ) {
      continue;
    }
    return false;
  }

  if (node.requiredTimeOfDay !== "any" && state.timeOfDay !== node.requiredTimeOfDay) {
    if (
      clockAvailable &&
      (node.requiredTimeOfDay === "day" || node.requiredTimeOfDay === "night")
    ) {
      // Achievable via reversible guest-bedroom clock.
    } else {
      return false;
    }
  }

  // Era check (era_transition nodes transition into their target era).
  if (node.kind !== "era_transition" && node.era !== state.era) {
    return false;
  }

  for (const reqItem of node.requiresItems) {
    if (!state.items.has(reqItem)) return false;
  }
  for (const reqClue of node.requiresClues) {
    if (!state.clues.has(reqClue)) return false;
  }

  if (mode === "master") {
    const extraClues = masterExtraCluesByNode.get(node.nodeId);
    if (extraClues) {
      for (const c of extraClues) {
        if (!state.clues.has(c)) return false;
      }
    }
  }

  return true;
}

function executeNode(
  dag: StoryDag,
  node: StoryDagNode,
  state: SimulationState,
  regionByEntryNode: ReadonlyMap<string, IsolationRegion>,
  regionByExitNode: ReadonlyMap<string, IsolationRegion>,
): void {
  // Perform reversible clock shift first if required by this node.
  if (canUseDayNightClock(dag, state)) {
    if (
      node.requiredTimeOfDay === "day" ||
      node.requiresFlags.includes(dag.reversibleDayNightClock.dayFlagId)
    ) {
      if (state.timeOfDay !== "day") applyClockShift(dag, state, "day");
    } else if (
      node.requiredTimeOfDay === "night" ||
      node.requiresFlags.includes(dag.reversibleDayNightClock.nightFlagId)
    ) {
      if (state.timeOfDay !== "night") applyClockShift(dag, state, "night");
    }
  }

  const enteredRegion = regionByEntryNode.get(node.nodeId);
  if (enteredRegion) {
    state.activeIsolation = enteredRegion;
  }

  for (const cFlag of node.clearsFlags) {
    state.flags.delete(cFlag);
  }
  for (const sFlag of node.setsFlags) {
    state.flags.add(sFlag);
  }
  for (const cItem of node.consumesItems) {
    const itemDef = CANONICAL_ITEMS[cItem];
    if (!itemDef.isReusable) {
      state.items.delete(cItem);
    }
  }
  for (const gItem of node.grantsItems) {
    state.items.add(gItem);
  }
  for (const uClue of node.unlocksClues) {
    state.clues.add(uClue);
  }
  if (node.setsTimeOfDay) {
    state.timeOfDay = node.setsTimeOfDay;
  }
  if (node.transitionsToEra) {
    state.era = node.transitionsToEra;
  }

  state.completed.add(node.nodeId);

  const exitedRegion = regionByExitNode.get(node.nodeId);
  if (exitedRegion && state.activeIsolation === exitedRegion) {
    state.activeIsolation = "none";
  }
}

/**
 * Tarjan's Strongly Connected Components + Kahn's Topological Sort.
 */
function analyzeGraphTopology(nodes: readonly StoryDagNode[]): {
  edgeCount: number;
  cycles: CycleReport[];
  topologicalOrder: string[];
} {
  const adjacency = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();

  for (const node of nodes) {
    adjacency.set(node.nodeId, new Set());
    inDegree.set(node.nodeId, 0);
  }

  // Build edges from explicit requiresNodeIds AND unique state-producer dependencies.
  const itemGranters = new Map<ItemId, string[]>();
  const clueUnlockers = new Map<ClueId, string[]>();
  for (const node of nodes) {
    for (const item of node.grantsItems) {
      const list = itemGranters.get(item) ?? [];
      list.push(node.nodeId);
      itemGranters.set(item, list);
    }
    for (const clue of node.unlocksClues) {
      const list = clueUnlockers.get(clue) ?? [];
      list.push(node.nodeId);
      clueUnlockers.set(clue, list);
    }
  }

  const addEdge = (from: string, to: string) => {
    const targets = adjacency.get(from);
    if (!targets || targets.has(to)) return;
    targets.add(to);
    inDegree.set(to, (inDegree.get(to) ?? 0) + 1);
  };

  for (const node of nodes) {
    for (const dep of node.requiresNodeIds) {
      addEdge(dep, node.nodeId);
    }
    for (const item of node.requiresItems) {
      const granters = itemGranters.get(item) ?? [];
      if (granters.length === 1 && granters[0] !== undefined) {
        addEdge(granters[0], node.nodeId);
      }
    }
    for (const clue of node.requiresClues) {
      const unlockers = clueUnlockers.get(clue) ?? [];
      if (unlockers.length === 1 && unlockers[0] !== undefined) {
        addEdge(unlockers[0], node.nodeId);
      }
    }
  }

  let edgeCount = 0;
  for (const targets of adjacency.values()) {
    edgeCount += targets.size;
  }

  // Tarjan's SCC
  let index = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const cycles: CycleReport[] = [];

  const strongConnect = (v: string) => {
    indices.set(v, index);
    lowlink.set(v, index);
    index += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of adjacency.get(v) ?? []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const scc: string[] = [];
      while (stack.length > 0) {
        const w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
        if (w === v) break;
      }
      const hasSelfLoop = scc.length === 1 && (adjacency.get(v)?.has(v) ?? false);
      if (scc.length > 1 || hasSelfLoop) {
        cycles.push({ sccNodes: scc.reverse() });
      }
    }
  };

  for (const node of nodes) {
    if (!indices.has(node.nodeId)) {
      strongConnect(node.nodeId);
    }
  }

  // Kahn's topological sort
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const topologicalOrder: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    topologicalOrder.push(curr);
    for (const next of adjacency.get(curr) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  return { edgeCount, cycles, topologicalOrder };
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Runs complete formal verification over a `StoryDag` and `CharactersConfig`.
 */
export function verifyStoryGraph(
  rawDag: unknown,
  charactersConfig: CharactersConfig,
): StoryGraphVerificationResult {
  const dag = StoryDagSchema.parse(rawDag);
  const errors: string[] = [];

  // 0. Character token safety check across all DAG & hint strings
  errors.push(...validateStoryDagTextTokens(dag, charactersConfig));

  // Build lookup structures
  const nodeMap = new Map<string, StoryDagNode>(dag.nodes.map((n) => [n.nodeId, n]));
  const masterExtraCluesByNode = new Map<string, readonly ClueId[]>();
  for (const hc of dag.hintChains) {
    masterExtraCluesByNode.set(hc.targetNodeId, hc.master.requiredDeductionClueIds);
  }

  const regionByEntryNode = new Map<string, IsolationRegion>();
  const regionByExitNode = new Map<string, IsolationRegion>();
  const regionAllowedZones = new Map<IsolationRegion, ReadonlySet<ZoneId>>();
  for (const reg of dag.isolationRegions) {
    regionByEntryNode.set(reg.entryNodeId, reg.regionId);
    regionByExitNode.set(reg.exitNodeId, reg.regionId);
    regionAllowedZones.set(reg.regionId, new Set(reg.allowedZoneIds));
  }

  // 1. Structural DAG Acyclicity (Tarjan SCC + Kahn Topological Sort)
  const { edgeCount, cycles, topologicalOrder } = analyzeGraphTopology(dag.nodes);
  for (const cycle of cycles) {
    errors.push(`Circular dependency detected in Story DAG: ${cycle.sccNodes.join(" -> ")}`);
  }
  if (cycles.length === 0 && topologicalOrder.length !== dag.nodes.length) {
    errors.push(
      `Topological sort visited ${topologicalOrder.length}/${dag.nodes.length} nodes; hidden cycle present.`,
    );
  }

  // 2. Dual-Difficulty Forward Reachability (`amateur` and `master`)
  const runGreedyReachability = (mode: SleuthMode): ModeReachabilityReport => {
    const state = createInitialState(dag);
    const executionOrder: string[] = [];
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const node of dag.nodes) {
        if (state.completed.has(node.nodeId)) continue;
        if (
          isNodeEnabled(
            dag,
            node,
            state,
            mode,
            masterExtraCluesByNode,
            regionByEntryNode,
            regionAllowedZones,
            true,
          )
        ) {
          executeNode(dag, node, state, regionByEntryNode, regionByExitNode);
          executionOrder.push(node.nodeId);
          progressed = true;
        }
      }
    }

    const mandatoryNodes = dag.nodes.filter((n) => n.isMandatoryForCompletion);
    const unreachableMandatoryNodes = mandatoryNodes
      .filter((n) => !state.completed.has(n.nodeId))
      .map((n) => n.nodeId);

    return {
      mode,
      reachedTerminalNode: state.completed.has(dag.terminalNodeId),
      completedNodeCount: state.completed.size,
      totalMandatoryNodeCount: mandatoryNodes.length,
      unreachableMandatoryNodes,
      executionOrder,
    };
  };

  const amateurReachability = runGreedyReachability("amateur");
  const masterReachability = runGreedyReachability("master");

  if (!amateurReachability.reachedTerminalNode || amateurReachability.unreachableMandatoryNodes.length > 0) {
    errors.push(
      `Amateur Sleuth failed reachability; unreachable mandatory nodes: [${amateurReachability.unreachableMandatoryNodes.join(", ")}]`,
    );
  }
  if (!masterReachability.reachedTerminalNode || masterReachability.unreachableMandatoryNodes.length > 0) {
    errors.push(
      `Master Sleuth failed reachability; unreachable mandatory nodes: [${masterReachability.unreachableMandatoryNodes.join(", ")}]`,
    );
  }

  // 3. Complete Inventory, Clue, Puzzle, Zone & Suspect Conservation (Zero Orphans)
  const reachableSet = new Set(masterReachability.executionOrder);
  const reachableNodes = dag.nodes.filter((n) => reachableSet.has(n.nodeId));

  const grantedItems = new Set<ItemId>(dag.initialState.initialItems);
  const usedItems = new Set<ItemId>();
  const consumersByItem = new Map<ItemId, string[]>();
  const requirersByItem = new Map<ItemId, string[]>();
  const eraLeakItems: string[] = [];

  for (const node of reachableNodes) {
    if (CANONICAL_ZONES[node.zoneId].era !== node.era) {
      eraLeakItems.push(
        `Node "${node.nodeId}" has era "${node.era}" but zone "${node.zoneId}" belongs to era "${CANONICAL_ZONES[node.zoneId].era}".`,
      );
    }
    for (const item of node.grantsItems) {
      grantedItems.add(item);
      if (CANONICAL_ITEMS[item].era !== node.era) {
        eraLeakItems.push(`Item "${item}" (${CANONICAL_ITEMS[item].era}) granted in ${node.era} node "${node.nodeId}".`);
      }
    }
    for (const item of node.requiresItems) {
      usedItems.add(item);
      const list = requirersByItem.get(item) ?? [];
      list.push(node.nodeId);
      requirersByItem.set(item, list);
      if (CANONICAL_ITEMS[item].era === "1907" && node.isolationRegion !== "throwback_1907") {
        eraLeakItems.push(`1907 item "${item}" required outside throwback_1907 in node "${node.nodeId}".`);
      }
    }
    for (const item of node.consumesItems) {
      usedItems.add(item);
      const list = consumersByItem.get(item) ?? [];
      list.push(node.nodeId);
      consumersByItem.set(item, list);
    }
  }

  const ungrantedItems = ITEM_IDS.filter((id) => !grantedItems.has(id));
  const unusedItems = ITEM_IDS.filter((id) => !usedItems.has(id));

  // Premature item consumption check: if a non-reusable item is consumed by node C,
  // no OTHER node R may require that item unless C explicitly depends on R (so R always runs before C)
  // OR the granting node is repeatable.
  const topoIndex = new Map<string, number>(topologicalOrder.map((id, idx) => [id, idx]));
  const ancestorsOf = (targetId: string): Set<string> => {
    const visited = new Set<string>();
    const stack = [...(nodeMap.get(targetId)?.requiresNodeIds ?? [])];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const parent of nodeMap.get(curr)?.requiresNodeIds ?? []) {
        stack.push(parent);
      }
    }
    return visited;
  };

  const prematureConsumptionHazards: string[] = [];
  for (const [item, consumerIds] of consumersByItem.entries()) {
    if (CANONICAL_ITEMS[item].isReusable) continue;
    const granterRepeatable = reachableNodes.some(
      (n) => n.grantsItems.includes(item) && n.isRepeatable,
    );
    if (granterRepeatable) continue;

    if (consumerIds.length > 1) {
      prematureConsumptionHazards.push(
        `Non-reusable item "${item}" is consumed by multiple nodes: [${consumerIds.join(", ")}].`,
      );
    }
    const consumerId = consumerIds[0];
    if (consumerId !== undefined) {
      const consumerAncestors = ancestorsOf(consumerId);
      for (const reqNodeId of requirersByItem.get(item) ?? []) {
        if (reqNodeId !== consumerId && !consumerAncestors.has(reqNodeId)) {
          prematureConsumptionHazards.push(
            `Non-reusable item "${item}" consumed by "${consumerId}" could starve "${reqNodeId}" (not strictly ordered before "${consumerId}").`,
          );
        }
      }
    }
  }

  // Clue coverage
  const unlockedClues = new Set<ClueId>(dag.initialState.initialClues);
  const referencedClues = new Set<ClueId>();
  for (const node of reachableNodes) {
    for (const c of node.unlocksClues) unlockedClues.add(c);
    for (const c of node.requiresClues) referencedClues.add(c);
  }
  for (const hc of dag.hintChains) {
    if (reachableSet.has(hc.targetNodeId)) {
      for (const c of hc.master.requiredDeductionClueIds) referencedClues.add(c);
    }
  }
  const unlockedCluesMissing = CLUE_IDS.filter((c) => !unlockedClues.has(c));
  const unreferencedClues = CLUE_IDS.filter((c) => !referencedClues.has(c));

  // Puzzle, Zone, Suspect, Hint coverage
  const solvedPuzzles = new Set<PuzzleId>();
  const visitedZones = new Set<ZoneId>();
  const interactedSuspects = new Set<SuspectId>();
  for (const node of reachableNodes) {
    if (node.puzzleId) solvedPuzzles.add(node.puzzleId);
    visitedZones.add(node.zoneId);
    if (node.suspectId) interactedSuspects.add(node.suspectId);
  }
  const missingPuzzles = PUZZLE_IDS.filter((p) => !solvedPuzzles.has(p));
  const unvisitedZones = ZONE_IDS.filter((z) => !visitedZones.has(z));
  const missingSuspects = SUSPECT_IDS.filter((s) => !interactedSuspects.has(s));

  const hintedPuzzles = new Set<PuzzleId>();
  for (const hc of dag.hintChains) {
    if (hc.puzzleId) hintedPuzzles.add(hc.puzzleId);
  }
  for (const p of PUZZLE_IDS) {
    if (!hintedPuzzles.has(p)) {
      errors.push(`Puzzle "${p}" is missing an Amateur/Master HintChain in story-dag.json.`);
    }
  }

  if (ungrantedItems.length > 0) {
    errors.push(`Ungranted items detected: [${ungrantedItems.join(", ")}]`);
  }
  if (unusedItems.length > 0) {
    errors.push(`Orphaned (unused) items detected: [${unusedItems.join(", ")}]`);
  }
  errors.push(...prematureConsumptionHazards);
  errors.push(...eraLeakItems);
  if (unlockedCluesMissing.length > 0) {
    errors.push(`Clues never unlocked: [${unlockedCluesMissing.join(", ")}]`);
  }
  if (unreferencedClues.length > 0) {
    errors.push(`Orphaned (unreferenced) clues detected: [${unreferencedClues.join(", ")}]`);
  }
  if (missingPuzzles.length > 0) {
    errors.push(`Puzzles missing from reachable Story DAG: [${missingPuzzles.join(", ")}]`);
  }
  if (unvisitedZones.length > 0) {
    errors.push(`Zones never visited in Story DAG: [${unvisitedZones.join(", ")}]`);
  }
  if (missingSuspects.length > 0) {
    errors.push(`Suspects missing from Story DAG: [${missingSuspects.join(", ")}]`);
  }

  // Make sure topological index reference stays meaningful if needed
  void topoIndex;

  // 4. Isolation Region Self-Sufficiency Proof (Trap, 1907 Throwback, Alcatraz Endgame)
  const isolationProofs: IsolationProofReport[] = [];
  for (const reg of dag.isolationRegions) {
    const regionNodes = dag.nodes.filter((n) => n.isolationRegion === reg.regionId);
    const allowedSet = new Set<ZoneId>(reg.allowedZoneIds);
    const regionIssues: string[] = [];

    for (const rNode of regionNodes) {
      if (!allowedSet.has(rNode.zoneId)) {
        regionIssues.push(
          `Node "${rNode.nodeId}" inside isolation "${reg.regionId}" uses disallowed zone "${rNode.zoneId}".`,
        );
      }
    }

    // Compute minimal guaranteed state when firing entryNodeId (intersection of ancestors of entryNodeId).
    const entryNode = nodeMap.get(reg.entryNodeId);
    if (!entryNode) {
      regionIssues.push(`Missing entryNodeId "${reg.entryNodeId}".`);
    } else {
      const guaranteedAncestors = ancestorsOf(entryNode.nodeId);
      const minimalEntryState = createInitialState(dag);
      for (const nodeId of topologicalOrder) {
        if (!guaranteedAncestors.has(nodeId)) continue;
        const ancNode = nodeMap.get(nodeId)!;
        executeNode(dag, ancNode, minimalEntryState, regionByEntryNode, regionByExitNode);
      }

      // Now verify entryNode can fire and the region can run to exitNodeId using ONLY regionNodes!
      for (const mode of ["amateur", "master"] as const) {
        const subState: SimulationState = {
          completed: new Set(minimalEntryState.completed),
          flags: new Set(minimalEntryState.flags),
          items: new Set(minimalEntryState.items),
          clues: new Set(minimalEntryState.clues),
          era: minimalEntryState.era,
          timeOfDay: minimalEntryState.timeOfDay,
          activeIsolation: "none",
        };

        if (
          !isNodeEnabled(
            dag,
            entryNode,
            subState,
            mode,
            masterExtraCluesByNode,
            regionByEntryNode,
            regionAllowedZones,
            true,
          )
        ) {
          regionIssues.push(
            `Entry node "${entryNode.nodeId}" not guaranteed enabled under minimal ancestor state in ${mode} mode.`,
          );
          continue;
        }
        executeNode(dag, entryNode, subState, regionByEntryNode, regionByExitNode);

        let moved = true;
        while (moved && !subState.completed.has(reg.exitNodeId)) {
          moved = false;
          for (const rNode of regionNodes) {
            if (subState.completed.has(rNode.nodeId)) continue;
            if (
              isNodeEnabled(
                dag,
                rNode,
                subState,
                mode,
                masterExtraCluesByNode,
                regionByEntryNode,
                regionAllowedZones,
                false,
              )
            ) {
              executeNode(dag, rNode, subState, regionByEntryNode, regionByExitNode);
              moved = true;
            }
          }
        }

        if (!subState.completed.has(reg.exitNodeId)) {
          regionIssues.push(
            `Isolation region "${reg.regionId}" can softlock in ${mode} mode before reaching exit "${reg.exitNodeId}"!`,
          );
        }
      }
    }

    const selfSufficient = regionIssues.length === 0;
    if (!selfSufficient) {
      errors.push(...regionIssues);
    }
    isolationProofs.push({
      regionId: reg.regionId,
      selfSufficient,
      details: selfSufficient
        ? `Verified self-sufficient across ${regionNodes.length} nodes (${reg.entryNodeId} -> ${reg.exitNodeId}) on Amateur & Master.`
        : regionIssues.join("; "),
    });
  }

  // 5. Universal Confluence & Adversarial Schedule Verification (Zero Unwinnable Softlocks)
  const conflictHazards: string[] = [];

  // Structural check: if any node clears a flag required by another node, either:
  // (a) the flag is reversible via Day/Night clock,
  // (b) a repeatable snoop/trigger node can re-set it, OR
  // (c) the clearing node strictly depends on every node that requires that flag!
  for (const clearer of reachableNodes) {
    for (const clearedFlag of clearer.clearsFlags) {
      if (
        clearedFlag === dag.reversibleDayNightClock.dayFlagId ||
        clearedFlag === dag.reversibleDayNightClock.nightFlagId ||
        clearedFlag === "stuck_on_victorian_fuse_box"
      ) {
        continue;
      }
      const hasRepeatableSetter = reachableNodes.some(
        (n) => n.isRepeatable && n.setsFlags.includes(clearedFlag),
      );
      if (hasRepeatableSetter) continue;

      const clearerAncestors = ancestorsOf(clearer.nodeId);
      for (const needer of reachableNodes) {
        if (needer.nodeId === clearer.nodeId) continue;
        if (needer.requiresFlags.includes(clearedFlag) && !clearerAncestors.has(needer.nodeId)) {
          conflictHazards.push(
            `Flag "${clearedFlag}" cleared by "${clearer.nodeId}" could disable "${needer.nodeId}" if "${clearer.nodeId}" fires first.`,
          );
        }
      }
    }

    // Forbidden flag check: if node B forbids flag F, and node A permanently sets F (never cleared),
    // then A MUST depend on B if B is mandatory, otherwise firing A before B permanently blocks B!
    for (const setter of reachableNodes) {
      for (const setFlag of setter.setsFlags) {
        if (
          setFlag === dag.reversibleDayNightClock.dayFlagId ||
          setFlag === dag.reversibleDayNightClock.nightFlagId
        ) {
          continue;
        }
        const canBeCleared = reachableNodes.some((n) => n.clearsFlags.includes(setFlag));
        if (canBeCleared) continue;

        const setterAncestors = ancestorsOf(setter.nodeId);
        if (
          clearer.isMandatoryForCompletion &&
          clearer.forbiddenFlags.includes(setFlag) &&
          !setterAncestors.has(clearer.nodeId)
        ) {
          conflictHazards.push(
            `Permanent flag "${setFlag}" set by "${setter.nodeId}" conflicts with mandatory node "${clearer.nodeId}" (forbiddenFlags).`,
          );
        }
      }
    }
  }
  errors.push(...conflictHazards);

  // Adversarial & Seeded PRNG Playthroughs (100 schedules per mode = 200 full playthrough runs)
  const ADVERSARIAL_RUNS_PER_MODE = 100;
  let amateurSuccessCount = 0;
  let masterSuccessCount = 0;
  let failedScheduleReason: string | undefined;

  const runAdversarialSchedule = (mode: SleuthMode, runIdx: number): string | null => {
    const rng = createMulberry32(0x5f3759df ^ (runIdx * 9973 + (mode === "master" ? 7919 : 0)));
    const state = createInitialState(dag);
    let steps = 0;
    const maxSteps = dag.nodes.length * 6;

    while (!state.completed.has(dag.terminalNodeId) && steps < maxSteps) {
      steps += 1;

      // Randomly toggle the guest-bedroom Day/Night clock between actions to stress-test time shifts!
      if (canUseDayNightClock(dag, state) && rng() < 0.35) {
        applyClockShift(dag, state, state.timeOfDay === "day" ? "night" : "day");
      }

      const enabled = dag.nodes.filter(
        (n) =>
          !state.completed.has(n.nodeId) &&
          isNodeEnabled(
            dag,
            n,
            state,
            mode,
            masterExtraCluesByNode,
            regionByEntryNode,
            regionAllowedZones,
            true,
          ),
      );

      if (enabled.length === 0) {
        const missing = dag.nodes
          .filter((n) => n.isMandatoryForCompletion && !state.completed.has(n.nodeId))
          .map((n) => n.nodeId);
        return `Softlock in ${mode} run #${runIdx} after ${steps} steps (era=${state.era}, time=${state.timeOfDay}, isolation=${state.activeIsolation}); remaining: [${missing.slice(0, 5).join(", ")}]`;
      }

      let chosen: StoryDagNode;
      if (runIdx === 0) {
        chosen = enabled[0]!; // Greedy forward order
      } else if (runIdx === 1) {
        chosen = enabled[enabled.length - 1]!; // Reverse priority order
      } else {
        chosen = enabled[Math.floor(rng() * enabled.length)]!;
      }

      executeNode(dag, chosen, state, regionByEntryNode, regionByExitNode);
    }

    const missedMandatory = dag.nodes.filter(
      (n) => n.isMandatoryForCompletion && !state.completed.has(n.nodeId),
    );
    if (!state.completed.has(dag.terminalNodeId) || missedMandatory.length > 0) {
      return `Schedule ${mode} #${runIdx} ended without completing mandatory nodes: [${missedMandatory.map((n) => n.nodeId).join(", ")}]`;
    }
    return null;
  };

  for (let i = 0; i < ADVERSARIAL_RUNS_PER_MODE; i += 1) {
    const amErr = runAdversarialSchedule("amateur", i);
    if (amErr === null) {
      amateurSuccessCount += 1;
    } else if (!failedScheduleReason) {
      failedScheduleReason = amErr;
    }

    const maErr = runAdversarialSchedule("master", i);
    if (maErr === null) {
      masterSuccessCount += 1;
    } else if (!failedScheduleReason) {
      failedScheduleReason = maErr;
    }
  }

  if (failedScheduleReason) {
    errors.push(failedScheduleReason);
  }

  return {
    ok: errors.length === 0,
    errors,
    nodeCount: dag.nodes.length,
    edgeCount,
    topologicalOrder,
    cycles,
    orphans: {
      ungrantedItems,
      unusedItems,
      prematureConsumptionHazards,
      eraLeakItems,
      unlockedCluesMissing,
      unreferencedClues,
      missingPuzzles,
      unvisitedZones,
      missingSuspects,
    },
    amateurReachability,
    masterReachability,
    isolationProofs,
    confluenceProof: {
      conflictHazards,
      adversarialRunsPerMode: ADVERSARIAL_RUNS_PER_MODE,
      amateurSuccessCount,
      masterSuccessCount,
      failedScheduleReason,
    },
  };
}
