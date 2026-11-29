import { test, assert } from '@neurodevs/node-tdd'
import { render } from '@testing-library/react'
import { EdgeProps, Position } from '@xyflow/react'

import ReciprocalEdge, { reciprocalPathOf } from '../../ui/ReciprocalEdge.js'
import AbstractPackageTest from '../AbstractPackageTest.js'

export default class ReciprocalEdgeTest extends AbstractPackageTest {
    @test()
    protected static async runsFromSourceToTarget() {
        const path = reciprocalPathOf(this.aToB)

        assert.isTrue(
            path.startsWith('M100,300 ') && path.endsWith(' 140,200'),
            `Did not run from source to target! Path: ${path}`
        )
    }

    @test()
    protected static async bowsOppositeWaysForOppositeDirections() {
        const forward = this.midpointOf(reciprocalPathOf(this.aToB))
        const backward = this.midpointOf(reciprocalPathOf(this.bToA))

        assert.isTrue(
            Math.hypot(forward.x - backward.x, forward.y - backward.y) >= 10,
            'Did not bow opposite ways for opposite directions!'
        )
    }

    @test()
    protected static async bowsApartEvenForCloseStructures() {
        const close = { ...this.aToB, targetX: 120, targetY: 280 }
        const reversed = {
            ...close,
            sourceX: close.targetX,
            sourceY: close.targetY,
            targetX: close.sourceX,
            targetY: close.sourceY,
        }

        const forward = this.midpointOf(reciprocalPathOf(close))
        const backward = this.midpointOf(reciprocalPathOf(reversed))

        assert.isTrue(
            Math.hypot(forward.x - backward.x, forward.y - backward.y) >=
                this.hoverStripPx + 4,
            'Did not bow apart even for close structures!'
        )
    }

    @test()
    protected static async staysNearDistantStructuresOnTheSameSide() {
        const path = reciprocalPathOf({
            ...this.aToB,
            sourcePosition: Position.Right,
            targetPosition: Position.Right,
            targetX: this.aToB.sourceX,
            targetY: this.aToB.sourceY + 5000,
        })
        const [, firstControl, secondControl] = path
            .split(' ')
            .map((point) => Number(/(-?[\d.]+),/.exec(point)?.[1]))

        assert.isTrue(
            Math.max(firstControl, secondControl) - this.aToB.sourceX <= 200,
            `Strayed far from structures on the same side! Path: ${path}`
        )
    }

    @test()
    protected static async narrowsTheHoverStripSoBothDirectionsCanBeHovered() {
        const { container } = render(
            <svg>
                <ReciprocalEdge
                    {...({ id: 'ab', ...this.aToB } as unknown as EdgeProps)}
                />
            </svg>
        )

        assert.isEqual(
            container
                .querySelector('.react-flow__edge-interaction')
                ?.getAttribute('stroke-width'),
            String(this.hoverStripPx),
            'Did not narrow the hover strip so both directions can be hovered!'
        )
    }

    private static readonly hoverStripPx = 10

    private static get aToB() {
        return {
            sourceX: 100,
            sourceY: 300,
            sourcePosition: Position.Right,
            targetX: 140,
            targetY: 200,
            targetPosition: Position.Right,
        }
    }

    private static get bToA() {
        return {
            sourceX: 140,
            sourceY: 200,
            sourcePosition: Position.Right,
            targetX: 100,
            targetY: 300,
            targetPosition: Position.Right,
        }
    }

    private static midpointOf(path: string) {
        const [x0, y0, x1, y1, x2, y2, x3, y3] = (
            path.match(/-?\d+(\.\d+)?/g) ?? []
        ).map(Number)

        return {
            x: (x0 + 3 * x1 + 3 * x2 + x3) / 8,
            y: (y0 + 3 * y1 + 3 * y2 + y3) / 8,
        }
    }
}
