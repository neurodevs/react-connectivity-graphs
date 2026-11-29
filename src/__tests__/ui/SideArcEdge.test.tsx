import { test, assert } from '@neurodevs/node-tdd'
import { render } from '@testing-library/react'
import { EdgeProps, Position } from '@xyflow/react'

import SideArcEdge, { sideArcPathOf } from '../../ui/SideArcEdge.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class SideArcEdgeTest extends AbstractPackageTest {
    @test()
    protected static async runsFromSourceToTarget() {
        const path = this.pathOver(200)

        assert.isTrue(
            path.startsWith('M0,0 ') && path.endsWith(' 0,200'),
            `Did not run from source to target! Path: ${path}`
        )
    }

    @test()
    protected static async bulgesMoreForFartherStructures() {
        const bulges = [36, 100, 300, 800].map((px) => this.bulgeOver(px))

        assert.isTrue(
            bulges.slice(1).every((bulge, idx) => bulge > bulges[idx] + 5),
            `Did not bulge more for farther structures! Bulges: ${bulges}`
        )
    }

    @test()
    protected static async curvesNeighborsRatherThanDrawingThemFlat() {
        assert.isTrue(
            this.bulgeOver(36) >= 12,
            `Drew neighbors flat! Bulge: ${this.bulgeOver(36)}`
        )
    }

    @test()
    protected static async staysOnItsSideOfTheMidline() {
        const halfGapPx = this.maxReachPx / 1.1
        const farthest = [36, 500, 8000].flatMap((px) => [
            this.bulgeOver(px, true),
            this.bulgeOver(-px, true),
        ])

        assert.isTrue(
            Math.max(...farthest) > 0 && Math.max(...farthest) < halfGapPx,
            `Did not stay on its side of the midline! Bulges: ${farthest}`
        )
    }

    @test()
    protected static async bulgesInwardFromTheRightSide() {
        const [first, second] = this.controlsOf(
            sideArcPathOf({
                sourceX: 0,
                sourceY: 0,
                targetX: 0,
                targetY: 200,
                sourcePosition: Position.Left,
                maxReachPx: this.maxReachPx,
            })
        )

        assert.isTrue(
            first < 0 && second < 0,
            'Did not bulge inward from the right side!'
        )
    }

    @test()
    protected static async separatesReciprocalArcs() {
        const apart = [36, 100, 600].map((px) =>
            Math.abs(this.bulgeOver(px, true) - this.bulgeOver(-px, true))
        )

        assert.isTrue(
            apart.every((px) => px >= 10),
            `Did not separate reciprocal arcs! Apart: ${apart}`
        )
    }

    @test()
    protected static async narrowsTheHoverStrip() {
        const { container } = render(
            <svg>
                <SideArcEdge
                    {...({
                        id: 'ab',
                        sourceX: 0,
                        sourceY: 0,
                        targetX: 0,
                        targetY: 200,
                        sourcePosition: Position.Right,
                        data: { maxReachPx: this.maxReachPx },
                    } as unknown as EdgeProps)}
                />
            </svg>
        )

        assert.isEqual(
            container
                .querySelector('.react-flow__edge-interaction')
                ?.getAttribute('stroke-width'),
            '10',
            'Did not narrow the hover strip!'
        )
    }

    private static readonly maxReachPx = 330

    private static pathOver(distancePx: number, isReciprocal = false) {
        return sideArcPathOf({
            sourceX: 0,
            sourceY: 0,
            targetX: 0,
            targetY: distancePx,
            sourcePosition: Position.Right,
            maxReachPx: this.maxReachPx,
            isReciprocal,
        })
    }

    private static bulgeOver(distancePx: number, isReciprocal = false) {
        const [first, second] = this.controlsOf(
            this.pathOver(distancePx, isReciprocal)
        )
        return (3 * first + 3 * second) / 8
    }

    private static controlsOf(path: string) {
        return path
            .split(' ')
            .slice(1, 3)
            .map((point) => Number(/(-?[\d.]+),/.exec(point)?.[1]))
    }
}
