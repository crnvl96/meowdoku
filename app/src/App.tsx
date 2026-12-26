import type { ReactElement } from 'react'

import styles from './App.module.css'

function App(): ReactElement {
  return (
    <main className={styles['app']}>
      <h1 className={styles['title']}>Meowdoku</h1>
      <p className={styles['tagline']}>One cat per row, column and region.</p>
    </main>
  )
}

export default App
