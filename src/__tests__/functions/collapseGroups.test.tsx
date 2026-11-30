import { test, assert } from '@neurodevs/node-tdd'
import {
    collapseEdges,
    collapseNodes,
    collapseTrace,
    drawnIdsOf,
    linksToMembers,
} from '../../functions/collapseGroups.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class CollapseGroupsTest extends AbstractPackageTest {
    @test()
    protected static async replacesAGroupWithOneNodeWhereItStarted() {
        assert.isEqualDeep(
            this.collapsed.nodes.map(({ id, label, group }) => [
                id,
                label,
                group,
            ]),
            [
                ['ct', 'ct', 'Skin'],
                ['collapsed-Relays', 'Relays (2)', 'Relays'],
                ['vmpo', 'vmpo', undefined],
            ],
            'Did not replace a group with one node where it started!'
        )
    }

    @test()
    protected static async keepsGroupsOfOneOrNone() {
        const { nodes, memberIds } = collapseNodes(this.nodes, ['Skin', 'None'])

        assert.isEqualDeep(
            [nodes, memberIds.size],
            [this.nodes, 0],
            'Did not keep groups of one or none!'
        )
    }

    @test()
    protected static async listsItsMembersOnEachSide() {
        assert.isEqualDeep(
            [...this.collapsed.memberIds],
            [
                ['collapsed-Relays-left', ['sp-left', 'gr-left']],
                ['collapsed-Relays-right', ['sp-right', 'gr-right']],
            ],
            'Did not list its members on each side!'
        )
    }

    @test()
    protected static async addsNoOpacityToACollapsedNode() {
        assert.isFalse(
            'opacity' in this.collapsed.nodes[1],
            'Added an opacity to a collapsed node!'
        )
    }

    @test()
    protected static async takesTheBrightestOpacityOnEachSide() {
        const opacities = [{ left: 0.25, right: 0.5 }, 0.3]
        const nodes = this.nodes.map((node, idx) =>
            node.group === 'Relays'
                ? { ...node, opacity: opacities[idx - 1] }
                : node
        )

        assert.isEqualDeep(
            collapseNodes(nodes, ['Relays']).nodes[1].opacity,
            { left: 0.3, right: 0.5 },
            'Did not take the brightest opacity on each side!'
        )
    }

    @test()
    protected static async mergesConnectionsBetweenTheSameNodes() {
        assert.isEqualDeep(
            this.drawnEdges.map(({ id, mergedEdgeIds }) => [id, mergedEdgeIds]),
            [
                [
                    'merged-ct-left>collapsed-Relays-left',
                    ['ct-left>sp-left', 'ct-left>gr-left'],
                ],
                [
                    'merged-collapsed-Relays-left>vmpo-right',
                    ['sp-left>vmpo-right'],
                ],
                ['ct-left>vmpo-right', undefined],
            ],
            'Did not merge connections between the same nodes!'
        )
    }

    @test()
    protected static async dropsInvisibleConnectionsOnlyWhenMerging() {
        const edges = this.edges.map((edge) => ({
            ...edge,
            style: { opacity: 0 },
        }))

        assert.isEqualDeep(
            collapseEdges(edges, this.drawnIds).map(({ id }) => id),
            ['ct-left>vmpo-right'],
            'Did not drop invisible connections only when merging!'
        )
    }

    @test()
    protected static async tracesOnlyWhatItsStructuresDo() {
        const trace = {
            nodeIds: new Set(['ct-left', 'gr-left']),
            edgeIds: new Set(['ct-left>gr-left']),
        }

        const drawn = collapseTrace(trace, this.drawnEdges, this.drawnIds)

        assert.isEqualDeep(
            [[...drawn.nodeIds], [...drawn.edgeIds]],
            [
                ['ct-left', 'collapsed-Relays-left'],
                ['merged-ct-left>collapsed-Relays-left'],
            ],
            'Did not trace only what its structures do!'
        )
    }

    @test()
    protected static async linksACollapsedNodeBothWaysToItsMembers() {
        const links = linksToMembers(
            ['collapsed-Relays-left', 'ct-left'],
            this.collapsed.memberIds
        )

        assert.isEqualDeep(
            links.map(({ source, target }) => [source, target]),
            [
                ['collapsed-Relays-left', 'sp-left'],
                ['sp-left', 'collapsed-Relays-left'],
                ['collapsed-Relays-left', 'gr-left'],
                ['gr-left', 'collapsed-Relays-left'],
            ],
            'Did not link a collapsed node both ways to its members!'
        )
    }

    private static get collapsed() {
        return collapseNodes(this.nodes, ['Relays'])
    }

    private static get drawnIds() {
        return drawnIdsOf(this.collapsed.memberIds)
    }

    private static get drawnEdges() {
        return collapseEdges(this.edges, this.drawnIds)
    }

    private static get nodes() {
        const node = (id: string, group?: string) => ({
            id,
            label: id,
            abbreviation: id,
            group,
        })

        return [
            node('ct', 'Skin'),
            node('sp', 'Relays'),
            node('gr', 'Relays'),
            node('vmpo'),
        ]
    }

    private static get edges() {
        return [
            ['ct-left', 'sp-left'],
            ['ct-left', 'gr-left'],
            ['sp-left', 'gr-left'],
            ['sp-left', 'vmpo-right'],
            ['ct-left', 'vmpo-right'],
        ].map(([source, target]) => ({
            id: `${source}>${target}`,
            source,
            target,
            style: {},
            mergedEdgeIds: undefined as string[] | undefined,
        }))
    }
}
