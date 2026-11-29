import {
    applyNodeChanges,
    Controls,
    Edge,
    Node,
    NodeChange,
    NodeTypes,
    ReactFlow,
    ReactFlowInstance,
    ReactFlowProps,
    Viewport,
} from '@xyflow/react'
import React, {
    useState,
    useCallback,
    useRef,
    useEffect,
    MouseEvent,
} from 'react'
import { EnrichedEdge, EnrichedNode } from './LateralFlowGraph.js'
import PreformattedNode from './PreformattedNode.js'
import ReciprocalEdge from './ReciprocalEdge.js'
import RotatableNode from './RotatableNode.js'
import SideArcEdge from './SideArcEdge.js'
import { Trace } from '../functions/traceFlow.js'

export interface GraphRendererProps {
    nodes: EnrichedNode[]
    edges: EnrichedEdge[]
    onNodeClick?: (event: MouseEvent, node: Node) => void
    onNodeMouseEnter?: (event: MouseEvent, node: Node) => void
    onNodeMouseLeave?: (event: MouseEvent, node: Node) => void
    onEdgeClick?: (event: MouseEvent, edge: Edge) => void
    onEdgeMouseEnter?: (event: MouseEvent, edge: Edge) => void
    onEdgeMouseLeave?: (event: MouseEvent, edge: Edge) => void
    onPaneClick?: (event: MouseEvent) => void
    trace?: Trace
    reachable?: Trace
    pinsHoverOnClick?: boolean
    minZoom?: number
    viewPadding?: number
    viewport?: Viewport
    showControls?: boolean
}

export const highlightColor = 'dodgerblue'

const fadedOpacity = 0.2
const dimmedOpacity = 0.4

export const nodeTypes: CustomNodeTypes = {
    rotatableNode: RotatableNode,
    preformattedNode: PreformattedNode,
}

export const edgeTypes = {
    reciprocal: ReciprocalEdge,
    sideArc: SideArcEdge,
}

const GraphRenderer: React.FC<GraphRendererProps> = ({
    nodes: initialNodes,
    edges: initialEdges,
    onNodeClick,
    onNodeMouseEnter,
    onNodeMouseLeave,
    onEdgeClick,
    onEdgeMouseEnter,
    onEdgeMouseLeave,
    onPaneClick,
    trace,
    reachable,
    pinsHoverOnClick = true,
    minZoom = 1,
    viewPadding = 0.2,
    viewport,
    showControls = false,
}) => {
    const [nodes, setNodes] = useState<EnrichedNode[]>(initialNodes)
    const [edges, setEdges] = useState<EnrichedEdge[]>(initialEdges)
    const [isLoaded, setIsLoaded] = useState(false)
    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
    const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null)

    const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null)

    const disableHoverRef = useRef(false)
    const originalNodeStylesRef = useRef<HighlightNodeStyles>({})
    const originalEdgeStylesRef = useRef<HighlightEdgeStyles>({})

    const handleNodeClick = useCallbackNodeClick()
    const handleNodeMouseEnter = useCallbackNodeMouseEnter()
    const handleNodeMouseLeave = useCallbackNodeMouseLeave()
    const handleEdgeMouseEnter = useCallbackEdgeMouseEnter()
    const handleEdgeMouseLeave = useCallbackEdgeMouseLeave()

    useEffect(() => {
        fitViewWithPadding()
    }, [rfInstance])

    useEffect(() => {
        setGraphAndOriginalStyles()
    }, [initialNodes, initialEdges])

    useEffect(() => {
        updateStyleOnHover()
    }, [
        hoveredNodeId,
        hoveredEdgeId,
        trace,
        reachable,
        initialNodes,
        initialEdges,
    ])

    return (
        <div
            className="graph-renderer"
            data-testid="graph-renderer"
            style={isLoaded || viewport ? {} : { visibility: 'hidden' }}
        >
            <ReactFlowComponent
                nodes={nodes as unknown as Node[]}
                edges={edges as unknown as Edge[]}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={keepNodeChanges}
                onNodeClick={handleNodeClick}
                onNodeMouseEnter={handleNodeMouseEnter}
                onNodeMouseLeave={handleNodeMouseLeave}
                onEdgeClick={onEdgeClick}
                onEdgeMouseEnter={handleEdgeMouseEnter}
                onEdgeMouseLeave={handleEdgeMouseLeave}
                onPaneClick={onPaneClick}
                onInit={setRfInstance}
                panOnDrag={false}
                panOnScroll={false}
                zoomOnPinch={false}
                zoomOnScroll={false}
                {...(viewport
                    ? {
                          viewport,
                          preventScrolling: false,
                          zoomOnDoubleClick: false,
                      }
                    : {})}
            />
            {showControls && <Controls />}
        </div>
    )

    function keepNodeChanges(changes: NodeChange[]) {
        setNodes(
            (previous) =>
                applyNodeChanges(
                    changes,
                    previous as unknown as Node[]
                ) as unknown as EnrichedNode[]
        )
    }

    function fitViewWithPadding() {
        if (rfInstance && !viewport) {
            setTimeout(() => {
                void rfInstance.fitView({ padding: viewPadding, minZoom })
                setIsLoaded(true)
            }, 0)
        }
    }

    function setGraphAndOriginalStyles() {
        setNodes((previous) => withMeasuredSizes(initialNodes, previous))
        setEdges(initialEdges)

        setOriginalNodeStyles()
        setOriginalEdgeStyles()
    }

    function setOriginalNodeStyles() {
        originalNodeStylesRef.current = Object.fromEntries(
            initialNodes.map(({ id, data }) => [
                id,
                {
                    color: data.style.color,
                    borderColor: data.style.borderColor,
                    opacity: data.style.opacity,
                },
            ])
        )
    }

    function setOriginalEdgeStyles() {
        originalEdgeStylesRef.current = Object.fromEntries(
            initialEdges.map(({ id, style }) => [
                id,
                { stroke: style.stroke, opacity: style.opacity },
            ])
        )
    }

    function updateStyleOnHover() {
        setNodes((current) => highlightNodes(current))
        setEdges((current) => highlightEdges(current))
    }

    function highlightNodes(current: EnrichedNode[]) {
        return current.map((node) => {
            const shouldHighlight = trace
                ? trace.nodeIds.has(node.id)
                : hoveredNodeId &&
                  (node.id === hoveredNodeId || isConnectedToHovered(node.id))

            const original = originalNodeStylesRef.current[node.id]

            if (!original || node.data.isDecoration) {
                return node
            }

            const color = shouldHighlight ? highlightColor : original.color
            const fontSize = shouldHighlight ? '0.8rem' : '0.9rem'
            const label = shouldHighlight ? node.label : node.abbreviation

            const borderColor = shouldHighlight
                ? highlightColor
                : original.borderColor

            return {
                ...node,
                style: {
                    ...node.style,
                    color,
                    borderColor,
                    fontSize,
                },
                data: {
                    ...node.data,
                    label,
                    style: withOpacity(
                        {
                            ...node.data.style,
                            color,
                            borderColor,
                            fontSize,
                        },
                        opacityOf(original.opacity, emphasisOfNode(node))
                    ),
                },
            }
        })
    }

    function isFadedNode({ id }: EnrichedNode) {
        return (
            reachable !== undefined &&
            !midlineNodeIds.includes(id) &&
            !reachable.nodeIds.has(id)
        )
    }

    function isFadedEdge({ id, source }: Pick<Edge, 'id' | 'source'>) {
        return (
            reachable !== undefined &&
            !midlineNodeIds.includes(source) &&
            !reachable.edgeIds.has(id)
        )
    }

    function emphasisOfNode(node: EnrichedNode): Emphasis {
        if (isFadedNode(node)) {
            return 'faded'
        }
        if (trace?.nodeIds.has(node.id)) {
            return 'traced'
        }

        const { source, target } = findHoveredReachableEdge() ?? {}
        const isDimmed =
            isTracing() &&
            !midlineNodeIds.includes(node.id) &&
            ![source, target].includes(node.id)

        return isDimmed ? 'dimmed' : 'plain'
    }

    function emphasisOfEdge(edge: EnrichedEdge): Emphasis {
        if (isFadedEdge(edge)) {
            return 'faded'
        }
        if (trace?.edgeIds.has(edge.id)) {
            return 'traced'
        }

        const isDimmed =
            isTracing() &&
            !midlineNodeIds.includes(edge.source) &&
            edge.id !== hoveredEdgeId

        return isDimmed ? 'dimmed' : 'plain'
    }

    function isTracing() {
        const isTracingPathway = trace !== undefined && trace.edgeIds.size > 0
        return isTracingPathway || findHoveredReachableEdge() !== undefined
    }

    function findHoveredReachableEdge() {
        return reachable?.edgeIds.has(hoveredEdgeId ?? '')
            ? edges.find(({ id }) => id === hoveredEdgeId)
            : undefined
    }

    function isConnectedToHovered(nodeId: string) {
        return edges.some(
            (edge) =>
                (edge.source === hoveredNodeId && edge.target === nodeId) ||
                (edge.target === hoveredNodeId && edge.source === nodeId)
        )
    }

    function highlightEdges(current: EnrichedEdge[]) {
        return current.map((edge) => {
            const shouldHighlight = trace
                ? trace.edgeIds.has(edge.id) ||
                  (edge.id === hoveredEdgeId && !isFadedEdge(edge))
                : edge.id === hoveredEdgeId ||
                  (hoveredNodeId &&
                      (edge.source === hoveredNodeId ||
                          edge.target === hoveredNodeId))

            const original = originalEdgeStylesRef.current[edge.id]

            if (!original) {
                return edge
            }

            const stroke = shouldHighlight ? highlightColor : original.stroke

            return {
                ...withZIndex(
                    edge,
                    isFadedEdge(edge) ? behindOtherEdges : undefined
                ),
                style: withOpacity(
                    { ...edge.style, stroke },
                    opacityOf(original.opacity, emphasisOfEdge(edge))
                ),
            }
        })
    }

    function useCallbackNodeClick() {
        return useCallback(
            (event: MouseEvent, node: Node) => {
                if (pinsHoverOnClick) {
                    disableHoverRef.current = !disableHoverRef.current
                }
                onNodeClick?.(event, node)
            },
            [onNodeClick, pinsHoverOnClick]
        )
    }

    function useCallbackNodeMouseEnter() {
        return useCallback(
            (event: MouseEvent, node: Node) => {
                const { id: nodeId } = node

                if (shouldIgnoreHoverForNode(nodeId)) {
                    return
                }
                if (disableHoverRef.current) {
                    return
                }
                if (isDecoration(node)) {
                    onNodeMouseEnter?.(event, node)
                    return
                }
                if (hoveredNodeId !== nodeId) {
                    setHoveredNodeId(nodeId)
                }
                onNodeMouseEnter?.(event, node)
            },
            [hoveredNodeId, onNodeMouseEnter]
        )
    }

    function useCallbackNodeMouseLeave() {
        return useCallback(
            (event: MouseEvent, node: Node) => {
                const { id: nodeId } = node

                if (shouldIgnoreHoverForNode(nodeId)) {
                    return
                }
                if (disableHoverRef.current) {
                    return
                }
                if (isDecoration(node)) {
                    onNodeMouseLeave?.(event, node)
                    return
                }
                if (hoveredNodeId !== null) {
                    setHoveredNodeId(null)
                }
                onNodeMouseLeave?.(event, node)
            },
            [hoveredNodeId, onNodeMouseLeave]
        )
    }

    function useCallbackEdgeMouseEnter() {
        return useCallback(
            (event: MouseEvent, edge: Edge) => {
                if (isInvisible(edge) || isFadedEdge(edge)) {
                    return
                }
                setHoveredEdgeId(edge.id)
                onEdgeMouseEnter?.(event, edge)
            },
            [onEdgeMouseEnter, reachable]
        )
    }

    function useCallbackEdgeMouseLeave() {
        return useCallback(
            (event: MouseEvent, edge: Edge) => {
                if (isInvisible(edge)) {
                    return
                }
                setHoveredEdgeId(null)
                onEdgeMouseLeave?.(event, edge)
            },
            [onEdgeMouseLeave]
        )
    }

    function shouldIgnoreHoverForNode(nodeId: string) {
        return midlineNodeIds.includes(nodeId)
    }
}

export default GraphRenderer

const midlineNodeIds = ['bottom-midline', 'top-midline']

const behindOtherEdges = -1

type Emphasis = 'faded' | 'dimmed' | 'plain' | 'traced'

function opacityOf(original: number | undefined, emphasis: Emphasis) {
    if (original === 0) {
        return original
    }

    switch (emphasis) {
        case 'faded':
            return fadedOpacity
        case 'dimmed':
            return Math.min(original ?? 1, dimmedOpacity)
        case 'traced':
            return undefined
        case 'plain':
            return original
    }
}

function withOpacity<Style extends { opacity?: number }>(
    style: Style,
    opacity?: number
) {
    const { opacity: _previous, ...rest } = style
    return (opacity === undefined ? rest : { ...rest, opacity }) as Style
}

function withZIndex(edge: EnrichedEdge & { zIndex?: number }, zIndex?: number) {
    const { zIndex: _previous, ...rest } = edge
    return zIndex === undefined ? rest : { ...rest, zIndex }
}

function isDecoration(node: Node) {
    return (
        (node.data as { isDecoration?: boolean } | undefined)?.isDecoration ===
        true
    )
}

function withMeasuredSizes(nodes: EnrichedNode[], previous: EnrichedNode[]) {
    const measuredById = new Map(
        previous.map((node) => [node.id, (node as unknown as Node).measured])
    )

    return nodes.map((node) => {
        const measured = measuredById.get(node.id)
        return measured ? { ...node, measured } : node
    })
}

function isInvisible(edge: Edge) {
    return edge.style?.opacity === 0
}

export interface CustomNodeTypes extends NodeTypes {
    rotatableNode: typeof RotatableNode
    preformattedNode: typeof PreformattedNode
}

export type HighlightNodeStyles = Record<
    string,
    {
        color: string
        borderColor: string
        opacity?: number
    }
>

export type HighlightEdgeStyles = Record<
    string,
    {
        stroke: string
        opacity?: number
    }
>

// For test doubles

export let ReactFlowComponent: React.FC<ReactFlowProps> = ReactFlow

export function setReactFlowComponent(component: React.FC<ReactFlowProps>) {
    ReactFlowComponent = component
}
