import { test, assert } from '@neurodevs/node-tdd'
import { act, fireEvent, render, screen } from '@testing-library/react'
import {
    Edge,
    ReactFlow,
    ReactFlowInstance,
    ReactFlowProvider,
} from '@xyflow/react'
import React, { useState } from 'react'

import FakeReactFlow, {
    lastFakeReactFlowProps,
} from '../../testDoubles/FakeReactFlow.js'
import FakeReactFlowInstance from '../../testDoubles/FakeReactFlowInstance.js'
import GraphRenderer, {
    GraphRendererProps,
    setReactFlowComponent,
} from '../../ui/GraphRenderer.js'
import { EnrichedEdge, EnrichedNode } from '../../ui/LateralFlowGraph.js'
import PreformattedNode from '../../ui/PreformattedNode.js'
import ReciprocalEdge from '../../ui/ReciprocalEdge.js'
import SideArcEdge from '../../ui/SideArcEdge.js'
import { Trace } from '../../functions/traceFlow.js'
import RotatableNode from '../../ui/RotatableNode.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class GraphRendererTest extends AbstractPackageTest {
    private static element: React.ReactElement
    private static called: WasCalledByCallbacks
    private static readonly highlightStrColor = 'dodgerblue'
    private static readonly highlightRgbColor = 'rgb(30, 144, 255)'
    private static midlineNodes: EnrichedNode[] = []

    protected static async beforeEach() {
        await super.beforeEach()

        this.called = {
            onNodeClick: false,
            onNodeMouseEnter: false,
            onNodeMouseLeave: false,
            onEdgeClick: false,
            onEdgeMouseEnter: false,
            onEdgeMouseLeave: false,
        }

        this.element = this.createRenderer()
    }

    @test()
    protected static async createsGraphRendererElement() {
        assert.isTruthy(this.element, 'Should create a GraphRenderer element!')
    }

    @test()
    protected static async createsElementWithExpectedType() {
        assert.isEqual(
            this.element.type,
            GraphRenderer,
            'Should create GraphRenderer element with expected type!'
        )
    }

    @test()
    protected static async rendersWithTopLevelDiv() {
        const div = this.renderAndGetTopLevelDiv()

        assert.isTruthy(div, 'Should render a div!')
    }

    @test()
    protected static async rendersDivWithExpectedClassName() {
        const div = this.renderAndGetTopLevelDiv()

        assert.isEqual(
            div.className,
            'graph-renderer',
            'Should render div with className="graph-renderer"!'
        )
    }

    @test()
    protected static async rendersReactFlowAsChildOfDiv() {
        const reactFlow = this.renderAndGetReactFlow()

        assert.isTruthy(reactFlow, 'Should render ReactFlow as child of div!')
    }

    @test()
    protected static async passesPropsToReactFlow() {
        this.render()

        const { nodes, edges, nodeTypes } = lastFakeReactFlowProps ?? {}

        assert.isEqualDeep(
            { nodes, edges, nodeTypes },
            {
                nodes: this.nodesLengthOne,
                edges: this.edgesLengthOne,
                nodeTypes: this.nodeTypes,
            },
            'Passed incorrect props to ReactFlow!'
        )
    }

    @test()
    protected static async drawsReciprocalEdgesWithTheReciprocalEdgeType() {
        this.render()

        assert.isEqual(
            lastFakeReactFlowProps?.edgeTypes?.reciprocal,
            ReciprocalEdge,
            'Did not draw reciprocal edges with the reciprocal edge type!'
        )
    }

    @test()
    protected static async drawsSideArcsWithTheSideArcEdgeType() {
        this.render()

        assert.isEqual(
            lastFakeReactFlowProps?.edgeTypes?.sideArc,
            SideArcEdge,
            'Did not draw side arcs with the side arc edge type!'
        )
    }

    @test()
    protected static async passesCallbacksToReactFlow() {
        this.render()

        const {
            onNodeClick,
            onNodeMouseEnter,
            onNodeMouseLeave,
            onEdgeClick,
            onEdgeMouseEnter,
            onEdgeMouseLeave,
        } = lastFakeReactFlowProps ?? {}

        const callbacks = [
            {
                name: 'onNodeMouseEnter',
                callback: onNodeMouseEnter,
            },
            {
                name: 'onNodeMouseLeave',
                callback: onNodeMouseLeave,
            },
            {
                name: 'onNodeClick',
                callback: onNodeClick,
            },
            {
                name: 'onEdgeClick',
                callback: onEdgeClick,
            },
            {
                name: 'onEdgeMouseEnter',
                callback: onEdgeMouseEnter,
            },
            {
                name: 'onEdgeMouseLeave',
                callback: onEdgeMouseLeave,
            },
        ]

        callbacks.forEach((cb) => {
            const { callback, name } = cb

            // @ts-ignore
            callback?.({}, this.edgesLengthOne[0])

            assert.isTruthy(
                this.called[name as keyof WasCalledByCallbacks],
                `Callback ${name} should have been called!`
            )
        })
    }

    @test()
    protected static async rendersOneNodeOnScreen() {
        this.render({ useFakeReactFlow: false })

        const renderedNodes = screen.queryAllByTestId(/rf__node-\d/)

        assert.isEqual(
            renderedNodes.length,
            1,
            'Should render one node on screen!'
        )
    }

    @test()
    protected static async doesNotRenderControlsByDefault() {
        const control = this.renderAndGetControls()
        assert.isFalsy(control, 'Should not render controls by default!')
    }

    @test()
    protected static async providesOptionToEnableControls() {
        const control = this.renderAndGetControls({ showControls: true })

        assert.isTruthy(
            control,
            'Should render controls as child of ReactFlow!'
        )
    }

    @test()
    protected static async highlightsNodeColorOnMouseEnter() {
        const style = this.renderFireMouseEnterAndGetStyle()

        assert.isEqual(
            style.color,
            this.highlightRgbColor,
            `Should set node color to ${this.highlightStrColor} on hover!`
        )
    }

    @test()
    protected static async highlightsNodeBorderColorOnMouseEnter() {
        const style = this.renderFireMouseEnterAndGetStyle()

        assert.isEqual(
            style.borderColor,
            this.highlightStrColor,
            `Should set node borderColor to ${this.highlightStrColor} on hover!`
        )
    }

    @test()
    protected static async decreasesFontSizeOnMouseEnter() {
        const style = this.renderFireMouseEnterAndGetStyle()

        assert.isEqual(
            style.fontSize,
            '0.8rem',
            `Should set node fontSize to 0.8rem on hover!`
        )
    }

    @test()
    protected static async increasesFontSizeOnMouseLeave() {
        const node = this.renderAndFireMouseEnter()

        this.fireMouseLeave(node)

        const style = window.getComputedStyle(node)

        assert.isEqual(
            style.fontSize,
            '0.9rem',
            `Should set node fontSize to 0.9rem off hover!`
        )
    }

    @test()
    protected static async disablesPanOnDrag() {
        this.render()

        assert.isFalse(
            lastFakeReactFlowProps?.panOnDrag as boolean,
            'Should set panOnDrag to false on ReactFlow!'
        )
    }

    @test()
    protected static async disablesPanOnScroll() {
        this.render()

        assert.isFalse(
            lastFakeReactFlowProps?.panOnScroll as boolean,
            'Should set panOnScroll to false on ReactFlow!'
        )
    }

    @test()
    protected static async disablesZoomOnPinch() {
        this.render()

        assert.isFalse(
            lastFakeReactFlowProps?.zoomOnPinch as boolean,
            'Should set zoomOnPinch to false on ReactFlow!'
        )
    }

    @test()
    protected static async disablesZoomOnScroll() {
        this.render()

        assert.isFalse(
            lastFakeReactFlowProps?.zoomOnScroll as boolean,
            'Should set zoomOnScroll to false on ReactFlow!'
        )
    }

    @test()
    protected static async unhighlightsNodeColorOnMouseLeaveToOriginalColor() {
        const renderedNode = this.renderAndFireMouseEnter()

        act(() => {
            fireEvent.mouseLeave(renderedNode)
        })

        const style = window.getComputedStyle(renderedNode)

        assert.isEqual(
            style.color,
            'rgb(0, 0, 0)',
            'Should set node color to black on mouse leave!'
        )

        assert.isEqual(
            style.borderColor,
            'black',
            'Should set node borderColor to black on mouse leave!'
        )
    }

    @test()
    protected static async updatesNodesWhenInitialNodesChange() {
        this.rerender()

        const renderedNodes = screen.queryAllByTestId(/rf__node-\d/)

        assert.isEqual(
            renderedNodes.length,
            2,
            'Should render two nodes on screen after rerender!'
        )
    }

    @test()
    protected static async updatesEdgesWhenInitialEdgesChange() {
        this.rerender(true)

        const renderedEdges = screen.queryAllByTestId(/^rf__edge-/)

        assert.isEqual(
            renderedEdges.length,
            2,
            'Should render two edges on screen after rerender!'
        )
    }

    @test()
    protected static async doesNotUseOnNodeMouseEnterOnMidlineNodes() {
        const { midlineTop, midlineBottom } = this.renderWithMidlineNodes()

        act(() => {
            fireEvent.mouseEnter(midlineTop)
            fireEvent.mouseEnter(midlineBottom)
        })

        assert.isFalse(
            this.called.onNodeMouseEnter,
            'Should not call onNodeMouseEnter for midline nodes!'
        )
    }

    @test()
    protected static async doesNotUseOnNodeMouseLeaveOnMidlineNodes() {
        const { midlineTop, midlineBottom } = this.renderWithMidlineNodes()

        act(() => {
            fireEvent.mouseLeave(midlineTop)
            fireEvent.mouseLeave(midlineBottom)
        })

        assert.isFalse(
            this.called.onNodeMouseLeave,
            'Should not call onNodeMouseLeave for midline nodes!'
        )
    }

    @test()
    protected static async highlightsConnectedNodesOnMouseEnter() {
        this.renderThreeNodesFireMouseEnter()

        const node2 = screen.getByTestId('rf__node-2')
        const node3 = screen.getByTestId('rf__node-3')

        const style2 = window.getComputedStyle(node2)
        const style3 = window.getComputedStyle(node3)

        assert.isTrue(
            style2.color === this.highlightRgbColor &&
                style3.color === this.highlightRgbColor &&
                style2.borderColor === this.highlightStrColor &&
                style3.borderColor === this.highlightStrColor,
            'Should highlight connected nodes color on mouse enter!'
        )
    }

    @test.skip('No edge data-testid in test env')
    protected static async highlightsConnectedEdgesOnMouseEnter() {
        this.renderThreeNodesFireMouseEnter()

        const edges = screen.getAllByTestId(/^rf__edge/)

        const style1 = window.getComputedStyle(edges[0])
        const style2 = window.getComputedStyle(edges[1])

        assert.isTrue(
            style1.stroke === this.highlightRgbColor &&
                style2.stroke === this.highlightRgbColor,
            `Should highlight connected edges color on mouse enter!\n\nstyle1.stroke: ${style1.stroke}\n\nstyle2.stroke:${style2.stroke}`
        )
    }

    @test()
    protected static async highlightsTracedNodesWithTheirFullNames() {
        this.renderTraced()

        const { label, style } = this.lastNode('1').data

        assert.isEqualDeep(
            { label, color: style.color, opacity: style.opacity },
            {
                label: 'Node 1',
                color: this.highlightStrColor,
                opacity: undefined,
            },
            'Did not highlight a traced node!'
        )
    }

    @test()
    protected static async fadesUnreachableNodes() {
        this.renderTraced()

        assert.isEqual(
            this.lastNode('3').data.style.opacity,
            this.fadedOpacity,
            'Did not fade an unreachable node!'
        )
    }

    @test()
    protected static async leavesReachableNodesOffTheTraceAsTheyWere() {
        this.renderLocked()

        const { label, style } = this.lastNode('4').data

        assert.isEqualDeep(
            { label, color: style.color, opacity: style.opacity },
            { label: 'N4', color: 'black', opacity: undefined },
            'Changed a reachable node that is not traced!'
        )
    }

    @test()
    protected static async highlightsAHoveredReachableEdge() {
        this.renderLocked()
        this.hoverTracedEdge('2-4')

        assert.isEqual(
            this.lastEdge('2-4').style.stroke,
            this.highlightStrColor,
            'Did not highlight a hovered reachable edge!'
        )
    }

    @test()
    protected static async highlightsNoHoveredUnreachableEdge() {
        this.renderTraced()
        this.hoverTracedEdge('2-3')

        assert.isEqual(
            this.lastEdge('2-3').style.stroke,
            'black',
            'Highlighted an unreachable edge!'
        )
    }

    @test()
    protected static async dimsReachableNodesOffTheTraceWhileTracing() {
        this.renderTraced()

        assert.isEqual(
            this.lastNode('4').data.style.opacity,
            this.dimmedOpacity,
            'Did not dim a reachable node off the trace!'
        )
    }

    @test()
    protected static async dimsNothingReachableWhileOnlyLocked() {
        this.renderLocked()

        assert.isEqualDeep(
            [
                ...['1', '2', '4'].map(
                    (id) => this.lastNode(id).data.style.opacity
                ),
                ...['1-2', '2-4'].map((id) => this.lastEdge(id).style.opacity),
            ],
            [undefined, undefined, undefined, undefined, undefined],
            'Dimmed something reachable before tracing!'
        )
    }

    @test()
    protected static async dimsAllButTheEndsOfAHoveredReachableEdge() {
        this.renderLocked()
        this.hoverTracedEdge('2-4')

        assert.isEqualDeep(
            [
                ...['1', '2', '4'].map(
                    (id) => this.lastNode(id).data.style.opacity
                ),
                ...['1-2', '2-4'].map((id) => this.lastEdge(id).style.opacity),
            ],
            [undefined, undefined, undefined, this.dimmedOpacity, undefined],
            'Did not dim all but the hovered edge and its ends!'
        )
    }

    @test()
    protected static async dimsNothingForAHoveredUnreachableEdge() {
        this.renderLocked()
        this.hoverTracedEdge('2-3')

        assert.isUndefined(
            this.lastEdge('2-4').style.opacity,
            'Dimmed a reachable edge for an unreachable one!'
        )
    }

    @test()
    protected static async reportsNoHoverOfAnUnreachableEdge() {
        const reported = this.reportHoversOf('2-3')
        assert.isEqualDeep(reported, [], 'Reported an unreachable edge!')
    }

    @test()
    protected static async reportsTheHoverOfAReachableEdge() {
        const reported = this.reportHoversOf('2-4')
        assert.isEqualDeep(reported, ['2-4'], 'Did not report an edge!')
    }

    @test()
    protected static async drawsUnreachableEdgesBehindReachableOnes() {
        this.renderTraced()

        assert.isEqualDeep(
            ['1-2', '2-3', '2-4'].map(
                (id) => (this.lastEdge(id) as Edge).zIndex
            ),
            [undefined, -1, undefined],
            'Did not draw unreachable edges behind reachable ones!'
        )
    }

    @test()
    protected static async restoresTheOrderOfEdgesWhenNoLongerTraced() {
        const { rerender } = this.renderTraced()
        act(() => rerender(this.tracedElement({ isTraced: false })))

        assert.isUndefined(
            (this.lastEdge('2-3') as Edge).zIndex,
            'Did not restore the order of edges!'
        )
    }

    @test()
    protected static async highlightsTracedEdgesAndFadesUnreachableOnes() {
        this.renderTraced()

        const styles = this.lastEdges.map(({ style }) => [
            style.stroke,
            style.opacity,
        ])

        assert.isEqualDeep(
            styles,
            [
                [this.highlightStrColor, undefined],
                ['black', this.fadedOpacity],
                ['black', 0],
                ['black', this.dimmedOpacity],
            ],
            'Did not style edges by the trace!'
        )
    }

    @test()
    protected static async keepsTheTraceWhileAnotherNodeIsHovered() {
        this.renderTraced()

        act(() => {
            lastFakeReactFlowProps?.onNodeMouseEnter?.(
                {} as React.MouseEvent,
                { id: '3', data: {} } as any
            )
        })

        assert.isEqual(
            this.lastNode('3').data.label,
            'N3',
            'Hovering changed what is traced!'
        )
    }

    @test()
    protected static async restoresTheGraphWhenNoLongerTraced() {
        const { rerender } = this.renderTraced()
        act(() => rerender(this.tracedElement({ isTraced: false })))

        assert.isEqualDeep(
            [
                this.lastNode('1').data.style.color,
                this.lastNode('3').data.style.opacity,
                ...this.lastEdges.map(({ style }) => style.opacity),
            ],
            ['black', undefined, undefined, undefined, 0, undefined],
            'Did not restore the graph!'
        )
    }

    @test()
    protected static async keepsTheTraceWhenTheGraphChanges() {
        const { rerender } = this.renderTraced()
        act(() => rerender(this.tracedElement()))

        assert.isEqual(
            this.lastNode('1').data.style.color,
            this.highlightStrColor,
            'Lost the trace when the graph changed!'
        )
    }

    @test()
    protected static async passesPaneClicksToReactFlow() {
        const onPaneClick = () => {}

        setReactFlowComponent(FakeReactFlow)
        render(
            <GraphRenderer nodes={[]} edges={[]} onPaneClick={onPaneClick} />
        )

        assert.isEqual(
            lastFakeReactFlowProps?.onPaneClick,
            onPaneClick,
            'Did not pass pane clicks to ReactFlow!'
        )
    }

    @test()
    protected static async keepsHoveringAfterAClickWhenNotPinning() {
        setReactFlowComponent(FakeReactFlow)
        render(
            <GraphRenderer
                nodes={this.traceableNodes}
                edges={[]}
                pinsHoverOnClick={false}
            />
        )

        const event = {} as React.MouseEvent
        const node = { id: '1', data: {} } as any

        act(() => lastFakeReactFlowProps?.onNodeClick?.(event, node))
        act(() => lastFakeReactFlowProps?.onNodeMouseEnter?.(event, node))

        assert.isEqual(
            this.lastNode('1').data.label,
            'Node 1',
            'Clicking stopped hovering!'
        )
    }

    private static renderTraced() {
        setReactFlowComponent(FakeReactFlow)
        return render(this.tracedElement())
    }

    private static tracedElement({ isTraced = true } = {}) {
        return (
            <GraphRenderer
                nodes={this.traceableNodes}
                edges={this.traceableEdges}
                trace={isTraced ? this.traceOfTwo : undefined}
                reachable={isTraced ? this.reachable : undefined}
            />
        )
    }

    private static renderLocked(
        onEdgeMouseEnter?: GraphRendererProps['onEdgeMouseEnter']
    ) {
        setReactFlowComponent(FakeReactFlow)

        return render(
            <GraphRenderer
                nodes={this.traceableNodes}
                edges={this.traceableEdges}
                trace={this.traceOfLock}
                reachable={this.reachable}
                onEdgeMouseEnter={onEdgeMouseEnter}
            />
        )
    }

    private static reportHoversOf(edgeId: string) {
        const reported: string[] = []
        this.renderLocked((_, { id }) => reported.push(id))
        this.hoverTracedEdge(edgeId)

        return reported
    }

    private static readonly traceOfLock: Trace = {
        nodeIds: new Set(['1']),
        edgeIds: new Set(),
    }

    private static readonly fadedOpacity = 0.2
    private static readonly dimmedOpacity = 0.4

    private static readonly traceOfTwo: Trace = {
        nodeIds: new Set(['1', '2']),
        edgeIds: new Set(['1-2']),
    }

    private static readonly reachable: Trace = {
        nodeIds: new Set(['1', '2', '4']),
        edgeIds: new Set(['1-2', '2-4']),
    }

    private static get traceableNodes() {
        return ['1', '2', '3', '4'].map((id) => ({
            id,
            label: `Node ${id}`,
            abbreviation: `N${id}`,
            type: 'rotatableNode',
            position: { x: 0, y: 0 },
            style: {},
            data: {
                id,
                label: `N${id}`,
                sourcePosition: 'left',
                targetPosition: 'left',
                style: { color: 'black', borderColor: 'black' },
            },
        })) as unknown as EnrichedNode[]
    }

    private static get traceableEdges(): EnrichedEdge[] {
        const edge = (source: string, target: string, opacity?: number) => ({
            id: `${source}-${target}`,
            source,
            target,
            type: 'default',
            animated: true,
            style: {
                stroke: 'black',
                strokeWidth: 1,
                ...(opacity === undefined ? {} : { opacity }),
            },
        })

        return [
            edge('1', '2'),
            edge('2', '3'),
            edge('1', '3', 0),
            edge('2', '4'),
        ]
    }

    private static lastNode(id: string) {
        const nodes = lastFakeReactFlowProps?.nodes as unknown as EnrichedNode[]
        return nodes.find((node) => node.id === id)!
    }

    private static lastEdge(id: string) {
        return this.lastEdges.find((edge) => edge.id === id)!
    }

    private static hoverTracedEdge(id: string) {
        act(() => {
            lastFakeReactFlowProps?.onEdgeMouseEnter?.(
                {} as React.MouseEvent,
                this.lastEdge(id) as unknown as Edge
            )
        })
    }

    private static get lastEdges() {
        return lastFakeReactFlowProps?.edges as unknown as EnrichedEdge[]
    }

    @test()
    protected static async highlightSwapsAbbreviationForLabelInNodes() {
        this.renderThreeNodesFireMouseEnter()

        const node1 = screen.getByTestId('rf__node-1')
        const node2 = screen.getByTestId('rf__node-2')
        const node3 = screen.getByTestId('rf__node-3')

        assert.isTrue(
            node1.textContent?.includes('Node 1') &&
                node2.textContent?.includes('Node 2') &&
                node3.textContent?.includes('Node 3'),
            'Should render label when highlighted!'
        )
    }

    @test()
    protected static async unhighlightSwapsLabelForAbbreviationInNodes() {
        const renderedNode = this.renderThreeNodesFireMouseEnter()

        this.fireMouseLeave(renderedNode)

        const node1 = screen.getByTestId('rf__node-1')
        const node2 = screen.getByTestId('rf__node-2')
        const node3 = screen.getByTestId('rf__node-3')

        assert.isTrue(
            node1.textContent?.includes('N1') &&
                node2.textContent?.includes('N2') &&
                node3.textContent?.includes('N3'),
            'Should render abbreviation when not highlighted!'
        )
    }

    @test()
    protected static async fitsViewOnInitialRender() {
        this.render()

        const { onInit } = lastFakeReactFlowProps ?? {}
        assert.isFunction(onInit, 'Should pass onInit callback to ReactFlow!')

        const fakeRfInstance = new FakeReactFlowInstance()

        await this.initWith(fakeRfInstance)

        assert.isEqualDeep(
            fakeRfInstance.passedFitViewOptions,
            {
                padding: 0.2,
                minZoom: 1,
            },
            'Should pass fitView options to ReactFlow instance!'
        )
    }

    @test()
    protected static async setsDisplayNoneUntilIsLoaded() {
        const div = this.renderAndGetTopLevelDiv()

        assert.isTrue(
            div.style.visibility === 'hidden',
            'Should set "visibility: hidden" until isLoaded!'
        )

        await this.initWith(new FakeReactFlowInstance())

        assert.isTrue(
            div.style.visibility !== 'hidden',
            'Should not set "visibility: hidden" after isLoaded!'
        )
    }

    @test()
    protected static async exposesMinZoomProp() {
        const expected = Math.random()

        this.render({ minZoom: expected })

        const fake = await this.simulateRfInstance()

        assert.isEqual(
            fake.passedFitViewOptions?.minZoom,
            expected,
            'Should pass minZoom prop!'
        )
    }

    @test()
    protected static async exposesViewPaddingProp() {
        const expected = Math.random()

        this.render({ viewPadding: expected })

        const fake = await this.simulateRfInstance()

        assert.isEqual(
            fake.passedFitViewOptions?.padding,
            expected,
            'Should pass viewPadding prop!'
        )
    }

    @test()
    protected static async showsAGivenViewportWithoutFitting() {
        const viewport = { x: 10, y: 20, zoom: 1 }
        const { container } = this.render({ viewport })
        const fake = await this.simulateRfInstance()
        const div = container.querySelector('.graph-renderer') as HTMLElement

        assert.isEqualDeep(
            [
                lastFakeReactFlowProps?.viewport,
                fake.passedFitViewOptions,
                div.style.visibility,
            ],
            [viewport, undefined, ''],
            'Did not show a given viewport without fitting!'
        )
    }

    @test()
    protected static async letsThePageScrollOverAGivenViewport() {
        this.render({ viewport: { x: 0, y: 0, zoom: 1 } })

        assert.isEqualDeep(
            [
                lastFakeReactFlowProps?.preventScrolling,
                lastFakeReactFlowProps?.zoomOnDoubleClick,
            ],
            [false, false],
            'Did not let the page scroll over a given viewport!'
        )
    }

    @test()
    protected static async highlightsHoveredEdge() {
        this.renderHoverFirstEdge()

        assert.isEqual(
            this.renderedEdgeStroke('e1-2'),
            this.highlightStrColor,
            'Should highlight the hovered edge!'
        )
    }

    @test()
    protected static async callsOnEdgeMouseEnterWhenHighlighting() {
        this.renderHoverFirstEdge()

        assert.isTrue(
            this.called.onEdgeMouseEnter,
            'Should still call onEdgeMouseEnter when highlighting!'
        )
    }

    @test()
    protected static async restoresEdgeAfterMouseLeave() {
        this.renderHoverFirstEdge()

        act(() => {
            lastFakeReactFlowProps?.onEdgeMouseLeave?.(
                {} as React.MouseEvent,
                this.edgesLengthOne[0] as unknown as Edge
            )
        })

        assert.isEqual(
            this.renderedEdgeStroke('e1-2'),
            'black',
            'Should restore the edge after mouse leave!'
        )
    }

    @test()
    protected static async highlightsNodesOfAGraphThatReplacedTheFirst() {
        const { rerender } = this.render({ useFakeReactFlow: false })

        rerender(
            <ReactFlowProvider>
                <GraphRenderer
                    nodes={[
                        this.generateEnrichedNode('7'),
                        this.generateEnrichedNode('8'),
                        this.generateEnrichedNode('9'),
                    ]}
                    edges={[this.generateFakeEdge('e7-8')]}
                />
            </ReactFlowProvider>
        )

        act(() => {
            fireEvent.mouseEnter(screen.getByTestId('rf__node-7'))
        })

        assert.isEqualDeep(
            ['rf__node-8', 'rf__node-9'].map(
                (testId) =>
                    window.getComputedStyle(screen.getByTestId(testId)).color
            ),
            [this.highlightRgbColor, 'rgb(0, 0, 0)'],
            'Should highlight nodes of a graph that replaced the first!'
        )
    }

    @test()
    protected static async keepsNodesThatReplaceTheGraphWhileANodeIsHovered() {
        const first = [
            this.generateEnrichedNode('1'),
            this.generateEnrichedNode('2'),
        ]
        const replaced = [...first, this.generateEnrichedNode('9')]

        const Harness: React.FC = () => {
            const [nodes, setNodes] = useState(first)

            return (
                <GraphRenderer
                    nodes={nodes}
                    edges={[this.generateFakeEdge('e1-2')]}
                    onNodeMouseEnter={() => setNodes(replaced)}
                />
            )
        }

        setReactFlowComponent(ReactFlow)
        this.renderWithProvider(<Harness />)

        act(() => {
            fireEvent.mouseEnter(screen.getByTestId('rf__node-1'))
        })

        assert.isTrue(
            screen.queryByTestId('rf__node-9') !== null,
            'Did not keep nodes that replaced the graph while a node was hovered!'
        )
    }

    @test()
    protected static async reportsHoverOnADecorationWithoutHighlighting() {
        const decoration = this.generateEnrichedNode('1')
        decoration.data.isDecoration = true

        this.render({
            useFakeReactFlow: false,
            nodes: [decoration, this.generateEnrichedNode('2')],
            edges: [this.generateFakeEdge('e1-2')],
        })

        act(() => {
            fireEvent.mouseEnter(screen.getByTestId('rf__node-1'))
        })

        assert.isEqualDeep(
            {
                reported: this.called.onNodeMouseEnter,
                colors: ['rf__node-1', 'rf__node-2'].map(
                    (testId) =>
                        window.getComputedStyle(screen.getByTestId(testId))
                            .color
                ),
            },
            { reported: true, colors: ['rgb(0, 0, 0)', 'rgb(0, 0, 0)'] },
            'Did not report hover on a decoration without highlighting!'
        )
    }

    @test()
    protected static async keepsMeasuredNodeSizesWhenTheGraphIsReplaced() {
        const { rerender } = this.render()

        act(() => {
            lastFakeReactFlowProps?.onNodesChange?.([
                {
                    type: 'dimensions',
                    id: '1',
                    dimensions: { width: 10, height: 20 },
                },
            ])
        })
        rerender(
            <ReactFlowProvider>
                <GraphRenderer
                    nodes={[this.generateEnrichedNode('1')]}
                    edges={this.edgesLengthOne}
                />
            </ReactFlowProvider>
        )

        assert.isEqualDeep(
            lastFakeReactFlowProps?.nodes?.[0].measured,
            { width: 10, height: 20 },
            'Did not keep measured node sizes when the graph was replaced!'
        )
    }

    private static renderHoverFirstEdge() {
        this.render()

        const firstEdge = this.edgesLengthOne[0]
        this.hoverEdge(firstEdge)
    }

    @test()
    protected static async doesNotHighlightInvisibleEdgeOnHover() {
        this.render({ edges: [this.invisibleEdge] })

        this.hoverEdge(this.invisibleEdge)

        assert.isEqual(
            this.renderedEdgeStroke('e1-2'),
            'black',
            'Highlighted an invisible edge on hover!'
        )
    }

    @test()
    protected static async doesNotCallEdgeHoverCallbacksForInvisibleEdge() {
        this.render({ edges: [this.invisibleEdge] })

        this.hoverEdge(this.invisibleEdge)
        this.leaveEdge(this.invisibleEdge)

        assert.isFalse(
            this.called.onEdgeMouseEnter || this.called.onEdgeMouseLeave,
            'Called edge hover callbacks for an invisible edge!'
        )
    }

    private static get invisibleEdge() {
        const edge = this.generateFakeEdge()
        return { ...edge, style: { ...edge.style, opacity: 0 } }
    }

    @test()
    protected static async keepsMeasuredNodeSizesWhenHighlighting() {
        this.render()

        act(() => {
            lastFakeReactFlowProps?.onNodesChange?.([
                {
                    type: 'dimensions',
                    id: '1',
                    dimensions: { width: 10, height: 20 },
                },
            ])
        })
        this.hoverEdge(this.edgesLengthOne[0])

        assert.isEqualDeep(
            lastFakeReactFlowProps?.nodes?.[0].measured,
            { width: 10, height: 20 },
            'Did not keep measured node sizes when highlighting!'
        )
    }

    private static hoverEdge(edge: EnrichedEdge) {
        act(() => {
            lastFakeReactFlowProps?.onEdgeMouseEnter?.(
                {} as React.MouseEvent,
                edge as unknown as Edge
            )
        })
    }

    private static leaveEdge(edge: EnrichedEdge) {
        act(() => {
            lastFakeReactFlowProps?.onEdgeMouseLeave?.(
                {} as React.MouseEvent,
                edge as unknown as Edge
            )
        })
    }

    private static renderedEdgeStroke(edgeId: string) {
        return (
            lastFakeReactFlowProps?.edges?.find(({ id }) => id === edgeId)
                ?.style as { stroke?: string } | undefined
        )?.stroke
    }

    private static createRenderer() {
        return this.createElement(GraphRenderer)
    }

    private static renderAndGetReactFlow() {
        const div = this.renderAndGetTopLevelDiv()
        return div.querySelector('.react-flow')
    }

    private static renderAndGetControls(options?: RenderOptions) {
        const div = this.renderAndGetTopLevelDiv(options)
        return div.querySelector('.react-flow__controls')
    }

    private static renderAndGetTopLevelDiv(options?: RenderOptions) {
        const { getByTestId } = this.render(options)
        return getByTestId('graph-renderer')
    }

    private static renderThreeNodesFireMouseEnter() {
        const nodes = [
            this.generateEnrichedNode('1'),
            this.generateEnrichedNode('2'),
            this.generateEnrichedNode('3'),
        ]

        const edges = [
            this.generateFakeEdge('e1-2'),
            this.generateFakeEdge('e3-1'),
        ]

        return this.renderAndFireMouseEnter(nodes, edges)
    }

    private static renderFireMouseEnterAndGetStyle() {
        const renderedNode = this.renderAndFireMouseEnter()
        return window.getComputedStyle(renderedNode)
    }

    private static renderAndFireMouseEnter(
        nodes?: EnrichedNode[],
        edges?: EnrichedEdge[]
    ) {
        this.render({ useFakeReactFlow: false, nodes, edges })

        const renderedNode = screen.getByTestId('rf__node-1')

        act(() => {
            fireEvent.mouseEnter(renderedNode)
        })

        return renderedNode
    }

    private static renderWithMidlineNodes() {
        this.generateMidlineNodes()

        setReactFlowComponent(ReactFlow)

        this.renderWithProvider(
            <GraphRenderer
                nodes={[...this.threeFakeNodes, ...this.midlineNodes]}
                edges={this.edgesLengthOne}
                onNodeMouseEnter={this.onNodeMouseEnter}
                onNodeMouseLeave={this.onNodeMouseLeave}
            />
        )

        const midlineTop = screen.getByTestId(
            `rf__node-${this.midlineNodes[0].id}`
        )
        const midlineBottom = screen.getByTestId(
            `rf__node-${this.midlineNodes[1].id}`
        )

        return {
            midlineTop,
            midlineBottom,
        }
    }

    private static generateMidlineNodes() {
        // Undesirable coupling with LateralGraphStylizer
        const id1 = 'bottom-midline'
        const id2 = 'top-midline'

        const midlineNode1 = this.generateEnrichedNode(id1)
        const midlineNode2 = this.generateEnrichedNode(id2)

        this.midlineNodes = [midlineNode1, midlineNode2]
    }

    private static fireMouseLeave(renderedNode: HTMLElement) {
        act(() => {
            fireEvent.mouseLeave(renderedNode)
        })
    }

    private static readonly onNodeClick = () => {
        this.called.onNodeClick = true
    }

    private static readonly onNodeMouseEnter = () => {
        this.called.onNodeMouseEnter = true
    }

    private static readonly onNodeMouseLeave = () => {
        this.called.onNodeMouseLeave = true
    }

    private static readonly onEdgeClick = () => {
        this.called.onEdgeClick = true
    }

    private static readonly onEdgeMouseEnter = () => {
        this.called.onEdgeMouseEnter = true
    }

    private static readonly onEdgeMouseLeave = () => {
        this.called.onEdgeMouseLeave = true
    }

    private static readonly nodeTypes = {
        rotatableNode: RotatableNode,
        preformattedNode: PreformattedNode,
    }

    private static nodesLengthOne: EnrichedNode[] = [
        this.generateEnrichedNode(),
    ]

    private static nodesLengthTwo: EnrichedNode[] = [
        this.generateEnrichedNode(),
        this.generateEnrichedNode('2'),
    ]

    private static generateFakeEdge(edgeId = 'e1-2') {
        const [source, target] = edgeId.replace(/^e/, '').split('-')

        return {
            id: edgeId,
            source,
            target,
            style: {
                stroke: 'black',
            },
        } as EnrichedEdge
    }

    private static edgesLengthOne: EnrichedEdge[] = [this.generateFakeEdge()]

    private static edgesLengthTwo: EnrichedEdge[] = [
        this.generateFakeEdge(),
        this.generateFakeEdge('e2-1'),
    ]

    private static async simulateRfInstance() {
        const fake = new FakeReactFlowInstance()

        await this.initWith(fake)

        return fake
    }

    private static async initWith(instance: FakeReactFlowInstance) {
        act(() => {
            lastFakeReactFlowProps?.onInit?.(
                instance as unknown as ReactFlowInstance
            )
        })

        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0))
        })
    }

    private static render(options?: RenderOptions) {
        const {
            useFakeReactFlow = true,
            nodes,
            edges,
            minZoom,
            viewPadding,
            viewport,
            showControls,
        } = options ?? {}

        const reactflow = useFakeReactFlow ? FakeReactFlow : ReactFlow

        setReactFlowComponent(reactflow)

        return this.renderWithProvider(
            <GraphRenderer
                nodes={nodes ?? this.nodesLengthOne}
                edges={edges ?? this.edgesLengthOne}
                onNodeClick={this.onNodeClick}
                onNodeMouseEnter={this.onNodeMouseEnter}
                onNodeMouseLeave={this.onNodeMouseLeave}
                onEdgeClick={this.onEdgeClick}
                onEdgeMouseEnter={this.onEdgeMouseEnter}
                onEdgeMouseLeave={this.onEdgeMouseLeave}
                minZoom={minZoom}
                viewPadding={viewPadding}
                viewport={viewport}
                showControls={showControls}
            />
        )
    }

    private static rerender(
        useFakeReactFlow = false,
        nodes?: EnrichedNode[],
        edges?: EnrichedEdge[]
    ) {
        const { rerender } = this.render({ useFakeReactFlow, nodes, edges })

        rerender?.(
            <ReactFlowProvider>
                <GraphRenderer
                    nodes={nodes ?? this.nodesLengthTwo}
                    edges={edges ?? this.edgesLengthTwo}
                />
            </ReactFlowProvider>
        )
    }
}

export interface RenderOptions {
    useFakeReactFlow?: boolean
    nodes?: EnrichedNode[]
    edges?: EnrichedEdge[]
    minZoom?: number
    viewPadding?: number
    viewport?: { x: number; y: number; zoom: number }
    showControls?: boolean
}

export interface WasCalledByCallbacks {
    onNodeClick: boolean
    onNodeMouseEnter: boolean
    onNodeMouseLeave: boolean
    onEdgeClick: boolean
    onEdgeMouseEnter: boolean
    onEdgeMouseLeave: boolean
}
