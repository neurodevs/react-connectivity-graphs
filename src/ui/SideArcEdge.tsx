import { BaseEdge, EdgeProps, Position } from '@xyflow/react'
import React from 'react'

const SideArcEdge: React.FC<EdgeProps> = ({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    data,
    style,
    markerEnd,
}) => (
    <BaseEdge
        path={sideArcPathOf({
            sourceX,
            sourceY,
            targetX,
            targetY,
            sourcePosition,
            ...(data as unknown as SideArcShape),
        })}
        style={style}
        markerEnd={markerEnd}
        interactionWidth={hoverStripPx}
    />
)

export default SideArcEdge

const hoverStripPx = 10

export interface SideArcShape {
    maxReachPx: number
    isReciprocal?: boolean
}

export interface SideArcPathOptions extends SideArcShape {
    sourceX: number
    sourceY: number
    targetX: number
    targetY: number
    sourcePosition: Position
}

export function sideArcPathOf(options: SideArcPathOptions) {
    const { sourceX, sourceY, targetX, targetY } = options
    const { sourcePosition, maxReachPx, isReciprocal = false } = options

    const roundness = 0.625
    const distance = Math.abs(targetY - sourceY)
    const reach =
        maxReachPx * (1 - Math.exp((-distance * roundness) / maxReachPx))

    const separation = Math.min(28, maxReachPx * 0.12)
    const extra = isReciprocal && targetY > sourceY ? separation : 0
    const inward = sourcePosition === Position.Left ? -1 : 1
    const offset = (reach + extra) * inward

    return `M${sourceX},${sourceY} C${sourceX + offset},${sourceY} ${targetX + offset},${targetY} ${targetX},${targetY}`
}
