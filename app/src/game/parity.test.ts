import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { BoardSnapshot, Puzzle } from './factory'
import type { Violation } from './ruleset'
import { evaluateRules, isSolved } from './ruleset'
import { isValidBoard, isValidPuzzle } from './validation'

type GoldenFixture = {
  readonly name: string
  readonly description: string
  readonly puzzle: Puzzle
  readonly board: BoardSnapshot
  readonly expected: {
    readonly puzzleValid: boolean
    readonly boardValid: boolean
    readonly validPair: boolean
    readonly violations: ReadonlyArray<Violation>
    readonly solved: boolean
  }
}

const fixtureDirectory = resolve(process.cwd(), '..', 'testdata', 'parity')
const fixtureFiles = readdirSync(fixtureDirectory)
  .filter((file) => file.endsWith('.json'))
  .sort()

describe('shared golden fixtures', (): void => {
  it('has fixture files', (): void => {
    expect(fixtureFiles.length).toBeGreaterThan(0)
  })

  for (const file of fixtureFiles) {
    it(file, (): void => {
      const fixture = JSON.parse(
        readFileSync(join(fixtureDirectory, file), 'utf8'),
      ) as GoldenFixture

      const puzzleValid = isValidPuzzle(fixture.puzzle)
      expect(puzzleValid).toBe(fixture.expected.puzzleValid)

      const boardValid = isValidBoard(fixture.board)
      expect(boardValid).toBe(fixture.expected.boardValid)

      const validPair = puzzleValid && boardValid && fixture.puzzle.size === fixture.board.size
      expect(validPair).toBe(fixture.expected.validPair)
      if (!puzzleValid || !boardValid) {
        return
      }

      expect(evaluateRules(fixture.board, fixture.puzzle)).toEqual(fixture.expected.violations)
      expect(isSolved(fixture.board, fixture.puzzle)).toBe(fixture.expected.solved)
    })
  }
})
