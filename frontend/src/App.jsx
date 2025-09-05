import React from 'react'
import PdfUploader from './components/PdfUploader'
import './App.css'

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>PDF to HTML Converter</h1>
        <p>Convert your PDF files to editable HTML with perfect visual fidelity</p>
      </header>
      <main>
        <PdfUploader />
      </main>
    </div>
  )
}

export default App