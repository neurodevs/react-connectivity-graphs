import { ReactFlowProvider } from '@xyflow/react'

import React, {
    CSSProperties,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { LateralizedEdge, SimpleEdge, SimpleNode } from '../types.js'
import GraphRenderer, {
    CustomNodeTypes,
    GraphRendererProps,
} from './GraphRenderer.js'
import {
    collapseEdges,
    collapseNodes,
    collapseTrace,
    drawnIdsOf,
    linksToMembers,
} from '../functions/collapseGroups.js'
import layoutLateralFlow, {
    dividerHeightPx,
    nodeHeightPx,
    nodeWidthPx,
    Place,
} from '../functions/layoutLateralFlow.js'
import { SideArcShape } from './SideArcEdge.js'
import { Trace, traceBetween, traceThrough } from '../functions/traceFlow.js'

export interface LateralFlowGraphProps {
    nodes: SimpleNode[]
    edges: LateralizedEdge[]
    showsGroups?: boolean
    collapsedGroups?: string[]
    onEdgeMouseEnter?: GraphRendererProps['onEdgeMouseEnter']
    onEdgeMouseLeave?: GraphRendererProps['onEdgeMouseLeave']
}

const LateralFlowGraph: React.FC<LateralFlowGraphProps> = ({
    nodes: everyNode,
    edges,
    showsGroups = false,
    collapsedGroups = noGroups,
    onEdgeMouseEnter,
    onEdgeMouseLeave,
}) => {
    const graphContent = JSON.stringify({
        nodes: everyNode,
        edges,
        collapsedGroups,
    })

    const { nodes, memberIds, drawnIds } = useMemo(() => {
        const collapsed = collapseNodes(everyNode, collapsedGroups)
        return { ...collapsed, drawnIds: drawnIdsOf(collapsed.memberIds) }
    }, [graphContent])

    const [isDividerHovered, setIsDividerHovered] = useState(false)
    const stopWaitingRef = useRef<() => void>(undefined)
    useEffect(() => () => stopWaitingRef.current?.(), [])

    const isRevealingGroups = showsGroups || isDividerHovered

    const [clickedId, setClickedId] = useState<string>()
    const [hoveredId, setHoveredId] = useState<string>()

    const revealedNodeOpacity = 0.2
    const revealedEdgeOpacity = 0.1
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
        display: 'flex',
        alignItems: 'center',
        lineHeight: labelLineHeight,
        overflowWrap: 'anywhere',
        width: `${nodeWidthPx}px`,
        boxSizing: 'border-box',
        height: `${nodeHeightPx}px`,
        fontFamily: 'sans-serif',
        fontSize: '0.9rem',
        fontWeight: 100,
        color: '#777',
        borderStyle: 'solid',
        borderColor: '#888',
        backgroundColor: 'transparent',
    }

    const scrollerRef = useRef<HTMLDivElement>(null)
    const measurerRef = useRef<HTMLDivElement>(null)
    const [widthPx, setWidthPx] = useState(defaultWidthPx)
    const [sizesPx, setSizesPx] = useState<string>('[]')

    const isRoomy = widthPx >= roomyWidthPx
    const labelMaxWidthPx = isRoomy ? wideLabelPx : narrowLabelPx
    const groupNameMaxWidthPx = isRoomy ? wideLabelPx : undefined
    const labels = nodes.flatMap((node) =>
        labelsToMeasureOf(node, labelMaxWidthPx, groupNameMaxWidthPx)
    )
    const labelContent = JSON.stringify(labels)

    useLayoutEffect(() => {
        const measure = () => {
            setWidthPx(measureWidthPx(scrollerRef.current!) || defaultWidthPx)
            setSizesPx(
                JSON.stringify(
                    [...measurerRef.current!.children].map((label) => [
                        measureTextWidthPx(label as HTMLElement),
                        measureHeightPx(label as HTMLElement),
                    ])
                )
            )
        }

        measure()

        const observer = new ResizeObserver(measure)
        observer.observe(scrollerRef.current!)
        ;[...measurerRef.current!.children].forEach((label) =>
            observer.observe(label)
        )

        return () => observer.disconnect()
    }, [labelContent])

    const layout = useMemo(() => {
        const measured = JSON.parse(sizesPx) as [number, number][]
        const isMeasured = measured.length === labels.length
        const heightOf = (idx: number) =>
            (isMeasured && measured[idx][1]) ||
            estimateHeightPx(labels[idx].text)
        const widthOf = (idx: number) =>
            (isMeasured && measured[idx][0]) ||
            estimateWidthPx(labels[idx].text)
        let next = 0

        return layoutLateralFlow({
            nodes: nodes.map(({ group }) => {
                const name = next++
                const fullName = next++
                const groupName = group === undefined ? undefined : next++

                return {
                    group,
                    nameHeightPx: heightOf(name),
                    fullNameHeightPx: heightOf(fullName),
                    nameWidthPx: Math.max(
                        widthOf(name),
                        widthOf(fullName),
                        groupName === undefined || !isRoomy
                            ? 0
                            : widthOf(groupName)
                    ),
                    groupNameHeightPx:
                        groupName === undefined ? 0 : heightOf(groupName),
                }
            }),
            availableWidthPx: widthPx,
        })
    }, [labelContent, JSON.stringify(nodes), sizesPx, widthPx])

    const { enrichedNodes, enrichedEdges, everyEdge } = useMemo(() => {
        throwIfEdgesAndZeroNodes()
        return enrichGraph()
    }, [graphContent, isRevealingGroups, layout])

    const lockedId = enrichedNodes.find(
        ({ id, data }) => id === clickedId && !isDecorationOrMidline(id, data)
    )?.id

    const reachable = useMemo(
        () =>
            lockedId === undefined
                ? undefined
                : drawn(traceThrough(followedEdges(lockedId), lockedId)),
        [enrichedEdges, lockedId]
    )

    const trace = useMemo(
        () => reachable && traceFromLocked(lockedId!, reachable),
        [reachable, hoveredId]
    )

    const canvasWidthPx = Math.max(widthPx, layout.widthPx)
    const viewportX = canvasWidthPx / 2
    const viewportY = layout.heightPx / 2

    const viewport = useMemo(
        () => ({ x: viewportX, y: viewportY, zoom: 1 }),
        [viewportX, viewportY]
    )

    return (
        <div
            ref={scrollerRef}
            className="lateral-flow-graph"
            style={{
                position: 'relative',
                width: '100%',
                overflowX: 'auto',
                overflowY: 'hidden',
            }}
        >
            <div
                style={{
                    height: `${layout.heightPx}px`,
                    minWidth: `${layout.widthPx}px`,
                }}
            >
                <ProviderComponent>
                    <RendererComponentGraph
                        nodes={enrichedNodes}
                        edges={enrichedEdges}
                        viewport={viewport}
                        onNodeMouseEnter={(_, node) => {
                            if (isDivider(node.id)) {
                                startRevealingGroups()
                            } else {
                                setHoveredId(node.id)
                            }
                        }}
                        onNodeMouseLeave={(_, node) => {
                            if (isDivider(node.id)) {
                                stopRevealingGroups()
                            } else {
                                setHoveredId(undefined)
                            }
                        }}
                        onNodeClick={(_, { id, data }) => {
                            if (!isDecorationOrMidline(id, data)) {
                                setClickedId(id === lockedId ? undefined : id)
                            }
                        }}
                        onPaneClick={() => setClickedId(undefined)}
                        trace={trace}
                        reachable={reachable}
                        pinsHoverOnClick={false}
                        onEdgeMouseEnter={onEdgeMouseEnter}
                        onEdgeMouseLeave={onEdgeMouseLeave}
                    />
                </ProviderComponent>
            </div>
            <div
                ref={measurerRef}
                data-measures-labels
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    height: '0px',
                    overflow: 'hidden',
                    visibility: 'hidden',
                }}
            >
                {labels.map(({ text, style }, idx) => (
                    <div
                        key={idx}
                        className="rotatable-node"
                        style={{ ...measuredLabelStyle, ...style }}
                    >
                        {text}
                    </div>
                ))}
            </div>
        </div>
    )

    function traceFromLocked(lockedId: string, reachable: Trace): Trace {
        const isTracingToHovered =
            hoveredId !== undefined &&
            hoveredId !== lockedId &&
            reachable.nodeIds.has(hoveredId)

        return isTracingToHovered
            ? drawn(
                  traceBetween(
                      followedEdges(lockedId, hoveredId),
                      lockedId,
                      hoveredId
                  )
              )
            : { nodeIds: new Set([lockedId]), edgeIds: new Set() }
    }

    function followedEdges(...ids: string[]) {
        return [...everyEdge, ...linksToMembers(ids, memberIds)]
    }

    function drawn(trace: Trace) {
        return collapseTrace(trace, enrichedEdges, drawnIds)
    }

    function startRevealingGroups() {
        stopWaitingRef.current?.()
        stopWaitingRef.current = waitForDwell(() => setIsDividerHovered(true))
    }

    function stopRevealingGroups() {
        stopWaitingRef.current?.()
        setIsDividerHovered(false)
    }

    function throwIfEdgesAndZeroNodes() {
        if (edges.length > 0 && everyNode.length === 0) {
            throw new Error('Cannot create a graph with edges but no nodes!')
        }
    }

    function enrichGraph() {
        const everyEdge = [
            ...mapSimpleEdges('left'),
            ...mapSimpleEdges('right'),
        ]

        return {
            everyEdge,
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
                ...withReciprocalCurves(collapseEdges(everyEdge, drawnIds)),
                ...getMidlineEdges(),
            ],
        } satisfies EnrichedGraph & { everyEdge: EnrichedEdge[] }
    }

    function mapSimpleNodes(side: 'left' | 'right') {
        return nodes.map(({ opacity, group: _group, ...node }, idx) => {
            const sidedId = `${node.id}-${side}`

            const lateralizedNode = {
                ...node,
                id: sidedId,
            }

            return enrichNode(lateralizedNode, {
                ...placeOn(side, layout.nodes[idx]),
                labelMaxWidthPx,
                handlePosition: opposite(side),
                sidedStyles: textStylesOn(side),
                overrideStyles: isRevealingGroups
                    ? { opacity: revealedNodeOpacity }
                    : opacityStyleOn(side, opacity),
            })
        }) as EnrichedNode[]
    }

    function placeOn(side: Side, { x, y, degrees }: Place) {
        const sign = side == 'left' ? -1 : 1

        return {
            positionX: x * sign,
            positionY: y,
            rotationDegrees: degrees * sign,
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

    function hasGroups() {
        return nodes.some(({ group }) => group !== undefined)
    }

    function getGroupDividers(side: Side) {
        if (!hasGroups()) {
            return []
        }

        return layout.groups.slice(1).map(({ first, dividerBefore }) =>
            enrichNode(
                {
                    id: `group-divider-${first}-${side}`,
                    label: '',
                    abbreviation: '',
                },
                {
                    ...placeOn(side, dividerBefore!),
                    heightPx: dividerHeightPx,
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

        return layout.groups.flatMap(({ group, first, name }) =>
            group === undefined
                ? []
                : [
                      enrichNode(
                          {
                              id: `group-label-${first}-${side}`,
                              label: group,
                              abbreviation: groupNameLinesOf(
                                  group,
                                  groupNameMaxWidthPx
                              ).join('\n'),
                          },
                          {
                              ...placeOn(side, name),
                              isDecoration: true,
                              labelMaxWidthPx: groupNameMaxWidthPx,
                              handlePosition: opposite(side),
                              sidedStyles: textStylesOn(side, false),
                              overrideStyles: {
                                  color: groupLabelColor,
                                  fontWeight: 400,
                                  whiteSpace: 'pre-line',
                              },
                          }
                      ),
                  ]
        )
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

        const enriched = enrichEdge(lateralizedEdge, params)

        return sourceSide === targetSide
            ? {
                  ...enriched,
                  type: 'sideArc',
                  data: { maxReachPx: layout.halfGapPx * sideArcReach },
              }
            : enriched
    }

    function getMidlineNodes() {
        const sidedStyles = {
            width: `${midlineWidthPx}px`,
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
            positionX: 0,
            widthPx: midlineWidthPx,
            rotationDegrees: 0,
            sidedStyles,
        }

        const topParams = {
            ...baseParams,
            positionY: -layout.midlineY,
            handlePosition: 'top',
        }

        const bottomParams = {
            ...baseParams,
            positionY: layout.midlineY,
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
            widthPx: boxWidthPx = nodeWidthPx,
            heightPx = nodeHeightPx,
            isDecoration = false,
            labelMaxWidthPx: maxWidthPx,
        } = params

        const individualStyles: IndividualNodeStyle = {
            transform: `rotate(${rotationDegrees.toFixed(2)}deg)`,
        }

        return {
            ...node,
            type: nodeType,
            position: {
                x: positionX - boxWidthPx / 2,
                y: positionY - heightPx / 2,
            },
            style: {},
            data: {
                id: node.id,
                ...(isDecoration ? { isDecoration } : {}),
                label: node.abbreviation,
                ...(maxWidthPx === undefined
                    ? {}
                    : { labelMaxWidthPx: maxWidthPx }),
                sourcePosition: handlePosition,
                targetPosition: handlePosition,
                style: {
                    ...defaultNodeStyle,
                    ...sidedStyles,
                    ...individualStyles,
                    ...(heightPx === nodeHeightPx
                        ? {}
                        : { height: `${heightPx}px` }),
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

const noGroups: string[] = []

const dwellMs = 200
const defaultWidthPx = 960
const midlineWidthPx = 32
const sideArcReach = 1.1
const labelLineHeight = 1.2
const labelFontSize = '0.9rem'
const highlightedFontSize = '0.8rem'
const maxCharactersPerLine = 16
const maxCharactersPerWideLine = 26

const roomyWidthPx = 800
const wideLabelPx = 200
const narrowLabelPx = 110
const labelInsetPx = 9

const measuredLabelStyle: CSSProperties = {
    display: 'block',
    boxSizing: 'border-box',
    padding: `0 ${labelInsetPx}px`,
    lineHeight: labelLineHeight,
    overflowWrap: 'anywhere',
    fontFamily: 'sans-serif',
}

function labelsToMeasureOf(
    { abbreviation, label, group }: SimpleNode,
    labelMaxWidthPx: number,
    groupNameMaxWidthPx?: number
) {
    const nameStyle = {
        width: 'max-content',
        maxWidth: `${labelMaxWidthPx + 2 * labelInsetPx}px`,
        fontWeight: 100,
    }
    const measured: { text: string; style: CSSProperties }[] = [
        {
            text: abbreviation,
            style: { ...nameStyle, fontSize: labelFontSize },
        },
        { text: label, style: { ...nameStyle, fontSize: highlightedFontSize } },
    ]

    if (group !== undefined) {
        measured.push({
            text: groupNameLinesOf(group, groupNameMaxWidthPx).join('\n'),
            style: {
                ...(groupNameMaxWidthPx === undefined
                    ? { width: `${nodeWidthPx}px` }
                    : {
                          width: 'max-content',
                          maxWidth: `${groupNameMaxWidthPx + 2 * labelInsetPx}px`,
                      }),
                fontSize: labelFontSize,
                fontWeight: 400,
                whiteSpace: 'pre-line',
            },
        })
    }

    return measured
}

export function estimateWidthPx(...texts: string[]) {
    const longest = Math.max(
        ...texts.flatMap((text) => linesOf(text)).map(({ length }) => length),
        0
    )

    return longest * 0.9 * 16 * 0.6 + 2 * labelInsetPx
}

export function estimateHeightPx(text: string) {
    return linesOf(text).length * 0.9 * 16 * labelLineHeight
}

function groupNameLinesOf(group: string, maxWidthPx?: number) {
    return linesOf(
        group,
        maxWidthPx === undefined
            ? maxCharactersPerLine
            : maxCharactersPerWideLine
    )
}

function linesOf(name: string, maxCharacters = maxCharactersPerLine) {
    const longWords = new RegExp(`.{1,${maxCharacters}}`, 'g')
    const words = name
        .split(/\s+/)
        .flatMap((word) => word.match(longWords) ?? [])

    return words.reduce<string[]>((lines, word) => {
        const extended = `${lines.at(-1)} ${word}`

        return lines.length > 0 && extended.length <= maxCharacters
            ? [...lines.slice(0, -1), extended]
            : [...lines, word]
    }, [])
}

function isDecorationOrMidline(
    nodeId: string,
    { isDecoration }: { isDecoration?: boolean }
) {
    return isDecoration === true || nodeId.endsWith('-midline')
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
                  ...(edge.data
                      ? { data: { ...edge.data, isReciprocal: true } }
                      : { type: 'reciprocal' }),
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
    labelMaxWidthPx?: number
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
    stream?: string | string[]
    mergedEdgeIds?: string[]
    data?: SideArcShape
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
    widthPx?: number
    heightPx?: number
    labelMaxWidthPx?: number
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

export let measureWidthPx = (element: HTMLElement) => element.clientWidth

export function setMeasureWidthPx(measure: typeof measureWidthPx) {
    measureWidthPx = measure
}

export let measureTextWidthPx = (element: HTMLElement) => element.offsetWidth

export function setMeasureTextWidthPx(measure: typeof measureTextWidthPx) {
    measureTextWidthPx = measure
}

export let measureHeightPx = (element: HTMLElement) => element.offsetHeight

export function setMeasureHeightPx(measure: typeof measureHeightPx) {
    measureHeightPx = measure
}

export let waitForDwell = (onDwell: () => void) => {
    const timer = setTimeout(onDwell, dwellMs)
    return () => clearTimeout(timer)
}

export function setWaitForDwell(wait: typeof waitForDwell) {
    waitForDwell = wait
}
