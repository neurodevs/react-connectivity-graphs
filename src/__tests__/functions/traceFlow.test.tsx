import { test, assert } from '@neurodevs/node-tdd'
import {
    traceBetween,
    traceThrough,
    TraceableEdge,
} from '../../functions/traceFlow.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class TraceFlowTest extends AbstractPackageTest {
    @test()
    protected static async followsAStartThroughToItsEnd() {
        this.assertTraces(
            this.touch,
            ['ct'],
            ['ct', 'drg', 'spl', 'vmpo', 'idfp']
        )
    }

    @test()
    protected static async followsOnlyTheStreamOfItsStart() {
        this.assertTraces(this.touch, ['ab'], ['ab', 'drg', 'cu', 'vpl', 'ig'])
    }

    @test()
    protected static async tracesBothWaysFromAMiddleStructure() {
        this.assertTraces(
            this.touch,
            ['vmpo'],
            ['ct', 'drg', 'spl', 'vmpo', 'idfp']
        )
    }

    @test()
    protected static async followsEveryStreamOfASharedStructure() {
        this.assertTraces(
            this.touch,
            ['drg'],
            ['ab', 'ct', 'cu', 'drg', 'idfp', 'ig', 'spl', 'vmpo', 'vpl']
        )
    }

    @test()
    protected static async leavesOutOtherBranchesIntoALaterStructure() {
        this.assertTraces(
            this.edgesOf('a>b', 'x>b', 'b>c'),
            ['a'],
            ['a', 'b', 'c']
        )
    }

    @test()
    protected static async tracesOnlyBetweenTwoPickedStructures() {
        this.assertTraces(this.touch, ['ct', 'spl'], ['ct', 'drg', 'spl'])
    }

    @test()
    protected static async tracesBetweenStructuresPickedInEitherOrder() {
        this.assertTraces(this.touch, ['spl', 'ct'], ['ct', 'drg', 'spl'])
    }

    @test()
    protected static async tracesEveryRouteBetweenTwoStructures() {
        this.assertTraces(
            this.edgesOf('a>b', 'a>c', 'b>d', 'c>d', 'c>e', 'd>f'),
            ['a', 'd'],
            ['a', 'b', 'c', 'd']
        )
    }

    @test()
    protected static async leavesDetoursThatReturnOutOfTheWayBetween() {
        this.assertTraces(
            this.edgesOf('a>b', 'b>x', 'x>b', 'b>c'),
            ['a', 'c'],
            ['a', 'b', 'c']
        )
    }

    @test()
    protected static async tracesOnlyTheConnectionsOfTheTracedStream() {
        const edges = [
            this.edgeOf('a', 'g', 'one'),
            this.edgeOf('b', 'g', 'two'),
            { ...this.edgeOf('g', 'n', 'one'), id: 'first' },
            { ...this.edgeOf('g', 'n', 'two'), id: 'second' },
            this.edgeOf('n', 'end'),
        ]

        assert.isEqualDeep(
            [...traceThrough(edges, 'a').edgeIds],
            ['a>g', 'first', 'n>end'],
            'Did not trace only the connections of its stream!'
        )
    }

    @test()
    protected static async tracesConnectionsThatCarryTheTracedStreamAmongOthers() {
        const edges = [
            { ...this.streamedEdge('a', 'relay', 'x') },
            { ...this.streamedEdge('b', 'relay', 'z') },
            { ...this.streamedEdge('relay', 'end', ['x', 'y']) },
        ]

        assert.isEqualDeep(
            [
                [...traceThrough(edges, 'a').nodeIds],
                [...traceThrough(edges, 'b').nodeIds],
            ],
            [
                ['a', 'relay', 'end'],
                ['b', 'relay'],
            ],
            'Did not trace connections that carry the stream among others!'
        )
    }

    private static streamedEdge(
        source: string,
        target: string,
        stream: string | string[]
    ) {
        return { id: `${source}-${target}`, source, target, stream, style: {} }
    }

    @test()
    protected static async endsWhereALoopReturns() {
        this.assertTraces(
            this.edgesOf('a>b', 'b>c', 'c>a'),
            ['a'],
            ['a', 'b', 'c']
        )
    }

    @test()
    protected static async ignoresHiddenConnections() {
        const [first, second] = this.edgesOf('a>b', 'b>c')

        this.assertTraces(
            [first, { ...second, style: { opacity: 0 } }],
            ['a'],
            ['a', 'b']
        )
    }

    @test()
    protected static async tracesBothWaysAroundALoop() {
        this.assertTraces(
            this.edgesOf('a>b', 'b>a', 'b>c'),
            ['a', 'b'],
            ['a', 'b'],
            ['a>b', 'b>a']
        )
    }

    @test()
    protected static async tracesNothingBetweenStructuresThatNeverMeet() {
        this.assertTraces(this.touch, ['ct', 'ig'], [])
    }

    private static assertTraces(
        edges: TraceableEdge[],
        [first, second]: string[],
        nodeIds: string[],
        edgeIds?: string[]
    ) {
        const trace = second
            ? traceBetween(edges, first, second)
            : traceThrough(edges, first)

        assert.isEqualDeep(
            [...trace.nodeIds].sort(),
            [...nodeIds].sort(),
            'Did not trace the expected structures!'
        )

        if (edgeIds) {
            assert.isEqualDeep(
                [...trace.edgeIds],
                edgeIds,
                'Did not trace the expected connections!'
            )
        }
    }

    private static edgesOf(...pairs: string[]) {
        return pairs.map((pair) => {
            const [source, target] = pair.split('>')
            return this.edgeOf(source, target)
        })
    }

    private static edgeOf(
        source: string,
        target: string,
        stream?: string
    ): TraceableEdge {
        return { id: `${source}>${target}`, source, target, stream, style: {} }
    }

    private static get touch() {
        return [
            this.edgeOf('ct', 'drg', 'C-tactile'),
            this.edgeOf('ab', 'drg', 'Aβ'),
            this.edgeOf('drg', 'spl', 'C-tactile'),
            this.edgeOf('drg', 'cu', 'Aβ'),
            this.edgeOf('spl', 'vmpo', 'C-tactile'),
            this.edgeOf('cu', 'vpl', 'Aβ'),
            this.edgeOf('vmpo', 'idfp'),
            this.edgeOf('vpl', 'ig'),
        ]
    }
}
