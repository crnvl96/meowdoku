import { isValidBoardSize } from './board'
import type { Puzzle, PuzzleSolution } from './puzzle'
import { solvePuzzle } from './puzzle'

const MAX_ATTEMPTS = 1000
const MAX_REPAIR_MOVES = 100
const MAX_RANDOM_SEED = 2 ** 32

type Random = () => number

function assertValidSize(size: number): void {
  if (!isValidBoardSize(size)) {
    throw new Error(`Invalid board size: ${String(size)}`)
  }
}

function randomSeed(): number {
  return Math.floor(Math.random() * MAX_RANDOM_SEED)
}

function createRandom(seed: number): Random {
  let state = seed >>> 0
  return (): number => {
    state = (state + 1_831_565_813) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / MAX_RANDOM_SEED
  }
}

function shuffle<T>(items: Array<T>, random: Random): Array<T> {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = items[index] as T
    const swap = items[swapIndex] as T
    items[index] = swap
    items[swapIndex] = current
  }
  return items
}

function neighbors(index: number, size: number): Array<number> {
  const row = Math.floor(index / size)
  const column = index % size
  const result: Array<number> = []
  if (row > 0) {
    result.push(index - size)
  }
  if (row < size - 1) {
    result.push(index + size)
  }
  if (column > 0) {
    result.push(index - 1)
  }
  if (column < size - 1) {
    result.push(index + 1)
  }
  return result
}

function createRandomSolution(size: number, random: Random): PuzzleSolution {
  const columns: Array<number> = []
  const usedColumns = new Array<boolean>(size).fill(false)

  const placeRow = (row: number): boolean => {
    if (row === size) {
      return true
    }
    const previousColumn = row === 0 ? undefined : columns[row - 1]
    const candidates: Array<number> = []
    for (let column = 0; column < size; column += 1) {
      if (usedColumns[column] === true) {
        continue
      }
      if (previousColumn !== undefined && Math.abs(column - previousColumn) <= 1) {
        continue
      }
      candidates.push(column)
    }
    shuffle(candidates, random)
    for (const column of candidates) {
      usedColumns[column] = true
      columns[row] = column
      if (placeRow(row + 1)) {
        return true
      }
      usedColumns[column] = false
      columns.length = row
    }
    return false
  }

  if (!placeRow(0)) {
    throw new Error(`Could not place a solution for size ${String(size)}`)
  }
  return columns
}

function growRegions(size: number, solution: PuzzleSolution, random: Random): Array<number> {
  const cellCount = size * size
  const regions = new Array<number>(cellCount).fill(-1)
  const frontiers: Array<Array<number>> = Array.from({ length: size }, () => [])
  const regionSizes = new Array<number>(size).fill(1)

  for (let region = 0; region < size; region += 1) {
    const seed = region * size + (solution[region] as number)
    regions[seed] = region
  }
  for (let region = 0; region < size; region += 1) {
    const seed = region * size + (solution[region] as number)
    const frontier = frontiers[region] as Array<number>
    for (const neighbor of neighbors(seed, size)) {
      if (regions[neighbor] === -1) {
        frontier.push(neighbor)
      }
    }
  }

  let assigned = size
  while (assigned < cellCount) {
    let smallestSize = Number.POSITIVE_INFINITY
    for (let region = 0; region < size; region += 1) {
      const frontier = frontiers[region] as Array<number>
      const regionSize = regionSizes[region] as number
      if (frontier.length > 0 && regionSize < smallestSize) {
        smallestSize = regionSize
      }
    }
    if (!Number.isFinite(smallestSize)) {
      throw new Error(`Could not grow regions for size ${String(size)}`)
    }

    const candidates: Array<number> = []
    for (let region = 0; region < size; region += 1) {
      const frontier = frontiers[region] as Array<number>
      if (frontier.length > 0 && regionSizes[region] === smallestSize) {
        candidates.push(region)
      }
    }
    const region = candidates[Math.floor(random() * candidates.length)] as number
    const frontier = frontiers[region] as Array<number>
    let cell: number | undefined
    while (frontier.length > 0) {
      const position = Math.floor(random() * frontier.length)
      const candidate = frontier[position] as number
      const last = frontier.pop() as number
      if (position < frontier.length) {
        frontier[position] = last
      }
      if (regions[candidate] === -1) {
        cell = candidate
        break
      }
    }
    if (cell === undefined) {
      continue
    }

    regions[cell] = region
    regionSizes[region] = (regionSizes[region] as number) + 1
    assigned += 1
    for (const neighbor of neighbors(cell, size)) {
      if (regions[neighbor] === -1) {
        frontier.push(neighbor)
      }
    }
  }
  return regions
}

function sameSolution(first: PuzzleSolution, second: PuzzleSolution): boolean {
  return first.length === second.length && first.every((value, index) => value === second[index])
}

function isRegionConnectedWithout(
  regions: ReadonlyArray<number>,
  size: number,
  removedCell: number,
  region: number,
): boolean {
  let expectedSize = 0
  let start = -1
  for (let index = 0; index < regions.length; index += 1) {
    if (regions[index] === region && index !== removedCell) {
      expectedSize += 1
      if (start === -1) {
        start = index
      }
    }
  }
  if (start === -1) {
    return false
  }
  const seen = new Set<number>([start])
  const stack = [start]
  while (stack.length > 0) {
    const current = stack.pop() as number
    for (const neighbor of neighbors(current, size)) {
      if (neighbor === removedCell || seen.has(neighbor) || regions[neighbor] !== region) {
        continue
      }
      seen.add(neighbor)
      stack.push(neighbor)
    }
  }
  return seen.size === expectedSize
}

function countRegionSizes(regions: ReadonlyArray<number>, size: number): Array<number> {
  const counts = new Array<number>(size).fill(0)
  for (const region of regions) {
    counts[region] = (counts[region] as number) + 1
  }
  return counts
}

function canReassignCell(
  regions: ReadonlyArray<number>,
  regionSizes: ReadonlyArray<number>,
  size: number,
  cell: number,
  newRegion: number,
  minRegionSize: number,
  maxRegionSize: number,
): boolean {
  const oldRegion = regions[cell] as number
  if (oldRegion === newRegion) {
    return false
  }
  if ((regionSizes[oldRegion] as number) <= minRegionSize) {
    return false
  }
  if ((regionSizes[newRegion] as number) >= maxRegionSize) {
    return false
  }
  const adjacentToNewRegion = neighbors(cell, size).some(
    (neighbor) => regions[neighbor] === newRegion,
  )
  if (!adjacentToNewRegion) {
    return false
  }
  return isRegionConnectedWithout(regions, size, cell, oldRegion)
}

function repairRegions(
  size: number,
  solution: PuzzleSolution,
  initialRegions: ReadonlyArray<number>,
  random: Random,
): ReadonlyArray<number> | undefined {
  const regions = initialRegions.slice()
  const regionSizes = countRegionSizes(regions, size)
  const minRegionSize = Math.max(2, Math.floor(size / 2))
  const maxRegionSize = size * 2
  const solutionCells = new Set(solution.map((column, row) => row * size + column))
  let solutions = solvePuzzle({ regions, size }, 2)

  for (let move = 0; move < MAX_REPAIR_MOVES && solutions.length > 1; move += 1) {
    const alternate = solutions.find((candidate) => !sameSolution(candidate, solution))
    if (alternate === undefined) {
      return undefined
    }
    const impostors: Array<number> = []
    for (let row = 0; row < size; row += 1) {
      const cell = row * size + (alternate[row] as number)
      if (!solutionCells.has(cell)) {
        impostors.push(cell)
      }
    }
    shuffle(impostors, random)

    let moved = false
    for (const cell of impostors) {
      const oldRegion = regions[cell] as number
      const candidateRegions: Array<number> = []
      for (const neighbor of neighbors(cell, size)) {
        const nearbyRegion = regions[neighbor] as number
        if (nearbyRegion !== oldRegion && !candidateRegions.includes(nearbyRegion)) {
          candidateRegions.push(nearbyRegion)
        }
      }
      shuffle(candidateRegions, random)
      for (const newRegion of candidateRegions) {
        if (
          !canReassignCell(
            regions,
            regionSizes,
            size,
            cell,
            newRegion,
            minRegionSize,
            maxRegionSize,
          )
        ) {
          continue
        }
        regions[cell] = newRegion
        regionSizes[oldRegion] = (regionSizes[oldRegion] as number) - 1
        regionSizes[newRegion] = (regionSizes[newRegion] as number) + 1
        moved = true
        break
      }
      if (moved) {
        break
      }
    }
    if (!moved) {
      return undefined
    }

    solutions = solvePuzzle({ regions, size }, 2)
    if (solutions.length === 0) {
      return undefined
    }
  }
  return solutions.length === 1 ? regions : undefined
}

export function generatePuzzle(size: number, seed?: number): Puzzle {
  assertValidSize(size)
  const random = createRandom(seed ?? randomSeed())

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const solution = createRandomSolution(size, random)
    const regions = growRegions(size, solution, random)
    const uniqueRegions = repairRegions(size, solution, regions, random)
    if (uniqueRegions !== undefined) {
      return {
        regions: uniqueRegions,
        size,
      }
    }
  }
  throw new Error(`Could not generate a unique puzzle for size ${String(size)}`)
}
