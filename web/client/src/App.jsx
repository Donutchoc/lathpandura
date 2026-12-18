import { useState } from 'react'
import Warehouses from './modules/warehouse/Warehouses'
import WarehouseLogin from './modules/warehouse/WarehouseLogin'
import WarehouseLayout from './modules/warehouse/WarehouseLayout'

export default function App() {
  const [selected, setSelected] = useState(null)
  const [token, setToken] = useState('')

  if (selected && token) {
    return (
      <WarehouseLayout
        warehouse={selected}
        token={token}
        onExit={() => { setToken(''); setSelected(null) }}
      />
    )
  }
  if (selected) {
    return <WarehouseLogin warehouse={selected} onBack={() => setSelected(null)} onLogin={setToken} />
  }
  return <Warehouses onOpen={setSelected} />
}