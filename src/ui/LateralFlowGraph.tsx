import { EdgeMarker, MarkerType, ReactFlowProvider } from '@xyflow/react'

import React, { useMemo, useState } from 'react'
import { LateralizedEdge, SimpleEdge, SimpleNode } from '../types.js'
import GraphRenderer, {
    CustomNodeTypes,
    GraphRendererProps,
} from './GraphRenderer.js'

export interface LateralFlowGraphProps {
    nodes: SimpleNode[]
    edges: LateralizedEdge[]
    viewPadding?: number
    showsGroups?: boolean
    onEdgeMouseEnter?: GraphRendererProps['onEdgeMouseEnter']
    onEdgeMouseLeave?: GraphRendererProps['onEdgeMouseLeave']
}

const LateralFlowGraph: React.FC<LateralFlowGraphProps> = ({
    nodes,
    edges,
    viewPadding,
    showsGroups = false,
    onEdgeMouseEnter,
    onEdgeMouseLeave,
}) => {
    const [isDividerHovered, setIsDividerHovered] = useState(false)
    const isRevealingGroups = showsGroups || isDividerHovered

    const defaultNodeWidth = '8rem'
    const defaultNodeHeightPx = 2.2 * 16
    const dividerHeightPx = 0.6 * 16
    const revealedNodeOpacity = 0.2
    const revealedEdgeOpacity = 0.1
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

    const runs = groupRuns()
    const numSteps = stepsWithRoomForGroupNames()

    const graphContent = JSON.stringify({ nodes, edges })

    const { enrichedNodes, enrichedEdges } = useMemo(() => {
        throwIfEdgesAndZeroNodes()
        return enrichGraph()
    }, [graphContent, isRevealingGroups])

    return (
        <ProviderComponent>
            <RendererComponentGraph
                nodes={enrichedNodes}
                edges={enrichedEdges}
                viewPadding={viewPadding}
                onNodeMouseEnter={(_, node) => {
                    if (isDivider(node.id)) {
                        setIsDividerHovered(true)
                    }
                }}
                onNodeMouseLeave={(_, node) => {
                    if (isDivider(node.id)) {
                        setIsDividerHovered(false)
                    }
                }}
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
                ...getGroupDividers('left'),
                ...getGroupDividers('right'),
                ...(isRevealingGroups
                    ? [...getGroupLabels('left'), ...getGroupLabels('right')]
                    : []),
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
        return nodes.map(({ opacity, group: _group, ...node }, idx) => {
            const sidedId = `${node.id}-${side}`

            const lateralizedNode = {
                ...node,
                id: sidedId,
            }

            return enrichNode(lateralizedNode, {
                ...placeOnArc(side, stepOfNode(idx)),
                handlePosition: opposite(side),
                sidedStyles: textStylesOn(side),
                overrideStyles: isRevealingGroups
                    ? { opacity: revealedNodeOpacity }
                    : opacityStyleOn(side, opacity),
            })
        }) as EnrichedNode[]
    }

    function placeOnArc(side: Side, step: number) {
        const onLeftSide = side == 'left'
        const sign = onLeftSide ? 1 : -1

        const degreesAtBottom = 90
        const degreesPerSide = 180 - gapDegrees
        const startDegrees = degreesAtBottom + (gapDegrees / 2) * sign
        const degreesPerNode = degreesPerSide / (numSteps + 1)

        const radius = computeRadius(numSteps)

        const degrees = startDegrees + degreesPerNode * step * sign
        const radians = (Math.PI * degrees) / 180

        return {
            positionX: radius * Math.cos(radians) + 4,
            positionY: radius * Math.sin(radians) + 4,
            rotationDegrees: onLeftSide ? degrees + 180 : degrees,
        }
    }

    function textStylesOn(side: Side, hasBorder = true) {
        const onLeftSide = side == 'left'
        const flex = onLeftSide ? 'flex-end' : 'flex-start'

        return {
            borderWidth: hasBorder
                ? `0 ${onLeftSide ? '1.5px' : 0} 0 ${onLeftSide ? 0 : '1.5px'}`
                : '0',
            padding: '0.5rem',
            textAlign: onLeftSide ? 'right' : 'left',
            justifyContent: flex,
            WebkitJustifyContent: flex,
        }
    }

    function groupRuns() {
        return nodes.reduce<GroupRun[]>((runs, { group }, idx) => {
            const current = runs.at(-1)

            if (current && current.group === group) {
                current.last = idx
            } else {
                runs.push({ group, first: idx, last: idx })
            }

            return runs
        }, [])
    }

    function hasGroups() {
        return nodes.some(({ group }) => group !== undefined)
    }

    function getGroupDividers(side: Side) {
        if (!hasGroups()) {
            return []
        }

        return runs.slice(1).map(({ first }, idx) =>
            enrichNode(
                {
                    id: `group-divider-${first}-${side}`,
                    label: '',
                    abbreviation: '',
                },
                {
                    ...placeOnArc(side, startStepOf(idx + 1)),
                    offsetY: (defaultNodeHeightPx - dividerHeightPx) / 2,
                    isDecoration: true,
                    handlePosition: opposite(side),
                    sidedStyles: {
                        ...textStylesOn(side, false),
                        padding: '0',
                    },
                    overrideStyles: {
                        height: `${dividerHeightPx}px`,
                        backgroundSize: isRevealingGroups
                            ? `calc(100% - ${dividerInsetFromNodeLines}) 100%`
                            : `calc((100% - ${dividerInsetFromNodeLines}) / 2) 100%`,
                        backgroundPosition: `${side == 'left' ? 'right' : 'left'} ${dividerInsetFromNodeLines} center`,
                        backgroundRepeat: 'no-repeat',
                        backgroundImage: lineThrough(
                            isRevealingGroups
                                ? revealedDividerColor
                                : dividerColor
                        ),
                    },
                }
            )
        )
    }

    function getGroupLabels(side: Side) {
        if (!hasGroups()) {
            return []
        }

        return runs.flatMap((run, idx) =>
            run.group === undefined
                ? []
                : [
                      enrichNode(
                          {
                              id: `group-label-${run.first}-${side}`,
                              label: run.group,
                              abbreviation: linesOf(run.group).join('\n'),
                          },
                          {
                              ...placeOnArc(
                                  side,
                                  startStepOf(idx) + stepsFor(run, numSteps) / 2
                              ),
                              isDecoration: true,
                              handlePosition: opposite(side),
                              sidedStyles: textStylesOn(side, false),
                              overrideStyles: {
                                  color: groupLabelColor,
                                  fontWeight: 400,
                                  whiteSpace: 'pre',
                                  lineHeight: groupLineHeight,
                                  display: 'flex',
                                  alignItems: 'center',
                              },
                          }
                      ),
                  ]
        )
    }

    function stepsWithRoomForGroupNames() {
        let steps = nodes.length

        for (;;) {
            const needed = runs.reduce(
                (sum, run) => sum + stepsFor(run, steps),
                0
            )

            if (needed - steps < 0.001) {
                return steps
            }

            steps = needed
        }
    }

    function stepsFor({ group, first, last }: GroupRun, totalSteps: number) {
        const namePx = group ? linesOf(group).length * groupLineHeightPx : 0

        return Math.max(last - first + 1, namePx / pxPerStepAtNames(totalSteps))
    }

    function pxPerStepAtNames(totalSteps: number) {
        const degreesPerStep = (180 - gapDegrees) / (totalSteps + 1)
        const ringPx = 2 * computeRadius(totalSteps) - defaultNodeWidthRem / 2

        return (ringPx * Math.PI * degreesPerStep) / 180
    }

    function startStepOf(runIdx: number) {
        return runs
            .slice(0, runIdx)
            .reduce((sum, run) => sum + stepsFor(run, numSteps), 0.5)
    }

    function stepOfNode(idx: number) {
        const runIdx = runs.findIndex(({ last }) => idx <= last)
        const { first, last } = runs[runIdx]
        const spareSteps = stepsFor(runs[runIdx], numSteps) - (last - first + 1)

        return startStepOf(runIdx) + spareSteps / 2 + (idx - first) + 0.5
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
            const ownOpacity = opacityStyleOn(side, opacity)
            const params =
                isRevealingGroups && ownOpacity.opacity !== 0
                    ? { opacity: revealedEdgeOpacity }
                    : ownOpacity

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

        const radius = computeRadius(numSteps)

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
            offsetY = 0,
            isDecoration = false,
        } = params

        const individualStyles: IndividualNodeStyle = {
            transform: `translateX(${positionX.toFixed(1)}px) translateY(${(positionY + offsetY).toFixed(1)}px) rotate(${rotationDegrees}deg)`,
        }

        return {
            ...node,
            type: nodeType,
            position: { x: positionX, y: positionY },
            style: {},
            data: {
                id: node.id,
                ...(isDecoration ? { isDecoration } : {}),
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

const dividerColor = 'rgba(136, 136, 136, 0.3)'
const dividerInsetFromNodeLines = '0.75rem'
const revealedDividerColor = 'rgba(186, 237, 175, 0.8)'

function lineThrough(color: string) {
    return `linear-gradient(transparent calc(50% - 0.5px), ${color} calc(50% - 0.5px), ${color} calc(50% + 0.5px), transparent calc(50% + 0.5px))`
}
const groupLabelColor = '#baedaf'

const groupLineHeight = 1.2
const groupLineHeightPx = 0.9 * 16 * groupLineHeight
const maxCharactersPerLine = 16

interface GroupRun {
    group?: string
    first: number
    last: number
}

function linesOf(name: string) {
    const longWords = new RegExp(`.{1,${maxCharactersPerLine}}`, 'g')
    const words = name
        .split(/\s+/)
        .flatMap((word) => word.match(longWords) ?? [])

    return words.reduce<string[]>((lines, word) => {
        const extended = `${lines.at(-1)} ${word}`

        return lines.length > 0 && extended.length <= maxCharactersPerLine
            ? [...lines.slice(0, -1), extended]
            : [...lines, word]
    }, [])
}

function isDivider(nodeId: string) {
    return nodeId.startsWith('group-divider-')
}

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
    isDecoration?: boolean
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
    padding?: string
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
    offsetY?: number
    isDecoration?: boolean
    nodeType?: keyof CustomNodeTypes & string
    overrideStyles?: Partial<NodeStyle> & { [key: string]: unknown }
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
