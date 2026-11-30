import { test, assert } from '@neurodevs/node-tdd'
import { act, render, RenderResult } from '@testing-library/react'
import { Edge, Node } from '@xyflow/react'
import React from 'react'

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
    estimateHeightPx,
    estimateWidthPx,
    setMeasureTextWidthPx,
    setMeasureHeightPx,
    setMeasureWidthPx,
    setProviderComponentOnGraph,
    setRendererComponentGraph,
    setWaitForDwell,
    waitForDwell,
    Side,
} from '../../ui/LateralFlowGraph.js'
import layoutLateralFlow, {
    nodeHeightPx,
} from '../../functions/layoutLateralFlow.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class LateralFlowGraphTest extends AbstractPackageTest {
    private static result: RenderResult
    private static onDwell?: () => void
    private static readonly realWaitForDwell = waitForDwell

    protected static async beforeEach() {
        await super.beforeEach()

        setRendererComponentGraph(FakeGraphRenderer)
        resetFakeGraphRendererProps()

        setProviderComponentOnGraph(FakeReactFlowProvider)
        setMeasureWidthPx(() => 0)
        setMeasureHeightPx(() => 0)
        setMeasureTextWidthPx(() => 0)

        this.onDwell = undefined
        setWaitForDwell((onDwell) => {
            this.onDwell = onDwell
            return () => {
                this.onDwell = undefined
            }
        })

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
    protected static async takesTheHeightOfItsLayout() {
        const { scroller, canvas } = this.sizedElements

        assert.isEqualDeep(
            [scroller.style.overflowX, canvas.style.height],
            ['auto', `${this.expectedLayout.heightPx}px`],
            'Did not take the height of its layout!'
        )
    }

    @test()
    protected static async staysAsWideAsItsLayoutNeeds() {
        assert.isEqual(
            this.sizedElements.canvas.style.minWidth,
            `${this.expectedLayout.widthPx}px`,
            'Did not stay as wide as its layout needs!'
        )
    }

    @test()
    protected static async centersTheLayoutInItsViewport() {
        assert.isEqualDeep(
            lastFakeGraphRendererProps?.viewport,
            { x: 480, y: this.expectedLayout.heightPx / 2, zoom: 1 },
            'Did not center the layout in its viewport!'
        )
    }

    @test()
    protected static async laysOutWithinItsMeasuredWidth() {
        this.result.unmount()
        setMeasureWidthPx(() => 700)
        this.render()

        assert.isEqual(
            lastFakeGraphRendererProps?.viewport?.x,
            350,
            'Did not lay out within its measured width!'
        )
    }

    @test()
    protected static async centersAScrollingGraphInItsOwnWidth() {
        this.result.unmount()
        setMeasureWidthPx(() => 200)
        this.render()

        const widthPx = this.sizedElements.canvas.style.minWidth

        assert.isEqual(
            `${2 * (lastFakeGraphRendererProps?.viewport?.x ?? 0)}px`,
            widthPx,
            'Did not center a scrolling graph in its own width!'
        )
    }

    @test()
    protected static async growsForTallerMeasuredText() {
        const before = lastFakeGraphRendererProps?.viewport?.y ?? 0

        this.result.unmount()
        setMeasureHeightPx(() => 200)
        this.render()

        assert.isTrue(
            (lastFakeGraphRendererProps?.viewport?.y ?? 0) > before,
            'Did not grow for taller measured text!'
        )
    }

    @test()
    protected static async givesNodesWiderLabelsWhereThereIsRoom() {
        const maxWidths = [960, 500].map((widthPx) => {
            this.result.unmount()
            setMeasureWidthPx(() => widthPx)
            this.result = this.render()
            const [node] = lastFakeGraphRendererProps?.nodes ?? []
            return node.data.labelMaxWidthPx
        })

        assert.isEqualDeep(
            maxWidths,
            [200, 110],
            'Did not give nodes wider labels where there was room!'
        )
    }

    @test()
    protected static async measuresFullNamesAtTheWidthTheyAreShown() {
        const measured = this.result.container.querySelector(
            '[data-measures-labels]'
        )?.children[1] as HTMLElement

        assert.isEqualDeep(
            [measured.style.width, measured.style.maxWidth],
            ['max-content', '218px'],
            'Did not measure full names at the width they are shown!'
        )
    }

    @test()
    protected static async hidesMeasuredTextFromReaders() {
        const measurer = this.result.container.querySelector(
            '[data-measures-labels]'
        ) as HTMLElement | null

        assert.isEqualDeep(
            [
                measurer?.getAttribute('aria-hidden'),
                measurer?.style.visibility,
                measurer?.style.height,
                measurer?.childElementCount,
            ],
            ['true', 'hidden', '0px', 4],
            'Did not hide measured text from readers!'
        )
    }

    @test()
    protected static async positionsNodesOnlyOnce() {
        const transforms = lastFakeGraphRendererProps?.nodes.map(
            ({ data }) => data.style.transform
        )

        assert.isTrue(
            !!transforms?.length &&
                transforms.every((each) => /^rotate\([-\d.]+deg\)$/.test(each)),
            'Did not position nodes only once!'
        )
    }

    private static get sizedElements() {
        const scroller = document.querySelector(
            '.lateral-flow-graph'
        ) as HTMLElement

        return { scroller, canvas: scroller.firstElementChild as HTMLElement }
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
    protected static async keepsOnlyWhatAClickedStructureCanReachOrBeReachedFrom() {
        this.renderTraceable()
        this.clickNode('ct-left')

        assert.isEqualDeep(
            this.reachableIds,
            ['ct-left', 'idfp-right', 'sp-left'],
            'Did not keep the pathway across the midline to its end!'
        )
    }

    @test()
    protected static async tracesOnlyTheClickedStructureUntilAnotherIsHovered() {
        this.renderTraceable()
        this.clickNode('ct-left')

        assert.isEqualDeep(
            this.tracedIds,
            ['ct-left'],
            'Did not trace only the clicked structure!'
        )
    }

    @test()
    protected static async tracesBetweenTheClickedAndHoveredStructures() {
        this.renderTraceable()
        this.clickNode('idfp-right')
        this.hoverStructure('sp-left')

        assert.isEqualDeep(
            this.tracedIds,
            ['idfp-right', 'sp-left'],
            'Did not trace between the clicked and hovered structures!'
        )
    }

    @test()
    protected static async tracesOnlyTheClickedStructureAfterLeavingTheHoveredOne() {
        this.renderTraceable()
        this.clickNode('ct-left')
        this.hoverStructure('idfp-right')
        this.leaveNode('idfp-right')

        assert.isEqualDeep(
            this.tracedIds,
            ['ct-left'],
            'Kept tracing to a structure that is no longer hovered!'
        )
    }

    @test()
    protected static async tracesNothingToAnUnreachableHoveredStructure() {
        this.renderTraceable()
        this.clickNode('ct-left')
        this.hoverStructure('cu-left')

        assert.isEqualDeep(
            this.tracedIds,
            ['ct-left'],
            'Traced to a structure that cannot be reached!'
        )
    }

    @test()
    protected static async keepsWhatIsReachableWhileHovering() {
        this.renderTraceable()
        this.clickNode('ct-left')
        this.hoverStructure('sp-left')

        assert.isEqualDeep(
            this.reachableIds,
            ['ct-left', 'idfp-right', 'sp-left'],
            'Hovering changed what is reachable!'
        )
    }

    @test()
    protected static async tracesNothingBeforeAStructureIsClicked() {
        this.renderTraceable()
        this.hoverStructure('sp-left')

        assert.isUndefined(this.tracedIds, 'Traced before a click!')
    }

    @test()
    protected static async movesTheLockToAnotherClickedStructure() {
        this.renderTraceable()
        this.clickNode('ct-left')
        this.clickNode('sp-left')

        this.assertLockedOnto('sp-left', [
            'ct-left',
            'cu-left',
            'idfp-right',
            'sp-left',
        ])
    }

    @test()
    protected static async movesTheLockToAnUnreachableClickedStructure() {
        this.renderTraceable()
        this.clickNode('ct-left')
        this.clickNode('cu-left')

        this.assertLockedOnto('cu-left', ['cu-left', 'sp-left'])
    }

    @test()
    protected static async stopsTracingWhenTheSameStructureIsClicked() {
        this.renderTraceable()
        this.clickNode('ct-left')
        this.clickNode('ct-left')

        assert.isUndefined(
            this.tracedIds ?? this.reachableIds,
            'Did not stop tracing!'
        )
    }

    @test()
    protected static async stopsTracingWhenTheBackgroundIsClicked() {
        this.renderTraceable()
        this.clickNode('ct-left')

        act(() => {
            lastFakeGraphRendererProps?.onPaneClick?.({} as React.MouseEvent)
        })

        assert.isUndefined(
            this.tracedIds ?? this.reachableIds,
            'Did not stop tracing!'
        )
    }

    @test()
    protected static async tracesNothingFromDecorationsOrTheMidline() {
        this.renderTraceable()
        this.clickNode('top-midline')
        this.clickNode('group-divider-1-left', { isDecoration: true })

        assert.isUndefined(
            this.tracedIds ?? this.reachableIds,
            'Traced from a decoration!'
        )
    }

    @test()
    protected static async stopsTracingAStructureThatIsRemoved() {
        this.renderTraceable()
        this.clickNode('ct-left')

        const { nodes, edges } = this.traceableOptions

        act(() => {
            this.result.rerender(
                <LateralFlowGraph
                    nodes={nodes.slice(1)}
                    edges={edges.slice(1)}
                />
            )
        })

        assert.isUndefined(
            this.tracedIds ?? this.reachableIds,
            'Traced a removed structure!'
        )
    }

    @test()
    protected static async tracesInsteadOfPinningHoversOnClick() {
        assert.isFalse(
            lastFakeGraphRendererProps?.pinsHoverOnClick as boolean,
            'Did not turn off pinning hovers on click!'
        )
    }

    @test()
    protected static async drawsACollapsedGroupAsOneNode() {
        this.renderCollapsed('Relays')

        assert.isEqualDeep(
            this.drawnLeftNodes,
            [
                ['calf', 'calf'],
                ['hand', 'hand'],
                ['collapsed-Relays', 'Relays (3)'],
                ['vmpo', 'vmpo'],
                ['vpl', 'vpl'],
            ],
            'Did not draw a collapsed group as one node!'
        )
    }

    @test()
    protected static async drawsNoCollapsedGroupUntilAskedTo() {
        this.renderCollapsed()

        assert.isEqualDeep(
            this.drawnLeftNodes.length,
            7,
            'Drew a collapsed group without being asked to!'
        )
    }

    @test()
    protected static async keepsAGroupOfOneExpanded() {
        this.renderCollapsed('Alone')

        assert.isEqualDeep(
            this.drawnLeftNodes.length,
            7,
            'Did not keep a group of one expanded!'
        )
    }

    @test()
    protected static async mergesConnectionsOfACollapsedGroup() {
        this.renderCollapsed('Relays')

        assert.isEqualDeep(
            this.mergedEdges,
            [
                [
                    'calf-left>collapsed-Relays-left',
                    ['calf-lum-left-left', 'calf-gr-left-left'],
                ],
                ['hand-left>collapsed-Relays-left', ['hand-cer-left-left']],
                [
                    'collapsed-Relays-left>vmpo-right',
                    ['lum-vmpo-left-right', 'cer-vmpo-left-right'],
                ],
                ['collapsed-Relays-left>vpl-right', ['gr-vpl-left-right']],
            ],
            'Did not merge connections of a collapsed group!'
        )
    }

    @test()
    protected static async drawsNoConnectionsWithinACollapsedGroup() {
        this.renderCollapsed('Relays')

        assert.isEqualDeep(
            lastFakeGraphRendererProps?.edges.filter(
                ({ source, target }) => source === target
            ),
            [],
            'Drew connections within a collapsed group!'
        )
    }

    @test()
    protected static async neverBridgesACollapsedGroup() {
        this.renderCollapsed('Relays')

        assert.isEqualDeep(
            lastFakeGraphRendererProps?.edges.filter(
                ({ source, target }) =>
                    /^(calf|hand)/.test(source) && /^(vmpo|vpl)/.test(target)
            ),
            [],
            'Bridged a collapsed group!'
        )
    }

    @test()
    protected static async keepsCrossingsWithinACollapsedGroup() {
        this.renderCollapsed('Thalamus')

        assert.isEqualDeep(
            lastFakeGraphRendererProps?.edges
                .filter(
                    ({ source, target }) =>
                        /Thalamus/.test(source) && /Thalamus/.test(target)
                )
                .map(({ source, target, type }) => [source, target, type]),
            [
                [
                    'collapsed-Thalamus-left',
                    'collapsed-Thalamus-right',
                    'reciprocal',
                ],
                [
                    'collapsed-Thalamus-right',
                    'collapsed-Thalamus-left',
                    'reciprocal',
                ],
            ],
            'Did not keep crossings within a collapsed group!'
        )
    }

    @test()
    protected static async keepsOtherConnectionsUnmerged() {
        this.renderCollapsed('Alone')

        assert.isEqualDeep(
            this.mergedEdges,
            [],
            'Merged connections that needed no merging!'
        )
    }

    @test()
    protected static async leavesInvisibleConnectionsOutOfMergedOnes() {
        const { nodes, edges } = this.collapsibleOptions
        this.renderCollapsed('Relays', {
            nodes,
            edges: edges.map((edge) =>
                edge.id === 'calf-gr' ? { ...edge, opacity: 0 } : edge
            ),
        })

        assert.isEqualDeep(
            this.mergedEdges?.[0][1],
            ['calf-lum-left-left'],
            'Did not leave invisible connections out!'
        )
    }

    @test()
    protected static async showsACollapsedNodeAsBrightlyAsItsBrightestStructure() {
        const { nodes, edges } = this.collapsibleOptions
        this.renderCollapsed('Relays', {
            nodes: nodes.map((node) =>
                node.group === 'Relays'
                    ? {
                          ...node,
                          opacity:
                              node.id === 'gr'
                                  ? { left: 0.25, right: 0.5 }
                                  : 0.25,
                      }
                    : node
            ),
            edges,
        })

        assert.isEqualDeep(
            ['left', 'right'].map(
                (side) =>
                    this.renderedNode(`collapsed-Relays-${side}`)?.data.style
                        .opacity
            ),
            [0.25, 0.5],
            'Did not show a collapsed node as brightly as its brightest!'
        )
    }

    @test()
    protected static async tracesThroughACollapsedGroupByItsStructures() {
        this.renderCollapsed('Relays')
        this.clickNode('hand-left')

        assert.isEqualDeep(
            [this.reachableIds, this.reachableEdgeIds],
            [
                ['collapsed-Relays-left', 'hand-left', 'vmpo-right'],
                [
                    'merged-collapsed-Relays-left>vmpo-right',
                    'merged-hand-left>collapsed-Relays-left',
                ],
            ],
            'Did not trace through a collapsed group by its structures!'
        )
    }

    @test()
    protected static async tracesEverythingThroughAClickedCollapsedGroup() {
        this.renderCollapsed('Relays')
        this.clickNode('collapsed-Relays-left')

        assert.isEqualDeep(
            this.reachableIds,
            [
                'calf-left',
                'collapsed-Relays-left',
                'hand-left',
                'vmpo-right',
                'vpl-right',
            ],
            'Did not trace everything through a clicked collapsed group!'
        )
    }

    @test()
    protected static async tracesBetweenACollapsedGroupAndAStructure() {
        this.renderCollapsed('Relays')
        this.clickNode('collapsed-Relays-left')
        this.hoverStructure('vpl-right')

        assert.isEqualDeep(
            [this.tracedIds, [...lastFakeGraphRendererProps!.trace!.edgeIds]],
            [
                ['collapsed-Relays-left', 'vpl-right'],
                ['merged-collapsed-Relays-left>vpl-right'],
            ],
            'Did not trace between a collapsed group and a structure!'
        )
    }

    @test()
    protected static async tracesBetweenTwoCollapsedGroups() {
        this.renderCollapsed('Relays', undefined, 'Skin')
        this.clickNode('collapsed-Skin-left')
        this.hoverStructure('collapsed-Relays-left')

        assert.isEqualDeep(
            this.tracedIds,
            ['collapsed-Relays-left', 'collapsed-Skin-left'],
            'Did not trace between two collapsed groups!'
        )
    }

    @test()
    protected static async tracesOnlyTheClickedCollapsedGroupUntilAnotherIsHovered() {
        this.renderCollapsed('Relays')
        this.clickNode('collapsed-Relays-left')

        assert.isEqualDeep(
            this.tracedIds,
            ['collapsed-Relays-left'],
            'Did not trace only the clicked collapsed group!'
        )
    }

    private static renderCollapsed(
        group?: string,
        options = this.collapsibleOptions,
        ...others: string[]
    ) {
        this.result = this.render({
            ...options,
            ...(group ? { collapsedGroups: [group, ...others] } : {}),
        })
    }

    private static get collapsibleOptions(): LateralFlowGraphProps {
        const node = (id: string, group: string) => ({
            id,
            label: id,
            abbreviation: id,
            group,
        })
        const edge = (
            id: string,
            stream: string,
            side: LateralizedEdge['side'] = 'ipsilateral'
        ) => {
            const [source, target] = id.split('-')
            return { id, source, target, side, stream }
        }

        return {
            nodes: [
                node('calf', 'Skin'),
                node('hand', 'Skin'),
                node('lum', 'Relays'),
                node('cer', 'Relays'),
                node('gr', 'Relays'),
                node('vmpo', 'Thalamus'),
                node('vpl', 'Thalamus'),
            ],
            edges: [
                edge('calf-lum', 'CT'),
                edge('calf-gr', 'Aβ'),
                edge('hand-cer', 'CT'),
                edge('lum-cer', 'Other'),
                edge('lum-vmpo', 'CT', 'contralateral'),
                edge('cer-vmpo', 'CT', 'contralateral'),
                edge('gr-vpl', 'Aβ', 'contralateral'),
                edge('vpl-vpl', 'Crossing', 'contralateral'),
            ],
        }
    }

    private static get drawnLeftNodes() {
        return lastFakeGraphRendererProps!.nodes
            .filter(({ id }) => id.endsWith('-left') && !/divider/.test(id))
            .map(({ id, data }) => [id.replace('-left', ''), data.label])
    }

    private static get mergedEdges() {
        return lastFakeGraphRendererProps!.edges
            .filter(({ source }) => source.endsWith('-left'))
            .flatMap((edge) => {
                const { source, target, mergedEdgeIds } = edge as Edge & {
                    mergedEdgeIds?: string[]
                }
                return mergedEdgeIds
                    ? [[`${source}>${target}`, mergedEdgeIds]]
                    : []
            })
    }

    private static get reachableEdgeIds() {
        return [...lastFakeGraphRendererProps!.reachable!.edgeIds].sort()
    }

    private static renderTraceable() {
        this.result = this.render(this.traceableOptions)
    }

    private static get traceableOptions(): LateralFlowGraphProps {
        const node = (id: string) => ({ id, label: id, abbreviation: id })

        return {
            nodes: ['ct', 'sp', 'idfp', 'cu'].map(node),
            edges: [
                {
                    id: 'ct-sp',
                    source: 'ct',
                    target: 'sp',
                    side: 'ipsilateral',
                    stream: 'C-tactile',
                },
                {
                    id: 'sp-idfp',
                    source: 'sp',
                    target: 'idfp',
                    side: 'contralateral',
                    stream: 'C-tactile',
                },
                {
                    id: 'sp-cu',
                    source: 'sp',
                    target: 'cu',
                    side: 'ipsilateral',
                    stream: 'Aβ',
                },
            ],
        }
    }

    private static clickNode(id: string, data = {}) {
        act(() => {
            lastFakeGraphRendererProps?.onNodeClick?.(
                {} as React.MouseEvent,
                { id, data } as Node
            )
        })
    }

    private static hoverStructure(id: string) {
        act(() => {
            lastFakeGraphRendererProps?.onNodeMouseEnter?.(
                {} as React.MouseEvent,
                { id, data: {} } as Node
            )
        })
    }

    private static leaveNode(id: string) {
        act(() => {
            lastFakeGraphRendererProps?.onNodeMouseLeave?.(
                {} as React.MouseEvent,
                { id, data: {} } as Node
            )
        })
    }

    private static assertLockedOnto(id: string, reachable: string[]) {
        assert.isEqualDeep(
            { traced: this.tracedIds, reachable: this.reachableIds },
            { traced: [id], reachable },
            'Did not move the lock to the clicked structure!'
        )
    }

    private static get reachableIds() {
        const reachable = lastFakeGraphRendererProps?.reachable
        return reachable && [...reachable.nodeIds].sort()
    }

    private static get tracedIds() {
        const trace = lastFakeGraphRendererProps?.trace
        return trace && [...trace.nodeIds].sort()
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
    protected static async drawsReciprocalEdgesAsSeparateCurves() {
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
                ['ab-left-left', 'sideArc'],
                ['ba-left-left', 'sideArc'],
                ['ab-right-right', 'sideArc'],
                ['ba-right-right', 'sideArc'],
            ],
            'Did not draw reciprocal edges as separate curves!'
        )
    }

    @test()
    protected static async drawsReciprocalEdgesWithoutArrowheads() {
        const [a, b] = this.simpleNodes

        this.render({
            nodes: this.simpleNodes,
            edges: [
                { id: 'ab', source: a.id, target: b.id, side: 'bilateral' },
                { id: 'ba', source: b.id, target: a.id, side: 'bilateral' },
            ],
        })

        assert.isFalse(
            lastFakeGraphRendererProps!.edges.some(
                (edge) => 'markerEnd' in edge
            ),
            'Drew arrowheads on reciprocal edges!'
        )
    }

    @test()
    protected static async drawsEdgesThatStayOnASideAsArcs() {
        const [a, b] = this.simpleNodes

        this.render({
            nodes: this.simpleNodes,
            edges: [
                { id: 'ab', source: a.id, target: b.id, side: 'bilateral' },
            ],
        })

        assert.isEqualDeep(
            this.drawnEdgeShapes,
            [
                ['ab-left-left', 'sideArc'],
                ['ab-left-right', 'default'],
                ['ab-right-right', 'sideArc'],
                ['ab-right-left', 'default'],
            ],
            'Did not draw edges that stay on a side as arcs!'
        )
    }

    @test()
    protected static async drawsReciprocalEdgesAcrossTheMidlineAsReciprocalCurves() {
        const [a, b] = this.simpleNodes

        this.render({
            nodes: this.simpleNodes,
            edges: [
                { id: 'ab', source: a.id, target: b.id, side: 'contralateral' },
                { id: 'ba', source: b.id, target: a.id, side: 'contralateral' },
            ],
        })

        assert.isTrue(
            this.drawnEdgeShapes.every(([, type]) => type === 'reciprocal'),
            'Did not draw reciprocal edges across the midline as curves!'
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
                ['ab-left-right', 'default'],
                ['ab-right-left', 'default'],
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

    @test()
    protected static async drawsADividerBetweenGroupsOnEachSide() {
        this.render(this.groupedOptions)

        assert.isEqualDeep(
            this.dividers.map(({ id, data, position }) => [
                id,
                data.label,
                Math.sign(position.x),
                Math.sign(position.y),
            ]),
            [
                ['group-divider-2-left', '', -1, -1],
                ['group-divider-2-right', '', 1, -1],
            ],
            'Did not draw a divider between groups on each side!'
        )
    }

    @test()
    protected static async drawsNoDividersWithoutGroups() {
        assert.isEqual(this.dividers.length, 0, 'Drew dividers without groups!')
    }

    @test()
    protected static async leavesGroupsUnlabelledAtFirst() {
        this.render(this.groupedOptions)

        assert.isEqual(
            this.groupLabels.length,
            0,
            'Labelled groups before a divider was hovered!'
        )
    }

    @test()
    protected static async labelsEachGroupWhileADividerIsHovered() {
        this.render(this.groupedOptions)

        this.hoverNode('group-divider-2-left')
        this.dwell()

        assert.isEqualDeep(
            this.groupLabels.map(({ id, data, position }) => [
                id,
                data.label,
                Math.sign(position.x),
                Math.sign(position.y + nodeHeightPx / 2),
            ]),
            [
                ['group-label-0-left', 'Group A', -1, 1],
                ['group-label-2-left', 'Group B', -1, -1],
                ['group-label-0-right', 'Group A', 1, 1],
                ['group-label-2-right', 'Group B', 1, -1],
            ],
            'Did not label each group while a divider was hovered!'
        )
    }

    @test()
    protected static async leavesGroupsUnlabelledUntilADividerHoverIsHeld() {
        this.render(this.groupedOptions)
        this.hoverNode('group-divider-2-left')

        assert.isEqual(
            this.groupLabels.length,
            0,
            'Labelled groups before the hover was held!'
        )
    }

    @test()
    protected static async leavesGroupsUnlabelledWhenADividerIsOnlyPassedOver() {
        this.render(this.groupedOptions)
        this.hoverNode('group-divider-2-left')
        this.leaveNode('group-divider-2-left')
        this.dwell()

        assert.isEqual(
            this.groupLabels.length,
            0,
            'Labelled groups after a divider was only passed over!'
        )
    }

    @test()
    protected static async hoverOnGroupLineDwellsForProperMs() {
        const realSetTimeout = globalThis.setTimeout
        let waitedMs: number | undefined

        globalThis.setTimeout = ((_: () => void, ms?: number) => {
            waitedMs = ms
        }) as typeof setTimeout

        try {
            this.realWaitForDwell(() => {})
        } finally {
            globalThis.setTimeout = realSetTimeout
        }

        assert.isEqual(waitedMs, 200, 'Did not dwell for 200 ms!')
    }

    @test()
    protected static async stopsWaitingForAHeldHoverWhenRemoved() {
        this.result.unmount()
        const { unmount } = this.render(this.groupedOptions)
        this.hoverNode('group-divider-2-left')
        unmount()

        assert.isUndefined(this.onDwell, 'Kept waiting after being removed!')
    }

    @test()
    protected static async dimsTheGraphWhileGroupsAreLabelled() {
        this.render(this.groupedOptions)

        this.hoverNode('group-divider-2-right')
        this.dwell()

        assert.isEqualDeep(
            {
                nodes: this.groupedNodeOpacities,
                edges: lastFakeGraphRendererProps?.edges
                    .filter(({ id }) => id !== 'vertical-midline')
                    .map(({ style }) => style.opacity),
            },
            {
                nodes: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2],
                edges: [0.1, 0, 0.1, 0],
            },
            'Did not dim the graph while groups were labelled!'
        )
    }

    @test()
    protected static async removesGroupLabelsAfterLeavingTheDivider() {
        this.render(this.groupedOptions)
        this.hoverNode('group-divider-2-left')
        this.dwell()

        act(() => {
            lastFakeGraphRendererProps?.onNodeMouseLeave?.(
                {} as React.MouseEvent,
                { id: 'group-divider-2-left' } as Node
            )
        })

        assert.isEqualDeep(
            [this.groupLabels.length, this.groupedNodeOpacities],
            [
                0,
                [
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                ],
            ],
            'Did not remove group labels after leaving the divider!'
        )
    }

    @test()
    protected static async leavesGroupsUnlabelledWhileAStructureIsHovered() {
        this.render(this.groupedOptions)

        this.hoverNode('a-left')

        assert.isEqual(
            this.groupLabels.length,
            0,
            'Labelled groups while a structure was hovered!'
        )
    }

    @test()
    protected static async labelsGroupsWhenAskedTo() {
        this.render({ ...this.groupedOptions, showsGroups: true })

        assert.isEqual(
            this.groupLabels.length,
            4,
            'Did not label groups when asked to!'
        )
    }

    @test()
    protected static async marksDividersAndLabelsAsDecorations() {
        this.render({ ...this.groupedOptions, showsGroups: true })

        assert.isTrue(
            [...this.dividers, ...this.groupLabels].every(
                ({ data }) => data.isDecoration === true
            ),
            'Did not mark dividers and labels as decorations!'
        )
    }

    @test()
    protected static async drawsDividersFaintlyUntilGroupsAreShown() {
        this.render(this.groupedOptions)
        const faint = this.dividerStyles

        this.hoverNode('group-divider-2-left')
        this.dwell()

        assert.isEqualDeep(
            [faint, this.dividerStyles],
            [
                { line: 'rgba(136, 136, 136, 0.3)', cursor: undefined },
                { line: 'rgba(186, 237, 175, 0.8)', cursor: undefined },
            ],
            'Did not draw dividers faintly until groups were shown!'
        )
    }

    @test()
    protected static async startsDividersOutsideTheRingOfNodeLines() {
        this.render(this.groupedOptions)

        assert.isEqualDeep(
            this.dividerGeometry,
            [
                [
                    'calc((100% - 0.75rem) / 2) 100%',
                    'right 0.75rem center',
                    'no-repeat',
                ],
                [
                    'calc((100% - 0.75rem) / 2) 100%',
                    'left 0.75rem center',
                    'no-repeat',
                ],
            ],
            'Did not start dividers outside the ring of node lines at half length!'
        )
    }

    @test()
    protected static async lengthensDividersWhileGroupsAreShown() {
        this.render(this.groupedOptions)

        this.hoverNode('group-divider-2-left')
        this.dwell()

        assert.isEqualDeep(
            this.dividerGeometry.map(([size]) => size),
            ['calc(100% - 0.75rem) 100%', 'calc(100% - 0.75rem) 100%'],
            'Did not lengthen dividers while groups were shown!'
        )
    }

    @test()
    protected static async wrapsLongGroupNamesOntoSeveralLines() {
        setMeasureWidthPx(() => 640)
        this.renderGroups([['Insular and somatosensory cortex', 6]])

        assert.isEqualDeep(
            this.groupLabels.map(({ data }) => [
                data.label,
                (data.style as unknown as Record<string, string>).whiteSpace,
            ]),
            [
                ['Insular and\nsomatosensory\ncortex', 'pre-line'],
                ['Insular and\nsomatosensory\ncortex', 'pre-line'],
            ],
            'Did not wrap a long group name onto several lines!'
        )
    }

    @test()
    protected static async givesGroupNamesLongerLinesWhereThereIsRoom() {
        setMeasureWidthPx(() => 960)
        this.renderGroups([['Insular and somatosensory cortex', 6]])

        assert.isEqualDeep(
            this.groupLabels.map(({ data }) => [
                data.label,
                data.labelMaxWidthPx,
            ]),
            [
                ['Insular and somatosensory\ncortex', 200],
                ['Insular and somatosensory\ncortex', 200],
            ],
            'Did not give group names longer lines where there is room!'
        )
    }

    @test()
    protected static async keepsGroupNamesToTheNodeWidthWhereThereIsNoRoom() {
        setMeasureWidthPx(() => 640)
        this.renderGroups([['Thalamus', 1]])

        assert.isUndefined(
            this.groupLabels[0].data.labelMaxWidthPx,
            'Did not keep group names to the node width!'
        )
    }

    @test()
    protected static async breaksWordsTooLongForALine() {
        setMeasureWidthPx(() => 640)
        this.renderGroups([['Electroencephalography', 4]])

        assert.isEqual(
            this.groupLabels[0].data.label,
            'Electroencephalo\ngraphy',
            'Did not break a word too long for a line!'
        )
    }

    @test()
    protected static async keepsThalamocorticalOnOneLine() {
        setMeasureWidthPx(() => 640)
        this.renderGroups([['Thalamocortical gate', 1]])

        assert.isEqual(
            this.groupLabels[0].data.label,
            'Thalamocortical\ngate',
            'Did not keep "Thalamocortical" on one line!'
        )
    }

    @test()
    protected static async centersWrappedGroupNames() {
        this.renderGroups([['Insular and somatosensory cortex', 6]])

        const style = this.groupLabels[0].data.style as unknown as Record<
            string,
            string | number
        >

        assert.isEqualDeep(
            [style.display, style.alignItems, style.lineHeight],
            ['flex', 'center', 1.2],
            'Did not center a wrapped group name!'
        )
    }

    @test()
    protected static async keepsThePlacesOfNodesWhenGroupsAreShown() {
        const groups: [string, number][] = [
            ['Insular and somatosensory cortex', 1],
            ['Thalamus', 1],
        ]

        this.renderGroups(groups, false)
        const hidden = this.nodeTransforms

        this.renderGroups(groups)

        assert.isEqualDeep(
            this.nodeTransforms,
            hidden,
            'Did not keep the places of nodes when groups were shown!'
        )
    }

    private static renderGroups(
        groups: [name: string, size: number][],
        showsGroups = true
    ) {
        this.result?.unmount()

        this.render({
            nodes: groups.flatMap(([group, size], groupIdx) =>
                Array.from({ length: size }, (_, idx) => ({
                    id: `n${groupIdx}-${idx}`,
                    label: 'N',
                    abbreviation: 'N',
                    group,
                }))
            ),
            edges: [],
            showsGroups,
        })
    }

    private static get nodeTransforms() {
        return (lastFakeGraphRendererProps?.nodes ?? [])
            .filter(({ id }) => /^n\d/.test(id))
            .map(({ position, data }) => [position, data.style.transform])
    }

    private static get dividerGeometry() {
        return this.dividers.map(({ data }) => {
            const style = data.style as unknown as Record<string, string>
            return [
                style.backgroundSize,
                style.backgroundPosition,
                style.backgroundRepeat,
            ]
        })
    }

    private static get dividerStyles() {
        const style = this.dividers[0].data.style as unknown as Record<
            string,
            string | undefined
        >

        return {
            line: /rgba\([^)]*\)/.exec(style.backgroundImage ?? '')?.[0],
            cursor: style.cursor,
        }
    }

    private static dwell() {
        act(() => this.onDwell?.())
    }

    private static hoverNode(id: string) {
        act(() => {
            lastFakeGraphRendererProps?.onNodeMouseEnter?.(
                {} as React.MouseEvent,
                { id } as Node
            )
        })
    }

    private static get dividers() {
        return (lastFakeGraphRendererProps?.nodes ?? []).filter(({ id }) =>
            id.startsWith('group-divider-')
        )
    }

    private static get groupLabels() {
        return (lastFakeGraphRendererProps?.nodes ?? []).filter(({ id }) =>
            id.startsWith('group-label-')
        )
    }

    private static get groupedNodeOpacities() {
        return (lastFakeGraphRendererProps?.nodes ?? [])
            .filter(({ id }) => /^[abc]-(left|right)$/.test(id))
            .map(({ data }) => data.style.opacity)
    }

    private static get groupedOptions(): LateralFlowGraphProps {
        return {
            nodes: [
                { id: 'a', label: 'A', abbreviation: 'A', group: 'Group A' },
                { id: 'b', label: 'B', abbreviation: 'B', group: 'Group A' },
                { id: 'c', label: 'C', abbreviation: 'C', group: 'Group B' },
            ],
            edges: [
                { id: 'ac', source: 'a', target: 'c', side: 'ipsilateral' },
                {
                    id: 'bc',
                    source: 'b',
                    target: 'c',
                    side: 'ipsilateral',
                    opacity: 0,
                },
            ],
        }
    }

    private static renderedNode(id: string) {
        return lastFakeGraphRendererProps?.nodes.find((node) => node.id === id)
    }

    private static get drawnEdgeShapes() {
        return (lastFakeGraphRendererProps?.edges ?? [])
            .filter(({ id }) => id !== 'vertical-midline')
            .map(({ id, type }) => [id, type])
    }

    private static markReciprocal(edges: EnrichedEdge[]) {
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

        const { nodes } = this.expectedLayout

        return this.simpleNodes.map((node, idx) => {
            const sign = onLeftSide ? -1 : 1
            const x = nodes[idx].x * sign
            const { y } = nodes[idx]
            const degrees = nodes[idx].degrees * sign

            const sidedId = `${node.id}-${side}`

            return {
                ...node,
                id: sidedId,
                type: 'rotatableNode',
                position: { x: x - 64, y: y - 17.6 },
                style: {},
                data: {
                    id: sidedId,
                    label: `${node.abbreviation}`,
                    labelMaxWidthPx: 200,
                    sourcePosition: invertedSide,
                    targetPosition: invertedSide,
                    style: {
                        ...this.baseBoxStyle,
                        width: '128px',
                        boxSizing: 'border-box',
                        height: '35.2px',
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
                        transform: `rotate(${degrees.toFixed(2)}deg)`,
                        ...(isDimmed ? { opacity: this.dimmedOpacity } : {}),
                    },
                },
            }
        }) as EnrichedNode[]
    }

    private static get expectedLayout() {
        return layoutLateralFlow({
            nodes: this.simpleNodes.map(({ label, abbreviation }) => ({
                nameHeightPx: estimateHeightPx(abbreviation),
                fullNameHeightPx: estimateHeightPx(label),
                nameWidthPx: estimateWidthPx(abbreviation, label),
                groupNameHeightPx: 0,
            })),
            availableWidthPx: 960,
        })
    }

    private static get baseBoxStyle() {
        return {
            display: 'flex',
            alignItems: 'center',
            lineHeight: 1.2,
            overflowWrap: 'anywhere',
        }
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
            transform: `rotate(${rotationDegrees.toFixed(2)}deg)`,
        }

        return {
            ...node,
            type: nodeType,
            position: { x: positionX - 16, y: positionY - 17.6 },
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
            ...this.baseBoxStyle,
            width: '128px',
            boxSizing: 'border-box',
            height: '35.2px',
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
            width: '32px',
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
            positionX: 0,
            rotationDegrees: 0,
            sidedStyles,
        }

        const { midlineY } = this.expectedLayout

        const topParams = {
            ...baseStyles,
            positionY: -midlineY,
            handlePosition: 'top',
        }

        const bottomParams = {
            ...baseStyles,
            positionY: midlineY,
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

        const enriched = this.enrichEdge(lateralizedEdge, params)

        return sourceSide === targetSide
            ? {
                  ...enriched,
                  type: 'sideArc',
                  data: { maxReachPx: this.expectedLayout.halfGapPx * 1.1 },
              }
            : enriched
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

    private static render(options = this.options) {
        return render(<LateralFlowGraph {...options} />)
    }
}
