import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'
import RoutesPage from './modules/finance/pages/RoutesPage';

function App() {
  const [count, setCount] = useState(0)

  return (
    <BrowserRouter>
      <Routes>
        {/* Finance Routes Page */}
        <Route path="/finance/routes" element={<RoutesPage />} />

        {/* Existing Vite starter page */}
        <Route path="/" element={
          <>
            <section id="center">
              <div className="hero">
                <img src={heroImg} className="base" width="170" height="179" alt="" />
                <img src={reactLogo} className="framework" alt="React logo" />
                <img src={viteLogo} className="vite" alt="Vite logo" />
              </div>
              <div>
                <h1>Get started</h1>
                <p>
                  Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
                </p>
              </div>
              <button
                type="button"
                className="counter"
                onClick={() => setCount((count) => count + 1)}
              >
                Count is {count}
              </button>
            </section>

            <div className="ticks"></div>

            {/* Keep the rest of your existing Vite starter page here */}
          </>
        } />
      </Routes>
    </BrowserRouter>
  )
}

export default App