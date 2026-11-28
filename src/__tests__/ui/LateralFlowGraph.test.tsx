import { test, assert } from '@neurodevs/node-tdd'
import { render, RenderResult } from '@testing-library/react'
import { MarkerType } from '@xyflow/react'

import FakeGraphRenderer, {
    lastFakeGraphRendererProps,
    resetFakeGraphRendererProps,
} from '../../testDoubles/FakeGraphRenderer.js'
import FakeReactFlowProvider, {
    providerWasCreated,
} from '../../testDoubles/FakeReactFlowProvider.js'
import { LateralizedEdge, SimpleEdge, SimpleNode } from '../../types.js'
import LateralFlowGraph, {
    EnrichedEdge,
    EnrichEdgeParams,
    EnrichedNode,
    EnrichNodeParams,
    IndividualNodeStyle,
    LateralFlowGraphProps,
    setProviderComponentOnGraph,
    setRendererComponentGraph,
    Side,
} from '../../ui/LateralFlowGraph.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class LateralFlowGraphTest extends AbstractPackageTest {
    private static result: RenderResult

    private static nodeWidth = '8rem'
    private static nodeWidthRem = 8 * 16
    private static gapDegrees = 40

    protected static async beforeEach() {
        await super.beforeEach()

        setRendererComponentGraph(FakeGraphRenderer)
        resetFakeGraphRendererProps()

        setProviderComponentOnGraph(FakeReactFlowProvider)

        this.result = this.render()
    }

    @test()
    protected static async createsInstance() {
        assert.isTruthy(this.result, 'Did not create an instance!')
    }

    @test()
    protected static async throwsOnEdgesWithoutNodes() {
        const zeroNodes: SimpleNode[] = []
        const oneEdge = [{} as LateralizedEdge]

        const err = assert.doesThrow(() => {
            this.render({ nodes: zeroNodes, edges: oneEdge })
        })

        assert.isTruthy(err, 'Did not throw an error on edges without nodes!')
    }

    @test()
    protected static async passesEnrichedNodesAndEdgesToGraphRenderer() {
        const { nodes, edges } = lastFakeGraphRendererProps ?? {}

        assert.isEqualDeep(
            { nodes, edges },
            { nodes: this.enrichedNodes, edges: this.enrichedEdges },
            'Did not pass enriched graph to GraphRenderer!'
        )
    }

    @test()
    protected static async rendersWithProviderComponent() {
        assert.isTrue(
            providerWasCreated,
            'Did not render with ReactFlowProvider!'
        )
    }

    @test()
    protected static async exposesViewPaddingPropAndPassesToGraphRenderer() {
        const viewPadding = Math.random()

        this.render({ viewPadding, ...this.options })

        assert.isEqual(
            lastFakeGraphRendererProps?.viewPadding,
            viewPadding,
            'Did not pass viewPadding!'
        )
    }

    @test()
    protected static async passesEdgeHoverCallbacksToGraphRenderer() {
        const onEdgeMouseEnter = () => {}
        const onEdgeMouseLeave = () => {}

        this.render({ ...this.options, onEdgeMouseEnter, onEdgeMouseLeave })

        assert.isTrue(
            lastFakeGraphRendererProps?.onEdgeMouseEnter === onEdgeMouseEnter &&
                lastFakeGraphRendererProps?.onEdgeMouseLeave ===
                    onEdgeMouseLeave,
            'Did not pass edge hover callbacks to GraphRenderer!'
        )
    }

    @test()
    protected static async dimsNodesOnBothSides() {
        this.render({
            nodes: this.simpleNodes.map((node) => ({
                ...node,
                opacity: this.dimmedOpacity,
            })),
            edges: this.lateralizedEdges,
        })

        assert.isEqualDeep(
            lastFakeGraphRendererProps?.nodes,
            [
                ...this.mapSimpleNodes('left', true),
                ...this.mapSimpleNodes('right', true),
                ...this.midlineNodes,
            ],
            'Did not dim nodes on both sides!'
        )
    }

    @test()
    protected static async dimsNodesPerSide() {
        const [node] = this.simpleNodes

        this.render({
            nodes: [
                { ...node, opacity: { left: this.dimmedOpacity, right: 1 } },
            ],
            edges: [],
        })

        assert.isEqualDeep(
            [`${node.id}-left`, `${node.id}-right`].map(
                (id) => this.renderedNode(id)?.data.style.opacity
            ),
            [this.dimmedOpacity, 1],
            'Did not dim nodes per side!'
        )
    }

    @test()
    protected static async dimsEdgesOnBothSides() {
        this.render({
            nodes: this.simpleNodes,
            edges: this.lateralizedEdges.map((edge) => ({
                ...edge,
                opacity: this.dimmedOpacity,
            })),
        })

        assert.isEqualDeep(
            lastFakeGraphRendererProps?.edges,
            [
                ...this.markReciprocal([
                    ...this.mapSimpleEdges('left', true),
                    ...this.mapSimpleEdges('right', true),
                ]),
                this.enrichEdge(
                    this.verticalMidlineEdge,
                    this.enrichEdgeParams
                ),
            ],
            'Did not dim edges on both sides!'
        )
    }

    @test()
    protected static async dimsEdgesPerSourceSide() {
        const [edge] = this.lateralizedEdges

        this.render({
            nodes: this.simpleNodes,
            edges: [
                {
                    ...edge,
                    side: 'contralateral',
                    opacity: { left: 0, right: 1 },
                },
            ],
        })

        assert.isEqualDeep(
            [`${edge.id}-left-right`, `${edge.id}-right-left`].map(
                (id) => this.renderedEdge(id)?.style.opacity
            ),
            [0, 1],
            'Did not dim edges per source side!'
        )
    }

    @test()
    protected static async drawsReciprocalEdgesAsSeparateCurvesWithArrowheads() {
        const [a, b] = this.simpleNodes

        this.render({
            nodes: this.simpleNodes,
            edges: [
                { id: 'ab', source: a.id, target: b.id, side: 'ipsilateral' },
                { id: 'ba', source: b.id, target: a.id, side: 'ipsilateral' },
            ],
        })

        assert.isEqualDeep(
            this.drawnEdgeShapes,
            [
                ['ab-left-left', 'reciprocal', this.arrowhead],
                ['ba-left-left', 'reciprocal', this.arrowhead],
                ['ab-right-right', 'reciprocal', this.arrowhead],
                ['ba-right-right', 'reciprocal', this.arrowhead],
            ],
            'Did not draw reciprocal edges as separate curves with arrowheads!'
        )
    }

    @test()
    protected static async keepsOneWayEdgesAsDefaultCurves() {
        const [a, b] = this.simpleNodes

        this.render({
            nodes: this.simpleNodes,
            edges: [
                { id: 'ab', source: a.id, target: b.id, side: 'contralateral' },
            ],
        })

        assert.isEqualDeep(
            this.drawnEdgeShapes,
            [
                ['ab-left-right', 'default', undefined],
                ['ab-right-left', 'default', undefined],
            ],
            'Did not keep one-way edges as default curves!'
        )
    }

    @test()
    protected static async keepsTheEnrichedGraphForEqualContent() {
        const { rerender } = this.render()
        const enrichedBefore = lastFakeGraphRendererProps

        rerender(
            <LateralFlowGraph
                nodes={this.simpleNodes.map((node) => ({ ...node }))}
                edges={this.lateralizedEdges.map((edge) => ({ ...edge }))}
            />
        )

        assert.isTrue(
            lastFakeGraphRendererProps?.nodes === enrichedBefore?.nodes &&
                lastFakeGraphRendererProps?.edges === enrichedBefore?.edges,
            'Did not keep the enriched graph for equal content!'
        )
    }

    private static renderedNode(id: string) {
        return lastFakeGraphRendererProps?.nodes.find((node) => node.id === id)
    }

    private static get drawnEdgeShapes() {
        return (lastFakeGraphRendererProps?.edges ?? [])
            .filter(({ id }) => id !== 'vertical-midline')
            .map(({ id, type, markerEnd }) => [id, type, markerEnd])
    }

    private static get arrowhead() {
        return { type: MarkerType.ArrowClosed }
    }

    private static markReciprocal(edges: EnrichedEdge[]) {
        const drawn = new Set(
            edges.map(({ source, target }) => `${source}>${target}`)
        )

        return edges.map((edge) =>
            edge.source !== edge.target &&
            drawn.has(`${edge.target}>${edge.source}`)
                ? { ...edge, type: 'reciprocal', markerEnd: this.arrowhead }
                : edge
        )
    }

    private static renderedEdge(id: string) {
        return lastFakeGraphRendererProps?.edges.find((edge) => edge.id === id)
    }

    private static readonly dimmedOpacity = 0.25

    private static get options() {
        return {
            nodes: this.simpleNodes,
            edges: this.lateralizedEdges,
        } as LateralFlowGraphProps
    }

    private static enrichedNodes = this.stylizeNodes()
    private static enrichedEdges = this.stylizeEdges()

    private static stylizeNodes() {
        return [
            ...this.mapSimpleNodes('left'),
            ...this.mapSimpleNodes('right'),
            ...this.midlineNodes,
        ]
    }

    private static mapSimpleNodes(
        side: 'left' | 'right' = 'left',
        isDimmed = false
    ) {
        const onLeftSide = side == 'left'

        const invertedSide = onLeftSide ? 'right' : 'left'
        const flex = onLeftSide ? 'flex-end' : 'flex-start'

        const degreesAtBottom = 90
        const degreesPerSide = 180 - this.gapDegrees
        const degreesPerNode = degreesPerSide / (this.numNodes + 1)

        const radius = this.computeRadius(this.numNodes)

        return this.simpleNodes.map((node, idx) => {
            const sign = onLeftSide ? 1 : -1
            const startDegrees = degreesAtBottom + (this.gapDegrees / 2) * sign
            const degrees = startDegrees + degreesPerNode * (idx + 1) * sign
            const radians = (Math.PI * degrees) / 180

            const positionX = radius * Math.cos(radians) + 4
            const positionY = radius * Math.sin(radians) + 4

            const sidedId = `${node.id}-${side}`

            return {
                ...node,
                id: sidedId,
                type: 'rotatableNode',
                position: { x: positionX, y: positionY },
                style: {},
                data: {
                    id: sidedId,
                    label: `${node.abbreviation}`,
                    sourcePosition: invertedSide,
                    targetPosition: invertedSide,
                    style: {
                        width: this.nodeWidth,
                        boxSizing: 'border-box',
                        height: '2.2rem',
                        fontFamily: 'sans-serif',
                        fontSize: '0.9rem',
                        fontWeight: 100,
                        color: '#777',
                        borderWidth: `0 ${onLeftSide ? '1.5px' : 0} 0 ${onLeftSide ? 0 : '1.5px'}`,
                        padding: '0.5rem',
                        borderStyle: 'solid',
                        borderColor: '#888',
                        backgroundColor: 'transparent',
                        textAlign: onLeftSide ? 'right' : 'left',
                        justifyContent: flex,
                        WebkitJustifyContent: flex,
                        transform: `translateX(${positionX.toFixed(1)}px) translateY(${positionY.toFixed(1)}px) rotate(${onLeftSide ? degrees + 180 : degrees}deg)`,
                        ...(isDimmed ? { opacity: this.dimmedOpacity } : {}),
                    },
                },
            }
        }) as EnrichedNode[]
    }

    private static computeRadius(numNodes: number) {
        const degreesPerSide = 180 - this.gapDegrees
        const degreesPerNode = degreesPerSide / (numNodes + 1)
        const radiansPerNode = (Math.PI * degreesPerNode) / 180

        const pixelsBetweenNodes = 120 / (1 + Math.log2(numNodes + 1))

        return pixelsBetweenNodes / radiansPerNode
    }

    private static enrichNode(node: SimpleNode, params: EnrichNodeParams) {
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
                    ...this.defaultNodeStyle,
                    ...sidedStyles,
                    ...individualStyles,
                    ...overrideStyles,
                },
            },
        } as EnrichedNode
    }

    private static get defaultNodeStyle() {
        return {
            width: this.nodeWidth,
            boxSizing: 'border-box',
            height: '2.2rem',
            fontFamily: 'sans-serif',
            fontSize: '0.9em',
            fontWeight: 100,
            color: '#777',
            borderStyle: 'solid',
            borderColor: '#888',
            backgroundColor: 'transparent',
        }
    }

    private static get midlineNodes() {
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

        const baseStyles = {
            positionX: 28,
            rotationDegrees: 0,
            sidedStyles,
        }

        const radius = this.computeRadius(this.numNodes)

        const midlineTopY = -radius + this.nodeWidthRem / 4
        const midlineBottomY = radius - this.nodeWidthRem / 4

        const topParams = {
            ...baseStyles,
            positionY: midlineTopY + 4,
            handlePosition: 'top',
        }

        const bottomParams = {
            ...baseStyles,
            positionY: midlineBottomY + 4,
            handlePosition: 'bottom',
        }

        return [
            this.enrichNode(this.bottomMidlineNode, bottomParams),
            this.enrichNode(this.topMidlineNode, topParams),
        ]
    }

    private static get bottomMidlineNode() {
        return {
            id: 'bottom-midline',
            label: 'Bottom Midline Node',
            abbreviation: 'L   R',
        } as SimpleNode
    }

    private static get topMidlineNode() {
        return {
            id: 'top-midline',
            label: 'Top Midline Node',
            abbreviation: 'L   R',
        } as SimpleNode
    }

    private static stylizeEdges() {
        return [
            ...this.markReciprocal([
                ...this.mapSimpleEdges('left'),
                ...this.mapSimpleEdges('right'),
            ]),
            this.enrichEdge(this.verticalMidlineEdge, this.enrichEdgeParams),
        ]
    }

    private static mapSimpleEdges(side: 'left' | 'right', isDimmed = false) {
        const params = isDimmed ? { opacity: this.dimmedOpacity } : undefined

        return this.lateralizedEdges.flatMap((edge) => {
            switch (edge.side) {
                case 'ipsilateral':
                    return [this.lateralizeEdge(edge, side, side, params)]
                case 'contralateral':
                    return [
                        this.lateralizeEdge(
                            edge,
                            side,
                            this.opposite(side),
                            params
                        ),
                    ]
                case 'bilateral':
                    return [
                        this.lateralizeEdge(edge, side, side, params),
                        this.lateralizeEdge(
                            edge,
                            side,
                            this.opposite(side),
                            params
                        ),
                    ]
            }
        })
    }

    private static lateralizeEdge(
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

        return this.enrichEdge(lateralizedEdge, params)
    }

    private static enrichEdge(edge: SimpleEdge, params?: EnrichEdgeParams) {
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
                stroke,
                strokeWidth,
                ...(opacity === undefined ? {} : { opacity }),
            },
        } as EnrichedEdge
    }

    private static get enrichEdgeParams() {
        return {
            animated: false,
            type: 'straight',
            stroke: '#75ed5a',
            strokeWidth: 0.5,
        }
    }

    private static get verticalMidlineEdge() {
        return {
            id: 'vertical-midline',
            source: this.topMidlineNode.id,
            target: this.bottomMidlineNode.id,
        } as SimpleEdge
    }

    private static opposite(side: Side) {
        return side === 'left' ? 'right' : 'left'
    }

    private static get numNodes() {
        return this.simpleNodes.length
    }

    private static render(options = this.options) {
        return render(<LateralFlowGraph {...options} />)
    }
}
