import { EdgeMarker, MarkerType, ReactFlowProvider } from '@xyflow/react'

import React, { useMemo } from 'react'
import { LateralizedEdge, SimpleEdge, SimpleNode } from '../types.js'
import GraphRenderer, {
    CustomNodeTypes,
    GraphRendererProps,
} from './GraphRenderer.js'

export interface LateralFlowGraphProps {
    nodes: SimpleNode[]
    edges: LateralizedEdge[]
    viewPadding?: number
    onEdgeMouseEnter?: GraphRendererProps['onEdgeMouseEnter']
    onEdgeMouseLeave?: GraphRendererProps['onEdgeMouseLeave']
}

const LateralFlowGraph: React.FC<LateralFlowGraphProps> = ({
    nodes,
    edges,
    viewPadding,
    onEdgeMouseEnter,
    onEdgeMouseLeave,
}) => {
    const defaultNodeWidth = '8rem'
    const defaultNodeWidthRem = 8 * 16
    const gapDegrees = 40

    const topMidlineNode: SimpleNode = {
        id: 'top-midline',
        label: 'Top Midline Node',
        abbreviation: 'L   R',
    }

    const bottomMidlineNode: SimpleNode = {
        id: 'bottom-midline',
        label: 'Bottom Midline Node',
        abbreviation: 'L   R',
    }

    const verticalMidlineEdge: SimpleEdge = {
        id: 'vertical-midline',
        source: topMidlineNode.id,
        target: bottomMidlineNode.id,
    }

    const defaultNodeStyle = {
        width: defaultNodeWidth,
        boxSizing: 'border-box',
        height: '2.2rem',
        fontFamily: 'sans-serif',
        fontSize: '0.9rem',
        fontWeight: 100,
        color: '#777',
        borderStyle: 'solid',
        borderColor: '#888',
        backgroundColor: 'transparent',
    }

    const graphContent = JSON.stringify({ nodes, edges })

    const { enrichedNodes, enrichedEdges } = useMemo(() => {
        throwIfEdgesAndZeroNodes()
        return enrichGraph()
    }, [graphContent])

    return (
        <ProviderComponent>
            <RendererComponentGraph
                nodes={enrichedNodes}
                edges={enrichedEdges}
                viewPadding={viewPadding}
                onEdgeMouseEnter={onEdgeMouseEnter}
                onEdgeMouseLeave={onEdgeMouseLeave}
            />
        </ProviderComponent>
    )

    function throwIfEdgesAndZeroNodes() {
        if (edges.length > 0 && nodes.length === 0) {
            throw new Error('Cannot create a graph with edges but no nodes!')
        }
    }

    function enrichGraph() {
        return {
            enrichedNodes: [
                ...mapSimpleNodes('left'),
                ...mapSimpleNodes('right'),
                ...getMidlineNodes(),
            ],
            enrichedEdges: [
                ...withReciprocalCurves([
                    ...mapSimpleEdges('left'),
                    ...mapSimpleEdges('right'),
                ]),
                ...getMidlineEdges(),
            ],
        } satisfies EnrichedGraph
    }

    function mapSimpleNodes(side: 'left' | 'right') {
        const onLeftSide = side == 'left'
        const oppositeSide = opposite(side)
        const sign = onLeftSide ? 1 : -1

        const degreesAtBottom = 90
        const degreesPerSide = 180 - gapDegrees
        const startDegrees = degreesAtBottom + (gapDegrees / 2) * sign
        const degreesPerNode = degreesPerSide / (nodes.length + 1)

        const radius = computeRadius(nodes.length)

        const flex = onLeftSide ? 'flex-end' : 'flex-start'

        const sidedStyles = {
            borderWidth: `0 ${onLeftSide ? '1.5px' : 0} 0 ${onLeftSide ? 0 : '1.5px'}`,
            padding: '0.5rem',
            textAlign: onLeftSide ? 'right' : 'left',
            justifyContent: flex,
            WebkitJustifyContent: flex,
        }

        return nodes.map(({ opacity, ...node }, idx) => {
            const degrees = startDegrees + degreesPerNode * (idx + 1) * sign
            const radians = (Math.PI * degrees) / 180

            const positionX = radius * Math.cos(radians) + 4
            const positionY = radius * Math.sin(radians) + 4

            const rotationDegrees = onLeftSide ? degrees + 180 : degrees

            const sidedId = `${node.id}-${side}`

            const lateralizedNode = {
                ...node,
                id: sidedId,
            }

            return enrichNode(lateralizedNode, {
                positionX,
                positionY,
                rotationDegrees,
                handlePosition: oppositeSide,
                sidedStyles,
                overrideStyles: opacityStyleOn(side, opacity),
            })
        }) as EnrichedNode[]
    }

    function computeRadius(numNodes: number) {
        const degreesPerSide = 180 - gapDegrees
        const degreesPerNode = degreesPerSide / (numNodes + 1)
        const radiansPerNode = (Math.PI * degreesPerNode) / 180

        const pixelsBetweenNodes = 120 / (1 + Math.log2(numNodes + 1))

        return pixelsBetweenNodes / radiansPerNode
    }

    function mapSimpleEdges(side: 'left' | 'right') {
        return edges.flatMap(({ opacity, ...edge }) => {
            const params = opacityStyleOn(side, opacity)

            switch (edge.side) {
                case 'ipsilateral':
                    return [lateralizeEdge(edge, side, side, params)]
                case 'contralateral':
                    return [lateralizeEdge(edge, side, opposite(side), params)]
                case 'bilateral':
                    return [
                        lateralizeEdge(edge, side, side, params),
                        lateralizeEdge(edge, side, opposite(side), params),
                    ]
            }
        })
    }

    function lateralizeEdge(
        edge: SimpleEdge,
        sourceSide: Side,
        targetSide: Side,
        params?: EnrichEdgeParams
    ) {
        const id = `${edge.id}-${sourceSide}-${targetSide}`
        const sourceId = `${edge.source}-${sourceSide}`
        const targetId = `${edge.target}-${targetSide}`

        const lateralizedEdge = {
            ...edge,
            id,
            source: sourceId,
            target: targetId,
        }

        return enrichEdge(lateralizedEdge, params)
    }

    function getMidlineNodes() {
        const sidedStyles = {
            width: '2rem',
            fontSize: '0.7rem',
            color: '#baedaf',
            borderWidth: '0',
            padding: '0',
            textAlign: 'center',
            justifyContent: 'center',
            WebkitJustifyContent: 'center',
            whiteSpace: 'pre',
        }

        const baseParams = {
            positionX: 28,
            rotationDegrees: 0,
            sidedStyles,
        }

        const radius = computeRadius(nodes.length)

        const midlineTopY = -radius + defaultNodeWidthRem / 4
        const midlineBottomY = radius - defaultNodeWidthRem / 4

        const topParams = {
            ...baseParams,
            positionY: midlineTopY + 4,
            handlePosition: 'top',
        }

        const bottomParams = {
            ...baseParams,
            positionY: midlineBottomY + 4,
            handlePosition: 'bottom',
        }

        return [
            enrichNode(bottomMidlineNode, bottomParams),
            enrichNode(topMidlineNode, topParams),
        ]
    }

    function getMidlineEdges() {
        return [
            enrichEdge(verticalMidlineEdge, {
                animated: false,
                type: 'straight',
                stroke: '#75ed5a',
                strokeWidth: 0.5,
            }),
        ]
    }

    function enrichNode(node: SimpleNode, params: EnrichNodeParams) {
        const {
            positionX,
            positionY,
            rotationDegrees,
            handlePosition,
            sidedStyles,
            overrideStyles = {},
            nodeType = 'rotatableNode',
        } = params

        const individualStyles: IndividualNodeStyle = {
            transform: `translateX(${positionX.toFixed(1)}px) translateY(${positionY.toFixed(1)}px) rotate(${rotationDegrees}deg)`,
        }

        return {
            ...node,
            type: nodeType,
            position: { x: positionX, y: positionY },
            style: {},
            data: {
                id: node.id,
                label: node.abbreviation,
                sourcePosition: handlePosition,
                targetPosition: handlePosition,
                style: {
                    ...defaultNodeStyle,
                    ...sidedStyles,
                    ...individualStyles,
                    ...overrideStyles,
                },
            },
        } satisfies EnrichedNode
    }

    function enrichEdge(edge: SimpleEdge, params?: EnrichEdgeParams) {
        const {
            animated = true,
            type = 'default',
            stroke = 'lightgray',
            strokeWidth = 1.5,
            opacity,
        } = params || {}

        return {
            ...edge,
            type,
            animated,
            style: {
                strokeWidth,
                stroke,
                ...(opacity === undefined ? {} : { opacity }),
            },
        } satisfies EnrichedEdge
    }

    function opposite(side: string) {
        return side == 'left' ? 'right' : 'left'
    }
}

export default LateralFlowGraph

function withReciprocalCurves(edges: EnrichedEdge[]) {
    const drawn = new Set(
        edges.map(({ source, target }) => `${source}>${target}`)
    )

    return edges.map((edge) =>
        edge.source !== edge.target &&
        drawn.has(`${edge.target}>${edge.source}`)
            ? {
                  ...edge,
                  type: 'reciprocal',
                  markerEnd: { type: MarkerType.ArrowClosed },
              }
            : edge
    )
}

function opacityStyleOn(side: Side, opacity: SimpleNode['opacity']) {
    const sidedOpacity = typeof opacity === 'object' ? opacity[side] : opacity
    return sidedOpacity === undefined ? {} : { opacity: sidedOpacity }
}

export interface EnrichedGraph {
    enrichedNodes: EnrichedNode[]
    enrichedEdges: EnrichedEdge[]
}

export interface EnrichedNode extends SimpleNode {
    type: string
    position: PositionXY
    style: TopLevelStyle
    data: EnrichedNodeData
}

export interface EnrichedNodeData {
    id: string
    label: string
    sourcePosition: string
    targetPosition: string
    style: NodeStyle
}

export interface TopLevelStyle {
    color?: string
    borderColor?: string
    fontSize?: string
}

export type NodeStyle = BaseNodeStyle & SidedNodeStyle & IndividualNodeStyle

export interface BaseNodeStyle {
    width: number | string
    height: number | string
    fontSize: string
    fontWeight: number
    color: string
    borderStyle: string
    borderColor: string
    backgroundColor: string
    opacity?: number
}

export interface SidedNodeStyle {
    borderWidth: string
    textAlign: string
    justifyContent: string
    WebkitJustifyContent: string
}

export interface IndividualNodeStyle {
    transform: string
}

export interface PositionXY {
    x: number
    y: number
}

export interface EnrichedEdge extends SimpleEdge {
    type: string
    animated: boolean
    style: EnrichedEdgeStyle
    markerEnd?: EdgeMarker
}

export interface EnrichedEdgeStyle {
    stroke: string
    strokeWidth: number
    opacity?: number
}

export type Side = 'left' | 'right'

export interface EnrichNodeParams {
    positionX: number
    positionY: number
    rotationDegrees: number
    sidedStyles: SidedNodeStyle
    handlePosition: string
    overrideStyles?: Partial<NodeStyle>
    nodeType?: keyof CustomNodeTypes & string
}

export interface EnrichEdgeParams {
    animated?: boolean
    type?: string
    stroke?: string
    strokeWidth?: number
    opacity?: number
}

// For test doubles

export let ProviderComponent: React.FC<any> = ReactFlowProvider

export function setProviderComponentOnGraph(component: React.FC<any>) {
    ProviderComponent = component
}

export let RendererComponentGraph: React.FC<GraphRendererProps> = GraphRenderer

export function setRendererComponentGraph(
    component: React.FC<GraphRendererProps>
) {
    RendererComponentGraph = component
}
