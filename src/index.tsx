import React from 'react'
import ReactDOM from 'react-dom/client'

import App from './ui/App.js'
import { LateralFlowGraphProps } from './ui/LateralFlowGraph.js'

async function main() {
    const root = ReactDOM.createRoot(document.getElementById('root')!)

    const emptyGraph: LateralFlowGraphProps = { nodes: [], edges: [] }

    root.render(
        <React.StrictMode>
            <App {...emptyGraph} />
        </React.StrictMode>
    )
}

main().catch((error) => {
    console.error('Error loading graph data:', error)
})
