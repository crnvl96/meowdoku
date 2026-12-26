import type { BoardSnapshot } from '../game/board'
import { parseBoardSnapshot } from '../game/board'

const BOARD_ENDPOINT = '/api/board'
const JSON_ACCEPT_HEADERS = { Accept: 'application/json' }

async function requestBoard(init: RequestInit): Promise<Response> {
  const response = await fetch(BOARD_ENDPOINT, init)
  if (!response.ok) {
    throw new Error(`Board request failed with status ${String(response.status)}`)
  }
  return response
}

export async function loadBoard(): Promise<BoardSnapshot> {
  const response = await requestBoard({
    cache: 'no-store',
    headers: JSON_ACCEPT_HEADERS,
    method: 'GET',
  })
  const payload: unknown = await response.json()
  return parseBoardSnapshot(payload)
}

export async function saveBoard(snapshot: BoardSnapshot): Promise<void> {
  const response = await requestBoard({
    body: JSON.stringify(snapshot),
    headers: {
      ...JSON_ACCEPT_HEADERS,
      'Content-Type': 'application/json',
    },
    method: 'PUT',
  })
  await response.text()
}
