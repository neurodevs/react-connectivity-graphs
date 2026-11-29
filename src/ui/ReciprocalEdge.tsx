import { BaseEdge, EdgeProps, Position } from '@xyflow/react'
import React from 'react'

const ReciprocalEdge: React.FC<EdgeProps> = ({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    style,
    markerEnd,
}) => (
    <BaseEdge
        path={reciprocalPathOf({
            sourceX,
            sourceY,
            sourcePosition,
            targetX,
            targetY,
            targetPosition,
        })}
        style={style}
        markerEnd={markerEnd}
        interactionWidth={hoverStripPx}
    />
)

export default ReciprocalEdge

const hoverStripPx = 10

export interface ReciprocalPathOptions {
    sourceX: number
    sourceY: number
    sourcePosition: Position
    targetX: number
    targetY: number
    targetPosition: Position
}

export function reciprocalPathOf(options: ReciprocalPathOptions) {
    const { sourceX, sourceY, sourcePosition } = options
    const { targetX, targetY, targetPosition } = options

    const deltaX = targetX - sourceX
    const deltaY = targetY - sourceY
    const length = Math.hypot(deltaX, deltaY) || 1

    const minBowPx = 12
    const maxBowPx = 24
    const bow = Math.min(maxBowPx, Math.max(minBowPx, length * 0.15))
    const bowX = (-deltaY / length) * bow
    const bowY = (deltaX / length) * bow

    const maxReachPx = 170
    const reach = Math.min(maxReachPx, length * 0.4)
    const [sourceDirectionX, sourceDirectionY] = directionOf(sourcePosition)
    const [targetDirectionX, targetDirectionY] = directionOf(targetPosition)

    const firstControl = [
        sourceX + sourceDirectionX * reach + bowX,
        sourceY + sourceDirectionY * reach + bowY,
    ]
    const secondControl = [
        targetX + targetDirectionX * reach + bowX,
        targetY + targetDirectionY * reach + bowY,
    ]

    return `M${sourceX},${sourceY} C${firstControl.join(',')} ${secondControl.join(',')} ${targetX},${targetY}`
}

function directionOf(position: Position) {
    switch (position) {
        case Position.Left:
            return [-1, 0]
        case Position.Right:
            return [1, 0]
        case Position.Top:
            return [0, -1]
        case Position.Bottom:
            return [0, 1]
    }
}
