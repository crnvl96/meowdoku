import type { ReactElement } from 'react'

import { PlayScreen } from './features/play/PlayScreen'

import styles from './App.module.css'

function App(): ReactElement {
  return (
    <main className={styles['app']}>
      <h1 className={styles['visuallyHidden']}>Meowdoku</h1>
      <PlayScreen />
    </main>
  )
}

export default App
