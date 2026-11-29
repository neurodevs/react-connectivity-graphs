import { test, assert } from '@neurodevs/node-tdd'

import layoutLateralFlow, {
    LateralFlowLayout,
    LayoutNode,
    nodeHeightPx,
    nodeWidthPx,
    Place,
} from '../../functions/layoutLateralFlow.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class LayoutLateralFlowTest extends AbstractPackageTest {
    @test()
    protected static async keepsEveryLabelInsideTheGraph() {
        const overflowing = this.cases.filter(({ nodes, layout }) =>
            [
                ...this.labelsOf(nodes, layout).flatMap(([place, heightPx]) =>
                    this.corners(place, heightPx)
                ),
                ...layout.nodes.flatMap((place, idx) =>
                    this.textCorners(
                        place,
                        nodes[idx].fullNameHeightPx,
                        nodes[idx].nameWidthPx
                    )
                ),
            ].some(
                ({ x, y }) =>
                    x > layout.widthPx / 2 || Math.abs(y) > layout.heightPx / 2
            )
        )

        this.assertNone(overflowing, 'Did not keep every label inside!')
    }

    @test()
    protected static async keepsTheMidlineInsideTheGraph() {
        const overflowing = this.cases.filter(
            ({ layout }) =>
                layout.midlineY + nodeHeightPx / 2 > layout.heightPx / 2 ||
                layout.midlineY <= 0
        )

        this.assertNone(overflowing, 'Did not keep the midline inside!')
    }

    @test()
    protected static async placesEveryNodeAndGroup() {
        const missing = this.cases.filter(
            ({ nodes, layout }) =>
                layout.nodes.length !== nodes.length ||
                (nodes.length > 0 && layout.groups.length === 0)
        )

        this.assertNone(missing, 'Did not place every node and group!')
    }

    @test()
    protected static async keepsGroupNamesClearOfDividers() {
        const overlapping = this.cases.filter(
            ({ nodes, layout }) => !this.namesClearDividers(nodes, layout)
        )

        this.assertNone(overlapping, 'Did not keep names clear of dividers!')
    }

    @test()
    protected static async keepsGroupNamesFromOverlapping() {
        const overlapping = this.cases.filter(({ nodes, layout }) => {
            const boxes = layout.groups.map(({ first, name }) =>
                this.corners(name, nodes[first].groupNameHeightPx)
            )

            return boxes
                .slice(1)
                .some((box, idx) => this.overlap(box, boxes[idx]))
        })

        this.assertNone(overlapping, 'Did not keep names from overlapping!')
    }

    @test()
    protected static async keepsGroupNamesOnTheirSideOfTheMidline() {
        const crossing = this.cases.filter(({ nodes, layout }) =>
            layout.groups.some(
                ({ group, first, name }) =>
                    group &&
                    this.corners(name, nodes[first].groupNameHeightPx).some(
                        ({ x }) => x < 0
                    )
            )
        )

        this.assertNone(crossing, 'Did not keep names on their side!')
    }

    @test()
    protected static async givesNodesRoomForTheirNames() {
        const crowded = this.cases.filter(({ nodes, layout }) =>
            layout.nodes.slice(1).some((place, idx) => {
                const a = this.ringPoint(layout.nodes[idx])
                const b = this.ringPoint(place)
                const needed =
                    (Math.max(nodeHeightPx, nodes[idx].nameHeightPx) +
                        Math.max(nodeHeightPx, nodes[idx + 1].nameHeightPx)) /
                    2

                return Math.hypot(a.x - b.x, a.y - b.y) < needed * 0.95
            })
        )

        this.assertNone(crowded, 'Did not give nodes room for their names!')
    }

    @test()
    protected static async keepsHoveredNamesFromOverlapping() {
        const overlapping = this.cases.filter(({ nodes, layout }) => {
            const boxes = layout.nodes.map((place, idx) =>
                this.textCorners(
                    place,
                    Math.max(
                        nodes[idx].nameHeightPx,
                        nodes[idx].fullNameHeightPx
                    ),
                    nodes[idx].nameWidthPx
                )
            )

            return boxes
                .slice(1)
                .some((box, idx) => this.overlap(box, boxes[idx]))
        })

        this.assertNone(overlapping, 'Did not keep hovered names apart!')
    }

    @test()
    protected static async keepsHoveredNamesOnTheirSideOfTheMidline() {
        const crossing = this.cases.filter(({ nodes, layout }) =>
            layout.nodes.some((place, idx) =>
                this.textCorners(
                    place,
                    nodes[idx].fullNameHeightPx,
                    nodes[idx].nameWidthPx
                ).some(({ x }) => x < 0)
            )
        )

        this.assertNone(crossing, 'Did not keep hovered names on their side!')
    }

    @test()
    protected static async fitsTheAvailableWidthWhenItCan() {
        const tooWide = this.cases.filter(
            ({ availableWidthPx, layout }) =>
                availableWidthPx >= 800 && layout.widthPx > availableWidthPx
        )

        this.assertNone(tooWide, 'Did not fit the available width!')
    }

    @test()
    protected static async fitsNarrowScreens() {
        const widths = [320, 362, 400, 440].map((availableWidthPx) => [
            availableWidthPx,
            this.layout(this.plain(5), availableWidthPx).widthPx,
        ])

        assert.isEqualDeep(
            widths.filter(([available, width]) => width > available),
            [],
            'Did not fit narrow screens!'
        )
    }

    @test()
    protected static async movesColumnsCloserOnlyAsFarAsItMust() {
        const gaps = [320, 362, 456, 640].map(
            (width) => this.layout(this.plain(5), width).halfGapPx
        )

        assert.isEqualDeep(
            gaps,
            [28, 49, 88, 180],
            'Did not move columns closer only as far as it must!'
        )
    }

    @test()
    protected static async keepsColumnsApartOnTheNarrowestScreens() {
        const { halfGapPx } = this.layout(this.plain(5), 100)

        assert.isEqual(
            halfGapPx,
            24,
            'Did not keep columns apart on the narrowest screens!'
        )
    }

    @test()
    protected static async growsTallerWithoutGrowingWider() {
        const sizes = [30, 60, 120].map((count) =>
            this.layout(this.plain(count), 800)
        )
        const [small, medium, large] = sizes

        assert.isTrue(
            large.heightPx > medium.heightPx &&
                medium.heightPx > small.heightPx &&
                sizes.every(({ widthPx }) => widthPx <= 800),
            'Did not grow taller without growing wider!'
        )
    }

    @test()
    protected static async shrinksAsNodesAreRemoved() {
        const heights = [22, 14, 6].map(
            (count) => this.layout(this.plain(count), 960).heightPx
        )

        assert.isTrue(
            heights[0] > heights[1] && heights[1] > heights[2],
            'Did not shrink as nodes were removed!'
        )
    }

    @test()
    protected static async standsNodesInStraightLevelColumns() {
        const crooked = this.cases.filter(({ layout }) => {
            const { nodes, groups, halfGapPx } = layout
            const places = [
                ...nodes,
                ...groups.flatMap(({ name, dividerBefore }) =>
                    dividerBefore ? [name, dividerBefore] : [name]
                ),
            ]

            return places.some(
                (place) =>
                    place.degrees !== 0 || this.ringPoint(place).x !== halfGapPx
            )
        })

        this.assertNone(crooked, 'Did not stand nodes in straight columns!')
    }

    @test()
    protected static async spacesNodesUniformly() {
        const uneven = this.cases.filter(({ layout }) => {
            const steps = this.stepsOf(layout)
            return steps.some((step) => Math.abs(step - steps[0]) > 0.01)
        })

        this.assertNone(uneven, 'Did not space nodes uniformly!')
    }

    @test()
    protected static async leavesASmallSpaceBetweenNodes() {
        const short = { ...this.node('A', 34.6), fullNameHeightPx: 31 }
        const steps = this.stepsOf(
            this.layout([short, { ...short, group: 'B' }, short], 960)
        )

        assert.isEqualDeep(
            steps.map((step) => Number((step - nodeHeightPx).toFixed(2))),
            [4.8, 4.8],
            'Did not leave a small space between nodes!'
        )
    }

    @test()
    protected static async stacksNodesFromTheBottomUp() {
        const { nodes } = this.layout(this.plain(5), 960)

        assert.isTrue(
            nodes.length === 5 &&
                nodes.slice(1).every(({ y }, idx) => y < nodes[idx].y),
            'Did not stack nodes from the bottom up!'
        )
    }

    @test()
    protected static async centersTheColumnsInTheGraph() {
        const { nodes } = this.layout(this.plain(5), 960)

        assert.isTrue(
            nodes.length === 5 && Math.abs(nodes[0].y + nodes[4].y) < 0.01,
            'Did not center the columns in the graph!'
        )
    }

    @test()
    protected static async keepsTheGapAsNodesAreRemoved() {
        const gaps = [60, 22, 3].map(
            (count) => this.layout(this.plain(count), 960).halfGapPx
        )

        assert.isTrue(
            gaps[0] > 0 && gaps.every((gap) => gap === gaps[0]),
            'Did not keep the gap as nodes were removed!'
        )
    }

    @test()
    protected static async drawsALoneNodeAtTheMiddleOfItsGroup() {
        const [tall, short] = [this.node('A', 120), this.node('B', 17)]
        const { nodes, groups } = this.layout([tall, short, short], 960)

        assert.isTrue(
            Math.abs(nodes[0].y - groups[0].name.y) < 0.01,
            'Did not draw a lone node at the middle of its group!'
        )
    }

    private static stepsOf({ nodes }: LateralFlowLayout) {
        return nodes.slice(1).map(({ y }, idx) => nodes[idx].y - y)
    }

    private static get cases() {
        return (this.builtCases ??= this.buildCases())
    }

    private static builtCases?: Case[]

    private static buildCases() {
        const shapes = [0, 1, 2, 3, 5, 10, 22, 60, 200].flatMap((count) => [
            this.plain(count),
            this.grouped(count, 1, 17.3),
            this.grouped(count, 2, 34.6).map((node) => ({
                ...node,
                fullNameHeightPx: 31,
                nameWidthPx: 216,
            })),
            [...this.grouped(count, 9, 17.3), this.node('End', 103.7)],
            [this.node('Start', 103.7), ...this.grouped(count, 9, 17.3)],
            this.plain(count).map((node) => ({ ...node, nameHeightPx: 69 })),
            this.grouped(count, 1, 86.4),
            this.grouped(count, 3, 69),
            this.grouped(count, 7, 34.6),
            this.grouped(count, 1, 69).map((node) => ({
                ...node,
                nameHeightPx: 52,
                fullNameHeightPx: 140,
            })),
        ])

        return shapes.flatMap((nodes) =>
            [320, 640, 960, 1600].map((availableWidthPx) => ({
                nodes,
                availableWidthPx,
                layout: this.layout(nodes, availableWidthPx),
            }))
        )
    }

    private static layout(nodes: LayoutNode[], availableWidthPx: number) {
        return layoutLateralFlow({ nodes, availableWidthPx })
    }

    private static plain(count: number) {
        return Array.from({ length: count }, () => this.node(undefined, 0))
    }

    private static grouped(count: number, size: number, heightPx: number) {
        return Array.from({ length: count }, (_, idx) =>
            this.node(`G${Math.floor(idx / size)}`, heightPx)
        )
    }

    private static node(group: string | undefined, groupNameHeightPx: number) {
        return {
            group,
            nameHeightPx: 17.3,
            fullNameHeightPx: 46,
            nameWidthPx: 128,
            groupNameHeightPx,
        }
    }

    private static labelsOf(
        nodes: LayoutNode[],
        layout: LateralFlowLayout
    ): [Place, number][] {
        return [
            ...layout.nodes.map((place, idx): [Place, number] => [
                place,
                Math.max(
                    nodeHeightPx,
                    nodes[idx].nameHeightPx,
                    nodes[idx].fullNameHeightPx
                ),
            ]),
            ...layout.groups.map(({ first, name }): [Place, number] => [
                name,
                nodes[first].groupNameHeightPx,
            ]),
            ...layout.groups.flatMap(({ dividerBefore }) =>
                dividerBefore ? [[dividerBefore, 10] as [Place, number]] : []
            ),
        ]
    }

    private static textCorners(
        place: Place,
        heightPx: number,
        widthPx: number
    ) {
        const { x, y } = this.ringPoint(place)
        const radians = (place.degrees * Math.PI) / 180
        const [cos, sin] = [Math.cos(radians), Math.sin(radians)]

        return [
            [9, -1],
            [widthPx, -1],
            [widthPx, 1],
            [9, 1],
        ].map(([out, across]) => ({
            x: x + out * cos - ((across * heightPx) / 2) * sin,
            y: y + out * sin + ((across * heightPx) / 2) * cos,
        }))
    }

    private static corners({ x, y, degrees }: Place, heightPx: number) {
        const radians = (degrees * Math.PI) / 180
        const [cos, sin] = [Math.cos(radians), Math.sin(radians)]

        return [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
        ].map(([along, across]) => {
            const u = (along * nodeWidthPx) / 2
            const v = (across * heightPx) / 2
            return { x: x + u * cos - v * sin, y: y + u * sin + v * cos }
        })
    }

    private static ringPoint({ x, y, degrees }: Place) {
        const radians = (degrees * Math.PI) / 180

        return {
            x: x - (nodeWidthPx / 2) * Math.cos(radians),
            y: y - (nodeWidthPx / 2) * Math.sin(radians),
        }
    }

    private static namesClearDividers(
        nodes: LayoutNode[],
        { groups }: LateralFlowLayout
    ) {
        const dividers = groups.flatMap(({ dividerBefore }) =>
            dividerBefore ? [this.corners(dividerBefore, 0.01)] : []
        )

        return groups.every(({ first, name }) => {
            const box = this.corners(name, nodes[first].groupNameHeightPx)
            const textOnly = box.map((corner, idx) => {
                const inner =
                    box[idx === 0 || idx === 3 ? (idx === 0 ? 1 : 2) : idx]
                const isInner = idx === 0 || idx === 3
                const share = isInner ? 8 / nodeWidthPx : 0
                return {
                    x: corner.x + (inner.x - corner.x) * share,
                    y: corner.y + (inner.y - corner.y) * share,
                }
            })
            return dividers.every((divider) => !this.overlap(textOnly, divider))
        })
    }

    private static overlap(a: Point[], b: Point[]) {
        const axes = [a, b].flatMap((box) => [
            { x: box[1].x - box[0].x, y: box[1].y - box[0].y },
            { x: box[3].x - box[0].x, y: box[3].y - box[0].y },
        ])

        return axes.every((axis) => {
            const length = Math.hypot(axis.x, axis.y) || 1
            const project = (box: Point[]) =>
                box.map(({ x, y }) => (x * axis.x + y * axis.y) / length)
            const [pa, pb] = [project(a), project(b)]

            return (
                Math.min(...pa) < Math.max(...pb) - 0.05 &&
                Math.min(...pb) < Math.max(...pa) - 0.05
            )
        })
    }

    private static assertNone(failing: Case[], message: string) {
        assert.isEqualDeep(
            failing.map(({ nodes, availableWidthPx }) => [
                nodes.length,
                nodes[0]?.groupNameHeightPx,
                availableWidthPx,
            ]),
            [],
            message
        )
    }
}

interface Point {
    x: number
    y: number
}

interface Case {
    nodes: LayoutNode[]
    availableWidthPx: number
    layout: LateralFlowLayout
}
