export interface SimpleNode {
    id: string
    label: string
    abbreviation: string
    opacity?: number | { left: number; right: number }
    group?: string
}

export interface SimpleEdge {
    id: string
    source: string
    target: string
    opacity?: number | { left: number; right: number }
}

export interface LateralizedEdge extends SimpleEdge {
    side: 'ipsilateral' | 'contralateral' | 'bilateral'
    stream?: string | string[]
}
